# US Stock Market Daily Summary

## Running in the cloud (GitHub Actions + GitHub Pages)
- Runs automatically at 06:30 Thailand time, Tuesday–Saturday (`.github/workflows/daily.yml`), or on demand via **Actions → Daily US stock report → Run workflow**
- The dashboard is published at `https://<username>.github.io/<repo-name>/` · each day's numbers and news are committed to `data/` (the last 90 days are kept; change this with `keep_days` in `config.json`) and can be opened from the report picker (`?date=YYYY-MM-DD`)
- First-time setup: **Settings → Pages → Source = GitHub Actions**
- (Optional) AI news summary by Claude: **Settings → Secrets and variables → Actions → New repository secret** named `ANTHROPIC_API_KEY`

## Search
The search box at the top of the dashboard finds any of ~635 symbols: S&P 500 stocks, popular ETFs, major world indices, and gold / oil / crypto / USD-THB. Type a symbol or a name (`AAPL`, `nasdaq`, `ทองคำ`), then use ↑↓ and Enter, or press `/` to jump to the box. Each symbol opens with its chart, indicators, short- and long-term scores, and can be added to the comparison chart. Links such as `.../#s=AAPL` open that symbol directly.

The list lives in `universe.json` (edit it to add or remove symbols). Scores are percentile-based across the whole list. Per-symbol data is written to `frontend/public/data/s/` on each run and published to Pages, but not committed.

## How it works
1. **Python** (`stock_report/`) downloads prices and news, computes indicators and scores, and writes JSON to `frontend/public/data/`.
2. **Next.js** (`frontend/`) is a static site (`output: "export"`) that loads that JSON in the browser and draws the charts with Chart.js.
3. **GitHub Actions** runs both and publishes `frontend/out/` to GitHub Pages. No server is needed.

## Running locally (optional)
```
pip install -r requirements.txt
python -m stock_report          # writes data/ and frontend/public/data/
cd frontend
npm install
npm run dev                     # http://localhost:3000  (or: npm run build -> static site in out/)
```
Python options: `--no-ai` (skip the Claude summary), `--no-news` (skip news), `--no-universe` (watchlist only, much faster),
`--config FILE` (use another config), `--out DIR` (write data/ and site data somewhere else, e.g. for testing).
`python daily_report.py` still works and does the same thing.

## Project structure
```
config.json            settings: watchlist, benchmark, scoring weights/labels, news feeds, AI, history length
universe.json          every symbol the search box can find
stock_report/          Python package - one module per job
  config.py            loads config.json on top of built-in defaults (DEFAULTS lists every setting)
  prices.py            price history from Yahoo Finance
  indicators.py        SMA, RSI, MACD, volatility, Sharpe, drawdown, beta ...
  scoring.py           short- / long-term scores and labels
  news.py              RSS news: categories, sentiment, impact (keyword lists live here)
  summary.py           rule-based summary + optional Claude summary
  site.py              writes the JSON the website reads (latest.json, days/, s/)
  pipeline.py          runs all the steps in order
  cli.py               command-line options
frontend/              Next.js + TypeScript website (static export)
  app/                 layout, page, globals.css (colours, layout, mobile rules)
  components/          Dashboard (state + URL), Header, Search, Overview, Compare, Detail, News, Summary ...
  lib/                 types.ts (data shape), data.ts (loading), chart.ts (Chart.js setup + plugins),
                       format.tsx (numbers, scores, labels), search.ts
  e2e/                 browser test run in CI (Playwright)
tests/                 Python unit tests (no internet needed): pytest
.github/workflows/     daily.yml = scheduled build + Pages deploy, tests.yml = tests + site build + browser test on every push
data/                  generated daily summaries (committed)
```

### Common changes
| To change | Edit |
|---|---|
| Symbols on the main page | `watchlist` in `config.json` |
| Symbols you can search | `universe.json` |
| Score weights, label names / thresholds, unscored symbols | `scoring` in `config.json` |
| News sources, how old news may be, how many to show | `news_feeds`, `news_max_age_hours`, `news_max_items` |
| News categories or positive / negative words | constants at the top of `stock_report/news.py` |
| Claude model / effort, or turn AI off | `ai_summary` in `config.json` |
| A new indicator | `stock_report/indicators.py`, then use it in `scoring.py` and show it in `frontend/components/Detail.tsx` |
| Page look | `frontend/app/globals.css`; a tab's content: its file in `frontend/components/` |

## How scores are calculated (0–100)
**Short term**: price vs SMA20/50 (30) · 1-week / 1-month momentum relative to the other symbols (25) · MACD (20) · RSI (15) · volume (10)
**Long term**: price vs SMA200 + SMA50/200 (25) · 1-year return / 3-year CAGR (30) · Sharpe + max drawdown (25) · low volatility (10) · distance from 52-week high (10)
≥70 Attractive · 55–70 Accumulate / watch · 40–55 Neutral · <40 Caution (thresholds and the 40/60 short/long mix are set in `config.json`)

## AI news summary with Claude (optional)
Run `pip install anthropic`, then sign in to the Claude Console with `ant auth login` (or set `ANTHROPIC_API_KEY`).
Without it, the report uses a rule-based summary instead.
API usage is billed to your Claude Console account (not a claude.ai plan).

> This is a statistical analysis tool based on historical data. It is not investment advice.
