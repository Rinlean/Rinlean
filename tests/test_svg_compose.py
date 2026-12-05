import base64
import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import profile_stats  # noqa: E402

SVG_NS = "{http://www.w3.org/2000/svg}"

# Minimal valid base64 payload (tiny WebP RIFF header bytes)
DUMMY_WEBP_URI = "data:image/webp;base64," + base64.b64encode(
    b"RIFF\x1a\x00\x00\x00WEBPVP8L\x0e\x00\x00\x00/\x00\x00\x00\x10\x07\x10\x11\x11\x88\x88\xfe\x07\x00"
).decode("ascii")


def make_sample_stats() -> dict:
    return {
        "schema_version": 1,
        "username": "Rinlean",
        "generated_at": "2026-12-05T16:00:41Z",
        "totals": {"repos": 11, "commits": 271, "pulls": 29, "stars": 2},
        "repos": [
            {
                "name": "Rinlean",
                "full_name": "Rinlean/Rinlean",
                "url": "https://github.com/Rinlean/Rinlean",
                "homepage": "",
                "description": "",
                "language": "Python",
                "stars": 0,
                "commits": 24,
                "fork": False,
                "pushed_at": "2026-12-05T15:40:21Z",
            }
        ],
        "languages": {
            "by_repo": {"JavaScript": 3, "Python": 2, "Rust": 1},
            "by_commit": {"Java": 64, "Rust": 43, "Python": 28},
        },
        "history": {
            "start_label": "Nov 2025",
            "end_label": "Dec 2026",
            "total": 244,
            "peak": 77,
            "weeks": [
                {"week_start": "2026-11-22", "count": 35},
                {"week_start": "2026-11-29", "count": 77},
            ],
        },
    }


def make_sample_snapshot() -> dict:
    return {
        "schema_version": 1,
        "width": 760,
        "height": 296,
        "dpr": 2,
        "quality": 0.9,
        "imageDataUri": DUMMY_WEBP_URI,
        "anchors": {
            "viewport": {"width": 760, "height": 296},
            "lanterns": [
                {"id": "lantern-0", "x": 401.5, "y": 179.2, "scale": 1.0},
            ],
            "butterflies": [
                {
                    "id": "butterfly-0",
                    "x": 322.4,
                    "y": 141.6,
                    "scale": 0.54,
                    "angle": -14.0,
                    "pale": False,
                    "phase": 0.4,
                },
                {
                    "id": "butterfly-1",
                    "x": 518.0,
                    "y": 162.5,
                    "scale": 0.48,
                    "angle": 12.0,
                    "pale": True,
                    "phase": 1.8,
                },
            ],
            "fireflies": [
                {
                    "id": "firefly-0",
                    "x": 281.3,
                    "y": 152.7,
                    "scale": 0.85,
                    "opacity": 0.8,
                    "phase": 1.1,
                },
            ],
            "bookBoxes": [
                {"stackIndex": 0, "left": 350.0, "top": 120.0, "right": 480.0, "bottom": 210.0}
            ],
        },
        "qaMetrics": {
            "meshCount": 42,
            "bookCount": 11,
            "finiteVertices": True,
            "transparentRatio": 0.48,
            "rgbStdDev": 34.2,
            "imageBytes": len(DUMMY_WEBP_URI),
        },
    }


class HybridSvgComposeTests(unittest.TestCase):
    def test_compose_hybrid_svg_embeds_inline_webp_and_css_animations(self):
        stats = make_sample_stats()
        snapshot = make_sample_snapshot()

        svg = profile_stats.render_stats_svg(stats, snapshot=snapshot)
        root = ElementTree.fromstring(svg)

        self.assertLess(len(svg.encode("utf-8")), 450_000)
        self.assertIn("data:image/webp;base64,", svg)
        self.assertNotIn("<script", svg.lower())
        self.assertNotIn('href="http', svg.lower())
        self.assertNotIn('xlink:href="http', svg.lower())

        # Must contain CSS @keyframes and reduced-motion freeze rule
        self.assertIn("@keyframes", svg)
        self.assertIn("prefers-reduced-motion: reduce", svg)

        # Must include interactive 3D discovery hint in subtitle
        self.assertIn("explore in 3D", svg)

        # Check embedded image element
        images = root.findall(f".//{SVG_NS}image")
        self.assertEqual(len(images), 1)
        image_href = images[0].attrib.get("href", "")
        self.assertTrue(image_href.startswith("data:image/webp;base64,"))
        self.assertEqual(images[0].attrib.get("width"), "760")
        self.assertEqual(images[0].attrib.get("height"), "296")

        # Verify nested <g transform="translate(x y)"> wrappers isolate SVG translation
        # from CSS animation classes for lanterns, fireflies, and butterflies.
        groups = root.findall(f".//{SVG_NS}g")
        translate_groups = {
            g.attrib.get("transform", ""): g for g in groups if "transform" in g.attrib
        }

        self.assertIn("translate(401.5 179.2)", translate_groups)
        lantern_wrapper = translate_groups["translate(401.5 179.2)"]
        self.assertNotIn("class", lantern_wrapper.attrib)
        lantern_pulse = lantern_wrapper.find(f".//{SVG_NS}circle")
        self.assertIsNotNone(lantern_pulse)
        self.assertIn("lantern-pulse", lantern_pulse.attrib.get("class", ""))

        self.assertIn("translate(281.3 152.7)", translate_groups)
        firefly_wrapper = translate_groups["translate(281.3 152.7)"]
        self.assertNotIn("class", firefly_wrapper.attrib)
        firefly_inner = firefly_wrapper.find(f"{SVG_NS}g")
        self.assertIsNotNone(firefly_inner)
        self.assertIn("firefly-drift-", firefly_inner.attrib.get("class", ""))

        self.assertIn("translate(322.4 141.6)", translate_groups)
        bfly_wrapper = translate_groups["translate(322.4 141.6)"]
        self.assertNotIn("class", bfly_wrapper.attrib)
        bfly_bob = bfly_wrapper.find(f"{SVG_NS}g")
        self.assertIsNotNone(bfly_bob)
        self.assertIn("bfly-bob-", bfly_bob.attrib.get("class", ""))
        bfly_wing = bfly_wrapper.find(f".//{SVG_NS}g[@class='bfly-wing']")
        self.assertIsNotNone(bfly_wing)
        bfly_use = bfly_wing.find(f"{SVG_NS}use")
        self.assertIsNotNone(bfly_use)
        self.assertEqual(bfly_use.attrib.get("href"), "#butterfly-glow-gold")

        self.assertIn("translate(518.0 162.5)", translate_groups)
        pale_wrapper = translate_groups["translate(518.0 162.5)"]
        pale_use = pale_wrapper.find(f".//{SVG_NS}use")
        self.assertIsNotNone(pale_use)
        self.assertEqual(pale_use.attrib.get("href"), "#butterfly-glow-pale")

        # Footer metrics still present
        self.assertIn("271", svg)
        self.assertIn("Past year", svg)

    def test_compose_hybrid_svg_rejects_out_of_bounds_anchors(self):
        stats = make_sample_stats()

        bad_x = copy.deepcopy(make_sample_snapshot())
        bad_x["anchors"]["lanterns"][0]["x"] = -5
        with self.assertRaises(ValueError):
            profile_stats.render_stats_svg(stats, snapshot=bad_x)

        bad_y = copy.deepcopy(make_sample_snapshot())
        bad_y["anchors"]["butterflies"][0]["y"] = 320
        with self.assertRaises(ValueError):
            profile_stats.render_stats_svg(stats, snapshot=bad_y)

        bad_firefly = copy.deepcopy(make_sample_snapshot())
        bad_firefly["anchors"]["fireflies"][0]["x"] = 761
        with self.assertRaises(ValueError):
            profile_stats.render_stats_svg(stats, snapshot=bad_firefly)

        bad_nan = copy.deepcopy(make_sample_snapshot())
        bad_nan["anchors"]["lanterns"][0]["y"] = float("nan")
        with self.assertRaises(ValueError):
            profile_stats.render_stats_svg(stats, snapshot=bad_nan)

    def test_compose_hybrid_svg_rejects_external_image_url(self):
        stats = make_sample_stats()

        for bad_uri in (
            "https://evil.example/a.png",
            "http://evil.example/a.webp",
            "javascript:alert(1)",
            'data:image/webp;base64,AAAA" onload="alert(1)',
            "data:image/svg+xml;base64,PHN2Zy8+",
        ):
            bad_snapshot = copy.deepcopy(make_sample_snapshot())
            bad_snapshot["imageDataUri"] = bad_uri
            with self.subTest(uri=bad_uri):
                with self.assertRaises(ValueError):
                    profile_stats.render_stats_svg(stats, snapshot=bad_snapshot)

    def test_compose_hybrid_svg_enforces_450kb_byte_budget(self):
        stats = make_sample_stats()
        oversized = copy.deepcopy(make_sample_snapshot())
        oversized["imageDataUri"] = "data:image/webp;base64," + ("A" * 460_000)

        with self.assertRaises(ValueError):
            profile_stats.render_stats_svg(stats, snapshot=oversized)

    def test_fallback_without_snapshot_renders_pure_vector_meadow(self):
        stats = make_sample_stats()
        svg = profile_stats.render_stats_svg(stats, snapshot=None)
        root = ElementTree.fromstring(svg)

        self.assertEqual(root.findall(f".//{SVG_NS}image"), [])
        self.assertNotIn("<image", svg)
        self.assertIn("Field journal · refreshed daily", svg)
        self.assertIn("url(#meadow)", svg)

    def test_main_with_snapshot_in_writes_hybrid_svg(self):
        stats = make_sample_stats()
        snapshot = make_sample_snapshot()

        with tempfile.TemporaryDirectory() as tmpdir:
            stats_path = Path(tmpdir) / "stats.json"
            snapshot_path = Path(tmpdir) / "snapshot.json"
            out_path = Path(tmpdir) / "grimoire-meadow.svg"
            stats_path.write_text(json.dumps(stats), encoding="utf-8")
            snapshot_path.write_text(json.dumps(snapshot), encoding="utf-8")

            with mock.patch.object(
                profile_stats,
                "fetch_stats_payload",
                side_effect=AssertionError("unexpected network call"),
            ):
                profile_stats.main(
                    [
                        "--stats-in",
                        str(stats_path),
                        "--snapshot-in",
                        str(snapshot_path),
                        "--out",
                        str(out_path),
                    ]
                )

            svg = out_path.read_text(encoding="utf-8")
            ElementTree.fromstring(svg)
            self.assertIn("data:image/webp;base64,", svg)
            self.assertLess(len(svg.encode("utf-8")), 450_000)


if __name__ == "__main__":
    unittest.main()
