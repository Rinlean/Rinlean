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


STACK_SITES = ((340, 210, .68), (233, 189, .56), (486, 190, .56))


def flower_field(commits, stacks):
    random = Random(72)
    sites = []
    for row in range(17):
        for column in range(22):
            u = (column + random.uniform(.22, .78)) / 22
            v = (row + random.uniform(.22, .78)) / 17
            x, y = 59 + 395 * u + 254 * v, 189 + 75 * u - 96 * v
            size = random.uniform(.60, .98)
            if any(
                stack_x - 12 < x < stack_x + 148 * scale + 16
                and base - (height - 1) * 8 * scale - 21 * scale - 10 < y < base + 26 * scale + 11
                for stack_x, base, scale, height in stacks
            ):
                continue
            sites.append((x, y, size))
    random.shuffle(sites)
    blooms = min(commits, ceil(67 * log1p(commits / 65)), len(sites))
    return "\n".join(
        f'<use href="#moon-flower" transform="translate({x:.1f} {y:.1f}) scale({size:.2f})"/>'
        for x, y, size in sorted(sites[:blooms], key=lambda site: site[1])
    )


def book_stacks(stacks):
    covers = ("#927da6", "#628782", "#99718a", "#6684a4", "#a18a6c")
    shifts = (0, 3, -1, 5, 2, -3, 4, 0, 2)
    books = []
    for x, base, scale, count in sorted(stacks, key=lambda stack: stack[1]):
        for height in range(count):
            y = base - height * 8 * scale
            color = covers[height % len(covers)]
            books.append(f'''<g transform="translate({x + shifts[height]} {y}) scale({scale})">
 <path d="m0 0 100 18 46-22v7l-46 22L0 7Z" fill="#3d344b"/>
 <path d="m100 19 45-21v4l-45 22Z" fill="#e2cda6"/>
 <path d="m104 21 37-17" stroke="#aa907e" stroke-width=".7"/>
 <path d="M1 1l98 17v6L1 7q-3-3 0-6Z" fill="{color}"/>
 <path d="m10 3v4m4-3v4m70 8v4m4-3v4" stroke="#e5c38e" stroke-width="1.1"/>
 <path d="m1 1 46-22 99 17-46 22Z" fill="{color}" stroke="#39334d" stroke-width="1" stroke-linejoin="round"/>
 <path d="m14 0 34-16 83 14-33 16Z" fill="none" stroke="#efd2a1" stroke-opacity=".75" stroke-width=".9"/>
 <path d="m62-4 11-6 14 7-11 6Z" fill="none" stroke="#f3dda9" stroke-width="1.15"/>
 <path d="m71-4 3-1 4 2-3 2Z" fill="#f3dda9"/>
</g>''')
    return "\n".join(books)


def butterflies(stars):
    sites = [(551, 139), (146, 160), (592, 195), (390, 115), (666, 150), (253, 147),
             (517, 181), (199, 204), (473, 124), (348, 232), (98, 181), (620, 158)]
    return "\n".join(
        f'<g transform="translate({x} {y}) rotate({10 if index % 2 else -17})" fill="#efc67b">'
        '<path d="M0 1C-4-11-14-11-10-3q2 5 9 5c-10 0-7 9-2 5l3-4Q4 10 8 6Q10 2 1 2c8 0 12-7 8-9Q6-10 0 1Z"/>'
        '<path d="M0 4V-3m0 1-2-4m2 4 2-4" stroke="#a87551" stroke-width=".8" fill="none"/>'
        '<path d="m-15 5 1 3-1 3-1-3Zm27-15 1 2-1 2-1-2Z" fill="#ffe6a5"/>'
        '</g>'
        for index, (x, y) in enumerate(sites[:stars])
    )


def stats_scene(repos, commits, pulls, stars):
    stacks = [
        (x, base, scale, min(9, repos - index * 9))
        for index, (x, base, scale) in enumerate(STACK_SITES)
        if repos > index * 9
    ]
    clearings = "\n".join(
        f'<ellipse cx="{x + 73 * scale:.1f}" cy="{base + 9 * scale:.1f}" '
        f'rx="{85 * scale:.1f}" ry="{25 * scale:.1f}" fill="#67796e" opacity=".75"/>'
        for x, base, scale, _ in stacks
    )
    template = Path(__file__).with_name("stats-landscape.svg").read_text(encoding="utf-8")
    return Template(template).substitute(
        clearings=clearings,
        flowers=flower_field(commits, stacks),
        books=book_stacks(stacks),
        butterflies=butterflies(stars),
        repos=f"{repos:,}",
        commits=f"{commits:,}",
        pulls=f"{pulls:,}",
        stars=f"{stars:,}",
    )


def language_chart(title, counts, x, color):
    rows = [f'<text x="{x}" y="203" fill="#7aa2f7" font-size="18">{title}</text>']
    ranked = sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:5]
    if not ranked:
        rows.append(f'<text x="{x}" y="238" fill="#a9b1d6">No language data</text>')
        return "\n    ".join(rows)
    max_count = ranked[0][1]
    for index, (language, count) in enumerate(ranked):
        y = 236 + index * 40
        width = 288 * count / max_count
        end = x + width
        rows.extend([
            f'<text x="{x}" y="{y}" fill="#c0caf5">{escape(language)}</text>',
            f'<text x="{x + 294}" y="{y}" text-anchor="end" fill="#c0caf5">{count:,}</text>',
            f'<path d="M{x} {y + 15}h288l6-5h-288Z" fill="#3b405b"/>',
            f'<path d="M{x} {y + 12}h{width:.1f}v5H{x}Z" fill="{color}"/>',
            f'<path d="M{x} {y + 12}h{width:.1f}l6-5h-{width:.1f}Z" fill="{color}" stroke="#ddd7f2" stroke-opacity=".35"/>',
            f'<path d="M{end:.1f} {y + 12}l6-5v5l-6 5Z" fill="#565482"/>',
        ])
    return "\n    ".join(rows)


def contribution_card():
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
    peak = max(weekly.values()) or 1
    blocks = []
    for week, count in sorted(weekly.items()):
        if count == 0:
            continue
        x = 30 + 624 * week / last_week
        y = 228 - 104 * count / peak
        blocks.append(
            f'<g><title>{first_sunday + timedelta(weeks=week)}: {count} contributions</title>'
            f'<path d="M{x:.1f} {y:.1f}h7V228h-7Z" fill="#9075c8"/>'
            f'<path d="M{x:.1f} {y:.1f}l4-4h7l-4 4Z" fill="#dbcef7"/>'
            f'<path d="M{x + 7:.1f} {y:.1f}l4-4v{228 - y:.1f}l-4 4Z" fill="#57496f"/></g>'
        )
    start = first_day.strftime("%b %Y")
    end = max(dates.values()).strftime("%b %Y")
    total = sum(counts.values())
    print(f"Contributions from GitHub's public profile graph: {total}")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="700" height="273" viewBox="0 0 700 273" role="img" aria-labelledby="title">
  <title id="title">{total:,} GitHub contributions over the past year, grouped by week</title>
  <rect width="700" height="273" rx="12" fill="#1a1b26"/>
  <g font-family="system-ui, sans-serif">
    <text x="28" y="39" fill="#7aa2f7" font-size="22" font-weight="600">Contribution history</text>
    <text x="28" y="70" fill="#c0caf5" font-size="17">{total:,} contributions in the past year</text>
    <text x="672" y="100" text-anchor="end" fill="#a9b1d6" font-size="13">Peak week: {max(weekly.values()):,}</text>
    <path d="M28 124H672 M28 176H672 M28 228H672" stroke="#30344c"/>
    <path d="M28 228h634l10-9H38Z" fill="#435762"/>
    <path d="M28 228h634v7H28Z" fill="#303b53"/>
    <path d="M662 228l10-9v7l-10 9Z" fill="#242c40"/>
    {chr(10).join(blocks)}
    <text x="28" y="252" fill="#a9b1d6" font-size="13">{start}</text>
    <text x="350" y="252" text-anchor="middle" fill="#a9b1d6" font-size="13">Weekly contributions</text>
    <text x="672" y="252" text-anchor="end" fill="#a9b1d6" font-size="13">{end}</text>
  </g>
</svg>
'''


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
    scene = stats_scene(
        repos=totals["Public repositories"],
        commits=totals["Indexed public commits"],
        pulls=totals["Public pull requests"],
        stars=totals["Stars on public repos"],
    )
    meadow = f'''<svg xmlns="http://www.w3.org/2000/svg" width="700" height="350" viewBox="0 0 700 350" role="img" aria-labelledby="title">
  <title id="title">Rinlean's public GitHub stats in a blue flower meadow</title>
  <rect width="700" height="350" rx="12" fill="#1a1b26"/>
  {scene}
</svg>
'''
    languages = f'''<svg xmlns="http://www.w3.org/2000/svg" width="700" height="267" viewBox="0 0 700 267" role="img" aria-labelledby="title">
  <title id="title">Rinlean's top GitHub languages by repository and by commit</title>
  <rect width="700" height="267" rx="12" fill="#1a1b26"/>
  <g transform="translate(0 -171)" font-family="system-ui, sans-serif" font-size="16">
    {language_chart("Top languages by repo", repo_languages, 28, "#7aa2f7")}
    {language_chart("Top languages by commit", commit_languages, 362, "#bb9af7")}
  </g>
</svg>
'''
    cards = {
        "github-meadow-diorama.svg": meadow,
        "github-languages.svg": languages,
        "github-contributions.svg": contribution_card(),
    }
    assets = Path(__file__).resolve().parents[1] / "assets"
    for name, card in cards.items():
        ElementTree.fromstring(card)
        (assets / name).write_text(card, encoding="utf-8", newline="\n")
    print(", ".join(f"{label}: {count}" for label, count in metrics))


if __name__ == "__main__":
    main()
