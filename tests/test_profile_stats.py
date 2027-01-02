import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from urllib.error import HTTPError
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import profile_stats  # noqa: E402


class ProfileStatsTests(unittest.TestCase):
    def test_build_stats_payload_sorts_non_fork_repos_first_and_computes_totals(self):
        raw_repos = [
            {
                "name": "fork-newer",
                "full_name": "Rinlean/fork-newer",
                "html_url": "https://github.com/Rinlean/fork-newer",
                "homepage": None,
                "description": "A newer fork",
                "language": "Python",
                "stargazers_count": 5,
                "fork": True,
                "pushed_at": "2026-12-04T10:00:00Z",
            },
            {
                "name": "own-older",
                "full_name": "Rinlean/own-older",
                "html_url": "https://github.com/Rinlean/own-older",
                "homepage": "",
                "description": "Older own repo",
                "language": "JavaScript",
                "stargazers_count": 1,
                "fork": False,
                "pushed_at": "2026-10-01T08:00:00Z",
            },
            {
                "name": "own-newer",
                "full_name": "Rinlean/own-newer",
                "html_url": "https://github.com/Rinlean/own-newer",
                "homepage": "https://example.com",
                "description": None,
                "language": "Rust",
                "stargazers_count": 3,
                "fork": False,
                "pushed_at": "2026-12-05T06:37:38Z",
            },
            {
                "name": "fork-older",
                "full_name": "Rinlean/fork-older",
                "html_url": "https://github.com/Rinlean/fork-older",
                "homepage": "",
                "description": "Older fork with no language",
                "language": None,
                "stargazers_count": 0,
                "fork": True,
                "pushed_at": "2026-01-15T12:00:00Z",
            },
        ]
        repo_commits = {
            "Rinlean/fork-newer": 10,
            "Rinlean/own-older": 25,
            "Rinlean/own-newer": 42,
            "Rinlean/fork-older": 2,
        }
        history = {
            "start_label": "Dec 2025",
            "end_label": "Dec 2026",
            "total": 236,
            "peak": 48,
            "weeks": [{"week_start": "2025-12-07", "count": 4}],
        }

        payload = profile_stats.build_stats_payload(
            username="Rinlean",
            raw_repos=raw_repos,
            repo_commits=repo_commits,
            indexed_commits=264,
            pulls=29,
            history=history,
            generated_at="2026-12-05T00:23:00Z",
        )

        self.assertEqual(payload["schema_version"], 1)
        self.assertEqual(payload["username"], "Rinlean")
        self.assertEqual(payload["generated_at"], "2026-12-05T00:23:00Z")
        self.assertEqual(
            payload["totals"],
            {"repos": 4, "commits": 264, "pulls": 29, "stars": 9},
        )
        self.assertEqual(
            [repo["name"] for repo in payload["repos"]],
            ["own-newer", "own-older", "fork-newer", "fork-older"],
        )
        self.assertEqual(payload["repos"][0]["url"], "https://github.com/Rinlean/own-newer")
        self.assertEqual(payload["repos"][0]["description"], "")
        self.assertEqual(payload["repos"][0]["commits"], 42)
        self.assertEqual(payload["repos"][2]["homepage"], "")
        self.assertEqual(
            payload["languages"]["by_repo"],
            {"JavaScript": 1, "Python": 1, "Rust": 1},
        )
        self.assertEqual(
            payload["languages"]["by_commit"],
            {"Rust": 42, "JavaScript": 25, "Python": 10},
        )
        self.assertEqual(payload["history"], history)

    def test_render_from_stats_handles_zero_and_extreme_counts(self):
        zero_payload = {
            "schema_version": 1,
            "username": "Rinlean",
            "generated_at": "2026-12-05T00:23:00Z",
            "totals": {"repos": 0, "commits": 0, "pulls": 0, "stars": 0},
            "repos": [],
            "languages": {"by_repo": {}, "by_commit": {}},
            "history": {
                "start_label": "Dec 2025",
                "end_label": "Dec 2026",
                "total": 0,
                "peak": 0,
                "weeks": [
                    {"week_start": "2025-12-07", "count": 0},
                    {"week_start": "2025-12-14", "count": 0},
                ],
            },
        }
        zero_svg = profile_stats.render_stats_svg(zero_payload)
        ElementTree.fromstring(zero_svg)
        self.assertIn("No data", zero_svg)

        extreme_payload = {
            "schema_version": 1,
            "username": "Rinlean",
            "generated_at": "2026-12-05T00:23:00Z",
            "totals": {"repos": 92, "commits": 122783, "pulls": 63692, "stars": 326787},
            "repos": [],
            "languages": {
                "by_repo": {"Rust": 40, "Python": 30, "TypeScript": 15, "Go": 5, "Shell": 2},
                "by_commit": {"Rust": 60000, "Python": 40000, "TypeScript": 15000, "Go": 5000, "Shell": 2783},
            },
            "history": {
                "start_label": "Dec 2025",
                "end_label": "Dec 2026",
                "total": 4500,
                "peak": 250,
                "weeks": [
                    {"week_start": "2025-12-07", "count": 120},
                    {"week_start": "2025-12-14", "count": 250},
                    {"week_start": "2025-12-21", "count": 80},
                ],
            },
        }
        extreme_svg = profile_stats.render_stats_svg(extreme_payload)
        ElementTree.fromstring(extreme_svg)
        self.assertIn("122,783", extreme_svg)
        self.assertIn("63,692", extreme_svg)
        self.assertIn("326,787", extreme_svg)

    def test_history_svg_from_weeks_preserves_peak_highlight(self):
        history_data = {
            "start_label": "Dec 2025",
            "end_label": "Dec 2026",
            "total": 60,
            "peak": 30,
            "weeks": [
                {"week_start": "2025-12-07", "count": 10},
                {"week_start": "2025-12-14", "count": 30},
                {"week_start": "2025-12-21", "count": 0},
                {"week_start": "2025-12-28", "count": 20},
            ],
        }
        svg = profile_stats.history_svg(history_data)
        root = ElementTree.fromstring(svg)
        rects = root.findall(".//rect")
        self.assertEqual(len(rects), 3)
        fills = [rect.attrib["fill"] for rect in rects]
        self.assertEqual(fills, ["#b2d6c6", "#eac98e", "#b2d6c6"])

        all_zero_svg = profile_stats.history_svg(
            {
                "start_label": "Dec 2025",
                "end_label": "Dec 2026",
                "total": 0,
                "peak": 0,
                "weeks": [
                    {"week_start": "2025-12-07", "count": 0},
                    {"week_start": "2025-12-14", "count": 0},
                ],
            }
        )
        all_zero_root = ElementTree.fromstring(all_zero_svg)
        self.assertEqual(all_zero_root.findall(".//rect"), [])

        empty_svg = profile_stats.history_svg(
            {
                "start_label": "",
                "end_label": "",
                "total": 0,
                "peak": 0,
                "weeks": [],
            }
        )
        empty_root = ElementTree.fromstring(empty_svg)
        self.assertEqual(empty_root.findall(".//rect"), [])

    def test_parse_args_modes(self):
        default_args = profile_stats.parse_args([])
        self.assertFalse(default_args.fetch_only)
        self.assertIsNone(default_args.stats_in)
        self.assertIsNone(default_args.stats_out)
        self.assertIsNone(default_args.snapshot_in)
        self.assertIsNone(default_args.out)

        fetch_args = profile_stats.parse_args(
            ["--fetch-only", "--stats-out", "assets/stats.json"]
        )
        self.assertTrue(fetch_args.fetch_only)
        self.assertEqual(fetch_args.stats_out, "assets/stats.json")

        render_args = profile_stats.parse_args(
            [
                "--stats-in",
                "assets/stats.json",
                "--snapshot-in",
                "tmp/snapshot.json",
                "--out",
                "assets/grimoire-meadow.svg",
            ]
        )
        self.assertFalse(render_args.fetch_only)
        self.assertEqual(render_args.stats_in, "assets/stats.json")
        self.assertEqual(render_args.snapshot_in, "tmp/snapshot.json")
        self.assertEqual(render_args.out, "assets/grimoire-meadow.svg")

    def test_repo_commit_count_handles_empty_and_blocked_repos(self):
        empty_err = HTTPError(
            "https://api.github.com/repos/Rinlean/empty/commits",
            409,
            "Conflict",
            {},
            io.BytesIO(b'{"message":"Git Repository is empty."}'),
        )
        with mock.patch.object(profile_stats, "github", side_effect=empty_err):
            self.assertEqual(profile_stats.repo_commit_count({"full_name": "Rinlean/empty"}), 0)

        blocked_err = HTTPError(
            "https://api.github.com/repos/Rinlean/blocked/commits",
            403,
            "Forbidden",
            {},
            io.BytesIO(b'{"message":"Repository access blocked"}'),
        )
        with mock.patch.object(profile_stats, "github", side_effect=blocked_err):
            self.assertEqual(profile_stats.repo_commit_count({"full_name": "Rinlean/blocked"}), 0)

        rate_limit_err = HTTPError(
            "https://api.github.com/repos/Rinlean/ok/commits",
            403,
            "Forbidden",
            {},
            io.BytesIO(b'{"message":"API rate limit exceeded"}'),
        )
        with mock.patch.object(profile_stats, "github", side_effect=rate_limit_err):
            with self.assertRaises(HTTPError):
                profile_stats.repo_commit_count({"full_name": "Rinlean/ok"})

    def test_main_stats_in_renders_svg_without_network(self):
        payload = {
            "schema_version": 1,
            "username": "Rinlean",
            "generated_at": "2026-12-05T00:23:00Z",
            "totals": {"repos": 3, "commits": 42, "pulls": 5, "stars": 2},
            "repos": [],
            "languages": {"by_repo": {"Python": 2, "Rust": 1}, "by_commit": {"Python": 30, "Rust": 12}},
            "history": {
                "start_label": "Dec 2025",
                "end_label": "Dec 2026",
                "total": 42,
                "peak": 12,
                "weeks": [
                    {"week_start": "2025-12-07", "count": 10},
                    {"week_start": "2025-12-14", "count": 12},
                ],
            },
        }
        with tempfile.TemporaryDirectory() as tmpdir:
            stats_path = Path(tmpdir) / "stats.json"
            out_path = Path(tmpdir) / "meadow.svg"
            stats_path.write_text(json.dumps(payload), encoding="utf-8")
            with mock.patch.object(profile_stats, "fetch_stats_payload", side_effect=AssertionError("unexpected network call")):
                profile_stats.main(["--stats-in", str(stats_path), "--out", str(out_path)])
            svg = out_path.read_text(encoding="utf-8")
            ElementTree.fromstring(svg)
            self.assertIn("42", svg)

    def test_search_count_retries_on_incomplete_results(self):
        responses = [
            ({"incomplete_results": True, "total_count": 0}, ""),
            ({"incomplete_results": True, "total_count": 0}, ""),
            ({"incomplete_results": False, "total_count": 401}, ""),
        ]
        with (
            mock.patch.object(profile_stats, "github", side_effect=responses) as gh_mock,
            mock.patch.object(profile_stats.time, "sleep") as sleep_mock,
        ):
            self.assertEqual(profile_stats.search_count("commits", "author:Rinlean is:public"), 401)
            self.assertEqual(gh_mock.call_count, 3)
            self.assertEqual(sleep_mock.call_count, 2)

        with (
            mock.patch.object(
                profile_stats,
                "github",
                return_value=({"incomplete_results": True, "total_count": 0}, ""),
            ),
            mock.patch.object(profile_stats.time, "sleep"),
        ):
            with self.assertRaises(ValueError):
                profile_stats.search_count("commits", "author:Rinlean is:public", retries=2)

    def test_stats_payload_changed_ignores_generated_at_and_profile_repo_pushed_at(self):
        base = {
            "schema_version": 1,
            "username": "Rinlean",
            "generated_at": "2026-12-27T05:58:42Z",
            "totals": {"repos": 2, "commits": 399, "pulls": 52, "stars": 3},
            "repos": [
                {
                    "name": "SeedScope",
                    "full_name": "Rinlean/SeedScope",
                    "stars": 1,
                    "commits": 20,
                    "fork": False,
                    "pushed_at": "2026-12-27T04:00:00Z",
                },
                {
                    "name": "Rinlean",
                    "full_name": "Rinlean/Rinlean",
                    "stars": 0,
                    "commits": 38,
                    "fork": False,
                    "pushed_at": "2026-12-27T01:37:52Z",
                },
            ],
            "languages": {"by_repo": {"Python": 2}, "by_commit": {"Python": 58}},
            "history": {"start_label": "Dec 2025", "end_label": "Dec 2026", "total": 100, "peak": 10, "weeks": []},
        }
        bot_only_bump = {
            **base,
            "generated_at": "2026-12-28T06:55:11Z",
            "repos": [
                {**base["repos"][1], "pushed_at": "2026-12-28T06:55:40Z"},
                base["repos"][0],
            ],
        }
        self.assertFalse(profile_stats.stats_payload_changed(base, bot_only_bump))

        real_change = {
            **bot_only_bump,
            "totals": {**base["totals"], "commits": 400},
        }
        self.assertTrue(profile_stats.stats_payload_changed(base, real_change))

        other_repo_push = {
            **base,
            "repos": [
                {**base["repos"][0], "pushed_at": "2026-12-28T07:00:00Z"},
                base["repos"][1],
            ],
        }
        self.assertTrue(profile_stats.stats_payload_changed(base, other_repo_push))

    def test_main_fetch_only_preserves_existing_file_on_noop_refresh(self):
        existing = {
            "schema_version": 1,
            "username": "Rinlean",
            "generated_at": "2026-12-27T05:58:42Z",
            "totals": {"repos": 1, "commits": 38, "pulls": 5, "stars": 0},
            "repos": [
                {
                    "name": "Rinlean",
                    "full_name": "Rinlean/Rinlean",
                    "stars": 0,
                    "commits": 38,
                    "fork": False,
                    "pushed_at": "2026-12-27T01:37:52Z",
                }
            ],
            "languages": {"by_repo": {"Python": 1}, "by_commit": {"Python": 38}},
            "history": {"start_label": "Dec 2025", "end_label": "Dec 2026", "total": 38, "peak": 5, "weeks": []},
        }
        fetched = {
            **existing,
            "generated_at": "2026-12-28T06:55:11Z",
            "repos": [{**existing["repos"][0], "pushed_at": "2026-12-28T06:55:40Z"}],
        }
        with tempfile.TemporaryDirectory() as tmpdir:
            stats_path = Path(tmpdir) / "stats.json"
            original_text = json.dumps(existing, indent=2) + "\n"
            stats_path.write_text(original_text, encoding="utf-8", newline="\n")
            with mock.patch.object(profile_stats, "fetch_stats_payload", return_value=fetched):
                profile_stats.main(["--fetch-only", "--stats-out", str(stats_path)])
            self.assertEqual(stats_path.read_text(encoding="utf-8"), original_text)

    def test_repo_bot_commit_count_derives_difference_from_total_minus_human(self):
        with mock.patch.object(
            profile_stats,
            "repo_commit_count",
            side_effect=[106, 43],
        ) as count_mock:
            bot_count = profile_stats.repo_bot_commit_count({"full_name": "Rinlean/Rinlean"})
            self.assertEqual(bot_count, 63)
            self.assertEqual(count_mock.call_count, 2)

        with mock.patch.object(profile_stats, "repo_commit_count", return_value=40):
            self.assertEqual(
                profile_stats.repo_bot_commit_count(
                    {"full_name": "Rinlean/Rinlean"}, human_commits=43
                ),
                0,
            )

    def test_build_stats_payload_records_bot_commits_without_inflating_totals_or_languages(self):
        raw_repos = [
            {
                "name": "Rinlean",
                "full_name": "Rinlean/Rinlean",
                "html_url": "https://github.com/Rinlean/Rinlean",
                "language": "JavaScript",
                "stargazers_count": 0,
                "fork": False,
                "pushed_at": "2026-12-31T06:48:05Z",
            },
            {
                "name": "SeedScope",
                "full_name": "Rinlean/SeedScope",
                "html_url": "https://github.com/Rinlean/SeedScope",
                "language": "Rust",
                "stargazers_count": 2,
                "fork": False,
                "pushed_at": "2026-12-28T12:42:03Z",
            },
        ]
        payload = profile_stats.build_stats_payload(
            username="Rinlean",
            raw_repos=raw_repos,
            repo_commits={"Rinlean/Rinlean": 43, "Rinlean/SeedScope": 156},
            indexed_commits=437,
            pulls=52,
            history={"start_label": "Dec 2025", "end_label": "Dec 2026", "total": 593, "peak": 143, "weeks": []},
            generated_at="2027-01-02T00:00:00Z",
            repo_bot_commits={"Rinlean/Rinlean": 63},
        )
        profile = next(r for r in payload["repos"] if r["name"] == "Rinlean")
        seedscope = next(r for r in payload["repos"] if r["name"] == "SeedScope")
        self.assertEqual(profile["commits"], 43)
        self.assertEqual(profile["bot_commits"], 63)
        self.assertNotIn("bot_commits", seedscope)
        self.assertEqual(payload["totals"]["commits"], 437)
        self.assertEqual(payload["languages"]["by_commit"], {"Rust": 156, "JavaScript": 43})

    def test_stats_payload_changed_ignores_same_tier_bot_bump_but_detects_tier_crossing(self):
        base = {
            "schema_version": 1,
            "username": "Rinlean",
            "generated_at": "2027-01-01T00:23:00Z",
            "totals": {"repos": 1, "commits": 43, "pulls": 5, "stars": 0},
            "repos": [
                {
                    "name": "Rinlean",
                    "full_name": "Rinlean/Rinlean",
                    "stars": 0,
                    "commits": 43,
                    "bot_commits": 63,
                    "fork": False,
                    "pushed_at": "2027-01-01T00:23:10Z",
                }
            ],
            "languages": {"by_repo": {"JavaScript": 1}, "by_commit": {"JavaScript": 43}},
            "history": {"start_label": "Dec 2025", "end_label": "Dec 2026", "total": 43, "peak": 5, "weeks": []},
        }
        same_tier = {
            **base,
            "generated_at": "2027-01-02T00:23:00Z",
            "repos": [{**base["repos"][0], "bot_commits": 64, "pushed_at": "2027-01-02T00:23:10Z"}],
        }
        self.assertFalse(profile_stats.stats_payload_changed(base, same_tier))

        tier_crossed = {
            **base,
            "generated_at": "2027-02-15T00:23:00Z",
            "repos": [{**base["repos"][0], "bot_commits": 107, "pushed_at": "2027-02-15T00:23:10Z"}],
        }
        self.assertTrue(profile_stats.stats_payload_changed(base, tier_crossed))


if __name__ == "__main__":
    unittest.main()
