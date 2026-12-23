# Scalp Signals: how to use

Open-source only: TradingView Lightweight Charts (Apache-2.0) + Binance public market data (no API key, no login, the app cannot trade for you).

## Start
Double-click `start.bat` (needs Python, already installed). Browser opens at http://localhost:8765. Leave the window open.
Click **Enable alerts** once: you get a beep + notification when a fresh swing entry or CME gap setup appears.

## 2026-12-07: money-losing strategies removed from the app
Removed: the scalp signal room (trend-flip, pullback, squeeze, NR7), Snipe, funding squeeze and basis fade, plus the Now, Backtest, Best-coins and Setup memo panels that only served them. Rule used: lost money after fees in the tests. Not win rate: the swing book wins about 26% of trades and still makes money, and no money-making rule on the site won more than half.
Kept: the daily swing book, the CME gap fade (paper only: 122 test trades, under the 200 minimum), chart, market state, scanner. Old paper-log entries stay on the device and in "Copy log".
**The sections below that describe the removed parts are research history, not the current app.** The old app is commit `dc838f6`.

## The strategy (3 confirmations, all must agree)
| | LONG | SHORT (futures only) |
|---|---|---|
| 1 Trend | EMA9 > EMA21 | EMA9 < EMA21 |
| 2 Value | Price > VWAP | Price < VWAP |
| 3 Momentum | RSI14 between 50 and 70 | RSI14 between 30 and 50 |

A signal fires on the candle where the third check flips to true. Stop = 1.5 x ATR, target = stop x Reward:Risk (default 1.5). Fee gate: if the target is smaller than 2x round-trip fees, the app says SKIP.

## Quality filter (checkbox, on by default)
Extra confirmations picked by `research.mjs` (backtests 12 filters + all pairs on 50 futures coins, with an out-of-sample split; rerun it with `node research.mjs`):
- 5m: ADX(14) > 25 and the signal candle closes in the top/bottom 40% of its range.
- 15m: ADX > 20 and Supertrend(10,3) agrees.
- 1h: price on the right side of EMA200 and strong close.
Uncheck it to see raw signals. Swing bias (4h/1d columns) is a separate manual check.

## What the bigger test found (research2.mjs, 50 futures coins, 16 days of 5m / 47 days of 15m / 187 days of 1h)
Settings were chosen on the older 60% of time and graded on the newer 40%. Pooled over all coins, quality-filtered signals: profit factor 5m 0.91 then 1.16, 15m 0.91 then 0.96, 1h 0.95 then 1.08 (older then newer). No exit setting (stop size, reward:risk, hold time) and none of 8 extra filters (stochastic RSI, Bollinger %B, OBV, volatility regime, BTC regime, RSI slope, RSI band, 4h trend) held up. The earlier "profit factor 1.37" on 5m came from a 5-day window and mostly did not repeat. Signals did best in the recent strong sell-off, so treat this as a trend-following tool that loses in chop. Per-coin profit factors (15-30 trades) are mostly noise.

## Pullback strategy (default in the app, switch with the Strategy dropdown)
Rules: trend (EMA21 above EMA50 and rising, mirror for shorts), price dipped to the EMA21 within the last 6 candles with RSI cooled to 45 or less, trigger candle closes beyond the previous candle's extreme with RSI turning; stop just beyond the pullback extreme (0.8-3 ATR), target 2x the stop distance, exit after 40 candles.
Tested with research3.mjs on 50 futures coins (16 days of 5m, 47 days of 15m, 187 days of 1h), settings picked on older data and graded on newer: default settings gave profit factor 0.95 (5m), 0.91 (15m), 0.89 (1h) on the newer data. Of 138-144 setting combinations per timeframe, only 21-31% were profitable on newer data and the median was 0.91-0.95. The best-looking combinations on older data fell apart on newer data (1h: 1.13 then 0.42). Shorts worked better than longs in the recent sell-off. Conclusion: no proven edge; use it to learn and paper-trade, not as a money machine.

## Your routine (per trade)
1. Pick 5m (or 1m) and watch the Scanner. Wait for LONG/SHORT in the Signal column.
2. Click that coin. Check: green "Fee gate passed", Signal age 0 or 1 candle, backtest panel not deep red.
3. Place it yourself on Binance: limit/market at Entry, stop-loss at Stop, take-profit at Take profit, size from the Size line (risks only your Risk %). Always set the stop on the exchange.
4. If neither hit after 30 candles, close it. Don't move the stop away. Stop for the day after 3 losses in a row or -3% account.
5. Paper-trade (Binance Spot Testnet / Futures Testnet) 50+ trades before real money, then start tiny.

## Honest warning
Backtests on the last ~500 candles (about 2 days on 5m) were mixed: some coins net positive, others negative, and at the normal 0.1% spot fee most 1m trades are blocked by the fee gate. 3 indicators confirming is not an edge by itself, nothing here is "perfect", and scalping loses money to fees for most people. Lower fees (BNB discount, maker orders, futures ~0.02%) matter more than any indicator. Change **Fee %/side** to your real fee. Re-check the Backtest panel per coin/timeframe; trade only pairs where Net is positive and Profit factor above 1.3.

## Regime filter (experimental checkbox, off by default; research4.mjs)
Idea built from the earlier findings: only take pullbacks WITH the market (top-50 breadth, bullish minus bearish coins on 1h, at least 50% in the trade's direction) and only the weakest third of coins for shorts or strongest third for longs (24h return). Fixed variants, older 60% vs newer 40%, 50 coins: 5m passed both halves (older 1.09, newer 1.22 at 0.05% fees), 15m and 1h did not (newer 0.87 and 0.66). 1 of 18 tests passing is what luck alone produces, so it stays an experiment. Choppy-market-only trading was the worst bucket on 5m/15m (older 0.74 / 0.80). Fees matter: at 0.02% per side every variant improves but only that same 5m cell stays above 1 on both halves.

## Auto strategy, market state, watchlist (latest update)
- **Auto (default):** picks the strategy per timeframe from what did better on the OLDER data of the 50-coin test (research6.mjs): 5m Trend-flip, 15m and 1h Pullback. On the NEWER data that gave profit factors 1.21 / 0.91 / 0.89, so only 5m is above 1. Requiring a trending market ("trade only with the market") made newer-data results worse (5m trend-flip 1.21 down to 0.85), so Auto does NOT gate on market state.
- **Range-market strategy tested and rejected** (research5.mjs): mean-reversion at Bollinger bands in low-ADX markets lost on both halves in every version (profit factor 0.73 to 0.94), so it is not in the app.
- **Market state badge:** top-50 coins bullish vs bearish on 1h. Context only; it did not improve results in tests.
- **Coins (20/30/50) and Watchlist** (extra crypto USDT perpetuals, e.g. AAVE,SUI): fewer coins is lighter on your phone and on Binance's rate limit. **Settings are remembered** on the device.

## Min win % filter (research7.mjs)
"Min win %" (default 90) hides every coin whose backtest with the current strategy did not win at least that share of 10+ trades. It applies to Can enter now, the scanner and the best-coins chart. Set it to 0 to go back to the profit-factor filter. In the 50-coin test (Auto strategies, older data) no coin reached 90%: best 52-59%, median 35-40%. A coin's older win rate did not predict its newer win rate (correlation 0.04 on 5m, -0.11 on 15m, 0.27 on 1h). These strategies win about 40% of the time on purpose and pay back about 2:1, so a 90% win rate would need tiny targets, which was not tested here.

## Signal room, six strategies, paper tracker (latest update)
- **Six strategies feed the signal room** (research8.mjs, 50 coins, older 60% / newer 40% of the data, fee 0.05% per side): trend-flip (with quality filter), pullback, **breakout** (first close beyond the previous 20-candle high/low, ADX>20), **supertrend** flip (price on the right side of EMA50), **squeeze** (Bollinger squeeze then a close outside the band), **VWAP reclaim** (VWAP cross with the trend). Extras use stop 1.5 ATR, target 1.5x.
- **Honest result:** all six lost on the older data (profit factor 0.75-0.96 on every timeframe). Only four setups made money on the newer data: trend-flip 5m 1.21 and 1h 1.09, squeeze 1h 1.05, VWAP reclaim 1h 1.05. None made money on both halves. Every signal row shows "tested older / newer" (green both, yellow newer only, red neither).
- **Room menu:** All strategies / Newer-data winners (picked with hindsight) / just the Strategy dropdown. **Min win %** now defaults to 0 (profit-factor rule); at 90 the room is empty because no coin ever reached 90%.
- **Paper trading log (the workflow that matters):** every signal the room shows while the app is open is logged on the device with entry/stop/target and settled by later candles (stop first if both hit; closed after 30/40 candles). It builds a live forward test per strategy: judge them by that, not by backtests. Clear log button resets it.

## Tweaks tested (research9.mjs): nothing improved the results
Fixed in advance, 50 coins, older 60% vs newer 40%, 0.05% fee per side, profit factor (older / newer):
- **Confluence (several of the six strategies agree within 3 candles).** 5m: any 0.82/0.98, 2+ 0.81/0.94, 3+ 0.89/0.82. 15m: any 0.87/0.91, 2+ 0.90/0.93, 3+ 0.96/0.95 (a small steady improvement, still under 1). 1h: any 0.89/1.02, 2+ 0.85/1.01, 3+ 0.88/0.98. No reliable gain.
- **Trade management** (breakeven after +1R, breakeven plus a 3R target, trailing stop): every version was below 1 on the older data on all timeframes (0.71-0.93). On 1h the newer data showed 1.05-1.08, the older did not, so it looks like market regime, not a fix.
- **What the app does with it:** when strategies agree on a coin the room shows ONE row tagged "N agree". The paper log records every strategy's own signal AND a separate "2+ agree" entry, so the live forward test settles whether agreement matters.

## If the app feels stuck (fixes in the latest update)
- The scanner used to re-analyze every coin inside its sort, hundreds of times per refresh; it now analyzes each coin once (refresh 71 ms down to 25 ms on a PC) and the signal room is computed in small slices (longest freeze 17 ms from cold).
- Refreshes no longer pile up on a slow connection, one hung request can no longer stall a refresh (12 s timeout), polling is every 30 s (signals use closed candles), and problems show in the status line ("data error ... rate-limited", "error: ...") instead of failing silently.
- The offline helper now falls back to its saved copy after 4 s and always checks for a fresh page. Close and reopen the app while online to pick all of this up.

## The unorthodox one: panic fade ("ovx"), and the two that did not make it (research10-output.txt)
Three unconventional ideas were tested with fixed definitions, 50 coins, older 60% vs newer 40%, fee 0.05% per side, profit factor older / newer:
- **Overextension / panic fade (added):** price 3+ ATR from the EMA21 with RSI 22 or lower (or 78+), then a candle back the other way. 5m 1.23 / 0.50, 15m 1.06 / 0.60, 1h 0.90 / 0.73. It was the best on older data (the rule I set in advance), then collapsed on newer data: the usual sign of a lucky fit. It fires rarely (0.04-0.37 signals per coin per day).
- **Liquidity sweep (stop-run reversal), not added:** 5m 0.92 / 0.85, 15m 0.77 / 0.78, 1h 0.88 / 0.93. Steady small loser.
- **Exhaustion fade (6 same-direction candles then a reversal candle), not added:** 5m 0.82 / 0.73, 15m 0.86 / 0.70, 1h 0.87 / 0.87.
Nothing "works like magic": none of the seven strategies made money on both halves of the data. The paper log forward-tests the panic fade like the rest.

## 48-hour check: who stays, who goes (research11.mjs, fresh candles 2026-11-25 16:20 to 2026-11-27 16:20 UTC, 50 coins, fee 0.05% per side)
Profit factor for the last 48 hours, all three timeframes pooled (above 1 made money): supertrend 1.30, pullback 1.27, trend-flip 1.18, breakout 1.15, **MACD flip 1.14 (new)**, **NR7 breakout 1.13 (new)**, squeeze 1.04, VWAP reclaim 0.99, funding fade 0.96, RSI2 0.94, panic fade 0.71.
- **Rule (set before looking):** remove a current strategy if its pooled 48-hour profit factor is below 1; add new candidates only if they were at least 1 over the same 48 hours. **Removed:** VWAP reclaim, panic fade. **Added:** MACD flip (histogram crosses zero with the EMA50 trend), NR7 breakout (close beyond the narrowest-range candle of 7). **Tested, not added:** RSI2 (0.94) and a funding-rate fade (0.96, a different kind of information: crowd positioning).
- **Honest limits:** 48 hours is one short market mood and sits inside the "newer data" used before, so it is not independent proof; most trend strategies made money in a strong move and tend to give it back. On the older data all four new candidates still lost (profit factor 0.74-0.95 older, 0.84-1.03 newer). Signals now show "tested older / newer · 48h". The paper log is still the real test: use **Copy log** to save or share it. Removed strategies stay in old log entries as "(removed)".

## Weekly review, unseen week 27 Nov 16:20 UTC to 4 Dec (research12.mjs, research13.mjs; 50 coins, 20,919 trades, fee 0.05% per side, next-candle entry)
This week was the first data none of my earlier decisions had seen, so it is a genuine forward test of the system.
- **Pooled, all strategies: profit factor 0.92** (a net loss after fees). By timeframe: 5m 0.85, 15m 1.01, 1h 0.97. Long 0.87, short 0.98.
- **By strategy (pooled over timeframes):** trend-flip 1.05, NR7 0.99, squeeze 0.96, pullback 0.95, supertrend 0.84, breakout 0.85, MACD flip 0.82. The three "winners" of the previous 48-hour check (supertrend, MACD flip, breakout) were the worst this week: **recency chasing failed.** Of the earlier scores, the older-data ranking predicted this week best (rank correlation 0.51), the 48-hour score weakly (0.32), the newer-data score not at all (-0.05).
- **Strategy agreement did not help:** trades where 2+ other strategies agreed scored 0.86, alone 0.95. Market breadth in the trade's direction barely mattered (0.94 with vs 0.91 against).
- **Can a model rank trades?** A logistic regression on 26 features known at signal time had AUC 0.516 on the newer 40% of the old data (top 20% no better than the rest) and 0.533 on the unseen week (top 20% profit factor 0.98 vs 0.80 bottom 20%). It ranks in one test and not the other, so it was NOT added (my rule: it must rank in both).
- **Fees are the main enemy.** Profit factor by stop size is ordered the same way in all three splits (older / newer / unseen week): stop under 0.4%: 0.55 / 0.53 / 0.65; 0.4-0.7%: 0.72 / 0.75 / 0.80; 0.7-1%: 0.83 / 0.92 / 0.81; 1-1.5%: 0.88 / 1.00 / 0.86; 1.5%+: 0.86 / 0.97 / 0.99. A 1%-risk simulation of every signal lost about 63% of the account in the week; restricting to 15m/1h with stops of 1%+ lost about 1% (taker) or gained about 2.5% (maker); with only trend-flip, pullback, squeeze and NR7 the unseen week was 1.12 but the simulation lost 22%, i.e. noise. Honest summary: nothing is proven, the best rule only lowers the loss.
- **Changes made:** removed breakout, supertrend and MACD flip (poor on older data AND the unseen week); the room now shows 15m and 1h only (5m is a checkbox); new **Min stop %** (default 1.0) hides signals whose stop is so tight that fees eat over 10% of the risk; "N agree" is no longer a quality sign or a sort key; every signal shows "tested older / newer / week"; a note warns that many same-direction signals are one bet (take about 3 at once).
- **Maker orders:** entering and exiting at the target with limit orders (0.02% instead of 0.05%) would have saved about 0.04% per trade in the test (it ignores trades a limit order misses).
- **Web research (secondary sources, unverified):** intraday crypto costs can erase most of the edge (a 2026 arXiv paper puts break-even near 0.4% per trade for BTC at 0.1% fees); next-bar execution cost about a third of the measured edge in one guide; the chance of picking an overfit strategy rises fast with the number of strategies tried (deflated Sharpe ratio, probability of backtest overfitting); meta-labeling is a known technique but "not a silver bullet".

## Setup memo (tap any signal in the room)
Built from a research-memo framework (skeptical quant, capital preservation first). What it keeps, and how each idea is made honest here:
- **Facts vs narrative:** every number comes from Binance public data (candles, funding, open interest, long/short ratio, 24h volume). Social momentum is not measured and the memo says so.
- **Missing data is flagged, never guessed:** token supply, circulating vs fully diluted value, unlock cliffs, emissions, order-book depth, news and regulation show as "MISSING DATA - HIGH RISK" (with CoinGecko / tokenomist.ai links for the supply part).
- **Bull case vs bear case:** two columns built from the same facts. The bear column always includes the strategy's tested profit factors (older / newer / unseen week), the fee burden in R, the break-even win rate at a 2R target, a correlated-signals warning, and the unmeasured narrative risk.
- **Asymmetry first, after fees:** targets at 1:2 and 1:3 with the net R after fees, the cost of a full stop-out, the break-even win rate, and position size from your account and risk %.
- **Exact trigger and invalidation:** enter only within 0.25R of the signal price; the stop level; and a thesis-invalidation level (a close beyond the EMA50), plus a time stop.
- **Positioning read:** regime (trending / range / transition from ADX), BTC and market state, funding, perp-vs-index basis, open interest change against price change (new longs, short covering, new shorts, capitulation), account long/short ratio, and where the targets sit relative to the last 100-candle range (stops cluster beyond obvious highs and lows).
- **Capital-preservation gate:** 8 pass/fail checks (fees under 0.25R, minimum stop, swing alignment, not on the crowded side of funding, regime fit, strategy made money on the unseen week, 24h volume at least $50M, at most 3 signals sharing a direction). It is a checklist, not a prediction: in the unseen-week test even strict filters only reduced the average loss.
- **Funding and open interest are context only.** A funding-fade strategy was tested (profit factor 0.96 over 48 h, 0.77-0.93 older) and had no edge.

## Event strategies: funding squeeze and basis fade (research14.mjs, research14-output.txt)
Both lost after fees in the older and newer halves (profit factor 0.79-0.90), so they are shown red-tagged and only to be forward-tested in the paper log. Funding squeeze: predicted funding beyond 0.05% in the last 1-15 min before settlement. Basis fade: perp premium 0.15%+ and turning back (perp only, no spot leg). They appear only when the event is live, with a time stop. Not testable with candles: DEX oracle lag, iceberg/spoof detection.

## CME gap fade (research15.mjs) and new listings (research16.mjs)
CME gap, tested with Binance BTC/ETH candles standing in for CME (about 2 years, 109 weekends x 2 coins, fee 0.05% per side): fading the weekend move back toward the Friday 16:00 CT close, entered 30 min after the Sunday 17:00 CT reopen when the gap is 1%+, target = full fill, stop = max(1%, half the distance), 24 h limit. Profit factor 1.23 older half / 1.27 newer half (n=122); 2%+ gaps 1.46 / 1.39 (n=58). Momentum into the gap lost (0.37-1.13). Caveats: 18 variants were tried, BTC and ETH weekends are correlated, and the proxy is not the real CME price. Shown in the room only on Sundays 30-90 min after the reopen; paper-log it before trusting it.
New perp listings: fading or following a 3%+ move in the first 20 min had no edge (fade PF 1.01 / 0.96, follow 0.96 / 1.07, n=285; survivorship bias). Not added. The spot/DEX discount leg, on-chain liquidation clusters and cross-stablecoin lead-lag cannot be tested with this data.
Event rows ignore extreme readings (predicted funding over 0.5%, premium over 2%): the tests never covered them and they look like broken or illiquid pricing (seen live: -10% funding, -24% premium).

## Swing book: daily trend-following (research17.mjs, research18.mjs) and the page re-ordering
The scalp room lost slightly after fees on the unseen week (pooled PF 0.92), so the page now leads with a daily-trend "Swing book". Rule: long when the daily close is above EMA50 and EMA20 is above EMA50 (short is the mirror), enter at the next day's open, stop 3 ATR(14) away (entries whose stop is over 20% away are skipped), exit when the condition breaks or the stop hits, fee 0.05% per side.
- 25 coins with 300+ daily candles (1,300 days, 2022-10 to 2026-12), 577 trades with the 20% stop cap: profit factor 2.60 older half / 1.42 newer half; win rate 25%. Without shorts the newer half was only 1.16, so keep shorts on. The newer half earned less than the older one (sum of per-trade account gains with 0.5% risk each: 56% older, 16% newer).
- Tried and rejected in the same test: Donchian 20/10 channel (works but not chosen: EMA20/50 has the larger sample), EMA50/100 (PF 1.04 / 0.98 in the newer half, no edge).
- Caveats: today's biggest coins only (dead coins missing, which flatters longs), perpetual funding not modelled, trades across coins are correlated (max 10 open, 0.5% risk each), 18+ strategy variants were tried across all research files.
- The page recomputes the rule live from the daily candles it already loads, shows fresh entries (opened in the last 2 days), keeps older open trends in a collapsed list, and pings on a new fresh entry when alerts are on. Settings are collapsed, and a "Today" verdict is at the top.

### Swing funding costs (research19.mjs) and the forward log
Real Binance funding history applied to the 577 swing trades (longs pay, shorts receive): average cost 0.18% per trade over an 18-day hold; profit factor 1.88 overall, 2.49 older half, 1.39 newer half (was 1.94 / 2.60 / 1.42). The funding caveat is therefore small, not zero.
The page keeps a **forward log** in this device's localStorage (`swing_log`): every fresh swing entry seen on the page (within 2 days of the flip) is recorded once, then settled from later daily candles by the same rule. It shows closed trades' profit factor and the account effect at 0.5% risk each. Judge the strategy on this after 20+ closed trades. It only records while the page is open near the flip day, and it is per device.

## BTC as the direction decision maker, and lagging coins (research20.mjs, research20-output.txt)
- **BTC as a gate does not help.** Swing trades that agreed with BTC's daily trend (EMA20/50) scored PF 1.76 overall but 0.67 in the newer half; mixed-BTC trades 3.23, against-BTC 1.62. So BTC is shown as the headline context on the page, not used as a filter.
- **Lagging coins:** on 1,300 days / 25 coins, swing entries where the coin trailed BTC over the prior 20 days scored 2.68 vs 1.46 for leaders (older 4.02 vs 1.58, newer 1.48 vs 1.38), but on the page's own 500-day / 50-coin sample the order reverses (1.86 vs 2.17). Not robust: the row shows a neutral "lags BTC / leads BTC" tag and the order is unchanged.
- **Intraday catch-up (1h, 187 days):** after a BTC 4h move of 1.0 / 1.5 / 2.5%, entering the coins that had moved less than a quarter of BTC's move in BTC's direction for 6 h: PF 0.85 / 0.90 / 0.99 (control, all coins 0.79-0.85), never above 1 in both halves. Not added.

Update: the BTC headline and the lags/leads-BTC tags were removed from the page at the owner's request. research20 stays as the record of what was tested (BTC alignment did not help; lag effect not robust; intraday catch-up lost).

## Snipe: coin news pumps/dumps, enter on the pullback (research21.mjs, research22.mjs)
News sources the page reads with no key: Binance announcements (listings 48, delistings 161, news 49; the CMS feed allows browser access) and CoinDesk / Cointelegraph / Decrypt through the free rss2json proxy (the CryptoCompare news API now needs a key; the three RSS feeds have no CORS headers of their own). Headlines are matched to coins by ticker (uppercase, ambiguous ones excluded, `$TICKER` always) or name for ~30 big coins; headlines are escaped before display.
The detector: a coin moves 3%+ in two 15m candles on 3x volume. Coin-specific = its move differs from BTC's over the same candles by 2+ points (own choice, untested); market-wide spikes are listed but not logged. Plan: limit entry at a 40% retrace, stop at 80%, target the peak, 4 h limit. Rows in the pullback zone are logged to the paper log as `snp`.
Tests (698 Binance announcements since 2024-06 on coins with a perp today, survivorship bias, 5m candles, fee 0.05%/side):
- Continuation after the pullback (your design): PF 0.36 (older 0.36 / newer 0.35); at a 50% retrace with stop at the open 0.41; up-spikes 0.30, down-spikes 0.45 (listing events 0.30-0.55). Price-only spikes on 15m (no news): 0.68-0.79.
- Fade the spike instead (post-hoc idea, stricter): PF 0.65 / 0.64. Also a loss.
- News does raise the odds of a spike: 57% of announcements were followed by a 3%+ 30-min move vs 42% for the same coin and hour a week earlier. It does not turn into profit after fees.
So the category is red-tagged and exists to collect live paper results; delist events under variant B showed PF 1.60 on only 27 trades, which is noise.

## Stress test of the swing book and project rules (research23.mjs, journal/2026-12-06-swing-postmortem.md, CLAUDE.md)
Adopted from a pasted quant checklist: extra slippage, regime split, purged split, worst-10% post-mortem, and written project rules (CLAUDE.md). 577 trades, 25 coins:
- Slippage 0.05 / 0.1 / 0.2% per side (+0 / 0.3 / 0.5% on stop fills): PF 1.89 / 1.84 / 1.75; newer half 1.38 / 1.34 / 1.27. Survives.
- Purged split (older = fully closed before the cut, newer = entered 20+ days after it): 1.57 / 1.34.
- Regimes (with 0.1% slippage): by entry year 2023 2.27, 2024 2.78, **2025 0.98 (flat)**, 2026 1.64; volatility terciles 1.96 / 2.52 / **1.17**; longs 2.27, **shorts 1.21**; BTC aligned 1.66, mixed 3.07, against 1.52.
- Post-mortem: the worst 10% (avg -13% per trade) are mostly stop-outs (43% vs 5% overall) with short holds (8 vs 18 days), slightly higher volatility coins; no strong clustering by coin or month. No rule change made.

## Daily pullback-resume (research25/26) and microstructure translations (research24)
Invented after the swing results, so judged strictly. Rule: in an established daily trend (close vs EMA50, EMA20 vs EMA50, same state two days running) a day that dips to the EMA20 and closes back above it (short: mirror) with a bullish body is an entry at the next open; stop = lower of the last two days' lows minus 0.5 ATR (skip if over 20% away); exit when the trend state breaks or the stop hits. Costs: 0.05% fee + 0.1% slippage per side, 0.3% worse stop fills.
- 25 coins, ~1,300 days: n=595, PF 1.90 (older 1.87 / newer 1.92), positive every year (2023 1.72, 2024 1.93, 2025 2.17, 2026 1.72). Slippage 0.2%/0.5%: 1.82; 0.3%/1%: 1.72. Purged split 1.41 / 1.96. Volatility terciles 2.01 / 1.90 / 1.84. Longs 2.61, shorts only 1.16.
- 55% of its entries overlap trades the flip rule already takes; the non-overlapping 45% alone give PF 2.12 (n=270). Flip baseline on the same sample: 1.88.
- Caveats: survivorship (today's biggest coins), correlated coins, many variants tried across the project. On the page it is a second entry type in the Swing book with its own forward-log tag; trust only the forward log.
- research24 (taker-buy flow absorption and pushes on 50 coins, 1h and 15m): PF 0.65-0.90 everywhere, no edge. The 1m spot-vs-perp lead-lag part returned NaN (spot data did not load), so it is untested. Order-book edges (micro-price, OBI, VPIN) cannot be tested with candles.

## Probability study of the swing book (research27-31, lib27.mjs)
Question: can a better strategy be built from probability and the history we have? Answer: not one that beats the current book with statistical support. What was measured (fees 0.05%/side, slippage 0.1%/side, 0.3% worse stop fills, actual funding, cap of 10 open, 0.5% risk, mark-to-market equity; `node test27.mjs` checks the simulator):
- **Reproduction**: pullback n=595 PF 1.90, flip n=569 PF 1.88, same as research25/26. Combined book (839 trades, pullback skipped inside an open same-direction flip): 31% a year in BOTH halves, max drawdown 21%, Sharpe 1.16. Equal-weight buy and hold of the same coins: +126% a year in the older half, 0% with a 59% drawdown in the newer.
- **Timing null** (random state-on days, same coins and sides): flip entry timing adds nothing (p 0.58), the edge is being in trends with a stop and an exit; pullback-resume timing does add value (p 0.01, both halves, longs and shorts). A first version of this test (random day inside the same episode) was biased by hindsight on episode length and was replaced (noted in research27.mjs).
- **Hazard**: the chance a trend state ends tomorrow falls from 17.8% (day 1) to 10.6% (days 2-3), 5.7%, 3.7%, 2.8%. Entering on a random day of a trend older than 30 days loses (PF 0.6), but real pullback signals in old trends did fine (n=28, PF 2.67), so an age filter does nothing (paired odds 0.55).
- **Portfolio**: flip alone Sharpe 1.04 (newer half 0.45), pullback alone 1.02 (older half 0.67), together 1.16 and steadier. Shorts add ~3% a year (longs-only 33%): they are a hedge for flat/down markets, kept. Cap 10 costs about 14 points of CAGR versus taking every signal (45%) but also risk.
- **Not better than the book** (post-hoc items judged strictly): Donchian 55/20, Donchian 20/10, momentum z-score, 2-of-3 and 3-of-3 ensembles (all lower Sharpe, paired odds 0.01-0.08; Donchian as a second signal 0.28); ranking by relative strength (0.11); walk-forward ridge model of trade quality (PF up, return down, coefficients flip sign between halves, paired odds 0.24-0.76); volatility targeting (no effect); 20 positions at 0.25% instead of 10 at 0.5% (Sharpe 1.15 vs 1.16, same shape: it just dials return and drawdown down together). Ranking low-z60 first showed Sharpe 1.24 vs 1.16 (odds 0.93 at cap 10, nothing at cap 20, better in 3 of 5 years): with ~27 variants tried it is expected noise, so NOT adopted.
- **Plateau (research30)**: all 27 neighbours of EMA 20/50 + 3 ATR stop are profitable (Sharpe 0.26-1.30, median 0.99; current 1.16 is in the upper part). Slower EMAs (70) are clearly worse, faster ones slightly better but not in both halves, so no change. By the pre-set rule (70% of books with Sharpe >= 0.9) it is NOT a clear plateau (59%).
- **Funding carry** (spot long + perp short) was looked at and dropped: majors paid only 0.01-0.03% a day (4-12% a year, 3% in 2026) before about 0.5% round-trip costs.
- **Sizing**: Kelly on the R-multiples (win 24%, avg win 3.06R, avg loss 0.46R, expectancy 0.39R) gives 10% per trade for independent bets, meaningless with ~11 correlated positions open. Bootstrap of the book's own daily returns (research31): at 0.5% risk a typical year +30%, bad year -16%, 17% of years lose money, typical worst drawdown 17%, 15% chance of a drawdown over 25%; at 1% the drawdown over 25% has 79% odds. The page now has a risk-per-trade selector (0.25-1%, default 0.5%) that resizes the trades and shows these odds.
- Caveats: 4 years, one market cycle, today's biggest coins only (long side flattered, shorts understated), strongly correlated coins, about 27 variants tried in research27-29.

## 2026-12-07: a scalp signal card is back, labelled as losing (research34)
Four scalp rules, written down before the download, on 18 months of 1h and 6 months of 15m candles, 151 coins (delisted ones included), with fee, slippage, worse stop fills and funding:

| Rule | Trades | Profit factor, all | Older half | Newer half |
|---|---|---|---|---|
| F: the old app's best mix (15m + 1h) | 80,280 | 0.82 | 0.86 | 0.81 |
| **P1: 1h pullback-resume with the daily trend** | 5,227 | 1.05 | 1.18 | **0.90** |
| P2: 15m pullback-resume with the 4h trend | 5,197 | 0.81 | 0.73 | 0.89 |
| P3: P1 with a 2R target | 6,776 | 0.88 | 0.86 | 0.90 |

**None passes** (rule: above 1 in both halves). P1 is the least bad and is on the page because a scalp signal was asked for: red card, paper log only. Its last three quarters all lost; wins 23%; longs 1.26, shorts 0.91. `node test34.mjs` checks that the page gives the same signals and results as the tested code.

## 2026-12-07: fair daily study (research32, research33)
**The swing book's earlier figures were flattered.** They came from testing on today's biggest coins. On every coin perp including the 135 delisted ones, taking each month's 50 biggest (fees, slippage, funding):

| Swing book, top 50 | Before Oct 2022 | Oct 2022 on |
|---|---|---|
| Profit factor per trade | 2.95 | 1.01 |
| Portfolio per year (cap 10, 0.5% risk) | +46% | -1% |

By year at 0.5% risk: 2020 +10%, 2021 +142%, 2022 0%, 2023 +11%, 2024 -16%, 2025 +7%, 2026 -5%. Top 25 did a little better since Oct 2022 (PF 1.13, +6% a year). The research27-31 odds (a typical year +30%) should not be trusted.

**Four new ideas**, written down before the data was downloaded:

| Idea | Per year | Worst drop | Sharpe | Verdict |
|---|---|---|---|---|
| A weekly 28-day momentum, long 10 / short 10 | 36% | 47% | 0.90 | fails: older half lost |
| B weekly funding carry | 18% | 63% | 0.62 | fails: newer half lost |
| C momentum plus carry | 45% | 41% | 1.21 | passes, then fails with double slippage (2022-24 about flat) |
| D1 new-listing fade hedged with BTC | 14% | 26% | 0.72 | **passes, also with double slippage** |

D1: short a new coin perp at the open of its 8th day, buy the same dollars of BTC, stop if the coin rises 50%, close both after 30 days. 643 listings: wins 65%, average +5.9% per pair, profit factor 1.41, 29% stopped. On the page as a red, paper-only card. No new crypto coin has been listed on Binance futures since 2026-10-01, so it is idle now. `node test35.mjs` checks the page against the tested code.

## 2026-12-07: six rules from an online search (research35); none passed
Hourly candles, point-in-time top 30 with delisted coins, fee + slippage + funding. Pass = above 1 in both halves since June 2025 and above 1 on 2022 to May 2025 (never seen by any intraday rule before).

| Rule | 2022 to May 2025 | Since June 2025 (halves) |
|---|---|---|
| R1 BTC 21-23 UTC | 0.53 | 0.59 / 0.30 |
| R2 fade hourly shocks, BTC hedged | 0.71 | 0.56 / 0.88 |
| R3 noise-band momentum | 0.72 | 0.89 / 0.77 |
| R4 Larry Williams breakout | 0.81 | 0.97 / 0.82 |
| R5 first hour predicts last | 0.55 | 0.52 / 0.57 |
| R6 48h channel breakout with daily trend | 0.88 | 1.46 / 0.96 |

R6 is on the scalp card **because it was asked for, not because it passed**. `node test34.mjs` checks both scalp rules on the page against their tested code.

## 2026-12-07: four 3-minute rules (research36); none passed, none added
Asked for only if proven better. June to December 2026, point-in-time top 30, fee + slippage + funding.

| 3m rule | Trades | Profit factor | Older / newer half |
|---|---|---|---|
| M1 pullback with the 1h trend | 21,440 | 0.58 | 0.57 / 0.59 |
| M2 fade 3-minute shocks, BTC hedged | 1,922 | 0.79 | 0.84 / 0.74 |
| M3 noise-band momentum | 5,473 | 0.38 | 0.46 / 0.30 |
| M4 4-hour channel breakout | 13,398 | 0.63 | 0.64 / 0.62 |

Every one also lost before costs (gross -0.05% to -0.09% a trade), so cheaper fees would not rescue them.

## 2026-12-07: limit orders and rules mined from the data (research37-39); none passed
- **Limit entries, maker fee (research37, test37).** A fill counts only if price trades 0.02% beyond the order. Pullback to EMA20: profit factor 0.84 on 2022 to May 2025, 1.13 since (halves 1.25 / 1.00), fills 15% of orders. Buy-the-dip with a limit target, 1h: 0.85 / 0.84, wins 54% and still loses. Same on 15m: 0.81. Nothing passed.
- **Data scan (research38).** 12 measurements (past returns, stretch, volatility, volume, funding, place in range, strength vs BTC) at 1, 4, 24 and 72 hour holds, plus hour of day, 2022 to August 2026. None earned 0.3% per position before costs; at 1 and 4 hours the effects were 0.001% to 0.025% against about 0.2% in costs.
- **Invented rules (research39).** Three blends of the nearest misses, held 24 hours: profit factor 0.90 to 0.92, losing in every year. The September 2026 onward holdout was therefore never opened for them.
- **How many things have been tried:** about 54 rule variants plus about 72 scan tests, so roughly 125. A lone marginal winner from here on is more likely luck than skill.
- **On the page:** no new rule. The scalp card now checks every listed coin (rows beyond the 30 tested are marked) and lists trades still running. The paper log shows trades on the untested coins on separate lines.

## 2026-12-07: price-action setups from Al Brooks' "Trading Ranges" book (research40, brooks.js); none passed
Fixed-rule versions of the book's ideas (the book itself relies on judgement). Point-in-time top 30, delisted included, costs and funding counted. Profit factor 2022 to May 2025 / since June 2025:
- Second entry with the daily trend, 1h: 0.81 / 1.01. On 4h: **0.91 / 1.22** (newer halves 1.16 and 1.29; longs 0.80, shorts 1.11). The 4h one is on the page, paper-only.
- Fading a failed breakout from a sideways market: 0.85 / 0.81.
- The claim that about 80% of such breakouts fail was not seen on 1h crypto: in 14,073 breakouts, 45% closed back inside within 5 candles first and 43% ran one more ATR first (12% neither).
- Already tested here earlier in other forms, so not re-run: pullback to the average (research34, 37), stop-run reversal (research10), climax fades (research10, 35), narrow-candle breakout (NR7), channel breakout (research35).
- About 128 things have now been tried in this project.

## 2026-12-07: two daily patterns from Bulkowski's "Trading Classic Chart Patterns" (research41, rectangle.js)
The book's figures are stock moves measured to the best later price with no costs, so they are not trade results. Measured here as trades: daily candles, point-in-time top 50 from 2020, delisted included, costs and funding counted, halves split with a 20-day gap.
- **Double bottom / top** (entered on the close past the middle peak): 230 trades, profit factor 1.26 older / 0.97 newer, 0.73 since June 2025. Failed.
- **Rectangle breakout:** 76 trades, 74% won, profit factor 2.30 / 2.01, 1.25 on 21 trades since June 2025; 2022 and 2025 lost. Under our 200 minimum, so not proven. On the page as paper-only. The stop is far (median 24% against a 19% target), which is part of why it wins often.
- The book's "measure rule" (price reaching one pattern height past the break) happened first in 54% of double patterns and 67% of rectangles; after a month price was back past the breakout in 45% and 30%.
- Left out: triangles and head-and-shoulders (too many free choices in drawing the lines) and the book's scoring filters. About 130 things have now been tried in this project.

## 2026-12-08: five scalping books, alone and combined (research42, books.js), and a signals-only page
Left out: the gamma-scalping book (needs options), "Scalping Strategies 101" (states no testable rule), and rules built on paid TradingView scripts. Tested: 10 indicator entries and 2 Volman price-action entries, alone and in every pair, with 7 filters, 3 exits, long/short/both, on 1h and 4h: 5,292 configurations (about 130 things had been tried before). Chosen on 2022 to May 2025 only, judged on June 2025 onwards, point-in-time top 30 with delisted coins, fees, slippage and funding.
- **As the books write them, on 15m candles (about 6 months): all 12 lost**, profit factor 0.41 to 0.81 on 1,400 to 32,000 trades each.
- **Corrected 2026-12-08 (same day):** `books.js` put the 2R target of a SHORT trade on the wrong side of its entry, so those configurations lost by construction. Re-run: 292 configurations passed the selection gate, 41 of those stayed above 1 in both unseen halves (14%), 1 of 4 finalists passed. Control with every signal moved 1,009 candles: 66 passed, 21 stayed above 1 (32%), 0 of 4 finalists passed. Still weak evidence: what looked good on old data held up less often than with random timing.
- The one passing finalist (1h long only: Bollinger bounce and Aroon turn within 4 candles, ADX 25+, 2R target, 48h limit): 766 trades, profit factor 1.31 selected / 1.35 unseen (halves 1.28, 1.42), above 1 in every year; low-volatility coins lost (0.86). The Bollinger bounce is a ranging-market rule in the book; this uses it in trends, so it is a combination the data picked. On the page as UNPROVEN, paper only. test42.mjs checks page against research.
- Short-only (corrected figures): three 4h short finalists, all failed. The two engulfing-breakout ones made money over the unseen period (profit factor 1.27, 1.28) but lost in its first half (0.95, 0.90); the money-flow one lost since June 2025 (0.95). On the daily swing book shorts did better than longs since 2025 (1.64 against 0.64) and since October 2022 (1.13 against 0.94), but lost before that: a market phase, not a standing edge.
- Page: now two lists, **Enter now** and **Watch this**, each signal tagged TESTED / UNPROVEN / LOST IN TESTS; the cards, chart and paper log are folded away.

## 2026-12-08: follow the whales (fetch43, research43, whales.js)
Data: Binance's archive of open interest, biggest accounts' long/short position ratio and all accounts' ratio (data.binance.vision daily metrics, 63,726 files read in memory, kept hourly in `metrics-1h.jsonl`, not committed). Top-trader figures are mostly missing in 2022, so the test is effectively 2023 onwards. Pre-registered: 4 signals x 4 exits x market/limit entry x 2 filters x 3 directions = 192, 1h, point-in-time top 30, fees, slippage, funding; chosen on data to May 2025, judged from June 2025.
- **Scalps lost.** Every signal with the 2R scalp exit was below 1 overall (0.86 to 0.96), and the scalp finalist lost on the unseen period (0.90).
- Real signals: 17 passed the gate, 2 stayed above 1 in both unseen halves. Three random-timing controls: 5, 0, 0 passed the gate, none stayed above 1.
- Passing finalist, **whales adding**: biggest accounts' long share jumps (2 standard deviations, 14 days) over 24h; limit buy at that close, filled if the next hour trades below it, 4-ATR stop, out after 24h. 3,900 trades; profit factor 1.09 selected, 1.08 unseen (halves 1.17, 1.02), average +0.20% unseen. Only the most volatile third of coins made money (1.24; others 0.97, 0.92). Thin edge: on the page as UNPROVEN, paper only.
- Limit entry beat market entry in 94 of 96 pairs (lower costs). The fill model ignores queue position, so real fills can be worse.
- The page reads the live figures (same values as the archive, stamped 5 minutes later than the one tested). Binance posts them a few minutes after each hour, so dips in those minutes are fills the test and paper log count but a person would miss. Its paper log counts only reached limit orders and leaves out funding. test43.mjs checks page against research.

## 2026-12-08: published "ensemble trend" replicated (research44); not added
Zarattini, Pagani and Barbon, "Catching Crypto Trends" (2025): nine breakout lengths, size by volatility, monthly top 20, long only; the paper reports Sharpe 1.57 and 18% a year for 2015 to March 2025. Here: Binance perpetuals with delisted coins, 2021 on, funding, 0.15% costs.
| | Per year | Sharpe | Worst drop | After the paper's data ends |
|---|---|---|---|---|
| A long only (the paper) | 2.6% | 0.41 | 15% | -0.7% a year: **fails** |
| B long and short (our addition) | 1.9% | 0.24 | 15% | +2.1% a year |
**B met every condition written before the run, at both 0.15% and 0.25% costs.** It is still left off the page, for a reason added after seeing the result: too weak to tell from zero (Sharpe 0.24 over six years, about 0.2% a year from October 2022 at 0.25%), and its short side lost overall (-0.6% a year; -1.3% from October 2022), helping mainly since March 2025 (+2.9% a year against -0.3% for longs). By coin volatility the calmest third of each day's coins contributed most (at 0.15% costs: A 1.7 of 2.8 points a year, B 1.5 of 2.3). Holding BTC did 8% a year with a 77% worst drop, and -45% since March 2025, so A mostly protected money without earning.
Web search 2026-12-08, not tested here: reports say funding carry has shrunk sharply since 2024; reversal at short horizons is eaten by costs; nothing academic found on top-trader ratios.

## 2026-12-08: reviewed by three reviewers; more of what happens, not more rules (research45, sw v24)
Asked for more active signals. No tested way was found to get more signals that make money, so no rule was added and no bar was lowered. What changed on the page:
- **Last 48 hours:** every whale and bounce signal with how it went, winners and losers, worked out from the candles (also hours when the page was closed).
- **Rules that lost in tests** moved out of "Enter now" and "Watch this" into a folded "Practice only" list.
- **Late entry (research45, 6 variants):** a bounce signal bought one hour late passed (210 trades from June 2025, profit factor 1.50, halves 1.44 and 1.55), so it stays under "Enter now" for that hour. Three and six hours late: positive but under 200 trades, so not offered. This is not independent evidence: it reuses the June 2025 on period the bounce rule was picked on, shifted by an hour, and is one of 6 variants. Late entries are logged separately (paper log "bounce + trend, 1h late"). Whale signals bought late failed (second half 0.91 to 0.96).
- Fixed: signals whose stop or target was already reached could still show to enter; a missing chart candle froze every signal; alerts fired on unusable signals and, per browser documentation, would not have shown on Android; open paper trades could be trimmed or overwritten by a second tab; a swing result could be erased when its coin left the list; a failed coin list was never retried.
- Not fixed: paper logs still leave out funding; alerts still need the page open; the whale stop can be very wide on wild coins and then sits off the chart.

## 2026-12-09: do the biggest traders' positions rank coins? (research46); none passed, nothing added
Asked "research and come up with something useful", then "run the test" after a reading round (research46-notes.md). One pre-registered test, 6 variants (about 5,800 tried before): each day at 00:00 UTC rank the top 30 coins by the top-trader long/short position ratio (24-hour mean, or that divided by the prior 30-day mean), long a fifth and short a fifth, dollar neutral, held 1, 3 or 5 days; 256 coins of hourly data from Dec 2021 to Dec 2026; costs 0.05% fee + 0.05% slippage per trade (0.40% per cohort) and the real funding.
- **All six failed.** Following the top traders (A to D) loses even before costs: A (3 days, relative) -34.8% a year before costs, -83% after; its older and newer halves and the time since 2025-03-20 are all negative, t = -2.1. The source repo's positive IC did not turn into a tradable ranking here.
- Doing the opposite (E, F) makes money before costs (E +34.8%, F +54.9% a year, funding included) but the 0.40% cost per cohort takes it all: E -13.9%, F +6.2% with the older half -20% and t = 0.22; at double costs both lose. The mirror of A is E by construction, so this is not a separate discovery.
- By year the sign flips (F: 2022 +124%, 2024 -45%, 2025 -35%, 2026 +88%), and by BTC volatility it only works in calm markets. Not a stable rule.
- Not changed after seeing this (rule 5): no new filters. Reducing cost (resting limit orders, fewer rebalances) was not tested and is not allowed to rescue it after the fact. The funding z-score ranking in the notes (candidate 2) was not run; its source's own numbers were thin after 2021.
- Script, output: research46.mjs, research46-output.txt. Self-check in the script header (ranking direction, 20-coin minimum, window mean).

## 2026-12-09: market-neutral daily ranks that earn from carry and risk (research47, research48); one survivor
Asked for "2 of something that passes the bar". The bar was not moved. Pre-registered before running; development on entries from 2021-03 to 2025-11, holdout 2025-12-01 on, opened once; placebo (scores shuffled across coins, 3 seeds) run through the same gate. Top 30 coins by volume, point in time, a fifth long and a fifth short, dollar neutral, held 7/14/28 days, 0.40% costs per cohort and the real funding (3 settlements a day, the one at exit counts).
- **research47 (7 signals x 3 holds = 21 variants):** 1 cleared the gate, placebos 0, 0, 0. **Carry, hold 14 days** (short the coins with the highest 7-day funding, long the lowest): net 47%/yr, older half +54%, newer half +40%, since 2023 +38%, t = 3.22, positive at double costs (**2026-12-13 correction, research50: t 3.22 was one lucky start day; the median of the 14 possible start days is 1.92**). Holdout (358 cohorts from 2025-12-01): net +74%/yr, +64% at double costs. Not contradicted; one year of data, low power, and the price data is not fresh (research32/44/46 used it).
- **Honest breakdown of the carry result** (before costs, per year): funding collected +11.9% on longs and +13.6% on shorts = about 25%/yr, costs about 10%/yr; the rest is price, almost all of it the short leg (+32%/yr, long leg -0.4%). By year net: 2021 +145%, 2022 -8%, 2023 +13%, 2024 +71%, 2025 +28%. So 2021 is a large part of the average, and 2022 lost. Since 2025-03-20 the development result is only +4%/yr (Sharpe 0.36) before the holdout year took over.
- **Near misses that failed the t >= 3 bar and are NOT passes:** low volatility, hold 28 days (net +51%/yr, positive in every period, t = 1.62) and low beta (hold 14: +38%/yr, t = 1.42). Overlapping cohorts make their Sharpe look better than the non-overlapping t shows. Not rescued.
- Failed outright: MAX momentum, 7-day reversal, 28-day momentum, composite of all six, carry z-score, 52-week-high, skew, abnormal volume, size.
- **research48 (5 classic factor sorts x 2 holds = 10 variants):** 0 cleared the gate (placebos 0), holdout not opened.
- Trials now: about 5,800 before + 6 (research46) + 21 + 10. Carry stays red-tagged, paper only, until 20+ closed live baskets; it is a basket of about 12 long and short perps rebalanced daily, not a one-tap signal, and it is NOT on the page.
- Together with the bounce rule (research42) and "whales adding" (research43), which passed their own pre-written bars earlier, three rules have now passed; none is proven live.
- Files: research47.mjs, research47-output.txt (run with DIAG=1 for the breakdown; the diagnostic block was added after the results and changes no decision), research48.mjs, research48-output.txt.

### The carry basket on the page (2026-12-09, sw v25), red UNPROVEN, paper only
- One card under "Enter now": the day's basket (the 6 lowest-funding coins to buy, the 6 highest to short, from the page's top 30 by 24-hour volume), hold 14 days. Paper size shown is 10% of the account per side; there is no stop in the tested rule.
- The page logs one paper basket per day it is open ("carry basket" in the paper log) and settles it after 14 days from the daily candles and the real funding history, in % of one side's dollars. 20+ closed baskets are needed before judging (rule 6).
- `test47.mjs` runs research47's universe and data through the page's own functions: development +44.6%/yr (research47 47.0%), holdout +75.4% (74.2%); small differences come from the page not requiring 90 days of funding to rank a coin.
- What the test showed about one basket (all 2,087 daily baskets, % of one side): median +1.2%, 5th percentile -17%, worst -53%, 43% lost money. The average comes from a few big winners. Fills in thin coins (EVAA, NMR and similar are in today's lists) may be worse than the tested 0.10% a trade.
- Not done: no alert (a basket changes daily; a ping would be noise); no backfill of days the page was closed.

## 2026-12-10: levels and options for a 10-15x trader (research49, options card, leverage guard)
Asked for: price action and levels, plus options positioning at specific strikes. The two halves were handled differently because only one can be tested.
- **Round-level price action (research49, pre-registered, tested).** Sweep of a round level (BTC every 1,000 or 5,000, ETH every 100 or 500) closed back through, stop 0.10% past the wick, stop cap 3% (about half the liquidation distance at 15x), targets 1.5R/2R/3R, 1h and 4h, 12 variants, plus 12 on a half-step-shifted grid as the placebo. **All 12 failed**: profit factor 0.61 to 0.86 net, negative in both halves, even the best (4h, 5,000 grid, 3R) is 0.86. The shifted grid did no better (0.67 to 0.78), so there is no round-number effect to find: the loss is the fee and the stop. No level-reclaim card was added. Honest note: the holdout was never opened, and the hourly BTC/ETH candles are the same ones research42, 43 and 45 read, so they are not fresh.
- **Options levels (untested, context only).** New fold "Options levels, BTC and ETH" and put/call wall lines on the BTC/ETH chart, from Deribit's public book (works from the github.io origin: Deribit sends the CORS header). Calls at or above spot count as resistance, puts at or below as support (in-the-money open interest is not a wall), expiries in the next 35 days only, plus max pain for the biggest expiry and the put/call ratio. No gamma exposure: it needs a guess about which side dealers hold. It is labelled "context, NOT a tested rule" because Deribit publishes no past strike snapshots (its trade history allows only a partial rebuild for about two years of BTC and ETH, too short to prove a rule), and one public tally says max pain missed the last four monthly expiries by 6 to 9%. The page saves one snapshot per coin per day (button "Copy options log") so it can be checked against price after 20+ days. `test49.mjs` + `options-fixture.json` (a saved real book) check the wall logic.
- **Leverage guard.** New "Leverage x" setting (default 12). Cards show the margin at that leverage, and a card whose stop is more than half the approximate liquidation distance (1/L minus 0.5% on BTC/ETH, 1% on other coins) moves from Enter now to Watch with the reason. The carry basket says it was tested unleveraged and what a 12x move liquidates. The liquidation distance is approximate (exact figure depends on position size and Binance's brackets).
- Also in this push: the carry basket card (research47/48, see above), which was never published before.

## 2026-12-13: re-critique of the survivors (research50), and what it changes
Asked: "research and recritique and come up with a better strategy". research50.mjs only re-reads the four rules that had passed; all four rebuild to their published numbers first (research50-output.txt).
- **Carry's pass was start-day luck.** research47 counted t on every 14th basket from 1 March 2021: 3.22. The other 13 start days give 0.56 to 2.78 (median 1.92); only 1 of 14 clears the bar of 3. All 14 together (a new basket daily): 45%/yr at 1x per side, Sharpe 1.1, worst drop -43% (49% with delisted and open baskets counted, see the correction below). The 22 Nov 2026 basket lost 53%: short BTWUSDT went up 252%.
- **Market exposure.** Carry: alpha 45%/yr after BTC and alts (t 2.1), so not a disguised bet. Listing fade: alpha 3.8%/pair (t 2.0), only 2.2% (t 0.9) since mid-2023. Bounce and whales pick no better coins than the market (alpha t 1.0 and -0.5); their profit is the timing of entries (bounce +0.79%/trade over holding the market the same hours, t 2.0; whales +0.24%, t 1.4). Both are long-the-market bets: profit factor 2.3 / 1.5 in BTC up weeks, 0.87 / 0.76 in down weeks.
- **Leverage (isolated margin).** At 10x / 15x, bounce is liquidated before its own exit in 5% / 17% of trades, whales 7% / 21%; profit factor falls from 1.33 to 1.22 / 1.14 (bounce) and 1.08 to 1.01 / 0.95 (whales). The listing coin leg is liquidated 74% of the time at 10x.
- **Luck.** Deflated Sharpe (about 5,840 variants tried): none of the four passes, not even counting only 100 independent tries. Out of sample t: carry 1.3, bounce 1.4, whales 0.7.
- **What does improve: holding several at once.** The four barely move together (daily correlation under 0.17 in size). Equal risk, sizes set before December 2025, 2022 to 2026: alone Sharpe 0.61 (carry), 0.69 (listing), 0.76 (bounce), 0.45 (whales); carry+listing+bounce 1.20 (t 3.2, worst drop -4.5%, every year positive; corrected figures with delisted and open baskets: 7.3% a year, -4.5%). These rules were picked on this same data, so this is how to size them, not proof that they work.
- **Carry baskets:** one basket every 14 days gives Sharpe 0.26 to 1.63 depending on the start day and a worst drop to -79%; a new small basket every one or two days gives 1.11 and -43%.
- **Correction after an independent review (13 Dec):** those drops left out coins delisted during a basket and the baskets still open at the end of the data (8 of the newest were down 27% to 52%, mostly the short in BTWUSDT). With both counted, the daily-basket book is 45.7% a year on each side with a **49% worst drop** (55% if only coins with a $5 minimum order are used). The plan figures below include this.

## 2026-12-13: the page's forward logs were fixed
- **Swing log:** it recorded only trades still open when the page was looked at, so quick losers vanished: a next-day visitor saw profit factor 1.61 where the rule made 1.35. Now every entry of the last two days is logged, stopped ones included (new log key swing_log2, restarted).
- **Carry card:** the coins now match research47 (listed 90+ days, $2M+ a day, 30 biggest by the 30 days before today), so a coin pumping today is not picked up mid-pump. test51.mjs covers both.

## 2026-12-13: shorting before token unlocks (research51); not added
Pre-registered in the script header before running, with the windows taken from published work (Keyrock: prices fall from about 30 days before an unlock, settle about 14 days after; team unlocks worst). DefiLlama cliff unlocks matched to 181 perps (price-checked), short the coin and buy beta-weighted BTC, 6 variants, costs, funding, 50% stop.
- All six made money on 188 to 773 trades (1.2% to 7.8% per trade), but none passed. The placebo in the script header could not be built as written: most trades were on coins that unlock so often that no quiet date exists, so it had far fewer trades. Matched controls run afterwards (post hoc, before Dec 2025 only): the plain -30..0 rule beat 65% (same coin and year) and 93% (same date, another unlocking coin), the -30..+14 rule 65% and 71%; the -7..0 rule beat both but its t of 1.71 is under the 2.5 bar; the 5%-of-supply rule has under 200 trades. The holdout was never opened.
- So the profit looks like these coins falling against BTC (mostly 2024 and 2025; they lost in 2021 and 2022) rather than the unlock date. Nothing added to the page.
- Files: fetch-unlocks.mjs, unlocks.json, research51.mjs, research51-output.txt.

## 2026-12-13: the plan on the page (red UNPROVEN, paper only)
One card under Watch this: carry basket (a new small one every 2 days or weekly, never one big one), new-listing pairs and the bounce rule, each sized to the same swings (research50 section 8), for the account size in the settings, at 1x, 2x or 3x. It warns when a leg is below Binance's minimum order. What it quotes depends on which legs the account can actually place (research50 section 9, 2022 to 2026 at 1x, all carry start days, delisted and still-open baskets counted, and coins whose minimum order is above the per-coin amount left out):

| Account at 1x | Legs | A year | Worst drop | Losing years (block draws) |
|---|---|---|---|---|
| $7,000+ | carry every 2 days, listing, bounce | 7.2% | 5.7% | 1 in 10 |
| $3,000 to $7,000 | carry every 2 days, bounce | 5.0% | 6.2% | 1 in 5 |
| $850 to $3,000 (page default $1,000) | carry weekly, bounce | 4.7% | 7.5% | 1 in 5 |
| under $850 | bounce only | 2.7% | 5.2% | 1 in 4 |

At the same swings the combination drops less than any one of its rules.

The forward paper log on the page tracks the full basket as tested. The small-account basket (coins whose minimum order fits) is a variant chosen after seeing results and has only section 9 backtest figures, including a 55% worst drop for carry on its own. Signal cards under an exchange minimum are moved to Watch. The rules were picked on this same data, and the three-rule set and its sizes were chosen after seeing research50 section 8 (7 combinations printed, over three versions of the sizing method), so this is how to size them, not proof. Trials: research51 adds 6 variants to the earlier total (about 5,840).
- The new-listing pair needs a BTC order of at least the exchange minimum ($50 at the time of writing), so small accounts skip it.
- unlocks.json (research51's data) is left untracked like the other data files; fetch-unlocks.mjs rebuilds it, though DefiLlama may have revised schedules since.

## 2026-12-13: hedged funding income (research52, a screen): not built
Buy a coin on spot, short the same perpetual, collect funding. One rule fixed before running (top coins by funding, up to 10 slots, 0.5% per round trip, capital 2x position), with a stop line of 6% a year on capital in both 2025 and 2026.
- Result: 2021 20.1%, 2022 -0.3%, 2023 3.5%, 2024 7.7%, **2025 1.0%, 2026 0.0%**. BTC and ETH hedged all the time: 2.5% and 1.4% in 2025 and 2026. Funding has mostly dried up, so this pays less than idle cash now; no spot data fetched, nothing added.
- Revisit if funding stays high for months (2021 and 2024 were such periods).

## 2026-12-14: the price files were missing 30 delisted or renamed coins (research55); the carry basket no longer passes its own test
Binance removes some perpetuals from its symbol list when they are delisted or renamed (LUNA, MATIC, EOS, SRM, SXP and others), so no fetcher ever saw them. `node fetch-delisted.mjs` gets their candles and funding from data.binance.vision; `DELISTED=1` adds them to research35/38/50. Nine of them were once in a monthly top 30.
- **Carry basket, development 2021-03 to 2025-11:** 47.0% a year, t 3.22 becomes 34.6%, t 2.76 (research47's measure). **None of the 14 start days now reaches its t 3 bar** (median 1.45, was 1.92), so the pass it was admitted on was partly survivorship. All years, per side: 46% becomes 35% a year, worst drop 49% becomes 54% (63% with only $5-minimum coins, was 55%). Most of the loss is MATIC, shorted before its 2021 rally, and SXP. LUNA about nets out (held long and short). A coin that disappears is closed here at its last day's open; closing it at the last price takes about 2 more points a year off carry (33% all years, development t 1.40).
- **Plan card (1x):** $7,000+: 7.2% a year, 5.7% worst drop becomes **6.9% and 7.4%**. $3,000-7,000: 5.0% / 6.2% becomes **4.5% / 8.3%**. $850-3,000: 4.7% / 7.5% becomes **4.3% / 8.7%**. Under $850 (bounce only) is a little better, 3.0% / 4.4%. A losing year is now about 1 in 8, 1 in 4, 1 in 4 and 1 in 5.
- Bounce, whales and the new-listing fade (671 pairs, profit factor 1.42) are about unchanged. The page was updated on 2026-12-14 (sw v28) with the new figures and marks carry as failing its test; details in research55-plan-output.txt.
- Not rechecked: the swing rule (its 7 December retest already had 135 delisted coins and failed since late 2022) and the dropped ideas. Of coins listed since 2025, only one crypto perp has been removed (BDXN), so the figures from 2025 on are hardly affected.

## 2026-12-14: new mechanism search (research53, research54): nothing passed
Ideas where someone is forced to trade, rules written before each run, holdout never opened.
- **Korea premium and attention** (Upbit prices, 241 coins, 6 variants): all lost 10 to 31% a year after costs, but random baskets lose about 21% a year to costs alone, so there is no signal in either direction. A coin's Korean premium over BTC's stays within about half a percent (5% to 95%: -0.3% to +0.5%), so sorting on it sorts noise. Upbit does not serve delisted markets.
- **Upbit listing fade:** 180 events, under the 200 needed; returns were not looked at.
- **Liquidation flush** (4-hour crash plus open interest down 10%+, buy): the interesting one and still a fail. 364 trades, +2.3% per trade after costs, each held one day, 64% winners, profit factor 2.6, against +0.6% for the same crash without the open-interest condition. But t 2.80 (bar 3) over only 65 distinct weeks, and after allowing for BTC and alt moves the coin adds nothing (-0.6%): it is the whole market bouncing after a wipe-out. The hourly files also miss LUNA and FTT, which flatters buying a crash.
- **Funding-farmer exit** (trade right after or before a large funding payment): the moves are there (0.05 to 0.45%) but below the 0.30% round trip.
- **Leveraged bitcoin ETF close** (screen): the last New York hour shows no more follow-through since the 2x ETFs (0.045%) than before (0.078%). The hour after the close reverses by about 0.1%, too small to trade with taker fees.

## 2026-12-15: the carry basket is out of the plan
It fails the bar it was admitted on (research55), so the plan card now holds two rules: the new-listing fade and the bounce rule, with the sizes they had in the three-rule plan. The basket's signal card moved to Practice only and the paper log keeps recording it, so it can earn its way back with live trades.
- **Figures at 1x with the removed coins (research50 section 9, last two rows of research55-plan-output.txt):** listing pairs plus bounce (accounts of about $7,000 and up): **5.4% a year, worst drop 4.0%, losing year about 1 in 8** (with carry it was 6.9%, 7.4%, 1 in 8). Bounce alone (everyone else): **3.0%, 4.4%, 1 in 5** (with carry at $850 to $7,000: 4.3 to 4.5%, 8.3 to 8.7%).
- **The trade-off:** since December 2025 the plan with carry did better (9 to 11% a year against about 4%). That is one year, t 0.95, and carry fails the longer test, so one good year is not a reason to put it back; the paper log is where it gets its evidence.

## 2026-12-22: 15-minute signals (research56): nothing passed
Four rules, one setting each, written down before the run; 15-minute candles from January 2022 to November 2025, the 30 busiest coins of each month out of 265, removed coins included (`fetch56.mjs`). The period from December 2025 was kept for a rule that passed; none did, so it was not opened. Costs counted: taker fees and slippage, worse on stops. Research on past data, not advice.

| Rule | Trades | Before costs | After costs | Profit factor | June to Nov 2025 |
|---|---|---|---|---|---|
| Buy a market-wide crash | 538 | +0.06% | -0.24% | 0.84 | 0.19 (55 trades) |
| Buy a crash in one coin only | 200 | -0.37% | -0.62% | 0.68 | 0.46 (26 trades) |
| Follow a sudden volume burst | 771 | +0.06% | -0.20% | 0.89 | 0.61 (105 trades) |

- **Fourth rule: a better-timed entry for the 1h bounce.** A limit order one third of the way to the stop, in 15-minute candles, made 0.26% a signal against 0.78% for buying at once (576 signals): it filled 41% of the time and missed the good ones. Worse in all three periods.
- **Why:** a round trip costs about 0.25 to 0.3%, and the move after these patterns is 0.06% at best. Published work finds the same size: about 0.013% a trade gross for 15-minute reversals (arXiv 2608.21888). More settings cannot close that gap, so no second batch was run. Variants tried in this project so far: about 5,854.
- **What the phone widget shows instead:** the 1h bounce rule (unproven, paper only), the shortest rule that held up on past data, on the 30 busiest coins with prices rechecked about every 15 minutes. It has its own copy of the rule: after any change to `books.js` or to the late-entry limits in `index.html`, run `test57.mjs` and update the widget too.

## 2026-12-22: the scalp strategy rethought (research57): one rule, its own leverage
The Scalp tab showed two rules that had failed, while the only short rule that held up sat elsewhere. It now leads with the 1h bounce rule: Enter now, Watch, last 48 hours, its live record. Pullback and 48h breakout are folded under "Tried and failed here"; the paper log still records them. Research on past data, not advice.
- **The leverage guard was hiding the winners.** The page put an entry under Enter now only if its stop fitted the chosen leverage. Bounce trades, 30 busiest coins, 2022 on, after costs: stops that fit 12x made 0.94 for every 1 lost (232 trades), the hidden ones 1.45 (539). By stop distance: under 3.0% 0.95, to 4.3% 1.06, to 5.7% 1.08, to 7.8% 1.59, wider 1.67. So no entry of any rule is hidden for its stop any more; each card gives its own highest leverage, 1 / (2 x stop + 1%), never above 10x. The widget does the same.
- **Unseen coins (monthly ranks 31 to 100, 2022 to November 2026, removed coins included, 0.10% slippage a side): FAILS.** 1,609 trades, -0.26% each, profit factor 0.91 (halves 0.88, 0.93), day-clustered t -0.76. Ranks 31 to 50 alone: 0.89. So the rule stays on 30 coins; scanning more would add losing signals.
- **Unseen time (top 30, June 2020 to 2021): too few trades.** 181 trades (200 needed), +1.33% each, profit factor 1.44 (halves 1.74, 1.23), above the 95th percentile of random-time entries (1.05%), t 1.68. Encouraging, not proof.
- **Narrow stops are not a separate filter.** They lost in the top 30 in both periods, but on ranks 31 to 100 they did better than wide ones (1.04 against 0.90), so by the rule written beforehand narrow-stop entries are not removed.
- Variants tried so far: about 5,856. The rule stays UNPROVEN, paper only, until 20+ closed live trades.

## 2026-12-22: zero-fee scalps (research58): all 12 lost, so fees are not the only enemy
Every scalp here had died on 0.2 to 0.3% of costs. On Binance's USDC perps a regular user's limit order costs 0% and a market order 0.04% (fee page read 2026-12-22; a promotion "until further notice"). So six new setups entered and took profit with resting limit orders, each with a stop loss and a take profit of 1.6R or 2.5R (the owner's condition: at least 1.6). Research on past data, not advice.
- **Data:** 1-minute candles of BTC ETH SOL XRP BNB DOGE, 2021 to 2023 (USDT perps) to choose, 2024 to June 2025 (real USDC perps) to judge. A fill needs price to trade 0.02% beyond the order; stops cost 0.04% plus 0.05 to 0.10%. July 2025 on was kept for a variant that passed; none did, so it stays unopened.

| Setup (long and mirrored) | Trades | Profit factor to 2023 | After | Take profit hit |
|---|---|---|---|---|
| Dip in a 4h trend, 1.6R / 2.5R | 14,846 / 14,135 | 0.84 / 0.85 | 0.80 / 0.79 | 29% / 15% |
| Deep wick catch | 4,270 / 4,204 | 0.77 / 0.75 | 0.80 / 0.83 | 25% / 11% |
| Sweep of the previous day's low or high | 11,453 / 10,927 | 0.77 / 0.77 | 0.77 / 0.81 | 35% / 25% |
| New York opening range, retest | 4,243 / 4,243 | 0.84 / 0.86 | 0.70 / 0.76 | 36% / 26% |
| Squeeze breakout, retest | 5,710 / 5,486 | 0.81 / 0.80 | 0.75 / 0.77 | 34% / 23% |
| Stretch from the day's average | 38,308 / 35,673 | 0.77 / 0.76 | 0.72 / 0.72 | 35% / 24% |

- **Why:** a limit order fills mostly when price is about to go on through it (the same finding as arXiv 2502.18625 for orders at the touch). Every year of every version lost. A 1 : 1.6 ratio needs about 39% winners to break even before costs; it is not an edge by itself. No second batch was run. Variants tried so far: about 5,868.
- **What changed on the page and the widget:** a bounce entry is shown under Enter now only while it still offers 1.5 reward for 1 risk at the price now (first set at 1.6, changed to 1.5 by the owner the same day) (the rule itself aims at 2). Before, a price that had run ahead could leave 1.4. Otherwise it waits under Watch with the price to wait for. The paper log still records the tested rule, late entries included. The tab also says where a USDC contract makes the same trade cheaper.

## 2026-12-23: fading the weekend on stock contracts (research61): passed every condition set beforehand
Asked: "meditate on fresh strategy and come up with fresh perspective, don't push if not better". The change of view: about 5,875 variants had asked a chart which way price goes. This one asks when an outside price comes back. Research on past data, not advice.
- **The idea:** Binance's US stock contracts trade all weekend while the stock market is shut. Since 16 May 2026 even their reference price only follows their own order book. On Sunday 20:00 New York the overnight stock market reopens and an outside price is back. A paper (Wang and Liu, arXiv 2611.41257, 421 stocks, 22 venues) finds that only about 0.6 of a stock contract's weekend move, relative to other stocks, is still there five minutes later. It has no trading test and no costs.
- **The rule (V1):** ordinary US-listed companies with $2M+ a day. Relative move = the contract's move from Friday's close (20:00) to Sunday 19:45, minus the middle move of all of them. If it is 1.5% or more, trade against it between 19:46 and 19:55 and close at 21:00. No stop. V2 is the same with entry two hours earlier.
- Prices are what takers really got on the needed side, plus 0.05% fee and 0.05% slippage a side, plus funding.

| 32 weekends, 16 May to 20 Dec 2026 | Trades | Average after costs | Profit factor | To 30 Aug | From 5 Sep (opened once) | t by weekend |
|---|---|---|---|---|---|---|
| V1, 65 minutes | 225 | +0.57% | 3.22 | +0.76%, 5.14 | +0.30%, 1.85 | 5.2 |
| Same rule on Saturday, nothing reopens | 120 | -0.21% | 0.35 | -0.18% | -0.29% | -3.2 |
| V2, three hours | 217 | +0.82% | 3.73 | +1.01%, 6.18 | +0.56%, 2.23 | 4.0 |
| Same rule on Saturday | 141 | +0.13% | 1.51 | -0.02% | +0.45% | 0.8 |

- **The warning that matters most: the four weekends after the paper's data ends (29 Nov on) made nothing.** 35 trades, 0.00% after costs, profit factor 1.00 (+0.23% before fees and slippage). Too few to say the edge is gone, and too poor to say it is still there.
- **The market is changing right now:** Nasdaq and NYSE Arca opened their own night sessions on 6 December 2026, Sunday 21:00, which is when this trade closes. Trading in the contracts still wakes up mainly at 20:00 (5 to 7 times against 1.2 to 1.9 times at 21:00). The three weekends since: 19 trades, -0.11%.

- **Checks:** a separate rewrite in Python gives the same 225 trades to the last digit; 12 random trades rebuilt from raw trades match exactly; still +0.47% at double slippage, +0.53% without the best weekend, +0.50% without the best two names; 25 of 30 weekends up. Order books held about $21,000 within 0.2% of the price at a typical entry (over $2,000 in 95% of them), and trades with $20,000+ on both sides did as well (+0.55%, +0.49% from September).
- **It fits the explanation:** measured from the average entry price the trades are up 0.06% at 20:00, 0.64% one minute later and 0.69% at 21:00, so the reopening minute does it. In V1 crypto-linked stocks, whose fair price is known all weekend because bitcoin trades, show nothing (-0.07%), and plain funds nothing (-0.03%). In V2 the crypto-linked ones did make +0.61%, so that part is not clean.
- **V1 is the one to use, not V2:** V2 earns more on average, but from September its Saturday control earned almost as much, so there it is not clearly the reopening.
- **Weak points:** the edge is shrinking (months after costs: +0.94, +1.08, +0.68, +0.43, -0.01, +0.59, +0.70, -0.11%). The paper covers nearly the same weekends, so this shows the published effect survives costs on Binance, not independent proof. About 7 trades a weekend, but some weekends have 1 or 2 and one had 25; the test took them all, which is a lot by hand in ten minutes. Without a stop the worst trade lost 7.8% (SHAZ, 29 Nov; no news found that explains it); 1 in 100 went 4.2% the wrong way first. 5x leverage at most. By Monday 16:00 New York the average gain was gone (-0.04%), so the closing time is part of the rule. The 0.05% fee is Binance's usual one; its rate for stock contracts was not confirmed.
- UNPROVEN, paper only, until 20+ live trades. Variants tried so far: about 5,877.
- **On the page (sw v35), red-tagged UNPROVEN, paper only:** one group card. On ordinary days it stands last under Watch this with the next entry time in the visitor's own time zone; from 3 hours before the reopening it lists the trades so far, from 19:45 New York the final list under Enter now, after 19:55 only when to close. The live record starts on 27 Dec 2026 and is worked out from the candles, so weekends when the page was closed count too. Only the 150 companies sorted by hand before the test can appear, and only until the NYSE calendar in weekend.js ends (December 2027). `test61.mjs` runs the page's own loader over the saved candles: 225 of 225 trades match. Not on the phone widget: it can refresh later than the 10-minute entry window.
- Files: weekend.js (the rule), research61.mjs (`count`, `older`, `newer`, `after`), fetch61.mjs, fetch61depth.mjs, test61.mjs. `k61/` (rebuilt by fetch61.mjs) stays out of git.

## 2026-12-23: the coin's age instead of its chart (research62): failed
The new-listing fade earns in days 8 to 38 of a coin's life. Does the selling go on? The same pair (short the coin, buy the same dollars of bitcoin, 30 days) for months 2 to 12: 6,867 trades, profit factor 0.93, 1.19 in the older half and 0.74 in the newer. Months 2, 3 and 12 were slightly positive, months 4 to 11 all lost, and young coins did no better than coins over two years old. Not used. Variants tried so far: about 5,878.
- **Data trap found on the way:** MDT, ANT and NU were coins and are now stock contracts (Medtronic, Anthropic, Nu Holdings) under the same name, so the daily files join two different things. Cut a file at gaps of more than 3 days.
