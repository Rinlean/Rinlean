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


# The central grimoire stack anchors the meadow. As work accumulates, companion
# stacks form a terraced field archive, blue moon-flowers sweep across the entire
# slab in layered drifts, the path branches toward the ruined arch with warm
# lanterns, and butterflies and fireflies fill the moonlit air.
GRIMOIRE_SITES = (  # u, v, scale, max books, seed offset
    (.60, .42, .60, 14, 0),
    (.75, .61, .47, 14, 3),
    (.78, .24, .39, 12, 1),
    (.28, .73, .40, 12, 4),
    (.50, .75, .41, 12, 2),
    (.43, .44, .38, 12, 5),
)
TRAIL = ((.28, 0), (.06, .42), (.50, .03), (.63, .37))
RUIN_TRAIL = ((.25, .21), (.22, .33), (.19, .45), (.16, .57))
MAIN_SLOTS = 16
BRANCH_SLOTS = 9
LANTERN_SITES = (  # u, v, unlock pull-request threshold
    (.57, .32, 20),
    (.34, .17, 50),
    (.19, .08, 95),
    (.21, .56, 145),
    (.46, .26, 210),
    (.74, .75, 290),
)
RUIN_SITE = (.10, .63)
TREE_SITE = (.85, .86)
SAPLING_SITE = (.15, .91)
FLOWER_DRIFTS = (  # u, v, spread_u, spread_v, wave delay
    (.52, .62, .15, .12, 0.00),
    (.90, .42, .09, .13, 0.30),
    (.25, .79, .14, .10, 0.50),
    (.41, .45, .15, .13, 0.78),
    (.72, .86, .15, .10, 0.98),
    (.14, .42, .13, .15, 1.20),
    (.46, .14, .17, .10, 1.42),
    (.11, .14, .12, .11, 1.65),
    (.85, .14, .13, .11, 1.82),
    (.94, .72, .08, .14, 1.98),
)
BUTTERFLY_SITES = (  # u, v, lift, scale, rotate, pale
    (.42, .60, 22, .85, -16, False),
    (.94, .48, 25, .83, 12, False),
    (.30, .82, 20, .76, -12, True),
    (.07, .40, 23, .82, 15, False),
    (.39, .34, 27, .74, -18, True),
    (.21, .54, 24, .78, 10, False),
    (.13, .86, 26, .72, -14, False),
    (.67, .69, 34, .76, 16, True),
    (.52, .20, 20, .76, -10, False),
    (.89, .30, 22, .84, 14, False),
    (.16, .20, 23, .74, -20, True),
    (.58, .88, 30, .68, 12, False),
    (.79, .86, 38, .74, -14, True),
    (.34, .64, 31, .66, 18, False),
    (.94, .68, 26, .70, -12, False),
    (.46, .54, 34, .74, 11, True),
    (.05, .64, 29, .70, -16, False),
    (.64, .13, 18, .78, 15, False),
    (.27, .42, 26, .64, -11, True),
    (.86, .56, 32, .68, 14, False),
    (.06, .16, 19, .72, -15, False),
    (.48, .82, 26, .62, 17, True),
    (.73, .36, 40, .68, -13, False),
    (.35, .10, 21, .70, 12, True),
    (.92, .86, 32, .64, -18, False),
    (.22, .74, 36, .62, 14, True),
)


def bezier_points(curve, steps=36):
    (a, b), (c, d), (e, f), (g, h) = curve
    points = []
    for step in range(steps + 1):
        t = step / steps
        s = 1 - t
        u = s ** 3 * a + 3 * s * s * t * c + 3 * s * t * t * e + t ** 3 * g
        v = s ** 3 * b + 3 * s * s * t * d + 3 * s * t * t * f + t ** 3 * h
        points.append(iso(u, v))
    return points


def trail_points(steps=36):
    return bezier_points(TRAIL, steps)


def stone_count(pulls):
    return min(pulls, MAIN_SLOTS + BRANCH_SLOTS, ceil(6.2 * log1p(pulls / 5)))


def grimoire_stacks(repos):
    stacks, remaining = [], repos
    for u, v, scale, capacity, offset in GRIMOIRE_SITES:
        if remaining > 0:
            stacks.append((u, v, scale, min(capacity, remaining), offset))
            remaining -= capacity
    return stacks


def active_lanterns(pulls):
    return [(u, v) for u, v, threshold in LANTERN_SITES if pulls >= threshold]


def occupied(u, v, stacks, trails, lanterns, commits=0):
    if any(su - .022 < u < su + .37 * scale + .016 and sv - .038 < v < sv + .19 * scale + .030
           for su, sv, scale, *_ in stacks):
        return True
    if RUIN_SITE[0] - .025 < u < RUIN_SITE[0] + .125 and RUIN_SITE[1] - .045 < v < RUIN_SITE[1] + .045:
        return True
    x, y = iso(u, v)
    tree_x, tree_y = iso(*TREE_SITE)
    if (x - tree_x) ** 2 + (2 * (y - tree_y)) ** 2 < 22 ** 2:
        return True
    if commits >= 4500:
        sx, sy = iso(*SAPLING_SITE)
        if (x - sx) ** 2 + (2 * (y - sy)) ** 2 < 15 ** 2:
            return True
    if any((x - lx) ** 2 + (2 * (y - ly)) ** 2 < 8.5 ** 2 for lx, ly in (iso(lu, lv) for lu, lv in lanterns)):
        return True
    return any((x - px) ** 2 + (y - py) ** 2 < 9.2 ** 2 for trail in trails for px, py in trail)


def flower_field(commits, stacks, trails, lanterns=()):
    # Candidates never depend on commits (only their occupancy filter does), so
    # flowers bloom outward smoothly across the entire meadow as commits climb.
    random = Random(72)
    candidates = []
    for cu, cv, su, sv, delay in FLOWER_DRIFTS:
        for _ in range(380):
            du, dv = random.gauss(0, 1), random.gauss(0, 1)
            size, variant = random.random(), random.random()
            u, v = cu + du * su, cv + dv * sv
            if .02 < u < .98 and .02 < v < .98 and not occupied(u, v, stacks, trails, lanterns, commits):
                candidates.append(((du * du + dv * dv) ** .5 + delay, u, v, size, variant))
    # Uniform edge-to-edge meadow fill so high commit counts carpet the entire slab.
    for _ in range(1800):
        u = .02 + .96 * random.random()
        v = .02 + .96 * random.random()
        size, variant = random.random(), random.random()
        if not occupied(u, v, stacks, trails, lanterns, commits):
            candidates.append((2.0 + random.random() * 1.5, u, v, size, variant))
    candidates.sort()

    blooms = min(commits, round(14.5 * (commits ** .41))) if commits > 0 else 0
    placed = []
    # Elliptical spacing respects isometric foreshortening so drifts read as
    # genuinely lush wildflower beds without messy identical-origin overlaps.
    for _, u, v, size, variant in candidates:
        if len(placed) == blooms:
            break
        x, y = iso(u, v)
        idx = len(placed)
        rx_min, ry_min = (5.2, 3.1) if idx < 360 else (4.6, 2.75)
        if all(((x - px) / rx_min) ** 2 + ((y - py) / ry_min) ** 2 > 1 for px, py, *_ in placed):
            depth = .78 + .32 * (y - 93) / 171
            scale = (.54 + .32 * size) * depth
            cluster_chance = .08 if idx < 110 else (.22 if idx < 280 else .32)
            if variant < cluster_chance:
                href = "#moon-cluster"
                scale *= .92
            elif variant < cluster_chance + .22:
                href = "#moon-flower-pale"
            elif variant < cluster_chance + .38:
                href = "#moon-flower-deep"
            else:
                href = "#moon-flower"
            placed.append((x, y, scale, href))
    return [
        (y, f'<use href="{href}" transform="translate({x:.1f} {y:.1f}) scale({scale:.2f})"/>')
        for x, y, scale, href in placed
    ]


def grass_tufts(commits, stacks, trails, lanterns):
    count = min(160, 18 + round(11 * log1p(commits / 25))) if commits > 0 else 14
    random = Random(314)
    placed = []
    for _ in range(950):
        if len(placed) == count:
            break
        u = .025 + .95 * random.random()
        v = .025 + .95 * random.random()
        size = .65 + .45 * random.random()
        if occupied(u, v, stacks, trails, lanterns, commits):
            continue
        x, y = iso(u, v)
        if all(((x - px) / 12.5) ** 2 + ((y - py) / 6.8) ** 2 > 1 for px, py, _ in placed):
            depth = .8 + .28 * (y - 93) / 171
            placed.append((x, y, size * depth))
    return [
        (y - 1.5, f'<use href="#grass-tuft" transform="translate({x:.1f} {y:.1f}) scale({scale:.2f})"/>')
        for x, y, scale in placed
    ]


def book_stack(u, v, scale, count, offset=0):
    shifts = (0, 3, -1, 5, 2, -3, 4, 0, 2, -2, 3, 1, -2, 2)
    x, y = iso(u, v)
    books = []
    for height in range(count):
        book_id = (height + offset) % 6
        dx = shifts[(height + offset) % len(shifts)] * scale
        dy = (7 + height * 8) * scale
        books.append(
            f'<use href="#book-{book_id}" transform="translate({x + dx:.1f} {y - dy:.1f}) scale({scale:.2f})"/>'
        )
    return iso(u + .18 * scale, v + .10 * scale)[1], "\n".join(books)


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


def tree(site=TREE_SITE, scale=1.12):
    x, y = iso(*site)
    return y, f'''<g transform="translate({x:.1f} {y:.1f}) scale({scale:.2f})">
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


def shrub(u, v, scale=1.0):
    x, y = iso(u, v)
    return y, f'''<g transform="translate({x:.1f} {y:.1f}) scale({scale:.2f})">
 <ellipse cx="1" cy="1.2" rx="11" ry="3.2" fill="#2b3c40" opacity=".38"/>
 <circle cx="-4" cy="-2" r="6.2" fill="#3b5656"/>
 <circle cx="4.5" cy="-1.5" r="5.4" fill="#45635d"/>
 <circle cx=".5" cy="-5.2" r="5.6" fill="#527266"/>
 <circle cx="2.5" cy="-6.2" r="2.6" fill="#688877"/>
</g>'''


def woodland_rim(commits):
    # Gentle shrubs and a back-left sapling mature along the outer rim as commits climb.
    props = [tree()]
    rim_shrubs = (
        (.05, .74, .82, 200),
        (.93, .76, .95, 700),
        (.36, .94, .88, 1600),
        (.68, .94, .92, 3000),
        (.04, .30, .76, 5500),
        (.95, .60, .82, 8500),
    )
    for u, v, scale, threshold in rim_shrubs:
        if commits >= threshold:
            props.append(shrub(u, v, scale))
    if commits >= 4500:
        props.append(tree(SAPLING_SITE, scale=.78))
    return props


def path_stones(trail, count, total_slots, reverse=True):
    if count <= 0:
        return ""
    lengths = [0]
    for (ax, ay), (bx, by) in zip(trail, trail[1:]):
        lengths.append(lengths[-1] + ((bx - ax) ** 2 + (by - ay) ** 2) ** .5)
    start_pad = 10 if reverse else 14
    end_pad = 10
    usable = max(12, lengths[-1] - start_pad - end_pad)
    step = usable / max(1, total_slots - 1)
    marks = []
    for slot in range(count):
        distance = (lengths[-1] - start_pad - slot * step) if reverse else (start_pad + slot * step)
        distance = max(0, min(lengths[-1], distance))
        index = next((i for i, length in enumerate(lengths) if length >= distance), len(lengths) - 1)
        index = max(1, index)
        (ax, ay), (bx, by) = trail[index - 1], trail[index]
        span = max(1e-6, lengths[index] - lengths[index - 1])
        t = (distance - lengths[index - 1]) / span
        x = ax + (bx - ax) * t + (1.8 if slot % 2 else -1.8)
        y = ay + (by - ay) * t
        rx = (5.2 if reverse else 4.3) - .45 * (slot % 3)
        marks.append(f'<ellipse cx="{x:.1f}" cy="{y + 1.3:.1f}" rx="{rx:.1f}" ry="{rx * .46:.1f}" fill="#4f5b5c"/>'
                     f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{rx * .46:.1f}" fill="#cbc4ab"/>')
    return "\n".join(marks)


def stepping_stones(pulls, main_trail, branch_trail):
    total = stone_count(pulls)
    main_count = min(total, MAIN_SLOTS)
    branch_count = max(0, total - MAIN_SLOTS)
    parts = [path_stones(main_trail, main_count, MAIN_SLOTS, reverse=True)]
    if branch_count > 0:
        parts.append(path_stones(branch_trail, branch_count, BRANCH_SLOTS, reverse=False))
    return "\n".join(p for p in parts if p)


def lanterns_props(lanterns):
    props = []
    for u, v in lanterns:
        x, y = iso(u, v)
        props.append((y + 1, f'<use href="#lantern" transform="translate({x:.1f} {y:.1f})"/>'))
    return props


def lantern_ground_pools(lanterns):
    return [
        f'<ellipse cx="{iso(u, v)[0] + 4:.1f}" cy="{iso(u, v)[1] + 1:.1f}" rx="26" ry="11" fill="url(#lantern-pool)"/>'
        for u, v in lanterns
    ]


def butterflies(stars):
    shown = min(stars, len(BUTTERFLY_SITES), ceil(4.6 * log1p(stars / 2))) if stars > 0 else 0
    return "\n".join(
        f'<use href="#butterfly{"-pale" if pale else ""}" '
        f'transform="translate({x:.1f} {y - lift:.1f}) rotate({angle}) scale({scale:.2f})"/>'
        for x, y, lift, scale, angle, pale in (
            (*iso(u, v), lift, scale, angle, pale)
            for u, v, lift, scale, angle, pale in BUTTERFLY_SITES[:shown]
        )
    )


def fireflies(stars):
    if stars <= 0:
        return ""
    count = min(48, stars if stars < 4 else ceil(8.5 * log1p(stars / 3)))
    random = Random(907)
    marks = []
    for _ in range(count):
        u = .04 + .92 * random.random()
        v = .04 + .92 * random.random()
        lift = 7 + 34 * random.random()
        scale = .55 + .55 * random.random()
        opacity = .55 + .40 * random.random()
        x, y = iso(u, v)
        marks.append(
            f'<use href="#firefly" transform="translate({x:.1f} {y - lift:.1f}) scale({scale:.2f})" '
            f'opacity="{opacity:.2f}"/>'
        )
    return "\n".join(marks)


def sky_stars(stars):
    count = min(58, 14 + ceil(8 * log1p(stars / 4)))
    random = Random(211)
    marks = []
    attempts = 0
    while len(marks) < count and attempts < 400:
        attempts += 1
        x = 24 + 712 * random.random()
        y = 14 + 130 * random.random()
        # Keep title block and crescent moon halo uncluttered.
        if x < 285 and y < 78:
            continue
        if (x - 676) ** 2 + (y - 58) ** 2 < 46 ** 2:
            continue
        # Keep stars above the meadow skyline.
        if y > 105 and 180 < x < 620:
            continue
        r = .65 + .75 * random.random()
        opacity = .25 + .55 * random.random()
        if len(marks) > 16 and len(marks) % 9 == 0:
            s = r * 2.4
            marks.append(
                f'<path d="M{x:.1f} {y - s:.1f}V{y + s:.1f}M{x - s:.1f} {y:.1f}H{x + s:.1f}" '
                f'stroke="#f4e6c2" stroke-width=".7" stroke-linecap="round" opacity="{opacity:.2f}"/>'
            )
        else:
            fill = "#f6e7c5" if random.random() < .35 else "#cfdcf4"
            marks.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.2f}" fill="{fill}" opacity="{opacity:.2f}"/>')
    return "\n".join(marks)


def flower_mist_layers(commits):
    if commits < 400:
        return []
    strength = min(1.0, log1p((commits - 300) / 800) / 2.1)
    centers = ((.50, .62, 140, 56), (.18, .45, 120, 48), (.48, .20, 130, 48), (.84, .44, 110, 44))
    return [
        f'<ellipse cx="{iso(u, v)[0]:.1f}" cy="{iso(u, v)[1]:.1f}" rx="{rx}" ry="{ry}" '
        f'fill="url(#flower-mist)" opacity="{strength:.2f}"/>'
        for u, v, rx, ry in centers
    ]


def stats_scene(repos, commits, pulls, stars, history, languages):
    stacks = grimoire_stacks(repos)
    main_trail = trail_points()
    branch_trail = bezier_points(RUIN_TRAIL, steps=20)
    branch_stones = max(0, stone_count(pulls) - MAIN_SLOTS)
    show_branch = branch_stones > 0
    active_trails = [main_trail, branch_trail] if show_branch else [main_trail]
    lanterns = active_lanterns(pulls)

    focus_x, focus_y = iso(GRIMOIRE_SITES[0][0] + .11, GRIMOIRE_SITES[0][1] + .06)
    ground_parts = [
        f'<ellipse cx="{focus_x:.1f}" cy="{focus_y - 4:.1f}" rx="165" ry="66" fill="url(#moon-pool)"/>',
        *flower_mist_layers(commits),
        *(f'<ellipse cx="{iso(u + .18 * s, v + .1 * s)[0]:.1f}" cy="{iso(u + .18 * s, v + .1 * s)[1] + 3:.1f}" '
          f'rx="{90 * s:.1f}" ry="{26 * s:.1f}" fill="#2c3a40" opacity=".36"/>' for u, v, s, *_ in stacks),
        '<polyline points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in main_trail) + '" fill="none" '
        'stroke="#c8b98e" stroke-opacity=".34" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>',
    ]
    if show_branch:
        branch_opacity = .22 if branch_stones < 5 else .30
        ground_parts.append(
            '<polyline points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in branch_trail) + '" fill="none" '
            f'stroke="#c8b98e" stroke-opacity="{branch_opacity:.2f}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'
        )
    ground_parts.extend(lantern_ground_pools(lanterns))
    ground_parts.append(stepping_stones(pulls, main_trail, branch_trail))
    ground = "\n".join(ground_parts)

    props = [
        ruin(),
        *woodland_rim(commits),
        *grass_tufts(commits, stacks, active_trails, lanterns),
        *flower_field(commits, stacks, active_trails, lanterns),
        *(book_stack(*stack) for stack in stacks),
        *lanterns_props(lanterns),
    ]
    scene_parts = [
        "\n".join(svg for _, svg in sorted(props, key=lambda prop: prop[0])),
        fireflies(stars),
        butterflies(stars),
    ]
    scene = "\n".join(part for part in scene_parts if part)

    template = Path(__file__).with_name("stats-landscape.svg").read_text(encoding="utf-8")
    return Template(template).substitute(
        sky=sky_stars(stars),
        ground=ground,
        history=history,
        languages=languages,
        scene=scene,
        repos=f"{repos:,}",
        commits=f"{commits:,}",
        pulls=f"{pulls:,}",
        stars=f"{stars:,}",
    )


def language_strip(label, counts, y):
    ranked = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
    if len(ranked) > 4:
        ranked = ranked[:3] + [("Other", sum(n for _, n in ranked[3:]))]
    total = sum(counts.values())
    colors = ("#8fbcb5", "#99a9d2", "#bf9ea9", "#727f9b")
    x = 38
    segments = []
    for (name, count), color in zip(ranked, colors):
        width = 385 * count / total
        segments.append(f'<rect x="{x:.2f}" y="{y}" width="{width:.2f}" height="4" fill="{color}"/>')
        x += width
    legend = " · ".join(f"{escape(name)} {count:,}" for name, count in ranked) or "No data"
    return (f'<g><title>{label} grouped by primary repository language</title>{"".join(segments)}'
            f'<text x="38" y="{y + 17}" fill="#bbc6d2" font-size="12">{label} · {legend}</text></g>')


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
    return f'''<g transform="translate(438 386)">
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
    asset = Path(__file__).resolve().parents[1] / "assets" / "grimoire-meadow.svg"
    asset.write_text(meadow, encoding="utf-8", newline="\n")
    print(", ".join(f"{label}: {count}" for label, count in metrics))


if __name__ == "__main__":
    main()
