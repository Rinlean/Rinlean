import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import render_banner  # noqa: E402


class TestRenderBanner(unittest.TestCase):
    def test_year_progress_regular_and_leap(self):
        p_jan, doy, diy = render_banner.year_progress(date(2026, 1, 1))
        self.assertEqual((doy, diy), (1, 365))
        self.assertAlmostEqual(p_jan, 1 / 365)

        p_dec, doy, diy = render_banner.year_progress(date(2026, 12, 31))
        self.assertEqual((doy, diy), (365, 365))
        self.assertAlmostEqual(p_dec, 1.0)

        p_leap, doy, diy = render_banner.year_progress(date(2024, 12, 31))
        self.assertEqual((doy, diy), (366, 366))
        self.assertAlmostEqual(p_leap, 1.0)

    def test_seasonal_tint_boundaries(self):
        self.assertEqual(render_banner.seasonal_tint(0.05)[2], "Winter")
        self.assertEqual(render_banner.seasonal_tint(0.25)[2], "Spring")
        self.assertEqual(render_banner.seasonal_tint(0.55)[2], "Summer")
        self.assertEqual(render_banner.seasonal_tint(0.80)[2], "Autumn")
        self.assertEqual(render_banner.seasonal_tint(0.95)[2], "Winter")

    def test_build_banner_svg_valid_and_compact(self):
        assets_dir = ROOT / "assets" / "banner"
        svg_start = render_banner.build_banner_svg(assets_dir, date(2026, 1, 1))
        svg_end = render_banner.build_banner_svg(assets_dir, date(2026, 12, 31))

        root = ET.fromstring(svg_start)
        self.assertEqual(root.attrib["viewBox"], "0 0 1200 400")
        self.assertNotIn("<script", svg_start.lower())
        self.assertIn("prefers-reduced-motion: reduce", svg_start)
        self.assertIn("walk-cycle 1.6s steps(4) infinite", svg_start)
        self.assertLess(len(svg_start.encode("utf-8")), 300_000)

        # Position advances left -> right over the year and foreground shifts left.
        self.assertIn("translate(39, ", svg_start)
        self.assertIn("translate(1058, ", svg_end)
        self.assertIn('x="0" y="244"', svg_start)
        self.assertIn('x="-120" y="244"', svg_end)
        self.assertIn("flora-sway 7.5s ease-in-out infinite", svg_start)
        self.assertIn("Jan 1, 2026 · Day 1/365", svg_start)
        self.assertIn("Dec 31, 2026 · Day 365/365", svg_end)

    def test_resolve_layer_prefers_year_folder_with_fallback(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "bg.webp").write_bytes(b"default-bg")
            (root / "fg.webp").write_bytes(b"default-fg")
            (root / "sprite.webp").write_bytes(b"default-sprite")
            year_dir = root / "2027"
            year_dir.mkdir()
            (year_dir / "bg.webp").write_bytes(b"2027-bg")

            self.assertEqual(
                render_banner.resolve_layer(root, 2027, "bg.webp"),
                year_dir / "bg.webp",
            )
            self.assertEqual(
                render_banner.resolve_layer(root, 2027, "fg.webp"),
                root / "fg.webp",
            )
            self.assertEqual(
                render_banner.resolve_layer(root, 2027, "sprite.webp"),
                root / "sprite.webp",
            )
            self.assertEqual(
                render_banner.resolve_layer(root, 2026, "bg.webp"),
                root / "bg.webp",
            )


if __name__ == "__main__":
    unittest.main()
