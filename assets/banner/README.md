# Annual Frieren Profile Banners

This folder stores the watercolor layers used by [`scripts/render_banner.py`](../../scripts/render_banner.py) to compose [`assets/frieren-banner.svg`](../frieren-banner.svg) daily.

> **Note:** The banner artwork layers in this directory (`bg.webp`, `fg.webp`, `sprite.webp`, and yearly `<year>/` scenes) are **AI-generated** original illustrations styled after *Frieren: Beyond Journey's End* watercolor backgrounds (not anime stills), post-processed and composited into a self-contained animated SVG.

## How Year Selection Works

- `scripts/render_banner.py` checks `assets/banner/<year>/` for `bg.webp`, `fg.webp`, and `sprite.webp`, falling back per-file to the root `assets/banner/` layers when a year-specific override is absent.
- `sprite.webp` (`424×194` RGBA, 4-frame walking cycle) is shared across all years.
- The rendered SVG stays self-contained (inline WebP data URIs + pure CSS animations, `prefers-reduced-motion` supported, `< 300 KB` budget).

To preview or re-render any year locally:

```bash
python scripts/render_banner.py --assets-dir assets/banner --out assets/frieren-banner.svg --date 2026-06-15
python scripts/render_banner.py --assets-dir assets/banner --out assets/frieren-banner.svg --date 2027-01-02
```

---

## Banner Archive

### 2026 (Default Fallback) — Alpine River Valley
- **Theme:** Classic Frieren journey valley — misty snow-capped alpine peaks, ruined stone aqueduct on the left hillside, winding valley river, distant hilltop walled town, and cool sage/wildflower foreground strip.
- **Layers:**
  - Backdrop (`1200×400` RGB): [`bg.webp`](./bg.webp)
  - Foreground (`1320×156` RGBA): [`fg.webp`](./fg.webp)
  - Shared sprite (`424×194` RGBA): [`sprite.webp`](./sprite.webp)

![2026 Alpine River Valley Backdrop](./bg.webp)

---

### 2027 — Fire Goat & Thesis Year (Terracotta Highlands)
- **Theme:** Year of the Fire Goat (丁未) + Thesis chapter — warm sunlit terracotta and golden-ochre highlands, limestone scholar's library and copper-domed observatory tower above an arched stone bridge, dry-stone shepherd walls with grazing highland goats, and distant layered mesas under an apricot-cream sky.
- **Layers:**
  - Backdrop (`1200×400` RGB): [`2027/bg.webp`](./2027/bg.webp)
  - Foreground (`1320×156` RGBA): [`2027/fg.webp`](./2027/fg.webp)
  - Shared sprite: inherits [`sprite.webp`](./sprite.webp)

![2027 Terracotta Highlands Backdrop](./2027/bg.webp)
