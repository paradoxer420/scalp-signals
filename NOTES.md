# Notes for this project

- 2026-12-14: klines-1d-all.json, funding-all.json and the hourly files miss coins Binance removed from exchangeInfo (LUNA, MATIC, EOS, SRM, SXP...). Run `node fetch-delisted.mjs` and use `DELISTED=1` (research35, research38, research50, lib27) for any universe test. Every earlier result ran on the incomplete files.
