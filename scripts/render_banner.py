"""Compose the daily animated Frieren walking banner SVG.

Pure Python stdlib (no Pillow required in CI). Reads pre-processed WebP layers
from assets/banner/ (bg.webp, fg.webp, sprite.webp), places Frieren along the
valley path according to the day of the year, applies a subtle seasonal tint,
and shifts the foreground wildflower strip for gentle 1.0x parallax.
"""

from __future__ import annotations

import argparse
import base64
from datetime import date, datetime, timezone
from pathlib import Path

VIEW_W = 1200
VIEW_H = 400
FRAME_COUNT = 4
SLOT_W = 106
SLOT_H = 194
FEET_Y = 382
SPRITE_Y = FEET_Y - SLOT_H + 2
X_MIN = 36
X_MAX = VIEW_W - SLOT_W - 36
FG_W = 1320
FG_H = 156
FG_Y = VIEW_H - FG_H
FG_PARALLAX = FG_W - VIEW_W  # 120 px


def is_leap_year(year: int) -> bool:
    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)


def year_progress(target_date: date) -> tuple[float, int, int]:
    """Return (progress 0..1, day_of_year, days_in_year)."""
    doy = target_date.timetuple().tm_yday
    diy = 366 if is_leap_year(target_date.year) else 365
    progress = max(0.0, min(1.0, doy / diy))
    return progress, doy, diy


def seasonal_tint(progress: float) -> tuple[str, float, str]:
    """Return subtle (hex_color, opacity, season_name) wash for year progress."""
    if progress < 0.16 or progress >= 0.91:
        return ("#C9D9F2", 0.16, "Winter")
    if progress < 0.41:
        return ("#F6DFEA", 0.10, "Spring")
    if progress < 0.66:
        return ("#FFF5DC", 0.08, "Summer")
    return ("#EBC99D", 0.14, "Autumn")


def _encode_file(path: Path) -> str:
    return base64.b64encode(path.read_bytes()).decode("ascii")


def resolve_layer(assets_dir: Path, year: int, filename: str) -> Path:
    """Return assets_dir/<year>/<filename> if present, else assets_dir/<filename>."""
    yearly = assets_dir / str(year) / filename
    if yearly.is_file():
        return yearly
    return assets_dir / filename


def build_banner_svg(assets_dir: Path, target_date: date) -> str:
    progress, doy, diy = year_progress(target_date)
    x_pos = round(X_MIN + (X_MAX - X_MIN) * progress)
    fg_x = round(-FG_PARALLAX * progress)
    bar_w = round(VIEW_W * progress)
    tint_color, tint_opacity, season_name = seasonal_tint(progress)

    bg_b64 = _encode_file(resolve_layer(assets_dir, target_date.year, "bg.webp"))
    fg_b64 = _encode_file(resolve_layer(assets_dir, target_date.year, "fg.webp"))
    sprite_b64 = _encode_file(resolve_layer(assets_dir, target_date.year, "sprite.webp"))

    label = (
        f"Frieren strolling across a valley with her suitcase "
        f"({target_date.isoformat()}, day {doy} of {diy}, {season_name})"
    )
    date_text = f"{target_date.strftime('%b')} {target_date.day}, {target_date.year} · Day {doy}/{diy}"

    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VIEW_W} {VIEW_H}" width="{VIEW_W}" height="{VIEW_H}" role="img" aria-label="{label}">
  <defs>
    <clipPath id="sprite-window">
      <rect x="0" y="0" width="{SLOT_W}" height="{SLOT_H}" />
    </clipPath>
    <radialGradient id="shadow-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#3E3630" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#3E3630" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="cloud-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
      <stop offset="50%" stop-color="#FBF8F3" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="mist-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#EDF2FA" stop-opacity="0" />
      <stop offset="50%" stop-color="#EDF2FA" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#EDF2FA" stop-opacity="0" />
    </linearGradient>
    <style>
      .walk-strip {{ animation: walk-cycle 1.6s steps({FRAME_COUNT}) infinite; }}
      .walk-bob {{ animation: bob 0.8s ease-in-out infinite; }}
      .shadow-pulse {{ transform-origin: {SLOT_W // 2}px {SLOT_H - 2}px; animation: shadow-b 0.8s ease-in-out infinite; }}
      .cloud-a {{ animation: cloud-drift-a 38s linear infinite; }}
      .cloud-b {{ animation: cloud-drift-b 52s linear infinite; }}
      .mist {{ animation: mist-drift 28s ease-in-out infinite; }}
      .petal {{ animation: drift 13s linear infinite; }}
      .petal-2 {{ animation: drift2 17s linear infinite; }}
      .fg-sway {{
        transform-origin: 600px {VIEW_H}px;
        animation: flora-sway 7.5s ease-in-out infinite;
      }}
      .date-stamp {{
        font-family: Georgia, "Times New Roman", serif;
        font-size: 13.5px;
        letter-spacing: 0.04em;
        fill: #4A5568;
        fill-opacity: 0.78;
      }}
      @keyframes walk-cycle {{
        from {{ transform: translateX(0px); }}
        to {{ transform: translateX(-{SLOT_W * FRAME_COUNT}px); }}
      }}
      @keyframes bob {{
        0%, 100% {{ transform: translateY(0px); }}
        50% {{ transform: translateY(-2.2px); }}
      }}
      @keyframes shadow-b {{
        0%, 100% {{ transform: scaleX(1); opacity: 0.92; }}
        50% {{ transform: scaleX(0.88); opacity: 0.72; }}
      }}
      @keyframes cloud-drift-a {{
        from {{ transform: translateX(-160px); }}
        to {{ transform: translateX(1360px); }}
      }}
      @keyframes cloud-drift-b {{
        from {{ transform: translateX(1320px); }}
        to {{ transform: translateX(-240px); }}
      }}
      @keyframes mist-drift {{
        0%, 100% {{ transform: translateX(-30px); opacity: 0.65; }}
        50% {{ transform: translateX(45px); opacity: 0.95; }}
      }}
      @keyframes drift {{
        0% {{ transform: translate(0px, 0px) rotate(0deg); opacity: 0; }}
        15% {{ opacity: 0.85; }}
        85% {{ opacity: 0.85; }}
        100% {{ transform: translate(-240px, 150px) rotate(130deg); opacity: 0; }}
      }}
      @keyframes drift2 {{
        0% {{ transform: translate(0px, 0px) rotate(0deg); opacity: 0; }}
        20% {{ opacity: 0.75; }}
        80% {{ opacity: 0.75; }}
        100% {{ transform: translate(-320px, 120px) rotate(-145deg); opacity: 0; }}
      }}
      @keyframes flora-sway {{
        0%, 100% {{ transform: skewX(0deg) translateX(0px); }}
        33% {{ transform: skewX(0.65deg) translateX(1.8px); }}
        66% {{ transform: skewX(-0.55deg) translateX(-1.5px); }}
      }}
      @media (prefers-reduced-motion: reduce) {{
        .walk-strip, .walk-bob, .shadow-pulse, .cloud-a, .cloud-b, .mist, .petal, .petal-2, .fg-sway {{
          animation: none;
        }}
      }}
    </style>
  </defs>

  <!-- 1. Cohesive watercolor valley backdrop -->
  <image href="data:image/webp;base64,{bg_b64}" x="0" y="0" width="{VIEW_W}" height="{VIEW_H}" preserveAspectRatio="xMidYMid slice" />

  <!-- 2. Slow ambient cloud wisps and valley river mist -->
  <ellipse class="cloud-a" cx="0" cy="48" rx="170" ry="24" fill="url(#cloud-grad)" />
  <ellipse class="cloud-b" cx="0" cy="28" rx="130" ry="18" fill="url(#cloud-grad)" style="animation-delay:-18s;" />
  <ellipse class="mist" cx="620" cy="185" rx="340" ry="22" fill="url(#mist-grad)" />

  <!-- 3. Subtle seasonal atmospheric tint ({season_name}) -->
  <rect x="0" y="0" width="{VIEW_W}" height="{VIEW_H}" fill="{tint_color}" fill-opacity="{tint_opacity}" />

  <!-- 4. Drifting moon-flower petals -->
  <g fill="#B8CCF2" opacity="0.82">
    <ellipse class="petal" cx="980" cy="70" rx="3.2" ry="1.8" />
    <ellipse class="petal-2" cx="760" cy="115" rx="2.6" ry="1.5" style="animation-delay:-5s;" />
    <ellipse class="petal" cx="520" cy="55" rx="3.0" ry="1.6" style="animation-delay:-9s;" />
    <ellipse class="petal-2" cx="1120" cy="145" rx="2.8" ry="1.6" style="animation-delay:-2s;" />
  </g>

  <!-- 5. Frieren strolling right with suitcase (positioned by day of year) -->
  <g transform="translate({x_pos}, {SPRITE_Y})">
    <ellipse class="shadow-pulse" cx="{SLOT_W // 2}" cy="{SLOT_H - 2}" rx="34" ry="7" fill="url(#shadow-grad)" />
    <g class="walk-bob">
      <g clip-path="url(#sprite-window)">
        <image class="walk-strip" href="data:image/webp;base64,{sprite_b64}" x="0" y="0" width="{SLOT_W * FRAME_COUNT}" height="{SLOT_H}" />
      </g>
    </g>
  </g>

  <!-- 6. Foreground wildflower and grass strip (daily 1.0x parallax + gentle wind sway) -->
  <g class="fg-sway">
    <image href="data:image/webp;base64,{fg_b64}" x="{fg_x}" y="{FG_Y}" width="{FG_W}" height="{FG_H}" opacity="0.96" />
  </g>

  <!-- 7. Subtle date stamp in the top-right sky -->
  <text class="date-stamp" x="{VIEW_W - 24}" y="30" text-anchor="end">{date_text}</text>

  <!-- 8. Minimal year-progress hairline -->
  <rect x="0" y="396" width="{VIEW_W}" height="4" fill="#F5F5F7" fill-opacity="0.28" />
  <rect x="0" y="396" width="{bar_w}" height="4" fill="#7498D6" fill-opacity="0.88" />
</svg>
'''


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets-dir", type=Path, default=Path("assets/banner"))
    parser.add_argument("--out", type=Path, default=Path("assets/frieren-banner.svg"))
    parser.add_argument(
        "--date",
        type=str,
        default="",
        help="ISO date YYYY-MM-DD (defaults to today in UTC).",
    )
    args = parser.parse_args()

    target_date = (
        date.fromisoformat(args.date)
        if args.date
        else datetime.now(timezone.utc).date()
    )
    svg = build_banner_svg(args.assets_dir, target_date)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(svg, encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
