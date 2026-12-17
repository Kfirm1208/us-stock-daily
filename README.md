# US Stock Market Daily Summary

## Running in the cloud (GitHub Actions + GitHub Pages)
- Runs automatically at 06:30 Thailand time, Tuesday–Saturday (`.github/workflows/daily.yml`), or on demand via **Actions → Daily US stock report → Run workflow**
- The dashboard is published at `https://<username>.github.io/<repo-name>/` · past reports are committed to `reports/` and `data/` (the last 90 days are kept; change this with `keep_days` in `config.json`)
- First-time setup: **Settings → Pages → Source = GitHub Actions**
- (Optional) AI news summary by Claude: **Settings → Secrets and variables → Actions → New repository secret** named `ANTHROPIC_API_KEY`

## Search
The search box at the top of the dashboard finds any of ~635 symbols: S&P 500 stocks, popular ETFs, major world indices, and gold / oil / crypto / USD-THB. Type a symbol or a name (`AAPL`, `nasdaq`, `ทองคำ`), then use ↑↓ and Enter, or press `/` to jump to the box. Each symbol opens with its chart, indicators, short- and long-term scores, and can be added to the comparison chart. Links such as `.../#s=AAPL` open that symbol directly.

The list lives in `universe.json` (edit it to add or remove symbols). Scores are percentile-based across the whole list. Per-symbol data is written to `reports/s/` on each run and published to Pages, but not committed.

## Running locally (optional)
```
pip install -r requirements.txt
python daily_report.py          # builds the report -> reports/index.html
```
Options: `--no-ai` (skip the Claude news summary), `--no-news` (skip news)

## Files
| File | Purpose |
|---|---|
| `universe.json` | Every symbol the search box can find |
| `config.json` | Watchlist of stocks / indices / ETFs, RSS news sources, AI settings (add or remove symbols here) |
| `daily_report.py` | Fetch prices → compute indicators → score → fetch news → summarize → build HTML |
| `template.html` | Dashboard layout |
| `reports/dashboard.html` | Latest report · `reports/report_YYYY-MM-DD.html` = past reports |
| `data/YYYY-MM-DD.json` | Each day's numbers and news (for further analysis) |
| `.github/workflows/daily.yml` | GitHub Actions schedule and GitHub Pages deployment |

## How scores are calculated (0–100)
**Short term**: price vs SMA20/50 (30) · 1-week / 1-month momentum relative to the other symbols (25) · MACD (20) · RSI (15) · volume (10)
**Long term**: price vs SMA200 + SMA50/200 (25) · 1-year return / 3-year CAGR (30) · Sharpe + max drawdown (25) · low volatility (10) · distance from 52-week high (10)
≥70 Attractive · 55–70 Accumulate / watch · 40–55 Neutral · <40 Caution

## AI news summary with Claude (optional)
Run `pip install anthropic`, then sign in to the Claude Console with `ant auth login` (or set `ANTHROPIC_API_KEY`).
Without it, the report uses a rule-based summary instead.
API usage is billed to your Claude Console account (not a claude.ai plan).

> This is a statistical analysis tool based on historical data. It is not investment advice.
