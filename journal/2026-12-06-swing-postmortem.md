# Swing book post-mortem: worst 10% of trades (research23.mjs, 2026-12-06)

Rule tested: daily EMA20/50, 3 ATR stop (skip if stop > 20%), long+short, 25 coins, fee 0.05%/side plus 0.1%/side slippage and a 0.3% extra penalty on stop fills. 577 trades; the worst 58 are analysed.

| Feature | Worst 10% | All trades |
|---|---|---|
| Net return per trade (%) | -13.40 | 2.99 |
| Stop distance (%) | 16.20 | 14.39 |
| Coin volatility, ATR (% of price) | 5.40 | 4.80 |
| Holding days | 7.9 | 18.3 |
| Share exited by the stop | 43% | 5% |
| Share short | 29% | 47% |
| Share against BTC daily trend | 24% | 25% |

Most frequent coins in the worst group: SOL 7, XRP 6, ADA 6, DOGE 5, ETH 5.
Entry months most represented: 2026-08 5, 2024-09 5, 2025-10 4, 2026-10 4, 2026-05 4.

## Reading it
- The worst trades are stop-outs by construction (a stop-out loses about 1R plus costs); the question is whether they cluster. Clustering by month would point to regime shifts (whipsaw weeks), by coin to unstable listings, by high ATR to the stop being too tight for the coin.
- Action rule from the pasted checklist: write this down BEFORE changing the rule. No rule change is made from this table alone; any filter suggested here must pass the older/newer test on its own before it is used.
