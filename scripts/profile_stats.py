import json
import os
from collections import Counter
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


def main():
    repos = []
    page = 1
    while True:
        batch, links = github("users/Rinlean/repos", per_page=100, page=page)
        repos.extend(batch)
        if 'rel="next"' not in links:
            break
        page += 1

    languages = Counter(repo["language"] for repo in repos if repo["language"])
    top_languages = ", ".join(
        f"{language} ({count})"
        for language, count in sorted(languages.items(), key=lambda item: (-item[1], item[0]))[:4]
    ) or "No language data"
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
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="700" height="228" viewBox="0 0 700 228" role="img" aria-labelledby="title">
  <title id="title">Rinlean's public GitHub stats</title>
  <rect width="700" height="228" rx="12" fill="#1a1b26"/>
  <g font-family="system-ui, sans-serif" font-size="16">
    <text x="28" y="38" fill="#7aa2f7" font-size="22" font-weight="600">Public GitHub stats</text>
    {chr(10).join(rows)}
    <text x="28" y="193" fill="#a9b1d6">Top languages by repository count</text>
    <text x="28" y="215" fill="#c0caf5">{escape(top_languages)}</text>
  </g>
</svg>
'''
    ElementTree.fromstring(svg)
    output = Path(__file__).resolve().parents[1] / "assets" / "github-stats.svg"
    output.write_text(svg, encoding="utf-8", newline="\n")
    print(", ".join(f"{label}: {count}" for label, count in metrics))


if __name__ == "__main__":
    main()
