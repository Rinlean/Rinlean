import argparse
import json
from html import escape
from pathlib import Path
from xml.etree import ElementTree

LANGUAGE_COLORS = {
    "Rust": "#b85d38",
    "JavaScript": "#c4962c",
    "TypeScript": "#4676a8",
    "Python": "#4c6e9c",
    "C++": "#8f567a",
    "HTML": "#b55d45",
    "Java": "#9e683e",
}

FEATURED_PROJECTS = (
    {
        "slug": "seedscope",
        "repo": "SeedScope",
        "layout": "grimoire",
        "eyebrow": "FIELD ENTRY · RUST & WASM",
        "title": "SeedScope",
        "description": (
            "Minecraft Java seed and",
            "structure finder running",
            "locally in the browser via",
            "Rust, WASM & Web Workers.",
        ),
        "folio": "Java 1.21 – 26.4",
        "live_label": "Live app ↗",
        "live_host": "seedscope-ahc.pages.dev",
        "binding": "#865f56",
        "binding_dark": "#563b35",
        "ribbon": "#7d4b5d",
        "language_fallback": "Rust",
    },
)

CARD_STYLE = """<style>
@keyframes star-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: .32; } }
@keyframes flower-shine { 0%, 100% { transform: scale(.86); opacity: .52; } 50% { transform: scale(1.24); opacity: 1; } }
@keyframes firefly-drift-a { 0%, 100% { transform: translate(0px, 0px); opacity: .55; } 35% { transform: translate(3px, -5px); opacity: 1; } 70% { transform: translate(-2px, -2px); opacity: .75; } }
@keyframes firefly-drift-b { 0%, 100% { transform: translate(0px, 0px); opacity: .6; } 40% { transform: translate(-3px, -4px); opacity: 1; } 75% { transform: translate(2.5px, -1.5px); opacity: .7; } }
@keyframes bfly-bob-a { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-4px); } }
@keyframes bfly-bob-b { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-3.2px); } }
@keyframes bfly-wing { 0%, 100% { transform: scaleX(1); } 50% { transform: scaleX(.52); } }
.star-twinkle-0 { animation: star-twinkle 3.6s ease-in-out infinite; }
.star-twinkle-1 { animation: star-twinkle 4.5s ease-in-out infinite; }
.star-twinkle-2 { animation: star-twinkle 5.4s ease-in-out infinite; }
.flower-shine-0 { transform-box: fill-box; transform-origin: center; animation: flower-shine 3.4s ease-in-out infinite; }
.flower-shine-1 { transform-box: fill-box; transform-origin: center; animation: flower-shine 4.2s ease-in-out infinite; }
.firefly-drift-0 { animation: firefly-drift-a 5.8s ease-in-out infinite; }
.firefly-drift-1 { animation: firefly-drift-b 7.0s ease-in-out infinite; }
.bfly-bob-0 { animation: bfly-bob-a 3.9s ease-in-out infinite; }
.bfly-bob-1 { animation: bfly-bob-b 4.7s ease-in-out infinite; }
.bfly-wing { transform-box: fill-box; transform-origin: center; animation: bfly-wing .76s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>"""


def _repo_index(payload: dict) -> dict[str, dict]:
    repos = payload.get("repos", [])
    return {repo.get("name", ""): repo for repo in repos if isinstance(repo, dict)}


def _format_count(value: int, singular: str, plural: str) -> str:
    label = singular if value == 1 else plural
    return f"{value:,} {label}"


def _moon_flower(
    x: float, y: float, scale: float = 1.0, opacity: float = 0.9, variant: int = 0, delay: float = 0.0
) -> str:
    cls = f"flower-shine-{variant % 2}"
    return (
        f'<g transform="translate({x:.1f} {y:.1f})" opacity="{opacity:.2f}" aria-hidden="true">'
        f'<g transform="scale({scale:.2f})">'
        f'<circle cx="0" cy="-2" r="15" fill="url(#card-flower-glow)" class="{cls}" style="animation-delay:{delay:.2f}s"/>'
        f'<path d="M0 0v9m0 0-3.2-2.2M0 9l4-3.8" fill="none" stroke="#89a684" stroke-width="1.2" stroke-linecap="round"/>'
        f'<path d="M0-1c-5 1-5-3-2-3-1-3 3-4 4-1 3-1 4 3 1 4 0 3-3 3-3 0Z" fill="#8cb6ff"/>'
        f'<circle cx="0.4" cy="-2" r="1.2" fill="#fff3c4" class="{cls}" style="animation-delay:{delay:.2f}s"/>'
        f'</g></g>'
    )


def _firefly(x: float, y: float, r: float = 4.5, opacity: float = 0.85, variant: int = 0, delay: float = 0.0) -> str:
    cls = f"firefly-drift-{variant % 2}"
    return (
        f'<g transform="translate({x:.1f} {y:.1f})" opacity="{opacity:.2f}" aria-hidden="true">'
        f'<g class="{cls}" style="animation-delay:{delay:.2f}s">'
        f'<circle r="{r:.1f}" fill="url(#card-firefly-glow)"/>'
        f'<circle r="1.1" fill="#fff7d6"/>'
        f'</g></g>'
    )


def _butterflies_svg(stars: int) -> str:
    if stars <= 0:
        return ""
    spots = (
        (120.0, 128.0, 0.58, -14.0, False, 0, 0.25),
        (642.0, 102.0, 0.52, 13.0, True, 1, 1.35),
    )
    count = min(stars, len(spots))
    parts = []
    for x, y, scale, angle, pale, variant, delay in spots[:count]:
        href = "#butterfly-glow-pale" if pale else "#butterfly-glow-gold"
        bob_cls = f"bfly-bob-{variant % 2}"
        parts.append(
            f'<g transform="translate({x:.1f} {y:.1f})" aria-hidden="true">'
            f'<g class="{bob_cls}" style="animation-delay:{delay:.2f}s">'
            f'<g transform="rotate({angle:.1f}) scale({scale:.2f})">'
            f'<g class="bfly-wing" style="animation-delay:{delay * 0.4:.2f}s">'
            f'<use href="{href}"/>'
            f'</g></g></g></g>'
        )
    return "\n ".join(parts)


def render_project_card(project: dict, repo_stats: dict | None = None) -> str:
    width = 760
    height = 274

    stats = repo_stats or {}
    language = stats.get("language") or project.get("language_fallback") or "Code"
    lang_color = LANGUAGE_COLORS.get(language, "#7d6852")
    stars = int(stats.get("stars", 0))
    commits = int(stats.get("commits", 0))

    title = escape(project["title"])
    eyebrow = escape(project["eyebrow"])
    lines = [escape(line) for line in project["description"]]
    folio = escape(project.get("folio", ""))
    live_label = escape(project["live_label"])
    live_host = escape(project["live_host"])
    binding = project["binding"]
    binding_dark = project["binding_dark"]
    ribbon = project.get("ribbon", "#7d4b5d")
    desc_text = escape(f"{project['title']} — {' '.join(project['description'])}")

    # Twinkling twilight stars on left and right margins around the centered book
    stars_pts = (
        (38, 34, 1.2, 0.75, 0, 0.0),
        (82, 62, 0.9, 0.55, 1, 0.8),
        (126, 26, 1.4, 0.85, 2, 1.4),
        (56, 118, 0.9, 0.50, 0, 2.1),
        (146, 88, 1.1, 0.65, 1, 0.5),
        (618, 30, 1.3, 0.80, 2, 1.1),
        (672, 54, 0.9, 0.55, 0, 1.9),
        (720, 28, 1.4, 0.85, 1, 0.3),
        (704, 114, 1.0, 0.60, 2, 2.4),
        (642, 74, 0.9, 0.50, 0, 1.3),
    )
    stars_svg = "".join(
        f'<g opacity="{op:.2f}"><circle cx="{cx}" cy="{cy}" r="{r}" fill="#ece4c4" '
        f'class="star-twinkle-{idx}" style="animation-delay:{delay:.2f}s"/></g>'
        for cx, cy, r, op, idx, delay in stars_pts
    )

    # Description lines on the left page (x=208)
    desc_svg = "".join(
        f'  <text x="208" y="{126 + idx * 17}" fill="#3d3026" font-size="11.5">{line}</text>\n'
        for idx, line in enumerate(lines)
    )

    # Right page stats rows
    commits_text = escape(_format_count(commits, "commit", "commits")) if commits > 0 else "Active repo"
    stars_text = escape(f"★ {_format_count(stars, 'star', 'stars')}") if stars > 0 else "Public repository"

    # Normal-proportioned opened book centered at x=188..572 (384x222, each page ~180x206)
    # Gently worn, lived-in parchment pages with a tiny dog-eared bottom-right corner
    left_page_path = (
        "M379 33 Q288 28 197 32 "
        "L196 86 L198 112 L196 158 L197 237 "
        "Q288 234 379 239 Z"
    )
    right_page_path = (
        "M381 33 Q472 28 563 32 "
        "L564 92 L562 124 L564 176 L563 221 "
        "L547 237 "
        "Q468 234 381 239 Z"
    )

    butterflies_svg = _butterflies_svg(stars)

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
        f'viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">\n'
        f'<title id="title">{title}</title>\n'
        f'<desc id="desc">{desc_text}</desc>\n'
        f'{CARD_STYLE}\n'
        f'<defs>\n'
        f' <radialGradient id="card-bg" cx="0.50" cy="0.40" r="0.72">'
        f'<stop stop-color="#2b334e"/><stop offset="1" stop-color="#161824"/></radialGradient>\n'
        f' <radialGradient id="book-moon-glow" cx="0.5" cy="0.5" r="0.5">'
        f'<stop stop-color="#f1f4d8" stop-opacity="0.16"/><stop offset="1" stop-color="#f1f4d8" stop-opacity="0"/></radialGradient>\n'
        f' <radialGradient id="card-flower-glow">'
        f'<stop stop-color="#a6c8ff" stop-opacity="0.42"/><stop offset="0.55" stop-color="#6590e8" stop-opacity="0.14"/><stop offset="1" stop-color="#6590e8" stop-opacity="0"/></radialGradient>\n'
        f' <radialGradient id="card-firefly-glow">'
        f'<stop stop-color="#fff0b3" stop-opacity="0.88"/><stop offset="0.45" stop-color="#efc67b" stop-opacity="0.25"/><stop offset="1" stop-color="#efc67b" stop-opacity="0"/></radialGradient>\n'
        f' <radialGradient id="butterfly-glow">'
        f'<stop stop-color="#ffdc82" stop-opacity="0.38"/><stop offset="0.55" stop-color="#f2b955" stop-opacity="0.12"/><stop offset="1" stop-color="#f2b955" stop-opacity="0"/></radialGradient>\n'
        f' <linearGradient id="page-left" x1="0" y1="0" x2="1" y2="0">'
        f'<stop offset="0" stop-color="#e7d6b4"/><stop offset="0.78" stop-color="#f2e6cb"/><stop offset="1" stop-color="#cab38a"/></linearGradient>\n'
        f' <linearGradient id="page-right" x1="0" y1="0" x2="1" y2="0">'
        f'<stop offset="0" stop-color="#c8b187"/><stop offset="0.20" stop-color="#f1e4c7"/><stop offset="1" stop-color="#e3d1ac"/></linearGradient>\n'
        f' <linearGradient id="page-under" x1="0" y1="0" x2="1" y2="0">'
        f'<stop offset="0" stop-color="#b8a178"/><stop offset="1" stop-color="#d4c099"/></linearGradient>\n'
        f' <radialGradient id="page-wear" cx="0.5" cy="0.5" r="0.5">'
        f'<stop stop-color="#9e7a4f" stop-opacity="0.24"/><stop offset="0.65" stop-color="#9e7a4f" stop-opacity="0.08"/><stop offset="1" stop-color="#9e7a4f" stop-opacity="0"/></radialGradient>\n'
        f' <linearGradient id="dog-ear" x1="0" y1="0" x2="1" y2="1">'
        f'<stop offset="0" stop-color="#d8c39b"/><stop offset="1" stop-color="#bfa67c"/></linearGradient>\n'
        f' <linearGradient id="gutter-shadow" x1="0" y1="0" x2="1" y2="0">'
        f'<stop offset="0" stop-color="#3a291e" stop-opacity="0"/>'
        f'<stop offset="0.5" stop-color="#3a291e" stop-opacity="0.34"/>'
        f'<stop offset="1" stop-color="#3a291e" stop-opacity="0"/></linearGradient>\n'
        f' <clipPath id="card-clip"><rect width="{width}" height="{height}" rx="12"/></clipPath>\n'
        f' <g id="butterfly">'
        f'<path d="M0 1C-4-11-14-11-10-3q2 5 9 5c-10 0-7 9-2 5l3-4Q4 10 8 6Q10 2 1 2c8 0 12-7 8-9Q6-10 0 1Z" '
        f'fill="#f8c55a" stroke="#5a3b27" stroke-opacity=".58" stroke-width=".75" stroke-linejoin="round"/>'
        f'<path d="M-4.5-3.2c-2-1.8-4.5-1.6-4.2.3.3 1.4 2.2 1.8 4.2 1.3m9-1.6c2-1.8 4.5-1.6 4.2.3-.3 1.4-2.2 1.8-4.2 1.3" '
        f'fill="#fff0be" opacity=".62"/>'
        f'<path d="M0 4V-3m0 1-2-4m2 4 2-4" stroke="#7d5133" stroke-width=".95" stroke-linecap="round" fill="none"/>'
        f'</g>\n'
        f' <g id="butterfly-pale">'
        f'<path d="M0 1C-4-11-14-11-10-3q2 5 9 5c-10 0-7 9-2 5l3-4Q4 10 8 6Q10 2 1 2c8 0 12-7 8-9Q6-10 0 1Z" '
        f'fill="#f0a84c" stroke="#563623" stroke-opacity=".58" stroke-width=".75" stroke-linejoin="round"/>'
        f'<path d="M-4.5-3.2c-2-1.8-4.5-1.6-4.2.3.3 1.4 2.2 1.8 4.2 1.3m9-1.6c2-1.8 4.5-1.6 4.2.3-.3 1.4-2.2 1.8-4.2 1.3" '
        f'fill="#ffe19e" opacity=".56"/>'
        f'<path d="M0 4V-3m0 1-2-4m2 4 2-4" stroke="#75492d" stroke-width=".95" stroke-linecap="round" fill="none"/>'
        f'</g>\n'
        f' <g id="butterfly-glow-gold"><circle r="11.5" fill="url(#butterfly-glow)"/><use href="#butterfly"/></g>\n'
        f' <g id="butterfly-glow-pale"><circle r="11.5" fill="url(#butterfly-glow)"/><use href="#butterfly-pale"/></g>\n'
        f'</defs>\n'
        f'<g clip-path="url(#card-clip)">\n'
        f' <rect width="{width}" height="{height}" fill="url(#card-bg)"/>\n'
        f' <ellipse cx="380" cy="136" rx="260" ry="118" fill="url(#book-moon-glow)"/>\n'
        f' {stars_svg}\n'
        # Subtle moonlit meadow horizon strips on left & right of the book
        f' <path d="M0 226 Q92 212 184 228 L184 274 L0 274 Z" fill="#233238" opacity="0.55"/>\n'
        f' <path d="M576 228 Q668 212 760 226 L760 274 L576 274 Z" fill="#233238" opacity="0.55"/>\n'
        # Ambient moon-flowers with soft shine & drifting fireflies in the margins
        f' {_moon_flower(68, 224, 1.08, 0.90, 0, 0.0)}\n'
        f' {_moon_flower(118, 240, 0.84, 0.80, 1, 1.1)}\n'
        f' {_moon_flower(692, 224, 1.08, 0.90, 1, 0.6)}\n'
        f' {_moon_flower(642, 240, 0.82, 0.80, 0, 1.7)}\n'
        f' {_firefly(88, 162, 5.2, 0.85, 0, 0.2)}\n'
        f' {_firefly(148, 192, 4.2, 0.70, 1, 1.4)}\n'
        f' {_firefly(674, 178, 4.4, 0.75, 0, 0.9)}\n'
        # Soft drop shadow under the opened grimoire
        f' <rect x="190" y="34" width="388" height="220" rx="7" fill="#0b0d16" opacity="0.55"/>\n'
        # Ribbon bookmark dangling below the center spine
        f' <path d="M376 238 L385 238 L385 262 L380.5 256 L376 262 Z" fill="{ribbon}" stroke="#2b1e24" stroke-width="0.8"/>\n'
        # Leather book covers (left, spine, right) with subtle hinge creases & worn spine ribs
        f' <rect x="186" y="24" width="192" height="222" rx="5" fill="{binding}" stroke="#27231e" stroke-width="1.1"/>\n'
        f' <rect x="382" y="24" width="192" height="222" rx="5" fill="{binding}" stroke="#27231e" stroke-width="1.1"/>\n'
        f' <rect x="372" y="23" width="16" height="224" rx="3" fill="{binding_dark}" stroke="#27231e" stroke-width="1"/>\n'
        # Worn brass corner guards & embossed spine bands
        f' <path d="M192 30 h13 M192 30 v13 M192 240 h13 M192 240 v-13 '
        f'M568 30 h-13 M568 30 v13 M568 240 h-13 M568 240 v-13" '
        f'stroke="#d8b577" stroke-opacity="0.65" stroke-width="1.3" fill="none"/>\n'
        f' <path d="M374 36 h12 M374 44 h12 M374 226 h12 M374 234 h12" stroke="#d8b577" stroke-opacity="0.58" stroke-width="1.05"/>\n'
        # Left and right multi-sheet page stack edges (shows thick well-thumbed folio)
        f' <path d="M191 35 L197 35 L197 237 L191 235 Z" fill="#c7b28b" stroke="#7d6749" stroke-width="0.6"/>\n'
        f' <path d="M193 38 V235 M195 36 V236" stroke="#8f7755" stroke-opacity="0.55" stroke-width="0.5"/>\n'
        f' <path d="M191 235 L378 240 L378 243 L191 239 Z" fill="#baa47d"/>\n'
        f' <path d="M563 35 L569 35 L569 235 L563 237 Z" fill="#c7b28b" stroke="#7d6749" stroke-width="0.6"/>\n'
        f' <path d="M565 36 V236 M567 38 V235" stroke="#8f7755" stroke-opacity="0.55" stroke-width="0.5"/>\n'
        f' <path d="M382 240 L569 235 L569 239 L382 243 Z" fill="#baa47d"/>\n'
        # Underneath sheet peeking behind the dog-eared bottom-right corner
        f' <path d="M545 237 L563 237 L563 219 Z" fill="#cdb892" stroke="#8b7352" stroke-width="0.55"/>\n'
        # Gently worn open parchment pages
        f' <path d="{left_page_path}" fill="url(#page-left)" stroke="#8b7352" stroke-width="0.75" stroke-linejoin="round"/>\n'
        f' <path d="{right_page_path}" fill="url(#page-right)" stroke="#8b7352" stroke-width="0.75" stroke-linejoin="round"/>\n'
        # Subtle finger-thumbing patina, foxing spots, and faint ink smudge for lived-in feel
        f' <ellipse cx="218" cy="222" rx="34" ry="22" fill="url(#page-wear)"/>\n'
        f' <ellipse cx="536" cy="218" rx="36" ry="24" fill="url(#page-wear)"/>\n'
        f' <ellipse cx="212" cy="46" rx="22" ry="14" fill="url(#page-wear)"/>\n'
        f' <circle cx="344" cy="44" r="1.4" fill="#a88a60" opacity="0.32"/>\n'
        f' <circle cx="352" cy="48" r="0.9" fill="#a88a60" opacity="0.28"/>\n'
        f' <circle cx="206" cy="198" r="1.1" fill="#8f734e" opacity="0.26"/>\n'
        f' <circle cx="542" cy="148" r="1.2" fill="#9c7e56" opacity="0.28"/>\n'
        f' <circle cx="496" cy="224" r="1.6" fill="#6b5139" opacity="0.22"/>\n'
        # Small dog-eared fold on bottom-right corner with soft cast shadow
        f' <path d="M547 237 L546 222 L563 221 Z" fill="url(#dog-ear)" stroke="#8b7352" stroke-width="0.65" stroke-linejoin="round"/>\n'
        f' <path d="M547 237 L544 224 L546 222 Z" fill="#5b4331" opacity="0.22"/>\n'
        # Faint aged journal ruling lines & ornament divider on the parchment
        f' <path d="M208 130 H356 M208 147 H356 M208 164 H356 M208 181 H356" stroke="#b59a72" stroke-opacity="0.18" stroke-width="0.6"/>\n'
        f' <path d="M208 106 H362" stroke="#b59a72" stroke-opacity="0.58" stroke-width="0.8"/>\n'
        f' <path d="M285 102 l4 4 -4 4 -4 -4 Z" fill="#b59a72" opacity="0.75"/>\n'
        f' <path d="M396 86 H548 M396 184 H548" stroke="#b59a72" stroke-opacity="0.50" stroke-width="0.8"/>\n'
        # Tiny hand-drawn compass rose mark beside the bottom-left folio
        f' <g transform="translate(348 216)" stroke="#8a7254" stroke-opacity="0.52" stroke-width="0.75" fill="none" aria-hidden="true">'
        f'<circle r="6"/><path d="M0-8V8M-8 0H8M-4-4L4 4M-4 4L4-4"/>'
        f'<circle r="1.3" fill="#8a7254" fill-opacity="0.55"/></g>\n'
        # Center spine crease shadow
        f' <rect x="372" y="32" width="16" height="207" fill="url(#gutter-shadow)"/>\n'
        f' <path d="M380 33 V239" stroke="#5b4331" stroke-opacity="0.45" stroke-width="0.9"/>\n'
        # Small pressed blue moon-flower illustration on upper-right of right page
        f' <g transform="translate(522 61) scale(0.75)" opacity="0.90" aria-hidden="true">'
        f'<circle cx="0" cy="-2" r="11" fill="url(#card-flower-glow)" class="flower-shine-0" style="animation-delay:0.8s"/>'
        f'<path d="M0 0v9m0 0-3.2-2.2M0 9l4-3.8" fill="none" stroke="#5c7858" stroke-width="1.3" stroke-linecap="round"/>'
        f'<path d="M0-1c-5 1-5-3-2-3-1-3 3-4 4-1 3-1 4 3 1 4 0 3-3 3-3 0Z" fill="#6387e3"/>'
        f'<circle cx="0.4" cy="-2" r="1.1" fill="#f7e29c"/>'
        f'</g>\n'
        # Left & right page typography
        f' <g font-family="system-ui,-apple-system,Segoe UI,sans-serif">\n'
        f'  <text x="208" y="59" fill="#7d4b3a" font-size="9" font-weight="700" letter-spacing="0.8">{eyebrow}</text>\n'
        f'  <text x="208" y="89" fill="#261d17" font-size="22" font-family="Georgia,serif">{title}</text>\n'
        f'{desc_svg}'
        f'  <text x="208" y="220" fill="#826b50" font-size="10" font-family="Georgia,serif" font-style="italic">{folio}</text>\n'
        # Right page pill + ledger metadata
        f'  <rect x="396" y="48" width="84" height="22" rx="11" fill="#262e46" stroke="#eac98e" stroke-opacity="0.65" stroke-width="0.9"/>\n'
        f'  <text x="438" y="62.5" text-anchor="middle" fill="#f2dfb8" font-size="10.5" font-weight="600">{live_label}</text>\n'
        f'  <circle cx="401" cy="112" r="4" fill="{lang_color}"/>\n'
        f'  <text x="411" y="116" fill="#261d17" font-size="12.5" font-weight="700">{escape(language)}</text>\n'
        f'  <text x="396" y="140" fill="#47382c" font-size="11.5">{commits_text}</text>\n'
        f'  <text x="396" y="162" fill="#47382c" font-size="11.5">{stars_text}</text>\n'
        f'  <text x="396" y="212" fill="#6e533d" font-size="10.5" font-weight="600">{live_host}</text>\n'
        f' </g>\n'
        # Golden butterflies drawn in the moonlit air when the repo has stars
        f' {butterflies_svg}\n'
        f'</g>\n'
        f'<rect x="0.5" y="0.5" width="{width - 1}" height="{height - 1}" rx="11.5" '
        f'fill="none" stroke="#4a566d" stroke-opacity="0.72"/>\n'
        f'</svg>\n'
    )
    ElementTree.fromstring(svg)
    return svg


def render_all_cards(payload: dict, out_dir: Path) -> list[Path]:
    index = _repo_index(payload)
    out_dir.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []
    for project in FEATURED_PROJECTS:
        svg = render_project_card(project, index.get(project["repo"]))
        target = out_dir / f"{project['slug']}.svg"
        target.write_text(svg, encoding="utf-8", newline="\n")
        written.append(target)
    return written


def parse_args(argv=None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Render Frieren-themed SVG project cards from assets/stats.json."
    )
    parser.add_argument(
        "--stats-in",
        default="assets/stats.json",
        help="Path to stats JSON payload (default: assets/stats.json).",
    )
    parser.add_argument(
        "--out-dir",
        default="assets/cards",
        help="Output directory for generated SVG cards (default: assets/cards).",
    )
    return parser.parse_args(argv)


def main(argv=None) -> None:
    args = parse_args(argv)
    stats_path = Path(args.stats_in)
    payload = json.loads(stats_path.read_text(encoding="utf-8"))
    written = render_all_cards(payload, Path(args.out_dir))
    print(f"Rendered {len(written)} project cards to {args.out_dir}")


if __name__ == "__main__":
    main()
