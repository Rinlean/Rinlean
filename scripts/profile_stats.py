import argparse
import json
import os
import re
import time
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from html import escape
from math import ceil, isfinite, log1p
from pathlib import Path
from random import Random
from string import Template
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from xml.etree import ElementTree


RETRYABLE_HTTP_STATUSES = {500, 502, 503, 504}


def _urlopen_with_retry(request, timeout=30, retries=3, base_delay=2.0):
    for attempt in range(retries):
        try:
            return urlopen(request, timeout=timeout)
        except HTTPError as exc:
            if exc.code not in RETRYABLE_HTTP_STATUSES or attempt == retries - 1:
                raise
        except URLError:
            if attempt == retries - 1:
                raise
        time.sleep(base_delay * (2**attempt))


def github(path, **params):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "Rinlean-profile-stats"}
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = Request(f"https://api.github.com/{path}?{urlencode(params)}", headers=headers)
    with _urlopen_with_retry(request, timeout=30) as response:
        return json.load(response), response.headers.get("Link", "")


def search_count(kind, query, retries=4, base_delay=2.0):
    for attempt in range(retries):
        result, _ = github(f"search/{kind}", q=query, per_page=1)
        if not result.get("incomplete_results"):
            return result["total_count"]
        if attempt < retries - 1:
            time.sleep(base_delay * (2**attempt))
    raise ValueError(f"GitHub returned incomplete {kind} search results after {retries} attempts")


def repo_commit_count(repo, username="Rinlean"):
    # With one commit per page, the last page number is the total.
    params = {"per_page": 1}
    if username:
        params["author"] = username
    try:
        commits, links = github(f"repos/{repo['full_name']}/commits", **params)
    except HTTPError as exc:
        if exc.code == 409:
            return 0
        if exc.code == 403:
            body = exc.read().decode("utf-8", errors="ignore")
            if "Repository access blocked" in body:
                return 0
        raise
    last_page = re.search(r'[?&]page=(\d+)[^>]*>; rel="last"', links)
    if last_page:
        return int(last_page.group(1))
    if 'rel="next"' in links:
        raise ValueError(f"Missing final commits page for {repo['full_name']}")
    return len(commits)


def repo_bot_commit_count(repo, username="Rinlean", human_commits=None):
    # GitHub's commits API `author=` filter does not match `github-actions[bot]`,
    # so automated daily journal commits are derived from total minus human commits.
    total = repo_commit_count(repo, username=None)
    if human_commits is None:
        human_commits = repo_commit_count(repo, username=username)
    return max(0, total - int(human_commits))


OAK_TIER_THRESHOLDS = (0, 15, 50, 150, 400, 900)


def _oak_tier_index(total_commits: int) -> int:
    total = max(0, int(total_commits))
    tier = 0
    for idx, threshold in enumerate(OAK_TIER_THRESHOLDS):
        if total >= threshold:
            tier = idx
    return tier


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
BUTTERFLY_SITES = (  # u, v, lift, scale, rotate, pale — curated early flower-side spots
    (.42, .62, 16, .54, -16, False),
    (.93, .44, 17, .52, 13, False),
    (.24, .82, 17, .48, -12, True),
    (.09, .44, 17, .52, 15, False),
    (.35, .28, 16, .50, -18, True),
    (.18, .55, 18, .50, 11, False),
    (.11, .86, 20, .46, -14, False),
    (.51, .16, 15, .54, -10, False),
    (.15, .18, 16, .52, -19, True),
    (.31, .12, 15, .52, 14, False),
    (.88, .19, 16, .54, -11, False),
    (.06, .24, 16, .50, 16, True),
)
MAX_BUTTERFLIES = 60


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


def flower_points(flower_props):
    points = []
    for _, svg in flower_props:
        match = re.search(r'translate\(([\d.]+) ([\d.]+)\)', svg)
        if match:
            points.append((float(match.group(1)), float(match.group(2))))
    return points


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
    # A broken archway, crisp moonlit limestone so it separates cleanly from flowers and sky.
    x, y = iso(*RUIN_SITE)
    wall = ("M0 0V-32A18 18 0 0 1 29.6-45.8L26.6-43.2 24.3-41A11 11 0 0 0 7-32V0Z"
            "M29 0V-22l2-3 2 3 1.5-4 1.5 2V0Z")
    return y + 4, f'''<ellipse cx="{x + 19:.1f}" cy="{y + 4:.1f}" rx="22" ry="6.5" fill="#212d33" opacity=".42"/>
<g transform="matrix(1 .19 0 1 {x:.1f} {y:.1f})" stroke="#2c3246" stroke-width="1" stroke-linejoin="round">
 <path d="{wall}" fill="#7c849d" transform="translate(4 -2)"/>
 <path d="{wall}" fill="#b3bacd"/>
 <path d="M8.5-37.5 2.4-41M12.5-41.5 9-47.6M18-43v-7M21.8-42.3l2.4-6.6M0-11h7M0-22h7M29-10h7" stroke="#767e96" stroke-width=".9"/>
 <path d="M-1 0h9M28 0h9" stroke="#4c695e" stroke-width="2.6"/>
</g>
<path d="M{x + 44:.1f} {y + 9:.1f}l7-3 7 2-7 3Z" fill="#c1c7d8" stroke="#2c3246" stroke-width=".8" stroke-linejoin="round"/>
<path d="M{x + 44:.1f} {y + 9:.1f}l7 2v5l-7-2Zm7 2 7-3v5l-7 3Z" fill="#7c849c" stroke="#2c3246" stroke-width=".8" stroke-linejoin="round"/>'''


def tree(site=TREE_SITE, scale=1.12):
    x, y = iso(*site)
    return y, f'''<g transform="translate({x:.1f} {y:.1f}) scale({scale:.2f})">
 <ellipse cx="5" cy="1" rx="19" ry="5.5" fill="#202f34" opacity=".52"/>
 <path d="M-2.2 1-1.4-19h2.8L2.2 1Z" fill="#634b46"/>
 <circle cx="0" cy="-32" r="16" fill="#2d484b"/>
 <circle cx="-10" cy="-25" r="10" fill="#355453"/>
 <circle cx="10" cy="-26" r="10" fill="#3f615b"/>
 <circle cx="5" cy="-39" r="9" fill="#4f7268"/>
 <circle cx="9" cy="-41" r="4.5" fill="#688d7c"/>
 <circle cx="-25" cy="3" r="6" fill="#334f4e"/>
 <circle cx="-20" cy="1" r="4.5" fill="#4b6c61"/>
</g>'''


def shrub(u, v, scale=1.0):
    x, y = iso(u, v)
    return y, f'''<g transform="translate({x:.1f} {y:.1f}) scale({scale:.2f})">
 <ellipse cx="1" cy="1.2" rx="11" ry="3.2" fill="#213035" opacity=".45"/>
 <circle cx="-4" cy="-2" r="6.2" fill="#2e494b"/>
 <circle cx="4.5" cy="-1.5" r="5.4" fill="#3a5955"/>
 <circle cx=".5" cy="-5.2" r="5.6" fill="#486a60"/>
 <circle cx="2.5" cy="-6.2" r="2.6" fill="#618575"/>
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
        marks.append(f'<ellipse cx="{x:.1f}" cy="{y + 1.4:.1f}" rx="{rx:.1f}" ry="{rx * .46:.1f}" fill="#334045"/>'
                     f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{rx * .46:.1f}" fill="#dfd5ba"/>')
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


def stack_screen_boxes(stacks, pad=11):
    boxes = []
    for u, v, scale, count, _ in stacks:
        bx, by = iso(u, v)
        left = bx - 8 * scale - pad
        right = bx + 150 * scale + pad
        top = by - (7 + max(0, count - 1) * 8 + 26) * scale - pad
        bottom = by + 24 * scale + pad * .6
        boxes.append((left, top, right, bottom))
    return boxes


def butterfly_flock(stacks=(), flowers=()):
    # Keep butterflies gathered over the flower beds and clear of active grimoire stacks.
    boxes = stack_screen_boxes(stacks)

    def clear_of_books(px, py):
        return not any(left <= px <= right and top <= py <= bottom for left, top, right, bottom in boxes)

    placed = []
    for u, v, lift, scale, angle, pale in BUTTERFLY_SITES:
        x, y = iso(u, v)
        px, py = x, y - lift
        if py >= 84 and clear_of_books(px, py):
            placed.append((x, y, lift, scale, angle, pale))

    random = Random(613)
    # First attract butterflies directly above actual flower blossoms.
    if flowers:
        anchors = list(flowers)
        random.shuffle(anchors)
        for fx, fy in anchors:
            if len(placed) >= MAX_BUTTERFLIES:
                break
            jx = fx + random.uniform(-6, 6)
            jy = fy + random.uniform(-3, 3)
            lift = 8 + 13 * random.random()
            px, py = jx, jy - lift
            if py < 84 or not clear_of_books(px, py):
                continue
            if any((px - ox) ** 2 + (py - (oy - ol)) ** 2 < 17.5 ** 2 for ox, oy, ol, *_ in placed):
                continue
            depth = .82 + .26 * (jy - 93) / 171
            scale = (.42 + .12 * random.random()) * depth
            angle = round(random.uniform(-22, 22))
            pale = random.random() < .38
            placed.append((jx, jy, lift, scale, angle, pale))

    # Fallback over flower-drift zones when a profile has very few commits but many stars.
    for _ in range(900):
        if len(placed) >= MAX_BUTTERFLIES:
            break
        cu, cv, su, sv, _ = FLOWER_DRIFTS[random.randrange(len(FLOWER_DRIFTS))]
        u = cu + random.gauss(0, 1) * su
        v = cv + random.gauss(0, 1) * sv
        if not (.03 < u < .97 and .03 < v < .97):
            continue
        x, y = iso(u, v)
        lift = 10 + 16 * random.random()
        px, py = x, y - lift
        if py < 84 or not clear_of_books(px, py):
            continue
        if any((px - ox) ** 2 + (py - (oy - ol)) ** 2 < 18.5 ** 2 for ox, oy, ol, *_ in placed):
            continue
        depth = .82 + .26 * (y - 93) / 171
        scale = (.42 + .12 * random.random()) * depth
        angle = round(random.uniform(-22, 22))
        pale = random.random() < .38
        placed.append((x, y, lift, scale, angle, pale))
    return placed


def butterflies(stars, stacks=(), flowers=()):
    if stars <= 0:
        return ""
    flock = butterfly_flock(stacks, flowers)
    shown = min(stars, len(flock), ceil(5.5 * log1p(stars / 2)))
    return "\n".join(
        f'<use href="#butterfly-glow-{"pale" if pale else "gold"}" '
        f'transform="translate({x:.1f} {y - lift:.1f}) rotate({angle}) scale({scale:.2f})"/>'
        for x, y, lift, scale, angle, pale in flock[:shown]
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
        # Keep title block, 3D badge, and crescent moon halo uncluttered.
        if x < 285 and y < 78:
            continue
        if 556 <= x <= 624 and 16 <= y <= 54:
            continue
        if (x - 676) ** 2 + (y - 58) ** 2 < 46 ** 2:
            continue
        # Keep stars above the meadow skyline.
        if y > 105 and 180 < x < 620:
            continue
        r = .65 + .75 * random.random()
        opacity = .25 + .55 * random.random()
        idx = len(marks)
        twinkle_cls = f"star-twinkle-{idx % 3}"
        delay = -((idx * 0.47) % 5.4)
        if idx > 16 and idx % 9 == 0:
            s = r * 2.4
            star_el = (
                f'<path d="M{x:.1f} {y - s:.1f}V{y + s:.1f}M{x - s:.1f} {y:.1f}H{x + s:.1f}" '
                f'stroke="#f4e6c2" stroke-width=".7" stroke-linecap="round" opacity="{opacity:.2f}"/>'
            )
        else:
            fill = "#f6e7c5" if random.random() < .35 else "#cfdcf4"
            star_el = f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.2f}" fill="{fill}" opacity="{opacity:.2f}"/>'
        marks.append(f'<g class="{twinkle_cls}" style="animation-delay:{delay:.2f}s">{star_el}</g>')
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


MAX_SVG_BYTES = 450_000
SNAPSHOT_WIDTH = 760
SNAPSHOT_HEIGHT = 296
_DATA_IMAGE_URI_RE = re.compile(r"^data:image/(?:webp|png);base64,[A-Za-z0-9+/=]+$")
_INTERACTIVE_3D_BADGE = (
    ' <g aria-label="Click to explore in 3D">\n'
    '  <rect x="590" y="256" width="106" height="24" rx="12" fill="#1e2438" '
    'fill-opacity=".84" stroke="#6c7a96" stroke-opacity=".75" stroke-width="1"/>\n'
    '  <text x="643" y="272" text-anchor="middle" fill="#eac98e" font-size="11.5" '
    'font-weight="600" letter-spacing=".2">Explore in 3D ↗</text>\n'
    ' </g>'
)
_HYBRID_TREELINE = (
    '<path d="M0 198q48-44 108-26 52-40 118-16 62-34 134-12 68-36 142-10 '
    '62-38 134-6 58-22 124 22V244H0Z" fill="url(#treeline-fade)" clip-path="url(#card-clip)"/>'
)
_VECTOR_TREELINE = (
    '<path d="M48 193 62 161q32-38 66-20 34-36 76-12 34-18 66-10l43-26Z'
    'm332-87q68-38 124-10 56-36 116 4 46-16 92 40l10 35-14-7Z" fill="#23293f"/>'
)


def _require_finite_number(value, label: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"Expected numeric {label}, got {type(value).__name__}")
    num = float(value)
    if not isfinite(num):
        raise ValueError(f"Non-finite {label}: {value}")
    return num


def _validate_image_data_uri(uri) -> str:
    if not isinstance(uri, str) or not _DATA_IMAGE_URI_RE.fullmatch(uri):
        raise ValueError("Snapshot imageDataUri must be an inline base64 data:image/webp or data:image/png URI")
    return uri


def _validate_anchor_xy(item, kind: str) -> tuple[float, float]:
    if not isinstance(item, dict):
        raise ValueError(f"Invalid {kind} anchor entry: expected dict")
    x = _require_finite_number(item.get("x"), f"{kind}.x")
    y = _require_finite_number(item.get("y"), f"{kind}.y")
    if not (0.0 <= x <= SNAPSHOT_WIDTH and 0.0 <= y <= SNAPSHOT_HEIGHT):
        raise ValueError(
            f"Out-of-bounds {kind} anchor ({x:.2f}, {y:.2f}); "
            f"expected 0..{SNAPSHOT_WIDTH} x 0..{SNAPSHOT_HEIGHT}"
        )
    return x, y


def _render_hybrid_stage(snapshot: dict) -> str:
    if not isinstance(snapshot, dict):
        raise ValueError("Snapshot payload must be a JSON object")

    image_uri = _validate_image_data_uri(snapshot.get("imageDataUri"))
    anchors = snapshot.get("anchors") or {}
    if not isinstance(anchors, dict):
        raise ValueError("Snapshot anchors must be a JSON object")

    lanterns = anchors.get("lanterns", [])
    fireflies_anchors = anchors.get("fireflies", [])
    butterflies_anchors = anchors.get("butterflies", [])
    if not isinstance(lanterns, list) or not isinstance(fireflies_anchors, list) or not isinstance(butterflies_anchors, list):
        raise ValueError("Snapshot anchor collections must be lists")

    parts = [
        _HYBRID_TREELINE,
        f'<image x="0" y="0" width="{SNAPSHOT_WIDTH}" height="{SNAPSHOT_HEIGHT}" '
        f'href="{image_uri}" preserveAspectRatio="xMidYMid meet" clip-path="url(#card-clip)"/>',
    ]

    if lanterns:
        lantern_nodes = []
        for idx, lantern in enumerate(lanterns):
            x, y = _validate_anchor_xy(lantern, "lantern")
            scale = _require_finite_number(lantern.get("scale", 1.0), "lantern.scale")
            radius = max(6.0, 15.0 * scale)
            delay = -((idx * 0.65) % 3.2)
            lantern_nodes.append(
                f' <g transform="translate({x:.1f} {y:.1f})">'
                f'<circle r="{radius:.1f}" fill="url(#lantern-glow)" class="lantern-pulse" '
                f'style="animation-delay:{delay:.2f}s"/></g>'
            )
        parts.append('<g id="hybrid-lantern-halos">\n' + "\n".join(lantern_nodes) + "\n</g>")

    if fireflies_anchors:
        firefly_nodes = []
        for idx, firefly in enumerate(fireflies_anchors):
            x, y = _validate_anchor_xy(firefly, "firefly")
            scale = _require_finite_number(firefly.get("scale", 0.85), "firefly.scale")
            opacity = _require_finite_number(firefly.get("opacity", 0.85), "firefly.opacity")
            phase = _require_finite_number(firefly.get("phase", idx * 0.9), "firefly.phase")
            variant = idx % 2
            duration = 5.8 if variant == 0 else 7.0
            delay = -((abs(phase) * 0.85) % duration)
            clamped_opacity = max(0.15, min(1.0, opacity))
            firefly_nodes.append(
                f' <g transform="translate({x:.1f} {y:.1f})">'
                f'<g class="firefly-drift-{variant}" style="animation-delay:{delay:.2f}s">'
                f'<use href="#firefly" transform="scale({scale:.2f})" opacity="{clamped_opacity:.2f}"/>'
                f'</g></g>'
            )
        parts.append('<g id="hybrid-fireflies">\n' + "\n".join(firefly_nodes) + "\n</g>")

    if butterflies_anchors:
        bfly_nodes = []
        for idx, bfly in enumerate(butterflies_anchors):
            x, y = _validate_anchor_xy(bfly, "butterfly")
            scale = _require_finite_number(bfly.get("scale", 0.50), "butterfly.scale")
            angle = _require_finite_number(bfly.get("angle", 0.0), "butterfly.angle")
            phase = _require_finite_number(bfly.get("phase", idx * 0.85), "butterfly.phase")
            pale = bool(bfly.get("pale", False))
            variant = idx % 2
            bob_duration = 3.9 if variant == 0 else 4.7
            bob_delay = -((abs(phase) * 0.7) % bob_duration)
            wing_delay = -((abs(phase) * 0.19) % 0.76)
            href = "#butterfly-glow-pale" if pale else "#butterfly-glow-gold"
            bfly_nodes.append(
                f' <g transform="translate({x:.1f} {y:.1f})">'
                f'<g class="bfly-bob-{variant}" style="animation-delay:{bob_delay:.2f}s">'
                f'<g transform="rotate({angle:.1f}) scale({scale:.2f})">'
                f'<g class="bfly-wing" style="animation-delay:{wing_delay:.2f}s">'
                f'<use href="{href}"/>'
                f'</g></g></g></g>'
            )
        parts.append('<g id="hybrid-butterflies">\n' + "\n".join(bfly_nodes) + "\n</g>")

    return "\n".join(parts)


def _render_vector_stage(repos, commits, pulls, stars) -> str:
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
          f'rx="{92 * s:.1f}" ry="{27 * s:.1f}" fill="#1f2c32" opacity=".48"/>' for u, v, s, *_ in stacks),
        '<polyline points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in main_trail) + '" fill="none" '
        'stroke="#233238" stroke-opacity=".35" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>',
        '<polyline points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in main_trail) + '" fill="none" '
        'stroke="#c9b88c" stroke-opacity=".46" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>',
    ]
    if show_branch:
        branch_opacity = .32 if branch_stones < 5 else .42
        ground_parts.append(
            '<polyline points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in branch_trail) + '" fill="none" '
            'stroke="#233238" stroke-opacity=".30" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/>'
        )
        ground_parts.append(
            '<polyline points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in branch_trail) + '" fill="none" '
            f'stroke="#c9b88c" stroke-opacity="{branch_opacity:.2f}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'
        )
    ground_parts.extend(lantern_ground_pools(lanterns))
    ground_parts.append(stepping_stones(pulls, main_trail, branch_trail))
    ground = "\n".join(ground_parts)

    flowers = flower_field(commits, stacks, active_trails, lanterns)
    props = [
        ruin(),
        *woodland_rim(commits),
        *grass_tufts(commits, stacks, active_trails, lanterns),
        *flowers,
        *(book_stack(*stack) for stack in stacks),
        *lanterns_props(lanterns),
    ]
    scene_parts = [
        "\n".join(svg for _, svg in sorted(props, key=lambda prop: prop[0])),
        fireflies(stars),
        butterflies(stars, stacks, flower_points(flowers)),
    ]
    scene = "\n".join(part for part in scene_parts if part)

    return (
        f'{_VECTOR_TREELINE}\n'
        ' <path d="M67 213 320 113 715 186 462 282Z" fill="#10131e" opacity=".88"/>\n'
        ' <path d="M59 189 454 264v18L59 207Z" fill="#3f4f63"/>\n'
        ' <path d="M454 264 708 168v18L454 282Z" fill="#2a3547"/>\n'
        ' <path d="M59 189 454 264v3L59 192Zm395 75 254-96v3l-254 96Z" fill="#4f6c61"/>\n'
        ' <path d="M59 189 313 93 708 168 454 264Z" fill="url(#meadow)"/>\n'
        ' <path d="M59 189 454 264 708 168" fill="none" stroke="#9db293" stroke-opacity=".42"/>\n'
        ' <g clip-path="url(#field-edge)">\n'
        f'{ground}\n'
        ' </g>\n'
        f'{scene}'
    )


def stats_scene(repos, commits, pulls, stars, history, languages, snapshot=None):
    if snapshot is not None:
        stage = _render_hybrid_stage(snapshot)
        subtitle = "Field journal · refreshed daily"
        badge = _INTERACTIVE_3D_BADGE
    else:
        stage = _render_vector_stage(repos, commits, pulls, stars)
        subtitle = "Field journal · refreshed daily"
        badge = ""

    template = Path(__file__).with_name("stats-landscape.svg").read_text(encoding="utf-8")
    svg = Template(template).substitute(
        sky=sky_stars(stars),
        stage=stage,
        subtitle=subtitle,
        badge=badge,
        history=history,
        languages=languages,
        repos=f"{repos:,}",
        commits=f"{commits:,}",
        pulls=f"{pulls:,}",
        stars=f"{stars:,}",
    )

    ElementTree.fromstring(svg)
    if "<script" in svg.lower():
        raise ValueError("Composed SVG must not contain <script> elements")
    byte_length = len(svg.encode("utf-8"))
    if byte_length >= MAX_SVG_BYTES:
        raise ValueError(f"Composed SVG exceeds {MAX_SVG_BYTES:,} byte budget ({byte_length:,} bytes)")
    return svg


def language_strip(label, counts, y):
    positive = {name: count for name, count in counts.items() if count > 0}
    ranked = sorted(positive.items(), key=lambda item: (-item[1], item[0]))
    if len(ranked) > 4:
        ranked = ranked[:3] + [("Other", sum(n for _, n in ranked[3:]))]
    total = sum(positive.values())
    colors = ("#8fbcb5", "#99a9d2", "#bf9ea9", "#727f9b")
    x = 38
    segments = []
    if total > 0:
        for (name, count), color in zip(ranked, colors):
            width = 385 * count / total
            segments.append(f'<rect x="{x:.2f}" y="{y}" width="{width:.2f}" height="4" fill="{color}"/>')
            x += width
    legend = " · ".join(f"{escape(name)} {count:,}" for name, count in ranked) or "No data"
    safe_label = escape(label)
    return (f'<g><title>{safe_label} grouped by primary repository language</title>{"".join(segments)}'
            f'<text x="38" y="{y + 17}" fill="#bbc6d2" font-size="12">{safe_label} · {legend}</text></g>')


def contribution_history_data(username: str = "Rinlean") -> dict:
    request = Request(
        f"https://github.com/users/{username}/contributions",
        headers={"User-Agent": f"{username}-profile-stats"},
    )
    with _urlopen_with_retry(request, timeout=30) as response:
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
    weeks = [
        {
            "week_start": (first_sunday + timedelta(weeks=week)).isoformat(),
            "count": weekly[week],
        }
        for week in range(last_week + 1)
    ]
    total = sum(counts.values())
    peak = max((item["count"] for item in weeks), default=0)
    print(f"Contributions from GitHub's public profile graph: {total}")
    return {
        "start_label": first_day.strftime("%b %Y"),
        "end_label": max(dates.values()).strftime("%b %Y"),
        "total": total,
        "peak": peak,
        "weeks": weeks,
    }


def history_svg(history_data: dict) -> str:
    weeks = history_data.get("weeks", [])
    total = int(history_data.get("total", sum(int(item.get("count", 0)) for item in weeks)))
    computed_peak = max((int(item.get("count", 0)) for item in weeks), default=0)
    peak = int(history_data.get("peak", computed_peak))
    last_week = max(1, len(weeks) - 1)
    blocks = []
    if peak > 0:
        for week, entry in enumerate(weeks):
            count = int(entry.get("count", 0))
            if count <= 0:
                continue
            x = 2 + 278 * week / last_week
            height = 34 * count / peak
            color = "#eac98e" if count == peak else "#b2d6c6"
            week_start = escape(str(entry.get("week_start", "")))
            blocks.append(
                f'<g><title>Week of {week_start}: {count} contributions</title>'
                f'<rect x="{x:.1f}" y="{37 - height:.2f}" width="3.5" height="{height:.2f}" '
                f'rx="1" fill="{color}"/></g>'
            )
    start = escape(str(history_data.get("start_label", "")))
    end = escape(str(history_data.get("end_label", "")))
    span_label = f"{start} to {end}" if start and end else (start or end or "Past year")
    return f'''<g transform="translate(438 386)">
      <title>{span_label}: {total:,} contributions, grouped by week</title>
      <path d="M0 38H285" stroke="#465361"/>
      {chr(10).join(blocks)}
      <text x="285" y="56" text-anchor="end" fill="#bbc6d2" font-size="12">Past year · {total:,} total · Peak {peak:,}/wk</text>
    </g>'''


def contribution_history(username: str = "Rinlean") -> str:
    return history_svg(contribution_history_data(username=username))


def build_stats_payload(
    username: str,
    raw_repos: list[dict],
    repo_commits: dict[str, int],
    indexed_commits: int,
    pulls: int,
    history: dict,
    generated_at: str | None = None,
    repo_bot_commits: dict[str, int] | None = None,
) -> dict:
    if generated_at is None:
        generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    repo_languages = Counter()
    commit_languages = Counter()
    normalized_repos = []

    for repo in raw_repos:
        name = repo.get("name") or ""
        full_name = repo.get("full_name") or (f"{username}/{name}" if name else "")
        if not name and full_name:
            name = full_name.split("/")[-1]

        if full_name in repo_commits:
            commits = int(repo_commits[full_name] or 0)
        elif name in repo_commits:
            commits = int(repo_commits[name] or 0)
        else:
            commits = 0

        bot_commits = None
        if repo_bot_commits is not None:
            if full_name in repo_bot_commits:
                bot_commits = max(0, int(repo_bot_commits[full_name] or 0))
            elif name in repo_bot_commits:
                bot_commits = max(0, int(repo_bot_commits[name] or 0))

        language = repo.get("language")
        stars = int(repo.get("stargazers_count", repo.get("stars", 0)) or 0)
        if language:
            repo_languages[language] += 1
            if commits > 0:
                commit_languages[language] += commits

        entry = {
            "name": name,
            "full_name": full_name,
            "url": repo.get("html_url") or repo.get("url") or f"https://github.com/{full_name}",
            "homepage": repo.get("homepage") or "",
            "description": repo.get("description") or "",
            "language": language,
            "stars": stars,
            "commits": commits,
            "fork": bool(repo.get("fork", False)),
            "pushed_at": repo.get("pushed_at") or "",
        }
        if bot_commits is not None:
            entry["bot_commits"] = bot_commits
        normalized_repos.append(entry)

    normalized_repos.sort(key=lambda item: item["name"])
    normalized_repos.sort(key=lambda item: item["pushed_at"], reverse=True)
    normalized_repos.sort(key=lambda item: item["fork"])

    by_repo = dict(sorted(repo_languages.items(), key=lambda item: (-item[1], item[0])))
    by_commit = dict(sorted(commit_languages.items(), key=lambda item: (-item[1], item[0])))

    return {
        "schema_version": 1,
        "username": username,
        "generated_at": generated_at,
        "totals": {
            "repos": len(normalized_repos),
            "commits": int(indexed_commits),
            "pulls": int(pulls),
            "stars": sum(item["stars"] for item in normalized_repos),
        },
        "repos": normalized_repos,
        "languages": {
            "by_repo": by_repo,
            "by_commit": by_commit,
        },
        "history": history,
    }


def fetch_stats_payload(username: str = "Rinlean") -> dict:
    repos = []
    page = 1
    while True:
        batch, links = github(f"users/{username}/repos", per_page=100, page=page)
        repos.extend(batch)
        if 'rel="next"' not in links:
            break
        page += 1

    repo_commits = {}
    repo_bot_commits = {}
    profile_full_name = f"{username}/{username}".lower()
    for repo in repos:
        human = repo_commit_count(repo, username=username)
        repo_commits[repo["full_name"]] = human
        if repo["full_name"].lower() == profile_full_name:
            repo_bot_commits[repo["full_name"]] = repo_bot_commit_count(
                repo, username=username, human_commits=human
            )

    indexed_commits = search_count("commits", f"author:{username} is:public")
    pulls = search_count("issues", f"author:{username} is:pr is:public")
    history = contribution_history_data(username=username)
    return build_stats_payload(
        username=username,
        raw_repos=repos,
        repo_commits=repo_commits,
        indexed_commits=indexed_commits,
        pulls=pulls,
        history=history,
        repo_bot_commits=repo_bot_commits,
    )


def render_stats_svg(payload: dict, snapshot: dict | None = None) -> str:
    totals = payload.get("totals", {})
    repos = int(totals.get("repos", 0))
    commits = int(totals.get("commits", 0))
    pulls = int(totals.get("pulls", 0))
    stars = int(totals.get("stars", 0))
    languages_data = payload.get("languages", {})
    languages = (
        language_strip("Repos", languages_data.get("by_repo", {}), 390)
        + language_strip("Commits", languages_data.get("by_commit", {}), 424)
    )
    history = history_svg(payload.get("history", {}))
    return stats_scene(
        repos=repos,
        commits=commits,
        pulls=pulls,
        stars=stars,
        history=history,
        languages=languages,
        snapshot=snapshot,
    )


def parse_args(argv=None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Fetch public GitHub stats and render the Grimoire Meadow profile SVG."
    )
    parser.add_argument("--username", default="Rinlean", help="GitHub username to query.")
    parser.add_argument(
        "--fetch-only",
        action="store_true",
        help="Fetch stats JSON and exit without rendering SVG.",
    )
    parser.add_argument(
        "--stats-in",
        default=None,
        help="Read stats payload from JSON instead of fetching GitHub.",
    )
    parser.add_argument(
        "--stats-out",
        default=None,
        help="Write fetched or loaded stats JSON to this path.",
    )
    parser.add_argument(
        "--snapshot-in",
        default=None,
        help="Optional 3D diorama snapshot JSON path.",
    )
    parser.add_argument(
        "--out",
        default=None,
        help="Output SVG path (default: assets/grimoire-meadow.svg).",
    )
    return parser.parse_args(argv)


def _normalize_stats_for_diff(payload: dict) -> dict:
    username = str(payload.get("username") or "").lower()
    profile_repo = f"{username}/{username}" if username else ""
    normalized = json.loads(json.dumps(payload))
    normalized.pop("generated_at", None)
    repos = normalized.get("repos")
    if isinstance(repos, list):
        for repo in repos:
            if isinstance(repo, dict):
                full_name = str(repo.get("full_name") or "").lower()
                name = str(repo.get("name") or "").lower()
                if profile_repo and (full_name == profile_repo or name == username):
                    repo["pushed_at"] = ""
                    if "bot_commits" in repo:
                        human = int(repo.get("commits") or 0)
                        bot = max(0, int(repo.pop("bot_commits") or 0))
                        repo["_oak_tier"] = _oak_tier_index(human + bot)
        repos.sort(key=lambda item: item.get("name", ""))
        repos.sort(key=lambda item: item.get("pushed_at", ""), reverse=True)
        repos.sort(key=lambda item: bool(item.get("fork", False)))
    return normalized


def stats_payload_changed(previous: dict, current: dict) -> bool:
    return _normalize_stats_for_diff(previous) != _normalize_stats_for_diff(current)


def main(argv=None):
    args = parse_args(argv)
    repo_root = Path(__file__).resolve().parents[1]

    if args.stats_in is not None:
        payload = json.loads(Path(args.stats_in).read_text(encoding="utf-8"))
    else:
        payload = fetch_stats_payload(username=args.username)

    stats_out = args.stats_out
    if args.fetch_only and stats_out is None:
        stats_out = str(repo_root / "assets" / "stats.json")
    if stats_out is not None:
        stats_path = Path(stats_out)
        should_write = True
        if stats_path.exists():
            try:
                existing = json.loads(stats_path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                existing = None
            if isinstance(existing, dict) and not stats_payload_changed(existing, payload):
                should_write = False
        if should_write:
            stats_path.parent.mkdir(parents=True, exist_ok=True)
            stats_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8", newline="\n")

    totals = payload["totals"]
    summary = (
        f"Public repositories: {totals['repos']}, "
        f"Stars on public repos: {totals['stars']}, "
        f"Indexed public commits: {totals['commits']}, "
        f"Public pull requests: {totals['pulls']}"
    )
    if args.fetch_only:
        print(summary)
        return

    snapshot = None
    if args.snapshot_in is not None:
        snapshot = json.loads(Path(args.snapshot_in).read_text(encoding="utf-8"))

    meadow = render_stats_svg(payload, snapshot=snapshot)
    ElementTree.fromstring(meadow)
    asset = Path(args.out) if args.out is not None else repo_root / "assets" / "grimoire-meadow.svg"
    asset.parent.mkdir(parents=True, exist_ok=True)
    asset.write_text(meadow, encoding="utf-8", newline="\n")
    print(summary)


if __name__ == "__main__":
    main()
