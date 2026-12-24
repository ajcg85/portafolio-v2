// Claves comunes, para sugerir la correcta cuando alguien se equivoca al escribirla.
const US = `AAPL Apple|MSFT Microsoft|NVDA Nvidia|AMZN Amazon|GOOGL Google|GOOG Alphabet|META Facebook|TSLA Tesla|AVGO Broadcom|BRK.B Berkshire|JPM JPMorgan|LLY Lilly|V Visa|MA Mastercard|XOM Exxon|COST Costco|WMT Walmart|PG Procter|HD Home Depot|NFLX Netflix|JNJ Johnson|BAC Bank of America|ORCL Oracle|ABBV AbbVie|KO Coca Cola|PEP Pepsico|CRM Salesforce|AMD AMD|ADBE Adobe|MCD McDonalds|CSCO Cisco|INTC Intel|DIS Disney|NKE Nike|SBUX Starbucks|PYPL PayPal|QCOM Qualcomm|TXN Texas Instruments|IBM IBM|BA Boeing|GE General Electric|F Ford|GM General Motors|UBER Uber|ABNB Airbnb|SHOP Shopify|SPOT Spotify|PLTR Palantir|COIN Coinbase|MELI Mercado Libre|NU Nubank|BABA Alibaba|TSM TSMC|ASML ASML|SONY Sony|PFE Pfizer|MRNA Moderna|T ATT|VZ Verizon|CVX Chevron|GS Goldman Sachs|MS Morgan Stanley|C Citigroup|WFC Wells Fargo|AXP American Express|CAT Caterpillar|TGT Target|SNOW Snowflake|MU Micron|ARM Arm|SMCI Supermicro|HOOD Robinhood|RIVN Rivian|VOO Vanguard S&P 500|VTI Vanguard Total Market|SPY SPDR S&P 500|IVV iShares S&P 500|QQQ Nasdaq 100|QQQM Nasdaq 100|VT Vanguard Total World|VXUS Vanguard Total International|VEA Vanguard Developed|VWO Vanguard Emerging|VNQ Vanguard Real Estate|VYM Vanguard High Dividend|VIG Vanguard Dividend|VUG Vanguard Growth|SCHD Schwab Dividend|BND Vanguard Bond|AGG iShares Bond|TLT iShares Treasury|SHY iShares Treasury 1-3|GLD SPDR Gold|IAU iShares Gold|SLV iShares Silver|SOXX iShares Semiconductor|SMH VanEck Semiconductor|ARKK ARK Innovation|DIA Dow Jones|IWM Russell 2000|EWW iShares Mexico|IBIT iShares Bitcoin`;
const CRIPTO = "BTC Bitcoin|ETH Ethereum|SOL Solana|XRP Ripple|ADA Cardano|DOGE Dogecoin|LTC Litecoin|DOT Polkadot|AVAX Avalanche|LINK Chainlink|BNB Binance";
const read = (s) => s.split("|").map((x) => { const i = x.indexOf(" "); return { code: x.slice(0, i), name: x.slice(i + 1) }; });
const LIST = { us: read(US), cripto: read(CRIPTO) };

// Un solo error de dedo: una letra cambiada, de mas, de menos o dos invertidas.
export function oneOff(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

export function suggest(symbol, market) {
  const s = (symbol || "").trim().toUpperCase(), list = LIST[market];
  if (!list || s.length < 3 || list.some((t) => t.code === s)) return null;
  const flat = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const named = list.find((t) => flat(t.name) === flat(s));
  if (named) return named;
  const near = list.filter((t) => t.code.length > 2 && oneOff(s, t.code));
  // Entre varias parecidas gana la del mismo largo que usa las mismas letras; si no es claro, no se sugiere.
  const score = (t) => (t.code.length === s.length ? 2 : 0) + ([...t.code].every((c) => s.includes(c)) ? 1 : 0);
  near.sort((a, b) => score(b) - score(a));
  return near.length && (near.length === 1 || score(near[0]) > score(near[1])) ? near[0] : null;
}
