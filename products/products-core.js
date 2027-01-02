/* Razor6714 Products Shared Core — Bilingual EN/ZH, Official RPC Priority, Safe Formatting */
(function () {
  'use strict';

  const OFFICIAL_RPCS = [
    'https://rpc.anubispace.org',
    'https://rpc4.anubispace.org',
    'https://rpc2.anubispace.org',
    'https://rpc3.anubispace.org',
    'https://rpc.ailgns.dev'
  ];

  const HL_FALLBACK_MIDS = {
    BTC: 94200,
    ETH: 3380,
    SOL: 192.5,
    HYPE: 24.5
  };

  let currentLang = 'en';

  function num(v, fallback) {
    const n = typeof v === 'string' ? Number(v.replace(/,/g, '').trim()) : Number(v);
    return Number.isFinite(n) ? n : (fallback != null ? fallback : 0);
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function fmtUsd(n, digits) {
    if (!Number.isFinite(n)) return '—';
    const d = digits != null ? digits : (Math.abs(n) >= 1000 ? 2 : (Math.abs(n) >= 1 ? 2 : 4));
    const sign = n < 0 ? '-' : '';
    return sign + '$' + Math.abs(n).toLocaleString('en-US', {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
  }

  function fmtNum(n, digits) {
    if (!Number.isFinite(n)) return '—';
    const d = digits != null ? digits : 4;
    return n.toLocaleString('en-US', { maximumFractionDigits: d });
  }

  function fmtPct(n, digits) {
    if (!Number.isFinite(n)) return '—';
    const d = digits != null ? digits : 2;
    return n.toFixed(d) + '%';
  }

  function fmtBps(n) {
    if (!Number.isFinite(n)) return '—';
    return Math.round(n).toLocaleString('en-US') + ' bps';
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function setHtml(id, html) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }

  function applyBilingual(code) {
    currentLang = code === 'zh' ? 'zh' : 'en';
    document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
    document.querySelectorAll('[data-en][data-zh]').forEach((el) => {
      const val = el.getAttribute(currentLang === 'zh' ? 'data-zh' : 'data-en');
      if (val != null) el.textContent = val;
    });
    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-lang-btn') === currentLang ? 'true' : 'false');
    });
    try { sessionStorage.setItem('razor-prod-lang', currentLang); } catch (e) { /* ignore */ }
    document.dispatchEvent(new CustomEvent('razor:lang', { detail: { lang: currentLang } }));
  }

  async function readGasDAI() {
    for (let i = 0; i < OFFICIAL_RPCS.length; i++) {
      const url = OFFICIAL_RPCS[i];
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3200);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_gasPrice', params: [] }),
          signal: ctrl.signal
        });
        const data = await res.json();
        clearTimeout(timer);
        if (!res.ok || !data || typeof data.result !== 'string') continue;
        const wei = BigInt(data.result);
        const gwei = Number(wei) / 1e9;
        const dai21k = Number(wei * 21000n) / 1e18;
        const daiSwap = Number(wei * 180000n) / 1e18;
        return {
          ok: true,
          rpc: url,
          isFallback: i === 4,
          priority: i + 1,
          gwei,
          dai21k,
          daiSwap
        };
      } catch (e) {
        clearTimeout(timer);
      }
    }
    return {
      ok: false,
      rpc: 'offline-snapshot',
      isFallback: true,
      priority: 5,
      gwei: 1.0,
      dai21k: 0.000021,
      daiSwap: 0.00018
    };
  }

  async function fetchHyperliquidMids() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    try {
      const res = await fetch('https://api.hyperliquid.xyz/info', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'allMids' }),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data || typeof data !== 'object') throw new Error('empty');
      const mids = {
        BTC: num(data.BTC, HL_FALLBACK_MIDS.BTC),
        ETH: num(data.ETH, HL_FALLBACK_MIDS.ETH),
        SOL: num(data.SOL, HL_FALLBACK_MIDS.SOL),
        HYPE: num(data.HYPE, HL_FALLBACK_MIDS.HYPE)
      };
      return { ok: true, source: 'Hyperliquid live allMids', mids };
    } catch (e) {
      clearTimeout(timer);
      return { ok: false, source: 'Offline verified reference snapshot', mids: Object.assign({}, HL_FALLBACK_MIDS) };
    }
  }

  async function copyText(text, btnEl) {
    try {
      await navigator.clipboard.writeText(text);
      if (btnEl) {
        const orig = btnEl.textContent;
        btnEl.textContent = currentLang === 'zh' ? '已复制 ✓' : 'Copied ✓';
        setTimeout(() => { btnEl.textContent = orig; }, 1600);
      }
    } catch (e) {
      /* fallback silent */
    }
  }

  function initHubFilter() {
    const chips = document.querySelectorAll('[data-filter]');
    const cards = document.querySelectorAll('[data-category]');
    if (!chips.length || !cards.length) return;
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const cat = chip.getAttribute('data-filter');
        chips.forEach((c) => c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'));
        let shown = 0;
        cards.forEach((card) => {
          const match = cat === 'all' || card.getAttribute('data-category') === cat;
          card.hidden = !match;
          if (match) shown++;
        });
        setText('hub-count-num', String(shown));
      });
    });
  }

  function bootCore() {
    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.addEventListener('click', () => applyBilingual(btn.getAttribute('data-lang-btn')));
    });
    let saved = 'en';
    try { saved = sessionStorage.getItem('razor-prod-lang') || 'en'; } catch (e) { /* ignore */ }
    applyBilingual(saved);
    initHubFilter();
  }

  window.RazorProd = {
    OFFICIAL_RPCS,
    HL_FALLBACK_MIDS,
    getLang: () => currentLang,
    num,
    clamp,
    fmtUsd,
    fmtNum,
    fmtPct,
    fmtBps,
    setText,
    setHtml,
    applyBilingual,
    readGasDAI,
    fetchHyperliquidMids,
    copyText
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootCore);
  else bootCore();
})();
