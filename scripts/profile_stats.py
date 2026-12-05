import json
import os
import re
from collections import Counter
from datetime import date, timedelta
from html import escape
from math import ceil, log1p
from pathlib import Path
from random import Random
from string import Template
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from xml.etree import ElementTree


def github(path, **params):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "Rinlean-profile-stats"}
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = Request(f"https://api.github.com/{path}?{urlencode(params)}", headers=headers)
    with urlopen(request, timeout=30) as response:
        return json.load(response), response.headers.get("Link", "")


def search_count(kind, query):
    result, _ = github(f"search/{kind}", q=query, per_page=1)
    if result["incomplete_results"]:
        raise ValueError(f"GitHub returned incomplete {kind} search results")
    return result["total_count"]


def repo_commit_count(repo):
    # With one commit per page, the last page number is the total.
    commits, links = github(f"repos/{repo['full_name']}/commits", author="Rinlean", per_page=1)
    last_page = re.search(r'[?&]page=(\d+)[^>]*>; rel="last"', links)
    if last_page:
        return int(last_page.group(1))
    if 'rel="next"' in links:
        raise ValueError(f"Missing final commits page for {repo['full_name']}")
    return len(commits)


def stats_scene(repos, commits, pulls, stars, history, languages):
    # Place matching pairs of standing stones along the two far edges.
    props = []
    for i in range(min(repos, 16)):
        t = (i // 2 + 1) / 9
        x = 410 + (1 if i % 2 else -1) * 322 * t
        y = 104 + 89 * t
        props.append((y, f'<use href="#standing-stone" x="{x:.1f}" y="{y:.1f}"/>'))

    # Keep two crescents of flowers around the central ring and leave the path open.
    rng = Random(72)
    blooms = min(commits, ceil(26 * log1p(commits / 28)), 100)
    for i in range(blooms):
        side = 1 if i % 2 else -1
        t = rng.uniform(-1, 1)
        x = 410 + side * ((1 - t*t) * 72 + rng.uniform(62, 104))
        y = 196 + 48*t + rng.uniform(-6, 6)
        size = .65 + (y - 139) / 170
        props.append((y, f'<use href="#bluebell" transform="translate({x:.1f} {y:.1f}) scale({size:.2f})"/>'))

    steps = min(9, ceil(2.5 * log1p(pulls)))
    for i in range(steps):
        y = 220 + 7.6*i
        x = 410 - 5*i + 1.1*i*i
        props.append((y, f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="6" ry="2.3" fill="#849993"/>'))
    props.append((212, '<use href="#waystone"/>'))
    scene = "".join(shape for _, shape in sorted(props))
    star_sites = [(330, 89), (494, 85), (219, 128), (608, 120), (410, 59), (167, 147), (649, 153)]
    sky = "".join(f'<use href="#starlight" x="{x}" y="{y}"/>' for x,y in star_sites[:stars])
    template = Path(__file__).with_name("stats-landscape.svg").read_text(encoding="utf8")
    return Template(template).substitute(scene=scene, sky=sky, history=history, languages=languages,
        repos=f"{repos:,}", commits=f"{commits:,}", pulls=f"{pulls:,}", stars=f"{stars:,}")


def language_strip(label, counts, y):
    ranked = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
    if len(ranked) > 4:
        ranked = ranked[:3] + [("Other", sum(n for _, n in ranked[3:]))]
    total = sum(counts.values())
    colors = ("#8fbcb5", "#99a9d2", "#bf9ea9", "#727f9b")
    x = 30
    segments = []
    for (name, count), color in zip(ranked, colors):
        width = 385 * count / total
        segments.append(f'<rect x="{x:.2f}" y="{y}" width="{width:.2f}" height="4" fill="{color}"/>')
        x += width
    legend = " · ".join(f"{escape(name)} {count:,}" for name,count in ranked) or "No data"
    return (f'<g><title>{label} grouped by primary repository language</title>{"".join(segments)}'
            f'<text x="30" y="{y + 17}" fill="#bbc6d2" font-size="12">{label} · {legend}</text></g>')


def contribution_history():
    request = Request(
        "https://github.com/users/Rinlean/contributions",
        headers={"User-Agent": "Rinlean-profile-stats"},
    )
    with urlopen(request, timeout=30) as response:
        calendar = response.read().decode("utf-8")

    dates = dict(
        (cell, date.fromisoformat(day))
        for day, cell in re.findall(
            r'data-date="(\d{4}-\d{2}-\d{2})"\s+id="(contribution-day-component-[^"]+)"',
            calendar,
        )
    )
    counts = {
        cell: int(count.replace(",", "")) if count != "No" else 0
        for cell, count in re.findall(
            r'for="(contribution-day-component-[^"]+)"[^>]*>\s*(No|[\d,]+) contributions?\b',
            calendar,
        )
    }
    if not 350 <= len(dates) <= 371 or dates.keys() != counts.keys():
        raise ValueError("Could not read a full year of daily counts from GitHub's contribution graph")

    weekly = Counter()
    first_day = min(dates.values())
    first_sunday = first_day - timedelta(days=(first_day.weekday() + 1) % 7)
    for cell, day in dates.items():
        weekly[(day - first_sunday).days // 7] += counts[cell]
    last_week = max(weekly)
    peak = max(weekly.values())
    blocks = []
    for week, count in sorted(weekly.items()):
        if count == 0:
            continue
        x = 2 + 278 * week / last_week
        height = 34 * count / peak
        color = "#eac98e" if count == peak else "#b2d6c6"
        blocks.append(
            f'<g><title>Week of {first_sunday + timedelta(weeks=week)}: {count} contributions</title>'
            f'<rect x="{x:.1f}" y="{37 - height:.2f}" width="3.5" height="{height:.2f}" '
            f'rx="1" fill="{color}"/></g>'
        )
    start = first_day.strftime("%b %Y")
    end = max(dates.values()).strftime("%b %Y")
    total = sum(counts.values())
    print(f"Contributions from GitHub's public profile graph: {total}")
    return f'''<g transform="translate(506 386)">
      <title>{start} to {end}: {total:,} contributions, grouped by week</title>
      <path d="M0 38H285" stroke="#465361"/>
      {chr(10).join(blocks)}
      <text x="285" y="56" text-anchor="end" fill="#bbc6d2" font-size="12">Past year · {total:,} total · Peak {peak:,}/wk</text>
    </g>'''


def main():
    repos = []
    page = 1
    while True:
        batch, links = github("users/Rinlean/repos", per_page=100, page=page)
        repos.extend(batch)
        if 'rel="next"' not in links:
            break
        page += 1

    repo_languages = Counter()
    commit_languages = Counter()
    for repo in repos:
        language = repo["language"]
        if language:
            repo_languages[language] += 1
            count = repo_commit_count(repo)
            if count:
                commit_languages[language] += count
    metrics = [
        ("Public repositories", len(repos)),
        ("Stars on public repos", sum(repo["stargazers_count"] for repo in repos)),
        ("Indexed public commits", search_count("commits", "author:Rinlean is:public")),
        ("Public pull requests", search_count("issues", "author:Rinlean is:pr is:public")),
    ]
    totals = dict(metrics)
    languages = language_strip("Repos", repo_languages, 390)
    languages += language_strip("Commits", commit_languages, 424)
    meadow = stats_scene(
        history=contribution_history(),
        languages=languages,
        repos=totals["Public repositories"],
        commits=totals["Indexed public commits"],
        pulls=totals["Public pull requests"],
        stars=totals["Stars on public repos"],
    )
    ElementTree.fromstring(meadow)
    asset = Path(__file__).resolve().parents[1] / "assets" / "waystone-meadow.svg"
    asset.write_text(meadow, encoding="utf-8", newline="\n")
    print(", ".join(f"{label}: {count}" for label, count in metrics))


if __name__ == "__main__":
    main()
