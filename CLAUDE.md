# Binance signals project: research rules

Static page (index.html, no build) plus Node research scripts (research*.mjs) on Binance public data. Fees are the main enemy here: scalp strategies lost after fees on the unseen week (pooled PF 0.92); only the daily swing rule has passed both halves so far.

## Rules every strategy test must follow
1. **Fees and slippage.** Deduct 0.05% taker per side (0.02% maker only if the strategy truly rests limit orders) plus slippage: at least 0.05-0.1% per side on alts, and a worse fill on stop exits. A strategy that only wins at 0% cost is discarded.
2. **At least 200 trades**, and positive in both the older and the newer half. Judge on a purged split too (drop trades that cross the cut, embargo 20 days) when trades are long-lived.
3. **Regime split.** Report by year, by volatility tercile, by long/short. A rule that only works in one year or one regime is labelled as such on the page.
4. **Pre-register variants** in the script header before running; count how many variants were tried; a post-hoc idea is judged more strictly.
5. **Post-mortem before changing a rule**: write the worst 10% of trades to `journal/` (script and findings) first. No rule change from that table alone; a filter must pass rule 2 by itself.
6. **Forward evidence beats backtests.** New strategies go to the paper log (red-tagged) until 20+ live closed trades; the swing book has its own forward log.
7. Never read `node_modules`, lockfiles or `.env`. Research outputs go to `researchNN-output.txt`; findings go to README.md.

## Considered and NOT adopted (from the pasted checklist, 2026-12-06)
- "Ban RSI/MACD/MA-crossover strategies": would ban the one rule that works (daily EMA20/50, fees are about 0.2% of a 18-day trade). The ban makes sense for sub-minute scalping, not for this timeframe.
- L2 order book / aggTrade / liquidation recording and microstructure features: needs days of recorded data on a PC that must stay on, retail taker fees, and our evidence shows fees dominate at short horizons. Not started; revisit only with a specific hypothesis and a maker-fee plan.
- CCXT skills, Hyperliquid docs, Nautilus/Freqtrade/Hummingbot, the quant books: the page only calls Binance public REST endpoints that already work; nothing there fixes a current gap. The book ideas that fit are already used: triple-barrier style exits (stop / target / time stop), older/newer splits, and now the purged split and journal.
