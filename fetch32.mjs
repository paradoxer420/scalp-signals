// Survivor-free daily data: EVERY Binance USDT-M coin perpetual, live and delisted (status SETTLING), from 2020-01-01.
// Writes klines-1d-all.json: {SYM:{st:status,on:onboardDate(s),k:[[openTime(s),o,h,l,c,quoteVolume],...]}}; zero-volume padding at either end is cut.
// `node fetch32.mjs funding` (after the klines) writes funding-all.json {SYM:[[time(s),rate],...]} for every symbol (resumes if interrupted).
import fs from 'node:fs';
const F = 'https://fapi.binance.com/fapi/v1/', START = Date.parse('2020-01-01'), DAY = 86400000;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(u, gap) {
  for (let tries = 0; tries < 6; tries++) {
    await sleep(gap);
    try {
      const r = await fetch(F + u, { signal: AbortSignal.timeout(20000) });
      if (r.status === 429 || r.status === 418) { const w = (+r.headers.get('retry-after') || 60) * 1000; console.log('rate limited, waiting', w / 1000, 's'); await sleep(w); continue; }
      if (+r.headers.get('x-mbx-used-weight-1m') > 1900) await sleep(20000);
      const j = await r.json();
      if (!r.ok) throw new Error(JSON.stringify(j));
      return j;
    } catch (e) { if (tries === 5) { console.log('FAILED', u, e.message); return null; } await sleep(3000); }
  }
  return null;
}
if (process.argv[2] === 'funding') {
  const D = JSON.parse(fs.readFileSync('klines-1d-all.json'));
  const out = fs.existsSync('funding-all.json') ? JSON.parse(fs.readFileSync('funding-all.json')) : {};
  let n = 0;
  for (const s of Object.keys(D)) {
    if (out[s]) continue;
    const rows = []; let from = Math.max(START, D[s].k[0][0] * 1000), complete = true;
    const to = (D[s].k.at(-1)[0] + 86400) * 1000;
    while (from < to) {
      const j = await get(`fundingRate?symbol=${s}&startTime=${from}&limit=1000`, 650); // this endpoint allows 500 calls per 5 minutes
      if (!j) { complete = false; break; }
      rows.push(...j.map(x => [Math.round(x.fundingTime / 1000), +x.fundingRate]));
      if (j.length < 1000) break;
      from = j.at(-1).fundingTime + 1;
    }
    if (complete) out[s] = rows;
    if (++n % 25 === 0) { fs.writeFileSync('funding-all.json', JSON.stringify(out)); console.log('funding', n, 'done'); }
  }
  fs.writeFileSync('funding-all.json', JSON.stringify(out));
  console.log('funding finished:', Object.keys(out).length, 'symbols,', Object.values(out).filter(a => !a.length).length, 'with no records');
} else {
  const info = await get('exchangeInfo', 0);
  const U = info.symbols.filter(s => s.contractType === 'PERPETUAL' && s.quoteAsset === 'USDT' && s.underlyingType === 'COIN' && s.status !== 'PENDING_TRADING' && !/^(USDC|FDUSD|TUSD|USDP|DAI|USD1|BFUSD|BUSD)USDT$/.test(s.symbol));
  const out = {}; let n = 0;
  for (const u of U) {
    const rows = []; let from = START, complete = true;
    while (from < Date.now()) {
      const j = await get(`klines?symbol=${u.symbol}&interval=1d&startTime=${from}&limit=1500`, 330);
      if (!j) { complete = false; break; }
      rows.push(...j.map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4], Math.round(+k[7])]));
      if (j.length < 1500) break;
      from = j.at(-1)[0] + DAY;
    }
    while (rows.length && rows.at(-1)[5] === 0) rows.pop();
    while (rows.length && rows[0][5] === 0) rows.shift();
    if (complete && rows.length) out[u.symbol] = { st: u.status, on: u.onboardDate / 1000, k: rows };
    if (++n % 100 === 0) console.log('klines', n, '/', U.length);
  }
  fs.writeFileSync('klines-1d-all.json', JSON.stringify(out));
  const v = Object.values(out);
  console.log('saved', v.length, 'of', U.length, 'symbols;', v.filter(x => x.st !== 'TRADING').length, 'delisted;', v.reduce((a, x) => a + x.k.length, 0), 'candles');
}
