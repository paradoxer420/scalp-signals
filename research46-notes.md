# research46 notes (2026-12-09): reading before any test. Nothing has been run.

Asked: "research and come up with something useful, be innovative". Then: "dont test before ample research and resources".
Sources were read by subagents; points marked [summary] rest on a model summary of a page, not on its text.

## What the reading says

| Idea | Source | Verdict for us |
|---|---|---|
| Quarter-hour effect (first 10 s of each 15 min) | arXiv 2607.09426, Kim and Hansen | Edge is about 0.5 bps gross per trade vs 5 bps taker fee. Dead for us. Not tested after Oct 2024. |
| CTREND trend factor (28 indicators) | Fieberg et al. JFQA 2025; revisit arXiv 2611.01951 (Wang, Pang) | Revisit: net of costs NEGATIVE on the full universe (-0.87%/week at 30/40 bps); positive only after dropping event coins. Data ends 2022. Needs market cap and 3,000 coins; candles cannot replicate it. Skip. |
| Funding-rate z-score, cross-sectional long/short, 3-day hold | github.com/OctopusTakopi/funding-rate-alpha (one author, in-sample mostly) | Net Sharpe 1.42 at 4 bps one-way, but two thirds of the return is 2020-21; without them Sharpe 0.77 (t 1.63); 2024 was -38%. Weekly hold was the worst cell. The 23 bps breakeven is pooled with 2020-21 and the author charged no slippage; without 2020-21 it is +3.7 bps/day, so at our costs (10-15 bps one-way) it is probably a loss. |
| Top-trader positioning rank (same repo, section 11) | same repo | The one signal the author calls real: IC +0.013 (t 4.4), survives OI and return controls, deciles +4.2 bps/day, Sharpe 0.82, but turnover only 19% of a leg per day (funding signals 49-61%). Low turnover is what matters when fees are the enemy. WE HOLD THE DATA: metrics-1h.jsonl has 256 coins, hourly, from 2021-12-12, with open interest, top-trader position ratio and all-accounts ratio. A ranked version across coins is a different test from wh1 (per-coin trigger). Catch: about 4.5 years only, so the older half is short; count trades first. |
| Funding level at 1 h to 8 h horizon | same repo | Grows only after 2024 (1h spread 8.6 bps vs 4.3 bps fee); upper bound, assumes fill at the settlement print. Not usable by a person at a phone. |
| Reversal, OI change, composites, carry-to-risk, cross-venue, settlement capture, weekly hold | same repo | Author's own tests failed them. Do not repeat. |
| Cross-sectional momentum | Han, Kang, Ryu (via search) | Weak after costs; time-series momentum is the strong one (we already tested: research44). |
| Short-term reversal / liquidity provision | Bianchi et al.; Riksbank WP 413 | Premium sits in small illiquid pairs, where costs are worst. |
| MAX / lottery effect | Zhang "MAX momentum"; Grobys and Junttila | In crypto it is momentum (extreme winners keep winning), not reversal. Nobody tested it on perpetuals. Untested lead, needs a daily MAX sort. |
| BTC leads altcoins | Kurihara and Matsumoto; Guo et al. | High-frequency, strongest in small coins; regime dependent; no cost test seen. |
| Hour-of-day returns | Baur et al. 2019 | Anomalies are not persistent. Skip. |
| Pairs / cointegration | arXiv 2109.10662; QFE 2026 copula paper on Binance perps | Costs and design decide it; net evidence on perps is thin. |
| Funding carry (cash and carry) | BitMEX, Amberdata, The Block | Compressed since 2024; the trade needs spot plus perp and capital. Not a signal. |
| Overfitting | Bailey and Lopez de Prado deflated Sharpe | We already count about 5,800 variants; the bar must rise with the count. |

Could not read: SSRN 6701738 (HTTP 403), original CTREND PDF (404).

## Candidate 1 (recommended): positioning rank, market neutral, pre-registered
- Each day at 00:00 UTC rank the top 30 (point-in-time) by the top-trader position ratio relative to the coin's own 30-day mean; long the lowest-crowded fifth, short the most-crowded fifth, hold 3 days. Same costs and pass bar as below. Max 4 variants (hold 1/3/5 days; raw level vs relative). Check trade count first; fail on count if under 200.

## Candidate 2 (only second): funding z-score swing
Independent replication of the funding z-score swing with OUR costs, pre-registered:
- Data we hold: funding-all.json (653 coins, 8-hourly, 2020 on) and klines-1d-all.json (delisted coins included).
- Decide at 00:00 UTC, hold 3 days, top 30 coins by trailing dollar volume, quintile legs, dollar neutral.
- Costs 0.05% taker + 0.05% slippage per side, funding paid and received.
- Variants (max 4): hold 1 / 3 / 5 days; signal = 90-day z-score of funding vs raw level.
- Pass bar (fixed before running): positive net in both halves (split 2022-10-01), positive from 2025-03-20 on, positive at 2x costs, 200+ position-opens, and positive when 2020-21 are dropped.
- Honest prior: more likely to fail than pass. If it passes it is a basket of about 12 short and long perps held 3 days, not a one-tap signal, so it would go on the page as a paper-only card.

## Round 2 reading (same day, after "read more first")
Perplexity tools failed (401 invalid key), so this round is web search only.
| Idea | Finding |
|---|---|
| Top-trader long/short ratio as predictor | No peer-reviewed test found. One small blog test (3,915 hourly readings, OKX/Bitget/Gate, about 100 hours of one week) found no edge. The only serious support is the single-author GitHub repo. Prior is weak. |
| Token unlocks | Vendor stats (90% negative, 72.5% lower after a month, median -16% vs BTC). The one backtest on 59 Binance perps had 22 tradable short events, -86.6% drawdown, and its own author rejected it as a standalone short. We hold no unlock calendar. |
| Binance listings / delistings | Spot listing first-day gains 22.7% (Binance) per a working paper; no perp event study. Already covered by research16 (new listings). |
| Momentum after 2022 | Mixed: one repo says it flatlined 2023-24 and crashed 2025-26, another says it held; Grobys and Sandretto: survivor-coin cross-sectional momentum not different from zero 2017-2024. Matches our research44. |
| BTC intraday momentum | Shen, Urquhart, Wang (Financial Review 2022): first half-hour predicts last half-hour on a volume clock, driven by liquidity provision. Small per-trade edge like the quarter-hour effect; not cost-tested in the paper. |
| Stablecoin supply, ETF flows | ETF flows follow price (DWF Labs); stablecoin signals only in vendor backtests (Artemis, 5 chains gave 84% of return). Not testable with our data. |
| Altseason / BTC dominance | Practitioner commentary only; no backtests; rotation has weakened. |
| AutoQuant (arXiv 2512.22476) | Fee-only backtests overstate returns; double screening reduces drawdown but not returns; residual overfitting stays. Supports our cost rule. |
| Retail perp traders | Hyperliquid study (Jia et al., AFT 2026): immediacy costs, liquidations and fees move wealth away from retail. Supports caution. |

RESULT 2026-12-09 (test run after "Run the test"): all 6 variants of the positioning rank FAILED, see research46-output.txt and the README. Candidate 2 was not run.

Net: nothing found has strong post-2022, after-cost support on data we hold. The positioning rank is still the only untested idea with a data-on-disk, low-turnover argument, but its evidence is one author.
