import json
import sys
import tempfile
import unittest
from pathlib import Path
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import project_cards  # noqa: E402


def sample_stats() -> dict:
    return {
        "schema_version": 1,
        "username": "Rinlean",
        "repos": [
            {
                "name": "SeedScope",
                "language": "Rust",
                "stars": 2,
                "commits": 156,
            },
            {
                "name": "os-lru-showcase",
                "language": "JavaScript",
                "stars": 0,
                "commits": 18,
            },
            {
                "name": "bongo-cat-gk18",
                "language": "JavaScript",
                "stars": 0,
                "commits": 4,
            },
        ],
    }


class ProjectCardsTests(unittest.TestCase):
    def test_render_all_cards_produces_valid_github_safe_svgs(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            out_dir = Path(tmpdir) / "cards"
            written = project_cards.render_all_cards(sample_stats(), out_dir)
            self.assertEqual(len(written), len(project_cards.FEATURED_PROJECTS))

            by_name = {p.name: p.read_text(encoding="utf-8") for p in written}
            self.assertIn("seedscope.svg", by_name)

            for name, svg in by_name.items():
                with self.subTest(card=name):
                    root = ElementTree.fromstring(svg)
                    self.assertNotIn("<script", svg.lower())
                    self.assertNotIn('href="http', svg.lower())
                    self.assertNotIn('xlink:href="http', svg.lower())
                    self.assertLess(len(svg.encode("utf-8")), 20_000)
                    self.assertEqual(root.attrib.get("role"), "img")

            self.assertIn("156 commits", by_name["seedscope.svg"])
            self.assertIn("★ 2 stars", by_name["seedscope.svg"])
            self.assertIn("Rust", by_name["seedscope.svg"])
            self.assertIn("@keyframes star-twinkle", by_name["seedscope.svg"])
            self.assertIn("@keyframes flower-shine", by_name["seedscope.svg"])
            self.assertIn("prefers-reduced-motion: reduce", by_name["seedscope.svg"])
            self.assertIn('href="#butterfly-glow-gold"', by_name["seedscope.svg"])
            self.assertIn('href="#butterfly-glow-pale"', by_name["seedscope.svg"])

    def test_missing_repo_falls_back_gracefully(self):
        svg = project_cards.render_project_card(project_cards.FEATURED_PROJECTS[0], None)
        ElementTree.fromstring(svg)
        self.assertIn("SeedScope", svg)
        self.assertIn("Rust", svg)
        self.assertNotIn('href="#butterfly-glow-gold"', svg)

    def test_cli_main_writes_cards(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            stats_path = Path(tmpdir) / "stats.json"
            out_dir = Path(tmpdir) / "cards"
            stats_path.write_text(json.dumps(sample_stats()), encoding="utf-8")

            project_cards.main(["--stats-in", str(stats_path), "--out-dir", str(out_dir)])
            self.assertTrue((out_dir / "seedscope.svg").exists())


if __name__ == "__main__":
    unittest.main()
