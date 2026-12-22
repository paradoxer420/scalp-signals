# Notes for this project

- 2026-12-14: klines-1d-all.json, funding-all.json and the hourly files miss coins Binance removed from exchangeInfo (LUNA, MATIC, EOS, SRM, SXP...). Run `node fetch-delisted.mjs` and use `DELISTED=1` (research35, research38, research50, lib27) for any universe test. Every earlier result ran on the incomplete files.
- 2026-12-22: before testing a short-term idea, compare its average move before costs with the round trip (about 0.25 to 0.3% on 15m). `node fetch56.mjs` rebuilds `k15/` (304 MB, untracked; only the months a coin was in the top 30, so the files have gaps).
- 2026-12-22: the Android widget lives in `widget-signals/` (untracked) and in the Claude artifact "Crypto Signals". Its coin names are a fixed list of 2026-12-22; coins listed later are not checked until it is renewed.
- 2026-12-22: `node fetch57.mjs` rebuilds `k1h/` (untracked): 1h candles of ranks 31 to 100 from 2022 and the top 30 of June 2020 to 2021. These are now used up as unseen data for the bounce rule; the next clean evidence is the live paper log.
- 2026-12-22: `maxLev` exists twice, in index.html and in widget-signals/widget.js; test57 compares them.
- 2026-12-22: `node fetch58.mjs` rebuilds `k1m/` (285 MB, untracked): 1-minute candles of six majors. research58.mjs has a tested limit-order simulator (`play`, `run`; test58.mjs): fills only on a trade 0.02% through the order, an unfilled order blocks the next one. Reuse it for any limit-order idea. Its holdout (July 2025 on) is still unopened.
