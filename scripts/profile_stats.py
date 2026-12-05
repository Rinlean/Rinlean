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


def iso(u, v):
    # Meadow slab coordinates: u runs along the front edge, v along the back-left edge.
    return 59 + 395 * u + 254 * v, 189 + 75 * u - 96 * v


# The grimoire stack is the focal point. Flowers grow outward from it in three
# drifts, the trail leads to it, and the front-left stays open grass.
GRIMOIRE_SITES = ((.62, .42, .62, 12), (.73, .62, .46, 12))  # u, v, scale, books
TRAIL = ((.30, 0), (.06, .42), (.52, .02), (.66, .37))  # cubic Bezier in slab space
TRAIL_SLOTS = 12
RUIN_SITE = (.10, .63)
TREE_SITE = (.85, .86)
FLOWER_DRIFTS = (  # u, v, spread, spread, rank delay
    (.52, .66, .11, .08, 0),
    (.93, .47, .05, .10, .7),
    (.24, .80, .09, .06, .9),
)
BUTTERFLY_SITES = ((.42, .60, 22), (.95, .52, 26), (.30, .80, 18), (.06, .40, 22),
                   (.40, .36, 28), (.22, .58, 24), (.14, .88, 26))


def trail_points(steps=36):
    (a, b), (c, d), (e, f), (g, h) = TRAIL
    points = []
    for step in range(steps + 1):
        t = step / steps
        s = 1 - t
        u = s ** 3 * a + 3 * s * s * t * c + 3 * s * t * t * e + t ** 3 * g
        v = s ** 3 * b + 3 * s * s * t * d + 3 * s * t * t * f + t ** 3 * h
        points.append(iso(u, v))
    return points


def grimoire_stacks(repos):
    stacks, remaining = [], repos
    for u, v, scale, capacity in GRIMOIRE_SITES:
        if remaining > 0:
            stacks.append((u, v, scale, min(capacity, remaining)))
            remaining -= capacity
    return stacks


def occupied(u, v, stacks, trail):
    if any(su - .03 < u < su + .37 * scale + .02 and sv - .05 < v < sv + .19 * scale + .04
           for su, sv, scale, _ in stacks):
        return True
    if RUIN_SITE[0] - .03 < u < RUIN_SITE[0] + .13 and RUIN_SITE[1] - .05 < v < RUIN_SITE[1] + .05:
        return True
    x, y = iso(u, v)
    tree_x, tree_y = iso(*TREE_SITE)
    if (x - tree_x) ** 2 + (2 * (y - tree_y)) ** 2 < 30 ** 2:
        return True
    return any((x - px) ** 2 + (y - py) ** 2 < 12 ** 2 for px, py in trail)


def flower_field(commits, stacks, trail):
    # Candidates never depend on commits, so existing flowers stay put as new ones bloom.
    random = Random(72)
    candidates = []
    for cu, cv, su, sv, delay in FLOWER_DRIFTS:
        for _ in range(260):
            du, dv, size, pale = random.gauss(0, 1), random.gauss(0, 1), random.random(), random.random()
            u, v = cu + du * su, cv + dv * sv
            if .03 < u < .97 and .03 < v < .97 and not occupied(u, v, stacks, trail):
                candidates.append(((du * du + dv * dv) ** .5 + delay, u, v, size, pale))
    candidates.sort()
    blooms = min(commits, ceil(48 * log1p(commits / 65)))
    placed = []
    for _, u, v, size, pale in candidates:
        if len(placed) == blooms:
            break
        x, y = iso(u, v)
        if all((x - px) ** 2 + (y - py) ** 2 > 8 ** 2 for px, py, *_ in placed):
            placed.append((x, y, (.56 + .3 * size) * (.8 + .3 * (y - 93) / 171), pale < .22))
    return [
        (y, f'<use href="#moon-flower{"-pale" if pale else ""}" '
            f'transform="translate({x:.1f} {y:.1f}) scale({size:.2f})"/>')
        for x, y, size, pale in placed
    ]


def book_stack(u, v, scale, count):
    covers = ("#927da6", "#628782", "#99718a", "#6684a4", "#a18a6c")
    shifts = (0, 3, -1, 5, 2, -3, 4, 0, 2, -2, 3, 1)
    x, y = iso(u, v)
    books = []
    for height in range(count):
        color = covers[height % len(covers)]
        books.append(f'''<g transform="translate({x + shifts[height] * scale:.1f} {y - (7 + height * 8) * scale:.1f}) scale({scale})">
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
    return iso(u + .18 * scale, v + .1 * scale)[1], "\n".join(books)


def ruin():
    # A broken archway, low in contrast so it frames rather than competes.
    x, y = iso(*RUIN_SITE)
    wall = ("M0 0V-32A18 18 0 0 1 29.6-45.8L26.6-43.2 24.3-41A11 11 0 0 0 7-32V0Z"
            "M29 0V-22l2-3 2 3 1.5-4 1.5 2V0Z")
    return y + 4, f'''<g transform="matrix(1 .19 0 1 {x:.1f} {y:.1f})" stroke="#343a4f" stroke-width="1" stroke-linejoin="round">
 <path d="{wall}" fill="#6f768e" transform="translate(4 -2)"/>
 <path d="{wall}" fill="#959bb0"/>
 <path d="M8.5-37.5 2.4-41M12.5-41.5 9-47.6M18-43v-7M21.8-42.3l2.4-6.6M0-11h7M0-22h7M29-10h7" stroke="#6c7389" stroke-width=".9"/>
 <path d="M-1 0h9M28 0h9" stroke="#5f7a6c" stroke-width="2.6"/>
</g>
<path d="M{x + 44:.1f} {y + 9:.1f}l7-3 7 2-7 3Z" fill="#b0b5c6" stroke="#343a4f" stroke-width=".8" stroke-linejoin="round"/>
<path d="M{x + 44:.1f} {y + 9:.1f}l7 2v5l-7-2Zm7 2 7-3v5l-7 3Z" fill="#757c92" stroke="#343a4f" stroke-width=".8" stroke-linejoin="round"/>'''


def tree():
    x, y = iso(*TREE_SITE)
    return y, f'''<g transform="translate({x:.1f} {y:.1f}) scale(1.12)">
 <ellipse cx="5" cy="1" rx="19" ry="5.5" fill="#2c3d40" opacity=".45"/>
 <path d="M-2.2 1-1.4-19h2.8L2.2 1Z" fill="#574749"/>
 <circle cx="0" cy="-32" r="16" fill="#3b5557"/>
 <circle cx="-10" cy="-25" r="10" fill="#405c5a"/>
 <circle cx="10" cy="-26" r="10" fill="#4a6863"/>
 <circle cx="5" cy="-39" r="9" fill="#58776d"/>
 <circle cx="9" cy="-41" r="4.5" fill="#6d8c7c"/>
 <circle cx="-25" cy="3" r="6" fill="#3e5a57"/>
 <circle cx="-20" cy="1" r="4.5" fill="#557367"/>
</g>'''


def stepping_stones(pulls, trail):
    # Evenly spaced along the trail, filling from the grimoires back toward the meadow edge.
    stones = min(pulls, TRAIL_SLOTS, ceil(4 * log1p(pulls / 3)))
    lengths = [0]
    for (ax, ay), (bx, by) in zip(trail, trail[1:]):
        lengths.append(lengths[-1] + ((bx - ax) ** 2 + (by - ay) ** 2) ** .5)
    step = (lengths[-1] - 26) / (TRAIL_SLOTS - 1)
    marks = []
    for slot in range(stones):
        distance = lengths[-1] - 12 - slot * step
        index = next(i for i, length in enumerate(lengths) if length >= distance)
        (ax, ay), (bx, by) = trail[index - 1], trail[index]
        t = (distance - lengths[index - 1]) / (lengths[index] - lengths[index - 1])
        x, y = ax + (bx - ax) * t + (2 if slot % 2 else -2), ay + (by - ay) * t
        rx = 5.6 - .5 * (slot % 3)
        marks.append(f'<ellipse cx="{x:.1f}" cy="{y + 1.4:.1f}" rx="{rx:.1f}" ry="{rx * .46:.1f}" fill="#4f5b5c"/>'
                     f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{rx * .46:.1f}" fill="#cbc4ab"/>')
    return "\n".join(marks)


def butterflies(stars):
    shown = min(stars, len(BUTTERFLY_SITES), ceil(2 * log1p(stars)))
    return "\n".join(
        f'<use href="#butterfly" transform="translate({x:.1f} {y - lift:.1f}) '
        f'rotate({12 if index % 2 else -16}) scale(.85)"/>'
        for index, (x, y, lift) in enumerate(
            (*iso(u, v), lift) for u, v, lift in BUTTERFLY_SITES[:shown]
        )
    )


def stats_scene(repos, commits, pulls, stars):
    stacks = grimoire_stacks(repos)
    trail = trail_points()
    focus_x, focus_y = iso(GRIMOIRE_SITES[0][0] + .11, GRIMOIRE_SITES[0][1] + .06)
    ground = "\n".join([
        f'<ellipse cx="{focus_x:.1f}" cy="{focus_y - 4:.1f}" rx="165" ry="66" fill="url(#moon-pool)"/>',
        *(f'<ellipse cx="{iso(u + .18 * s, v + .1 * s)[0]:.1f}" cy="{iso(u + .18 * s, v + .1 * s)[1] + 3:.1f}" '
          f'rx="{90 * s:.1f}" ry="{26 * s:.1f}" fill="#2c3a40" opacity=".38"/>' for u, v, s, _ in stacks),
        '<polyline points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in trail) + '" fill="none" '
        'stroke="#c8b98e" stroke-opacity=".34" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>',
        stepping_stones(pulls, trail),
    ])
    props = [ruin(), tree(), *flower_field(commits, stacks, trail), *(book_stack(*stack) for stack in stacks)]
    scene = "\n".join(svg for _, svg in sorted(props, key=lambda prop: prop[0]))
    template = Path(__file__).with_name("stats-landscape.svg").read_text(encoding="utf-8")
    return Template(template).substitute(
        ground=ground,
        scene=scene + "\n" + butterflies(stars),
        repos=f"{repos:,}",
        commits=f"{commits:,}",
        pulls=f"{pulls:,}",
        stars=f"{stars:,}",
    )


def language_chart(title, counts, x, color):
    rows = [f'<text x="{x}" y="40" fill="#ede1c9" font-size="21" font-family="Georgia, serif">{title}</text>']
    ranked = sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:5]
    if not ranked:
        rows.append(f'<text x="{x}" y="74" fill="#acb5bd">No language data</text>')
    total = sum(counts.values())
    for index, (language, count) in enumerate(ranked):
        y = 75 + index * 36
        width = 296 * count / total
        rows.extend([
            f'<text x="{x}" y="{y}" fill="#dee3e8">{escape(language)}</text>',
            f'<text x="{x + 296}" y="{y}" text-anchor="end" fill="#c3cdd5">{count:,}</text>',
            f'<rect x="{x}" y="{y + 7}" width="296" height="4" rx="2" fill="#323d49"/>',
            f'<rect x="{x}" y="{y + 7}" width="{width:.2f}" height="4" rx="2" fill="{color}"/>',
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
    peak = max(weekly.values())
    blocks = []
    for week, count in sorted(weekly.items()):
        if count == 0:
            continue
        x = 30 + 632 * week / last_week
        height = 99 * count / peak
        color = "#eac98e" if count == peak else "#92b6b0"
        blocks.append(
            f'<g><title>Week of {first_sunday + timedelta(weeks=week)}: {count} contributions</title>'
            f'<rect x="{x:.1f}" y="{185 - height:.2f}" width="8" height="{height:.2f}" '
            f'rx="1.5" fill="{color}"/></g>'
        )
    start = first_day.strftime("%b %Y")
    end = max(dates.values()).strftime("%b %Y")
    total = sum(counts.values())
    print(f"Contributions from GitHub's public profile graph: {total}")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="700" height="225" viewBox="0 0 700 225" role="img" aria-labelledby="title">
  <title id="title">{total:,} contributions over the past year, peak {peak:,} in one week</title>
  <rect width="700" height="225" rx="12" fill="#1c2430"/>
  <g font-family="system-ui, sans-serif">
    <text x="28" y="39" fill="#ede1c9" font-size="23" font-family="Georgia, serif">Weekly contributions</text>
    <text x="28" y="65" fill="#c3cdd5" font-size="16">{total:,} in the past year</text>
    <text x="672" y="65" text-anchor="end" fill="#eac98e" font-size="16">Peak week · {peak:,}</text>
    <path d="M28 86H672 M28 135.5H672" stroke="#384451" stroke-dasharray="3 5"/>
    <path d="M28 185H672" stroke="#536270"/>
    {chr(10).join(blocks)}
    <text x="28" y="210" fill="#c3cdd5" font-size="15">{start}</text>
    <text x="672" y="210" text-anchor="end" fill="#c3cdd5" font-size="15">{end}</text>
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
    languages = f'''<svg xmlns="http://www.w3.org/2000/svg" width="700" height="254" viewBox="0 0 700 254" role="img" aria-labelledby="title">
  <title id="title">Rinlean's top GitHub languages by repository and by commit</title>
  <rect width="700" height="254" rx="12" fill="#1c2430"/>
  <path d="M350 26v202" stroke="#384451"/>
  <g font-family="system-ui, sans-serif" font-size="16">
    {language_chart("Repositories by language", repo_languages, 28, "#92b6b0")}
    {language_chart("Commits by language", commit_languages, 376, "#aca7d4")}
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
