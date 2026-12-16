"""Public importer regression tests; synthetic images stay in temporary test directories."""
import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image
from PIL.PngImagePlugin import PngInfo

SPEC = importlib.util.spec_from_file_location(
    "whale_importer", Path(__file__).resolve().parents[1] / "tools/process_whale_skins.py"
)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class SkinImportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.work = self.root / "artifacts/whale-cos"
        self.work.mkdir(parents=True)
        (self.root / "extension").mkdir()
        forms = [{"id": x, "original": f"image/{x}.jpg", "status": "pending", "file": None} for x in ["one", "two"]]
        (self.root / "extension/whale-skins.json").write_text(
            json.dumps({"version": 1, "generals": [{"id": "one", "forms": forms}]}), encoding="utf-8"
        )
        self.queue = self.work / "queue.json"
        self.queue.write_text(json.dumps({"items": [
            {"form_id": x, "engine_id": "one", "output": f"skin/one/{x}.png", "prompt": x, "status": "pending"}
            for x in ["one", "two"]
        ]}), encoding="utf-8")
        self.source = self.root / "download.png"
        Image.new("RGB", (1024, 1365), "blue").save(self.source)
        self.review = dict.fromkeys(["identity", "costume", "pose", "anatomy", "composition"], True)

    def test_missing_visual_review_cannot_publish(self):
        self.review["costume"] = False
        with self.assertRaises(ValueError):
            MODULE.import_skin(self.root, "one", self.source, self.review)
        state = json.loads((self.root / "extension/whale-skins.json").read_text())
        self.assertEqual(state["generals"][0]["forms"][0]["status"], "pending")

    def test_approved_import_preserves_raw_and_links_exact_form(self):
        result = MODULE.import_skin(self.root, "two", self.source, self.review)
        self.assertEqual(Path(result["raw_file"]).read_bytes(), self.source.read_bytes())
        with Image.open(self.root / "extension" / result["file"]) as image:
            self.assertEqual(image.size, (700, 932))
        state = json.loads((self.root / "extension/whale-skins.json").read_text())
        self.assertEqual(state["generals"][0]["forms"][0]["status"], "pending")
        self.assertEqual(state["generals"][0]["forms"][1]["status"], "approved")

    def test_same_download_cannot_impersonate_another_form(self):
        MODULE.import_skin(self.root, "one", self.source, self.review)
        with self.assertRaises(ValueError):
            MODULE.import_skin(self.root, "two", self.source, self.review)

    def test_small_or_corrupt_download_cannot_publish(self):
        Image.new("RGB", (128, 128), "blue").save(self.source)
        with self.assertRaises(ValueError):
            MODULE.import_skin(self.root, "one", self.source, self.review)
        self.source.write_text("not an image")
        with self.assertRaises(Exception):
            MODULE.import_skin(self.root, "one", self.source, self.review)

    def test_same_pixels_with_different_download_metadata_cannot_publish(self):
        MODULE.import_skin(self.root, "one", self.source, self.review)
        metadata = PngInfo()
        metadata.add_text("download", "second attempt")
        with Image.open(self.source) as image:
            copied = image.copy()
        copied.save(self.source, pnginfo=metadata)
        with self.assertRaises(ValueError):
            MODULE.import_skin(self.root, "two", self.source, self.review)

    def test_portrait_fit_preserves_top_and_bottom_pixels(self):
        im = Image.new("RGB", (800, 1200), "blue")
        im.paste("red", (0, 0, 800, 30))
        im.paste("green", (0, 1170, 800, 1200))
        im.save(self.source)
        result = MODULE.import_skin(self.root, "one", self.source, self.review)
        with Image.open(self.root / "extension" / result["file"]) as out:
            self.assertGreater(out.getpixel((350, 5))[0], 200)
            self.assertGreater(out.getpixel((350, 925))[1], 100)

    def test_webp_uppercase_id_and_shared_aliases(self):
        forms = [
            {"id": "eu_Macrinus", "original": "image/eu_Macrinus.jpg", "status": "pending", "file": None},
        ]
        alias_forms = [
            {"id": "tw_eu_Macrinus", "original": "image/eu_Macrinus.jpg", "status": "pending", "file": None, "sharedFrom": "eu_Macrinus"},
        ]
        (self.root / "extension/whale-skins.json").write_text(
            json.dumps({
                "version": 1,
                "generals": [
                    {"id": "eu_Macrinus", "forms": forms},
                    {"id": "tw_eu_Macrinus", "forms": alias_forms},
                ],
            }),
            encoding="utf-8",
        )
        self.queue.write_text(
            json.dumps({
                "items": [
                    {"form_id": "eu_Macrinus", "engine_id": "eu_Macrinus", "output": "skin/eu_Macrinus/鲸鱼娘.webp", "prompt": "m", "status": "pending"},
                    {"form_id": "tw_eu_Macrinus", "engine_id": "tw_eu_Macrinus", "output": "skin/eu_Macrinus/鲸鱼娘.webp", "shared_from": "eu_Macrinus", "prompt": "", "status": "pending"},
                ]
            }),
            encoding="utf-8",
        )
        # Before primary is approved, linking aliases must keep alias pending.
        linked_before = MODULE.link_shared_aliases(self.root)
        self.assertEqual(linked_before, [])
        res = MODULE.import_skin(self.root, "eu_Macrinus", self.source, self.review, source_tag="agy-nano-banana")
        self.assertEqual(res["source"], "agy-nano-banana")
        self.assertTrue(res["file"].endswith(".webp"))
        with Image.open(self.root / "extension" / res["file"]) as out:
            self.assertEqual(out.format, "WEBP")
            self.assertEqual(out.size, (700, 932))
        linked_after = MODULE.link_shared_aliases(self.root)
        self.assertEqual(len(linked_after), 1)
        state = json.loads((self.root / "extension/whale-skins.json").read_text(encoding="utf-8"))
        alias_form = state["generals"][1]["forms"][0]
        self.assertEqual(alias_form["status"], "approved")
        self.assertEqual(alias_form["file"], res["file"])
        self.assertEqual(alias_form["sha256"], res["sha256"])
        self.assertEqual(alias_form["sharedFrom"], "eu_Macrinus")

    def test_review_map_cli_batch_import(self):
        inbox = self.work / "raw-inbox"
        inbox.mkdir(parents=True)
        src1 = inbox / "one.png"
        src2 = inbox / "two.png"
        Image.new("RGB", (800, 1066), (20, 40, 80)).save(src1)
        Image.new("RGB", (800, 1066), (80, 40, 20)).save(src2)
        review_map_path = self.work / "reviews.json"
        review_map_path.write_text(
            json.dumps({
                "one": {**self.review, "position": [50, 25]},
                "two": {**self.review, "position": [50, 20]},
            }),
            encoding="utf-8",
        )
        script = Path(__file__).resolve().parents[1] / "tools/process_whale_skins.py"
        proc = subprocess.run(
            [
                sys.executable,
                str(script),
                "--root",
                str(self.root),
                "--review-map",
                str(review_map_path),
                "--inbox",
                str(inbox),
                "--source",
                "gflow-flow",
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        payload = json.loads(proc.stdout)
        self.assertEqual(payload["imported"], 2)
        state = json.loads((self.root / "extension/whale-skins.json").read_text(encoding="utf-8"))
        self.assertTrue(all(f["status"] == "approved" for f in state["generals"][0]["forms"]))


if __name__ == "__main__":
    unittest.main()

