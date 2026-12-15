"""Public importer regression tests; synthetic images stay in temporary test directories."""
import importlib.util
import json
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


if __name__ == "__main__":
    unittest.main()

