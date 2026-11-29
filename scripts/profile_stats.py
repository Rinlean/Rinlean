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


def landscape():
    return '''<g transform="translate(507 13)" stroke-linejoin="round" aria-hidden="true">
      <path d="m17 44 47-23 88 13-46 25Z" fill="#0d101e" opacity=".8"/>
      <path d="m5 35 53-25 95 15-53 26Z" fill="#8b9f89"/>
      <path d="m5 35 95 16v8L5 43Z" fill="#526878"/>
      <path d="m100 51 53-26v8l-53 26Z" fill="#354659"/>
      <path d="m16 34 30-14 26 4-30 14Zm67 8 18-9 27 4-18 9Z" fill="#667e72"/>
      <path d="m29 39 26-12 23 4 15-7 12 2-24 11-23-4-17 8Z" fill="#c3b592"/>
      <path d="m72 23 12-6 21 3-12 6Z" fill="#b4a4c1"/>
      <path d="m72 23 21 3v7l-21-3Z" fill="#6a6488"/>
      <path d="m93 26 12-6v7l-12 6Z" fill="#4e4c6d"/>
      <path d="m84 19 6-3 8 1 1-9-7-1-8 4Z" fill="#d1c2de"/>
      <path d="m84 11 8 1v5l-8 3Zm14-3 6-3v11l-6 3Z" fill="#847ca4"/>
      <path d="m92 12 6-4 6-3-8-2-6 3-6 5Z" fill="#b9add0"/>
      <path d="M37 29v5m76-3v5m17-12v5" stroke="#424b60" stroke-width="2"/>
      <path d="m31 29 6-13 6 14Zm76 2 6-13 6 14Zm17-7 6-13 6 14Z" fill="#355d5a"/>
      <path d="m37 16 6 14-6-1Zm76 2 6 14-6-1Zm17-7 6 14-6-1Z" fill="#50827c"/>
      <path d="M57 26h3m-9 12h3m50 6h3m16-10h3" stroke="#ebddae" stroke-width="2" stroke-linecap="round"/>
    </g>'''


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
  {landscape()}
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
    rows = []
    for index, (label, count) in enumerate(metrics):
        x = 28 + (index % 2) * 334
        y = 73 + (index // 2) * 57
        rows.append(f'<text x="{x}" y="{y}" fill="#a9b1d6">{label}</text>')
        rows.append(f'<text x="{x}" y="{y + 25}" fill="#9ece6a" font-size="24">{count:,}</text>')
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="700" height="438" viewBox="0 0 700 438" role="img" aria-labelledby="title">
  <title id="title">Rinlean's public GitHub stats</title>
  <rect width="700" height="438" rx="12" fill="#1a1b26"/>
  {landscape()}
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
