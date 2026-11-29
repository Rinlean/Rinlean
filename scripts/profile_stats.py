import json
import os
import re
from collections import Counter
from datetime import date, timedelta
from html import escape
from pathlib import Path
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


def language_chart(title, counts, x, color):
    rows = [f'<text x="{x}" y="203" fill="#7aa2f7" font-size="18">{title}</text>']
    ranked = sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:5]
    if not ranked:
        rows.append(f'<text x="{x}" y="238" fill="#a9b1d6">No language data</text>')
        return "\n    ".join(rows)
    max_count = ranked[0][1]
    for index, (language, count) in enumerate(ranked):
        y = 236 + index * 40
        width = 294 * count / max_count
        rows.extend([
            f'<text x="{x}" y="{y}" fill="#c0caf5">{escape(language)}</text>',
            f'<text x="{x + 294}" y="{y}" text-anchor="end" fill="#c0caf5">{count:,}</text>',
            f'<rect x="{x}" y="{y + 8}" width="294" height="7" rx="3" fill="#30344c"/>',
            f'<rect x="{x}" y="{y + 8}" width="{width:.1f}" height="7" rx="3" fill="{color}"/>',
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
    points = [
        (28 + 644 * week / last_week, 228 - 104 * weekly[week] / peak)
        for week in range(last_week + 1)
    ]
    line = " ".join(f"{x:.1f},{y:.1f}" for x, y in points)
    start = first_day.strftime("%b %Y")
    end = max(dates.values()).strftime("%b %Y")
    total = sum(counts.values())
    print(f"Contributions from GitHub's public profile graph: {total}")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="700" height="273" viewBox="0 0 700 273" role="img" aria-labelledby="title">
  <title id="title">{total:,} GitHub contributions over the past year, grouped by week</title>
  <defs>
    <linearGradient id="area" x2="0" y2="1">
      <stop stop-color="#bb9af7" stop-opacity=".60"/>
      <stop offset="1" stop-color="#bb9af7" stop-opacity=".04"/>
    </linearGradient>
  </defs>
  <rect width="700" height="273" rx="12" fill="#1a1b26"/>
  <g font-family="system-ui, sans-serif">
    <text x="28" y="39" fill="#7aa2f7" font-size="22" font-weight="600">Contribution history</text>
    <text x="28" y="70" fill="#c0caf5" font-size="17">{total:,} contributions in the past year</text>
    <text x="672" y="100" text-anchor="end" fill="#a9b1d6" font-size="13">Peak week: {max(weekly.values()):,}</text>
    <path d="M28 124H672 M28 176H672 M28 228H672" stroke="#30344c"/>
    <polygon points="28,228 {line} 672,228" fill="url(#area)"/>
    <polyline points="{line}" stroke="#bb9af7" stroke-width="2" stroke-linejoin="round" fill="none"/>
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
    rows = []
    for index, (label, count) in enumerate(metrics):
        x = 28 + (index % 2) * 334
        y = 73 + (index // 2) * 57
        rows.append(f'<text x="{x}" y="{y}" fill="#a9b1d6">{label}</text>')
        rows.append(f'<text x="{x}" y="{y + 25}" fill="#9ece6a" font-size="24">{count:,}</text>')
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="700" height="438" viewBox="0 0 700 438" role="img" aria-labelledby="title">
  <title id="title">Rinlean's public GitHub stats</title>
  <rect width="700" height="438" rx="12" fill="#1a1b26"/>
  <g font-family="system-ui, sans-serif" font-size="16">
    <text x="28" y="38" fill="#7aa2f7" font-size="22" font-weight="600">Public GitHub stats</text>
    {chr(10).join(rows)}
    <path d="M28 177H672" stroke="#30344c"/>
    {language_chart("Top languages by repo", repo_languages, 28, "#7aa2f7")}
    {language_chart("Top languages by commit", commit_languages, 362, "#bb9af7")}
  </g>
</svg>
'''
    cards = {"github-stats.svg": svg, "github-contributions.svg": contribution_card()}
    assets = Path(__file__).resolve().parents[1] / "assets"
    for name, card in cards.items():
        ElementTree.fromstring(card)
        (assets / name).write_text(card, encoding="utf-8", newline="\n")
    print(", ".join(f"{label}: {count}" for label, count in metrics))


if __name__ == "__main__":
    main()
