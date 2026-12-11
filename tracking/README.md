# Weekly tracking

The **Tracking** tab of the site (`#tracking`) reads `data/tracking/history.json`.
Each ISO week has a folder `data/tracking/raw/<YYYY-Www>/`; `node tracking/build.mjs` turns it into
`data/tracking/snapshots/<week>.json` and rebuilds `history.json`.

| When | Who | What | Raw file |
|---|---|---|---|
| Every Monday 01:17 UTC | GitHub Actions (`.github/workflows/tracking.yml`, free) | database quality | `dbq.json` |
| | | competitor-site watch (new model codes, new PDFs) and dead-link check | `watch.json` (+ `data/tracking/watch-state.json`) |
| | | international AI models via GitHub Models (no web search) | `intl.json` |
| **5th of each month**, 09:37 Paris | Claude scheduled task, built-in browser on Alex's computer | Baidu mobile results, 9 keywords + 3 brand queries | `serp-mobile.json` |
| | | Baidu desktop results, only if www.baidu.com shows no captcha | `serp-pc.json` |
| | | Baidu AI search (文心助手) answers to the 12 questions in `seed.json` → `ai.prompts` | `ai-wenxin.json` |
| same monthly run | same Claude task | Doubao, DeepSeek, Kimi, Yuanbao (only where already logged in) | `ai-<engine>.json` |
| | | monthly review + verified database updates | `data/tracking/reviews/<YYYY-MM>.json`, `seed.json` |

## Monthly browser run (Claude)

The Claude run is **monthly** (5th of each month) to save usage; the GitHub part stays weekly and free.
Every Claude run does steps 1–6 **and** the monthly steps 7–10, whatever the weekday.


Rules: never solve a captcha, never sign in or type a password, never click anything that submits, buys or
sends. If a page is blocked, record `blocked` and move on. Every number stays traceable to the page it came from.

1. `git pull` on `main`. `WEEK=$(node -e "import('./tracking/brands.mjs').then(m=>console.log(m.isoWeek(m.today())))")`, `mkdir -p data/tracking/raw/$WEEK`.
2. Load the browser tools (ToolSearch `mcp__remote-devices__Claude_Browser__`). If they are missing or cannot reach
   the computer, write `data/tracking/raw/$WEEK/notes.json` = `{"notes":["Browser scan missed: computer offline"]}`,
   run `node tracking/build.mjs`, commit, push, and stop.
3. **Baidu mobile:** open `https://m.baidu.com/`. Run the output of `node tracking/browser-js.mjs serp` with the
   JavaScript tool (it starts the scan and returns at once). Every 30 s evaluate `window.__serp`
   until it is not null (a hidden browser pane is slow: allow up to 8 minutes). Save the JSON as
   `serp-mobile.json`, adding `"by":"browser scan"`.
4. **Baidu desktop:** open `https://www.baidu.com/s?wd=%E5%BF%AB%E5%8F%8D%E9%95%9C`. If the title or URL shows a
   captcha (安全验证), skip desktop this week. Otherwise open `https://www.baidu.com/`, run the same script and save
   `serp-pc.json`.
5. **Baidu AI search:** open `https://chat.baidu.com/search?word=test` (it lands on wenxin.baidu.com). Store the answer
   script once: `localStorage.setItem('__ans', <output of node tracking/browser-js.mjs answer>)`.
   Then for each prompt in `seed.json` → `ai.prompts`: navigate to `https://chat.baidu.com/search?word=<q>`,
   wait 20 s, run `new Function('return '+localStorage.getItem('__ans'))()`. If `chars` is 0, wait 10 s and run it
   once more. Save `{eng:"wenxin", at:<date>, by:"browser scan", items:[{pid,q,...result}]}`
   as `ai-wenxin.json`.
6. `node tracking/build.mjs`, then commit `data/` and push to `main` (pull --rebase first).

## Monthly steps (every Claude run)

7. Other AI engines: for each of `https://www.doubao.com/chat/`, `https://chat.deepseek.com/`, `https://www.kimi.com/`,
   `https://yuanbao.tencent.com/` — if the page shows a login wall, note it and skip. Otherwise ask the 12 questions
   (new chat each time), wait for the answer to finish, run the answer script (store it in that site's localStorage
   first) and save `ai-<engine>.json` (engine ids: doubao, deepseek, kimi, yuanbao).
8. Read the month's snapshots. Write `data/tracking/reviews/<YYYY-MM>.json`:
   `{"month":"YYYY-MM","text":{"zh":"…","en":"…","fr":"…"}}` — what moved on Baidu and in AI answers, what changed at
   competitors, and 3 concrete actions. Facts only from the snapshots and official pages.
9. Competitor watch alerts of the month: open each official page, and only when a new model, spec or PDF is confirmed
   on the maker's own site, update `seed.json` with a new source (`S###`, official URL, access date) and a
   `changelog` entry (zh + en) with `"by": "Analyst"`. Keep tool names out of anything shown on the site. Add French for any new English text to `fr.json`.
10. Rebuild, commit, push. Then republish the Claude artifact https://claude.ai/artifact/U9ny9eTLNafR7QdNmun5bt
    (read it first) with `index.html`, `seed.json`, `fr.json` and `data/tracking/history.json`.
