# 赛得航竞争情报 · Saidehang Competitive Intelligence

Trilingual (中文 / English / Français) competitor-intelligence site for 赛得航科技（上海）有限公司 / CEDRAT TECHNOLOGIES (Shanghai): piezo fast steering mirrors, amplified and pre-stressed actuators, controllers and precision motion systems.

## What's inside

| File | Contents |
|---|---|
| `index.html` | The whole app (single page, no build step) |
| `seed.json` | All data: competitors, products and specs, prices, sources, verification log, battlecards, SEO / social audit, AI-answer snapshots |
| `fr.json` | French translations, keyed by the English text (interface and data). Text without an entry falls back to English. |

Every spec carries a source id, a check date and a confidence level. Missing data is shown as “未公开 / Not publicly available”.

## Views

Dashboard · Competitor database · Product & spec comparison (CSV / Excel export) · Market map · Gaps & opportunities · SEO & social (site audit, Baidu page-1 snapshot, Bilibili, AI-answer visibility) · Sales battlecards · Sources & evidence log · Admin · 30-day plan

## Running it

Serve the folder with any static server (the page loads `seed.json` with `fetch`, so opening the file directly from disk will not work):

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Outside the Claude artifact viewer the page is read-only: shared edits, flags, roles, the AI-answer tracker history and the “Analyse with Claude” button need the Claude runtime and are hidden automatically.

## Updating data

Edit `seed.json`. When you add or change English text, add its French version to `fr.json` (key = exact English text). Add a source to `sources`, reference it by id in each spec value (`{"v": "...", "s": "S12", "c": "high", "chk": "2026-12-08"}`), and add a line to `changelog`.

## Data notes

Snapshot dates: specs checked up to 2026-12-08; SEO and AI-answer measurements are single snapshots from 2026-12-08 and vary by location and session. Contains competitor contact details collected from public websites — keep the repository private.
