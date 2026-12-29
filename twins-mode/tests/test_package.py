"""Portable builds must keep private model directories and personal files out of the public package."""

import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import build


class Packaging(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.work = Path(tmp.name)
        self.pair = self.work / "private"
        for i, role in enumerate(("A", "B")):
            d = self.pair / role
            d.mkdir(parents=True)
            # Keep the 1.0 examples outside the installed payload. These extra records must never travel.
            original = build.PROJECT / "examples" / ("栗团", "月芽")[i]
            for path in original.glob("pet.*"):
                (d / path.name).write_bytes(path.read_bytes())
            (d / "manifest.json").write_text('{"private":"LOCAL_ONLY"}', encoding="utf-8")
            (d / "notes.txt").write_text("LOCAL_ONLY", encoding="utf-8")

    def test_public_archive(self):
        path = build.build(self.work)
        with zipfile.ZipFile(path) as zf:
            self.assertIsNone(zf.testzip())
            self.assertEqual(json.loads(zf.read("fun.twins/mod.json"))["name_zh"], "双生")
            names = zf.namelist()
            self.assertTrue(all(name.startswith("fun.twins/") for name in names))
            resources = {n.removeprefix("fun.twins/") for n in names if "/resources/" in n}
            self.assertEqual(resources, build.DEFAULT_MODELS)
            self.assertEqual(len(resources), 6)
            for resource in resources:
                self.assertEqual(zf.read("fun.twins/" + resource), (build.PACK / resource).read_bytes())
            self.assertFalse(any("twins-local" in n or "local-pair" in n for n in names))
            self.assertTrue(zf.read("fun.twins/guide/twins-guide.png").startswith(b"\x89PNG\r\n\x1a\n"))
            prompts = zf.read("fun.twins/guide/ai-prompts.txt").decode("utf-8")
            self.assertEqual(prompts.count("\n## "), 3)
            self.assertIn(path.name, prompts)

    def test_portable_pair(self):
        path = build.build(self.work, self.pair)
        with zipfile.ZipFile(path) as zf:
            models = [n for n in zf.namelist() if "/resources/" in n]
            self.assertEqual(len(models), 6)
            self.assertTrue(all("/resources/pair/" in n for n in models))
            self.assertTrue(all("build_char_" not in name for name in models))
            for name in zf.namelist():
                contents = zf.read(name)
                self.assertNotIn(b"LOCAL_ONLY", contents)
                self.assertNotIn(str(self.pair).encode(), contents)

    def test_reject_unexpected_third_role(self):
        (self.pair / "C").mkdir()
        with self.assertRaises(ValueError):
            build.model_files(self.pair)

    def test_reject_ambiguous_skeleton(self):
        (self.pair / "B" / "backup.json").write_text("{}", encoding="utf-8")
        with self.assertRaises(ValueError):
            build.model_files(self.pair)

    def test_reject_atlas_outside_role(self):
        (self.pair / "A" / "pet.atlas").write_text("../B/pet.png", encoding="utf-8")
        with self.assertRaises(ValueError):
            build.model_files(self.pair)


if __name__ == "__main__":
    unittest.main()
