const RPCS = ['https://rpc.anubispace.org','https://rpc4.anubispace.org','https://rpc2.anubispace.org','https://rpc3.anubispace.org','https://rpc.ailgns.dev'];
const GAS_UNITS = 21000n;
const I18N = {
  en: {
    lead: 'On Chain 6714, net receive is notional minus only verified rules: gLGNS DEX sell tax 2%, OTC maker 0% or taker 1%. DEX slippage and unknown pool fees stay blank. Gas is an eth_gasPrice read in gasDAI, labeled estimate. No chart, no APY, no fill promise.',
    h1: 'Net Blade',
    qnote: 'User-pasted DEX quote. This page does not invent a pool price.',
    withheld: 'withheld',
    na: 'not applied',
    gasFail: 'gas unread — estimate unavailable',
    fallback: 'last-resort fallback',
    official: 'official',
    copyOk: 'Copied',
    bad: 'Enter a positive amount and DEX quote. Unknown fees stay blank.'
  },
  zh: {
    lead: '在 Anubis 链（Chain 6714）上，净到手仅扣除已验证规则：gLGNS DEX 卖出税 2%，非托管 OTC 挂单 0% / 吃单 1%。未知池费与滑点留空不臆造；Gas 为 eth_gasPrice 实测 gasDAI 估算值。无K线、无APY、无成交承诺。',
    h1: 'Net Blade 净到手刀锋',
    qnote: '由用户粘贴的 DEX 报价，本页不臆造流动性池价格。',
    withheld: '留空',
    na: '不适用',
    gasFail: '未读到 Gas — 暂无法估算',
    fallback: '末位兜底',
    official: '官方节点',
    copyOk: '已复制',
    bad: '请输入大于 0 的数量与 DEX 报价，未知费率保持留空。'
  },
  ko: {
    lead: '체인 6714에서 순수령은 검증된 규칙만 뺍니다. gLGNS DEX 매도세 2%, OTC 메이커 0%·테이커 1%. DEX 슬리피지와 미확인 풀 수수료는 비웁니다. 가스는 gasDAI eth_gasPrice 실측 추정. 차트·APY·체결 약속 없음.',
    h1: '넷 블레이드',
    qnote: '사용자가 붙여 넣은 DEX 호가. 이 페이지는 풀 가격을 만들지 않습니다.',
    withheld: '비움',
    na: '미적용',
    gasFail: '가스 미수신 — 추정 불가',
    fallback: '최후 폴백',
    official: '공식',
    copyOk: '복사됨',
    bad: '수량과 DEX 호가를 양수로 입력하세요. 미확인 수수료는 비웁니다.'
  },
  hi: {
    lead: 'चेन 6714 पर शुद्ध प्राप्ति में केवल सत्यापित नियम घटते हैं: gLGNS DEX बिक्री कर 2%, OTC मेकर 0% या टेकर 1%. DEX स्लिपेज और अज्ञात पूल शुल्क खाली. गैस gasDAI का eth_gasPrice अनुमान. कोई चार्ट, APY या भराव वचन नहीं.',
    h1: 'नेट ब्लेड',
    qnote: 'उपयोगकर्ता द्वारा चिपकाया DEX भाव. यह पृष्ठ पूल मूल्य नहीं गढ़ता.',
    withheld: 'रोका',
    na: 'लागू नहीं',
    gasFail: 'गैस अपठित — अनुमान उपलब्ध नहीं',
    fallback: 'अंतिम फॉलबैक',
    official: 'आधिकारिक',
    copyOk: 'कॉपी हुआ',
    bad: 'धनात्मक मात्रा और DEX कोट दें. अज्ञात शुल्क खाली रहते हैं.'
  }
};
let lang = 'en';
const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
const $ = (id) => document.getElementById(id);
const num = (v) => {
  const n = typeof v === 'string' ? Number(v.replace(/,/g, '').trim()) : Number(v);
  return Number.isFinite(n) ? n : NaN;
};
const fmt = (n) => Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 8 }) : '—';
const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };

function applyLang(code) {
  lang = I18N[code] ? code : 'en';
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const s = I18N[lang][el.getAttribute('data-i18n')];
    if (s) el.textContent = s;
  });
  document.querySelectorAll('[data-lang]').forEach((b) => {
    b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
  });
  try { sessionStorage.setItem('razor-lang', lang); } catch (e) { /* ignore */ }
}

function bladeMath(token, side, quote) {
  const sellTax = token === 'gLGNS' && side === 'sell';
  const tax = sellTax ? quote * 0.02 : null;
  const dexNet = sellTax ? quote - tax : null;
  return {
    tax, dexNet,
    taxText: sellTax ? fmt(tax) : (side === 'buy' ? t('na') : t('withheld')),
    dexText: dexNet == null ? t('withheld') : fmt(dexNet),
    maker: quote, taker: quote * 0.99,
    pool: t('withheld'), slip: t('withheld')
  };
}

function renderBlade(token, side, amount, quote, gasLine) {
  const m = bladeMath(token, side, quote);
  set('col-quote', fmt(quote));
  set('tax-amt', m.taxText);
  set('maker-fee', '0');
  set('taker-fee', fmt(quote * 0.01));
  set('gas-est', gasLine || 'unread');
  set('net-dex', m.dexText);
  set('net-maker', fmt(m.maker));
  set('net-taker', fmt(m.taker));
  const hint = $('otc-hint');
  if (hint) {
    const better = m.dexNet == null || m.maker > m.dexNet || m.taker > m.dexNet;
    hint.hidden = !better;
  }
  const lines = [
    'Razor6714 Net Blade',
    'token ' + token + ' side ' + side + ' amount ' + fmt(amount),
    'DEX quote ' + fmt(quote),
    'gLGNS sell tax 2% only if gLGNS sell: ' + m.taxText,
    'pool fee ' + m.pool + ' | DEX slippage ' + m.slip,
    'DEX net ' + m.dexText,
    'OTC maker 0% ' + fmt(m.maker) + ' | OTC taker 1% ' + fmt(m.taker),
    gasLine || ''
  ];
  set('blade-note', lines.filter(Boolean).join(' · '));
  const funnel = $('funnel') || $('next-step');
  if (funnel) {
    funnel.replaceChildren();
    const better = m.dexNet == null || m.maker > m.dexNet || m.taker > m.dexNet;
    if (better) {
      funnel.append(document.createTextNode('OTC leg is higher or DEX net is withheld. Independent, non-custodial, not official: '));
      const a = document.createElement('a');
      a.href = 'https://ailgns.dev/?from=razor6714#/otc';
      a.textContent = 'ailgns.dev order book';
      funnel.append(a);
    }
  }
  return lines.join('\n');
}

async function rpcCall(url, method, params, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 4500);
  const t0 = performance.now();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: params || [] }),
      signal: ctrl.signal
    });
    const json = await res.json();
    const msR = Math.round(performance.now() - t0);
    if (!res.ok || json.error) return { ok: false, ms: msR, url, error: (json.error && json.error.message) || 'rpc error' };
    return { ok: true, ms: msR, url, result: json.result };
  } catch (e) {
    return { ok: false, ms: Math.round(performance.now() - t0), url, error: e.name === 'AbortError' ? 'timeout' : 'unreachable' };
  } finally { clearTimeout(timer); }
}

async function readGas() {
  for (let i = 0; i < RPCS.length; i++) {
    const hit = await rpcCall(RPCS[i], 'eth_gasPrice', []);
    if (!hit.ok || typeof hit.result !== 'string') continue;
    let wei;
    try { wei = BigInt(hit.result); } catch (e) { continue; }
    const gwei = Number(wei) / 1e9;
    const dai = Number(wei * GAS_UNITS) / 1e18;
    const tag = i === 4 ? t('fallback') : t('official') + ' ' + (i + 1);
    return 'gasDAI eth_gasPrice ' + fmt(gwei) + ' gwei via ' + hit.url + ' (' + tag + '). Estimate ' + fmt(dai) + ' DAI at ' + GAS_UNITS.toString() + ' gas units — estimate, not a fill.';
  }
  return t('gasFail');
}

function paintRace(rows) {
  const host = $('rpc-list') || $('rpc-rows') || $('race-out');
  if (!host) return;
  host.replaceChildren();
  rows.forEach((r) => {
    const li = document.createElement('li');
    if (r.fallback) li.className = 'fallback';
    const label = (r.fallback ? t('fallback') : '#' + r.priority + ' ' + t('official')) + ' ' + r.url.replace('https://', '');
    li.append(document.createTextNode(label + ' '));
    const sp = document.createElement('span');
    sp.textContent = r.ok ? (r.ms + ' ms · 6714') : r.error;
    li.append(sp);
    host.append(li);
  });
  set('race-meta', 'Sampled UTC ' + new Date().toISOString().replace('T', ' ').slice(0, 19) + 'Z · Chain 6714 (0x1a3a)');
}

async function race() {
  const samples = await Promise.all(RPCS.map((url, i) => rpcCall(url, 'eth_chainId', [], 4000).then((r) => ({
    ...r, priority: i + 1, fallback: i === 4, chainOk: r.ok && String(r.result).toLowerCase() === '0x1a3a'
  }))));
  const official = samples.filter((s) => !s.fallback).sort((a, b) => (a.ok === b.ok ? a.ms - b.ms : a.ok ? -1 : 1));
  paintRace(official.concat(samples.filter((s) => s.fallback)));
}

let lastCopy = '';
async function runBlade(ev) {
  if (ev) ev.preventDefault();
  const token = ($('token') && $('token').value) || 'gLGNS';
  const side = ($('side') && $('side').value) || 'sell';
  const amount = num($('amount') && $('amount').value);
  const quote = num($('quote') && $('quote').value);
  if (!(amount > 0) || !(quote > 0)) {
    set('blade-note', t('bad'));
    return;
  }
  const gasLine = await readGas();
  set('col-gas', gasLine);
  set('gas-read', gasLine);
  lastCopy = renderBlade(token, side, amount, quote, gasLine);
}

async function copyBlade() {
  const text = lastCopy || (($('blade-note') && $('blade-note').textContent) || '');
  try { await navigator.clipboard.writeText(text); set('copy-blade', t('copyOk')); }
  catch (e) { set('blade-note', text); }
}

function boot() {
  document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => applyLang(b.getAttribute('data-lang'))));
  const form = $('net-blade');
  if (form) form.addEventListener('submit', runBlade);
  const run = $('run-blade');
  if (run && !form) run.addEventListener('click', runBlade);
  const copy = $('copy-blade');
  if (copy) copy.addEventListener('click', copyBlade);
  const printBtn = $('print-blade');
  if (printBtn) printBtn.addEventListener('click', () => window.print());
  const raceBtn = $('run-race') || $('rpc-race') || document.querySelector('[data-action="race"]');
  if (raceBtn) raceBtn.addEventListener('click', race);
  let saved = 'en';
  try { saved = sessionStorage.getItem('razor-lang') || 'en'; } catch (e) { /* ignore */ }
  applyLang(saved);
  renderBlade('gLGNS', 'sell', 1000, 1000, 'click Cut net for live gasDAI');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();