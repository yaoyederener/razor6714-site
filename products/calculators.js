/* Razor6714 — 10 Interactive Execution & Net-Proceeds Calculator Engines */
(function () {
  'use strict';

  const P = window.RazorProd;
  if (!P) return;

  const $ = (id) => document.getElementById(id);
  const zh = () => P.getLang() === 'zh';

  function bindInputs(ids, fn) {
    ids.forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', fn);
      el.addEventListener('change', fn);
    });
  }

  function bindPresets(selector, targetId, fn) {
    document.querySelectorAll(selector).forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = $(targetId);
        if (!el) return;
        el.value = btn.getAttribute('data-val');
        document.querySelectorAll(selector).forEach((b) => b.classList.toggle('active', b === btn));
        fn();
      });
    });
  }

  function renderBars(containerId, items) {
    const host = $(containerId);
    if (!host) return;
    host.replaceChildren();
    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'bar-row';
      const top = document.createElement('div');
      top.className = 'bar-top';
      const strong = document.createElement('strong');
      strong.textContent = item.label;
      const val = document.createElement('span');
      if (item.valClass) val.className = item.valClass;
      val.textContent = item.right;
      top.append(strong, val);
      const track = document.createElement('div');
      track.className = 'bar-track';
      const fill = document.createElement('div');
      fill.className = 'bar-fill' + (item.barClass ? ' ' + item.barClass : '');
      fill.style.width = P.clamp(item.pct, 0, 100).toFixed(2) + '%';
      track.append(fill);
      row.append(top, track);
      host.append(row);
    });
  }

  /* =========================================================
     1. 1INCH-SLIPPAGE — Constant Product x*y=k vs Split vs OTC
     ========================================================= */
  function init1inch() {
    let lastReport = '';
    const update = () => {
      const notional = Math.max(1, P.num($('in-notional').value, 25000));
      const reserve = Math.max(100, P.num($('in-reserve').value, 150000));
      const routes = Math.round(P.clamp(P.num($('in-routes').value, 3), 1, 6));
      const lpFee = P.clamp(P.num($('in-lpfee').value, 0.30), 0, 5) / 100;
      const sellTax = P.clamp(P.num($('in-tax').value, 2.0), 0, 20) / 100;
      const gas = Math.max(0, P.num($('in-gas').value, 0.15));

      P.setText('val-routes', routes + (zh() ? ' 条池子路由' : ' pools'));

      // Single pool x*y=k
      const dxEff = notional * (1 - lpFee);
      const singlePreTax = (reserve * dxEff) / (reserve + dxEff);
      const singleImpactPct = (dxEff / (reserve + dxEff)) * 100;
      const singleNet = Math.max(0, singlePreTax * (1 - sellTax) - gas);

      // Multi-route split (realistic secondary liquidity factor 0.65 per additional pool)
      const rMulti = reserve * (1 + (routes - 1) * 0.65);
      const gasMulti = gas * (1 + (routes - 1) * 0.35);
      const multiPreTax = (rMulti * dxEff) / (rMulti + dxEff);
      const multiImpactPct = (dxEff / (rMulti + dxEff)) * 100;
      const multiNet = Math.max(0, multiPreTax * (1 - sellTax) - gasMulti);

      // Non-custodial OTC Maker 0% / Taker 1%
      const otcMakerNet = Math.max(0, notional * 1.0 - gas);
      const otcTakerNet = Math.max(0, notional * 0.99 - gas);

      const saveVsSingle = otcMakerNet - singleNet;
      const saveVsMulti = otcMakerNet - multiNet;

      P.setText('out-single-net', P.fmtUsd(singleNet));
      P.setText('out-single-sub', (zh() ? '纯滑点 ' : 'Impact ') + P.fmtPct(singleImpactPct) + ' · ' + (zh() ? '综合损耗 ' : 'Drag ') + P.fmtPct(((notional - singleNet) / notional) * 100));
      P.setText('out-multi-net', P.fmtUsd(multiNet));
      P.setText('out-multi-sub', routes + (zh() ? ' 路由滑点 ' : 'x impact ') + P.fmtPct(multiImpactPct));
      P.setText('out-otc-maker', P.fmtUsd(otcMakerNet));
      P.setText('out-otc-taker', P.fmtUsd(otcTakerNet));
      P.setText('out-save-single', '+' + P.fmtUsd(saveVsSingle));
      P.setText('out-save-sub', (zh() ? '较聚合拆单仍多拿 ' : 'vs multi-route: +') + P.fmtUsd(saveVsMulti));

      const maxV = Math.max(notional, otcMakerNet, 1);
      renderBars('bars-1inch', [
        { label: zh() ? '单池 AMM 直卖 (x*y=k)' : 'Single-Pool AMM (x*y=k)', right: P.fmtUsd(singleNet) + ' (-' + P.fmtPct(((notional - singleNet) / notional) * 100) + ')', pct: (singleNet / maxV) * 100, barClass: 'danger', valClass: 'loss' },
        { label: (zh() ? '1inch 风格多路由拆单 (' : '1inch-Style Split (') + routes + 'x)', right: P.fmtUsd(multiNet) + ' (-' + P.fmtPct(((notional - multiNet) / notional) * 100) + ')', pct: (multiNet / maxV) * 100, barClass: 'warn', valClass: 'warn' },
        { label: zh() ? '非托管 OTC 吃单 (Taker 1%)' : 'Non-Custodial OTC Taker (1%)', right: P.fmtUsd(otcTakerNet) + ' (-1.00%)', pct: (otcTakerNet / maxV) * 100, barClass: 'cyan' },
        { label: zh() ? '非托管 OTC 挂单 (Maker 0%)' : 'Non-Custodial OTC Maker (0%)', right: P.fmtUsd(otcMakerNet) + ' (0.00%)', pct: (otcMakerNet / maxV) * 100 }
      ]);

      P.setText('bd-lp', '-' + P.fmtUsd(notional * lpFee));
      P.setText('bd-slip', '-' + P.fmtUsd(dxEff - singlePreTax));
      P.setText('bd-tax', '-' + P.fmtUsd(singlePreTax * sellTax));
      P.setText('bd-gas', '-' + P.fmtUsd(gas));
      P.setText('bd-delta', '+' + P.fmtUsd(saveVsSingle));

      lastReport = [
        'Razor6714 1inch Slippage Blade',
        'Notional: ' + P.fmtUsd(notional) + ' | Pool Reserve: ' + P.fmtUsd(reserve),
        'Single Pool Net: ' + P.fmtUsd(singleNet) + ' (impact ' + P.fmtPct(singleImpactPct) + ')',
        routes + '-Route Split Net: ' + P.fmtUsd(multiNet) + ' (impact ' + P.fmtPct(multiImpactPct) + ')',
        'OTC Maker 0%: ' + P.fmtUsd(otcMakerNet) + ' | OTC Taker 1%: ' + P.fmtUsd(otcTakerNet),
        'OTC Maker Savings vs Single Pool: +' + P.fmtUsd(saveVsSingle)
      ].join('\n');
    };

    bindInputs(['in-notional', 'in-reserve', 'in-routes', 'in-lpfee', 'in-tax', 'in-gas'], update);
    bindPresets('[data-preset-notional]', 'in-notional', update);
    bindPresets('[data-preset-tax]', 'in-tax', update);
    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    const rpcBtn = $('btn-read-gas');
    if (rpcBtn) {
      rpcBtn.addEventListener('click', async () => {
        P.setText('gas-status', zh() ? '正在优先读取官方 Anubis RPC...' : 'Querying official Anubis RPCs...');
        const r = await P.readGasDAI();
        $('in-gas').value = Math.max(0.001, r.daiSwap).toFixed(4);
        P.setText('gas-status', (r.ok ? 'Live: ' : 'Fallback: ') + r.gwei.toFixed(3) + ' gwei · ' + r.rpc.replace('https://', '') + (r.isFallback ? ' (fallback)' : ' (official #' + r.priority + ')'));
        update();
      });
    }
    document.addEventListener('razor:lang', update);
    update();
  }

  /* =========================================================
     2. HYPERLIQUID-PERP — Leverage PnL, Liquidation & Funding
     ========================================================= */
  function initHyperliquid() {
    let side = 'long';
    let mids = Object.assign({}, P.HL_FALLBACK_MIDS);
    let lastReport = '';

    const setAssetPrice = (sym) => {
      if (sym === 'CUSTOM') return;
      const px = mids[sym] || P.HL_FALLBACK_MIDS.BTC;
      $('in-entry').value = px;
      const mult = side === 'long' ? 1.08 : 0.92;
      $('in-exit').value = Number((px * mult).toFixed(px >= 100 ? 1 : 3));
    };

    const update = () => {
      const margin = Math.max(10, P.num($('in-margin').value, 1000));
      const lev = P.clamp(P.num($('in-lev').value, 10), 1, 50);
      const entry = Math.max(0.0001, P.num($('in-entry').value, 94200));
      const exit = Math.max(0.0001, P.num($('in-exit').value, 101736));
      const mmr = P.clamp(P.num($('in-mmr').value, 0.5), 0.1, 10) / 100;
      const fund8h = P.clamp(P.num($('in-funding').value, 0.01), -1, 1) / 100;
      const hours = Math.max(0, P.num($('in-hours').value, 72));
      const rtBps = Math.max(0, P.num($('in-fee-bps').value, 7));

      P.setText('val-lev', lev + 'x');

      const notional = margin * lev;
      const qty = notional / entry;
      const grossPnl = side === 'long' ? qty * (exit - entry) : qty * (entry - exit);
      const periods = hours / 8;
      // Positive funding: Long pays, Short receives
      const fundingCost = (side === 'long' ? 1 : -1) * notional * fund8h * periods;
      const tradingFee = notional * (rtBps / 10000);
      const netPnl = grossPnl - fundingCost - tradingFee;
      const roe = (netPnl / margin) * 100;

      let liqPrice = side === 'long'
        ? entry * (1 - (1 / lev) + mmr)
        : entry * (1 + (1 / lev) - mmr);
      liqPrice = Math.max(0, liqPrice);
      const liqDistPct = (Math.abs(liqPrice - entry) / entry) * 100;

      const totalDrag = fundingCost + tradingFee;
      const breakevenPrice = side === 'long'
        ? entry + totalDrag / qty
        : Math.max(0, entry - totalDrag / qty);

      const pxDigits = entry >= 100 ? 2 : 4;
      P.setText('out-net-pnl', (netPnl >= 0 ? '+' : '') + P.fmtUsd(netPnl));
      P.setText('out-roe', 'ROE ' + (roe >= 0 ? '+' : '') + P.fmtPct(roe));
      const pnlCard = $('kpi-pnl-card');
      if (pnlCard) {
        pnlCard.classList.toggle('highlight', netPnl >= 0);
        pnlCard.classList.toggle('danger', netPnl < 0);
      }

      P.setText('out-liq', P.fmtUsd(liqPrice, pxDigits));
      P.setText('out-liq-dist', (zh() ? '距开仓价 ' : 'Buffer ') + P.fmtPct(liqDistPct));
      P.setText('out-notional', P.fmtUsd(notional));
      P.setText('out-qty', P.fmtNum(qty, 4) + ' ' + ($('in-asset').value || 'UNIT'));
      P.setText('out-funding', (fundingCost > 0 ? '-' : '+') + P.fmtUsd(Math.abs(fundingCost)));
      P.setText('out-funding-sub', periods.toFixed(1) + (zh() ? ' 个 8h 结算周期' : ' × 8h intervals'));

      P.setText('bd-gross', (grossPnl >= 0 ? '+' : '') + P.fmtUsd(grossPnl));
      P.setText('bd-fee', '-' + P.fmtUsd(tradingFee));
      P.setText('bd-fund', (fundingCost > 0 ? '-' : '+') + P.fmtUsd(Math.abs(fundingCost)));
      P.setText('bd-be', P.fmtUsd(breakevenPrice, pxDigits));

      // Leverage sensitivity table
      const tbody = $('tbl-lev-body');
      if (tbody) {
        tbody.replaceChildren();
        [3, 5, 10, 20, 50].forEach((L) => {
          const nL = margin * L;
          const qL = nL / entry;
          const gL = side === 'long' ? qL * (exit - entry) : qL * (entry - exit);
          const fL = (side === 'long' ? 1 : -1) * nL * fund8h * periods;
          const feeL = nL * (rtBps / 10000);
          const netL = gL - fL - feeL;
          const liqL = Math.max(0, side === 'long' ? entry * (1 - 1 / L + mmr) : entry * (1 + 1 / L - mmr));
          const distL = (Math.abs(liqL - entry) / entry) * 100;
          const tr = document.createElement('tr');
          if (Math.round(lev) === L) tr.className = 'best-row';
          [
            L + 'x',
            P.fmtUsd(nL, 0),
            P.fmtUsd(liqL, pxDigits),
            P.fmtPct(distL),
            (netL >= 0 ? '+' : '') + P.fmtUsd(netL),
            P.fmtPct((netL / margin) * 100)
          ].forEach((txt) => {
            const td = document.createElement('td');
            td.textContent = txt;
            tr.append(td);
          });
          tbody.append(tr);
        });
      }

      lastReport = [
        'Razor6714 Hyperliquid Perp Blade',
        side.toUpperCase() + ' ' + $('in-asset').value + ' @ ' + lev + 'x | Margin ' + P.fmtUsd(margin) + ' | Notional ' + P.fmtUsd(notional),
        'Entry: ' + P.fmtUsd(entry, pxDigits) + ' -> Target: ' + P.fmtUsd(exit, pxDigits),
        'Liquidation: ' + P.fmtUsd(liqPrice, pxDigits) + ' (' + P.fmtPct(liqDistPct) + ' buffer)',
        'Net PnL: ' + P.fmtUsd(netPnl) + ' (ROE ' + P.fmtPct(roe) + ') | Funding: ' + P.fmtUsd(-fundingCost)
      ].join('\n');
    };

    document.querySelectorAll('[data-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        side = btn.getAttribute('data-side');
        document.querySelectorAll('[data-side]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        update();
      });
    });

    const assetSel = $('in-asset');
    if (assetSel) {
      assetSel.addEventListener('change', () => {
        setAssetPrice(assetSel.value);
        update();
      });
    }

    bindInputs(['in-margin', 'in-lev', 'in-entry', 'in-exit', 'in-mmr', 'in-funding', 'in-hours', 'in-fee-bps'], update);
    bindPresets('[data-preset-lev]', 'in-lev', update);

    const syncBtn = $('btn-sync-hl');
    if (syncBtn) {
      syncBtn.addEventListener('click', async () => {
        P.setText('hl-status', zh() ? '正在拉取 Hyperliquid allMids...' : 'Fetching Hyperliquid public allMids...');
        const res = await P.fetchHyperliquidMids();
        mids = res.mids;
        P.setText('hl-status', res.source + ' · BTC ' + P.fmtUsd(mids.BTC, 0) + ' / ETH ' + P.fmtUsd(mids.ETH, 0) + ' / SOL ' + P.fmtUsd(mids.SOL, 2));
        setAssetPrice($('in-asset').value);
        update();
      });
    }

    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    document.addEventListener('razor:lang', update);
    update();
  }

  /* =========================================================
     3. JUPITER-DCA — DCA Average Cost vs Lump Sum Simulator
     ========================================================= */
  function initJupiter() {
    let lastReport = '';

    function buildCurve(p0, n, scenario, amp) {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const t = n <= 1 ? 0 : i / (n - 1);
        let factor = 1;
        if (scenario === 'dip_rebound') {
          // Drops by amp around midpoint then recovers to +0.3*amp
          factor = 1 - amp * Math.sin(Math.PI * t) + 0.30 * amp * t;
        } else if (scenario === 'downtrend') {
          // Declines steadily by amp with mild wave
          factor = 1 - amp * t + 0.08 * amp * Math.sin(3 * Math.PI * t);
        } else if (scenario === 'uptrend') {
          // Rallies by amp with mild pullback
          factor = 1 + amp * t - 0.10 * amp * Math.sin(2 * Math.PI * t);
        } else {
          // Sideways chop ±amp
          factor = 1 + amp * 0.75 * Math.sin(2.5 * Math.PI * t + 0.4);
        }
        pts.push(Math.max(p0 * 0.15, p0 * factor));
      }
      return pts;
    }

    const update = () => {
      const budget = Math.max(10, P.num($('in-budget').value, 10000));
      const slices = Math.round(P.clamp(P.num($('in-slices').value, 12), 2, 52));
      const p0 = Math.max(0.0001, P.num($('in-price').value, 10));
      const scenario = $('in-scenario').value || 'dip_rebound';
      const amp = P.clamp(P.num($('in-amp').value, 30), 5, 60) / 100;
      const fee = P.clamp(P.num($('in-fee').value, 0.10), 0, 3) / 100;
      const gas = Math.max(0, P.num($('in-gas').value, 0.02));

      P.setText('val-slices', slices + (zh() ? ' 期定投' : ' fills'));
      P.setText('val-amp', Math.round(amp * 100) + '%');

      const prices = buildCurve(p0, slices, scenario, amp);
      const pEnd = prices[prices.length - 1];
      const pMin = Math.min.apply(null, prices);
      const pMax = Math.max.apply(null, prices);

      // Lump Sum
      const lumpNetUsd = Math.max(0, budget * (1 - fee) - gas);
      const lumpTokens = lumpNetUsd / prices[0];
      const lumpAvg = budget / Math.max(lumpTokens, 1e-12);
      const lumpFinalVal = lumpTokens * pEnd;
      const lumpRoi = ((lumpFinalVal - budget) / budget) * 100;
      const lumpMaxDd = ((pMin - prices[0]) / prices[0]) * 100;

      // DCA
      const sliceUsd = budget / slices;
      let dcaTokens = 0;
      let dcaInvested = 0;
      let dcaMaxDd = 0;
      prices.forEach((px) => {
        const netSlice = Math.max(0, sliceUsd * (1 - fee) - gas);
        dcaTokens += netSlice / px;
        dcaInvested += sliceUsd;
        const valNow = dcaTokens * px;
        const dd = ((valNow - dcaInvested) / dcaInvested) * 100;
        if (dd < dcaMaxDd) dcaMaxDd = dd;
      });
      const dcaAvg = budget / Math.max(dcaTokens, 1e-12);
      const dcaFinalVal = dcaTokens * pEnd;
      const dcaRoi = ((dcaFinalVal - budget) / budget) * 100;
      const costDiffPct = ((lumpAvg - dcaAvg) / lumpAvg) * 100;
      const totalFees = budget * fee + gas * slices;

      P.setText('out-dca-avg', P.fmtUsd(dcaAvg, 4));
      P.setText('out-dca-sub', (costDiffPct >= 0 ? (zh() ? '均价低于梭哈 ' : 'Lower cost by ') : (zh() ? '均价高于梭哈 ' : 'Higher cost by ')) + P.fmtPct(Math.abs(costDiffPct)));
      P.setText('out-lump-avg', P.fmtUsd(lumpAvg, 4));
      P.setText('out-dca-val', P.fmtUsd(dcaFinalVal));
      P.setText('out-dca-roi', 'ROI ' + (dcaRoi >= 0 ? '+' : '') + P.fmtPct(dcaRoi));
      P.setText('out-lump-val', P.fmtUsd(lumpFinalVal));
      P.setText('out-lump-roi', 'ROI ' + (lumpRoi >= 0 ? '+' : '') + P.fmtPct(lumpRoi));

      P.setText('bd-dca-tok', P.fmtNum(dcaTokens, 3));
      P.setText('bd-lump-tok', P.fmtNum(lumpTokens, 3));
      P.setText('bd-dca-dd', P.fmtPct(dcaMaxDd));
      P.setText('bd-lump-dd', P.fmtPct(lumpMaxDd));
      P.setText('bd-fees', P.fmtUsd(totalFees));

      // Render spark bars
      const host = $('spark-dca');
      if (host) {
        host.replaceChildren();
        const span = Math.max(pMax - pMin, p0 * 0.05);
        prices.forEach((px, idx) => {
          const col = document.createElement('div');
          col.className = 'spark-col ' + (px <= dcaAvg ? 'below-avg' : 'above-avg');
          const hPct = 18 + ((px - pMin) / span) * 80;
          col.style.height = P.clamp(hPct, 12, 100).toFixed(1) + '%';
          col.title = '#' + (idx + 1) + ': ' + P.fmtUsd(px, 3);
          host.append(col);
        });
      }
      P.setText('spark-min', (zh() ? '区间最低 ' : 'Low ') + P.fmtUsd(pMin, 3));
      P.setText('spark-avg', (zh() ? 'DCA 均价 ' : 'DCA Avg ') + P.fmtUsd(dcaAvg, 3));
      P.setText('spark-end', (zh() ? '期末现价 ' : 'End ') + P.fmtUsd(pEnd, 3));

      lastReport = [
        'Razor6714 Jupiter DCA Simulator',
        'Budget: ' + P.fmtUsd(budget) + ' across ' + slices + ' slices | Scenario: ' + scenario,
        'DCA Avg Cost: ' + P.fmtUsd(dcaAvg, 4) + ' -> Final Value ' + P.fmtUsd(dcaFinalVal) + ' (' + P.fmtPct(dcaRoi) + ')',
        'Lump Sum Avg: ' + P.fmtUsd(lumpAvg, 4) + ' -> Final Value ' + P.fmtUsd(lumpFinalVal) + ' (' + P.fmtPct(lumpRoi) + ')',
        'Max Drawdown: DCA ' + P.fmtPct(dcaMaxDd) + ' vs Lump Sum ' + P.fmtPct(lumpMaxDd)
      ].join('\n');
    };

    bindInputs(['in-budget', 'in-slices', 'in-price', 'in-scenario', 'in-amp', 'in-fee', 'in-gas'], update);
    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    document.addEventListener('razor:lang', update);
    update();
  }

  /* =========================================================
     4. COWSWAP-MEV — MEV Sandwich Attack Loss vs Zero-MEV OTC
     ========================================================= */
  function initCowswap() {
    let lastReport = '';

    function calcScenario(notional, tolPct, depth, captureRatio, taxPct) {
      const tol = tolPct / 100;
      const orgImpact = notional / (depth + notional);
      // Sandwich bot extracts up to user slippage tolerance ceiling
      const sandwichPct = tol * captureRatio;
      const mevUsd = notional * sandwichPct;
      const organicUsd = notional * orgImpact;
      const taxUsd = Math.max(0, notional - organicUsd - mevUsd) * (taxPct / 100);
      const mempoolNet = Math.max(0, notional - organicUsd - mevUsd - taxUsd);
      const cowNet = Math.max(0, notional * (1 - orgImpact * 0.72) * (1 - taxPct / 100));
      const otcMaker = notional;
      const otcTaker = notional * 0.99;
      return { mevUsd, organicUsd, taxUsd, mempoolNet, cowNet, otcMaker, otcTaker, sandwichPct };
    }

    const update = () => {
      const notional = Math.max(10, P.num($('in-notional').value, 50000));
      const tolPct = P.clamp(P.num($('in-tol').value, 3.0), 0.1, 15);
      const depth = Math.max(1000, P.num($('in-depth').value, 400000));
      const capture = P.clamp(P.num($('in-capture').value, 78), 20, 98) / 100;
      const taxPct = P.clamp(P.num($('in-tax').value, 0), 0, 15);

      P.setText('val-capture', Math.round(capture * 100) + '%');

      const r = calcScenario(notional, tolPct, depth, capture, taxPct);
      const otcAdvantage = r.otcMaker - r.mempoolNet;

      P.setText('out-mev-loss', '-' + P.fmtUsd(r.mevUsd));
      P.setText('out-mev-bps', P.fmtBps(r.sandwichPct * 10000) + (zh() ? ' 被三明治夹走' : ' extracted by bot'));
      P.setText('out-mempool-net', P.fmtUsd(r.mempoolNet));
      P.setText('out-cow-net', P.fmtUsd(r.cowNet));
      P.setText('out-otc-net', P.fmtUsd(r.otcMaker));
      P.setText('out-otc-sub', (zh() ? 'Taker 1%: ' : 'Taker 1%: ') + P.fmtUsd(r.otcTaker) + ' · 0 MEV');

      renderBars('bars-cow', [
        { label: zh() ? '公共内存池 AMM (遭遇 MEV 夹子)' : 'Public Mempool AMM (Sandwiched)', right: P.fmtUsd(r.mempoolNet) + ' (-' + P.fmtUsd(notional - r.mempoolNet) + ')', pct: (r.mempoolNet / notional) * 100, barClass: 'danger', valClass: 'loss' },
        { label: zh() ? 'CoW 意图批撮合 (0 夹子 · 仍含池滑点)' : 'CoW Batch Intent (0 MEV · Pool Impact)', right: P.fmtUsd(r.cowNet) + ' (-' + P.fmtUsd(notional - r.cowNet) + ')', pct: (r.cowNet / notional) * 100, barClass: 'warn', valClass: 'warn' },
        { label: zh() ? '非托管限价 OTC 吃单 (1% · 0 夹子)' : 'Non-Custodial OTC Taker (1% · 0 MEV)', right: P.fmtUsd(r.otcTaker), pct: (r.otcTaker / notional) * 100, barClass: 'cyan' },
        { label: zh() ? '非托管限价 OTC 挂单 (0% · 0 夹子)' : 'Non-Custodial OTC Maker (0% · 0 MEV)', right: P.fmtUsd(r.otcMaker) + ' (+' + P.fmtUsd(otcAdvantage) + ')', pct: 100 }
      ]);

      const tbody = $('tbl-mev-body');
      if (tbody) {
        tbody.replaceChildren();
        [0.5, 1.0, 3.0, 5.0].forEach((tolVal) => {
          const s = calcScenario(notional, tolVal, depth, capture, taxPct);
          const tr = document.createElement('tr');
          if (Math.abs(tolPct - tolVal) < 0.05) tr.className = 'best-row';
          [
            tolVal.toFixed(1) + '%',
            '-' + P.fmtUsd(s.mevUsd),
            P.fmtUsd(s.mempoolNet),
            P.fmtUsd(s.cowNet),
            P.fmtUsd(s.otcMaker),
            '+' + P.fmtUsd(s.otcMaker - s.mempoolNet)
          ].forEach((txt) => {
            const td = document.createElement('td');
            td.textContent = txt;
            tr.append(td);
          });
          tbody.append(tr);
        });
      }

      lastReport = [
        'Razor6714 CowSwap MEV Sandwich Blade',
        'Notional: ' + P.fmtUsd(notional) + ' | Slippage Tolerance: ' + tolPct + '%',
        'Hidden MEV Sandwich Loss: -' + P.fmtUsd(r.mevUsd) + ' (' + P.fmtBps(r.sandwichPct * 10000) + ')',
        'Public Mempool Net: ' + P.fmtUsd(r.mempoolNet) + ' | CoW Batch: ' + P.fmtUsd(r.cowNet) + ' | OTC Maker 0%: ' + P.fmtUsd(r.otcMaker)
      ].join('\n');
    };

    bindInputs(['in-notional', 'in-tol', 'in-depth', 'in-capture', 'in-tax'], update);
    bindPresets('[data-preset-tol]', 'in-tol', update);
    bindPresets('[data-preset-tax]', 'in-tax', update);
    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    document.addEventListener('razor:lang', update);
    update();
  }

  /* =========================================================
     5. GMX-FEES — Perp Open/Close, Borrowing & Overnight Bill
     ========================================================= */
  function initGmx() {
    let lastReport = '';

    const update = () => {
      const collateral = Math.max(10, P.num($('in-collat').value, 5000));
      const lev = P.clamp(P.num($('in-lev').value, 10), 1, 50);
      const days = Math.max(0, P.num($('in-days').value, 14));
      const openBps = Math.max(0, P.num($('in-open-bps').value, 7));
      const closeBps = Math.max(0, P.num($('in-close-bps').value, 7));
      const borrowApr = Math.max(0, P.num($('in-apr').value, 18));
      const impactBps = Math.max(0, P.num($('in-impact-bps').value, 4));
      const gas = Math.max(0, P.num($('in-gas').value, 1.2));

      P.setText('val-lev', lev + 'x');
      P.setText('val-days', days + (zh() ? ' 天' : ' days'));

      const notional = collateral * lev;
      const openFee = notional * (openBps / 10000);
      const closeFee = notional * (closeBps / 10000);
      const borrowCost = notional * (borrowApr / 100) * (days / 365);
      const impactCost = notional * (impactBps / 10000);
      const totalFriction = openFee + closeFee + borrowCost + impactCost + gas;
      const breakevenPct = (totalFriction / notional) * 100;
      const collatDragPct = (totalFriction / collateral) * 100;
      const hourlyRate = borrowApr / 8760;

      P.setText('out-notional', P.fmtUsd(notional, 0));
      P.setText('out-total', P.fmtUsd(totalFriction));
      P.setText('out-collat-drag', (zh() ? '占保证金 ' : 'Collateral drag ') + P.fmtPct(collatDragPct));
      P.setText('out-breakeven', '+' + P.fmtPct(breakevenPct, 3));
      P.setText('out-borrow-hr', P.fmtPct(hourlyRate, 4) + '/hr');

      P.setText('bd-open', P.fmtUsd(openFee));
      P.setText('bd-close', P.fmtUsd(closeFee));
      P.setText('bd-borrow', P.fmtUsd(borrowCost));
      P.setText('bd-impact', P.fmtUsd(impactCost));
      P.setText('bd-gas', P.fmtUsd(gas));
      P.setText('bd-total', P.fmtUsd(totalFriction));

      const maxF = Math.max(totalFriction, 1);
      renderBars('bars-gmx', [
        { label: zh() ? '开仓费 (' + openBps + ' bps)' : 'Open Fee (' + openBps + ' bps)', right: P.fmtUsd(openFee), pct: (openFee / maxF) * 100, barClass: 'cyan' },
        { label: zh() ? '平仓费 (' + closeBps + ' bps)' : 'Close Fee (' + closeBps + ' bps)', right: P.fmtUsd(closeFee), pct: (closeFee / maxF) * 100, barClass: 'cyan' },
        { label: zh() ? '隔夜借币费 (' + days + '天 @ ' + borrowApr + '% APR)' : 'Borrow Fee (' + days + 'd @ ' + borrowApr + '% APR)', right: P.fmtUsd(borrowCost), pct: (borrowCost / maxF) * 100, barClass: 'danger', valClass: 'loss' },
        { label: zh() ? '价格冲击 + Keeper Gas' : 'Price Impact + Keeper Gas', right: P.fmtUsd(impactCost + gas), pct: ((impactCost + gas) / maxF) * 100, barClass: 'warn', valClass: 'warn' }
      ]);

      const tbody = $('tbl-gmx-body');
      if (tbody) {
        tbody.replaceChildren();
        [1, 7, 14, 30, 90].forEach((d) => {
          const b = notional * (borrowApr / 100) * (d / 365);
          const tot = openFee + closeFee + b + impactCost + gas;
          const be = (tot / notional) * 100;
          const tr = document.createElement('tr');
          if (Math.round(days) === d) tr.className = 'best-row';
          [
            d + (zh() ? ' 天' : 'd'),
            P.fmtUsd(b),
            P.fmtUsd(tot),
            '+' + P.fmtPct(be, 3),
            P.fmtPct((tot / collateral) * 100)
          ].forEach((txt) => {
            const td = document.createElement('td');
            td.textContent = txt;
            tr.append(td);
          });
          tbody.append(tr);
        });
      }

      lastReport = [
        'Razor6714 GMX Holding Cost Bill',
        'Notional: ' + P.fmtUsd(notional, 0) + ' (' + P.fmtUsd(collateral, 0) + ' × ' + lev + 'x) | Hold: ' + days + ' days',
        'Open+Close: ' + P.fmtUsd(openFee + closeFee) + ' | Borrow (' + borrowApr + '% APR): ' + P.fmtUsd(borrowCost),
        'Total Friction: ' + P.fmtUsd(totalFriction) + ' | Breakeven Move: +' + P.fmtPct(breakevenPct, 3)
      ].join('\n');
    };

    bindInputs(['in-collat', 'in-lev', 'in-days', 'in-open-bps', 'in-close-bps', 'in-apr', 'in-impact-bps', 'in-gas'], update);
    bindPresets('[data-preset-open]', 'in-open-bps', update);
    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    document.addEventListener('razor:lang', update);
    update();
  }

  /* =========================================================
     6. PANCAKESWAP-IMPACT — Fee Tiers (0.01–1%) + gLGNS 2% Tax
     ========================================================= */
  function initPancake() {
    let feeTier = 0.25;
    let lastReport = '';

    function calcTier(notional, tierPct, taxPct, depth, gas) {
      const lpFee = notional * (tierPct / 100);
      const afterLp = notional - lpFee;
      const slipLoss = afterLp * (afterLp / (depth + afterLp));
      const afterSlip = afterLp - slipLoss;
      const taxLoss = afterSlip * (taxPct / 100);
      const net = Math.max(0, afterSlip - taxLoss - gas);
      return { lpFee, slipLoss, taxLoss, net, dragPct: ((notional - net) / notional) * 100 };
    }

    const update = () => {
      const notional = Math.max(10, P.num($('in-notional').value, 10000));
      const taxPct = P.clamp(P.num($('in-tax').value, 2.0), 0, 20);
      const depth = Math.max(1000, P.num($('in-depth').value, 120000));
      const gas = Math.max(0, P.num($('in-gas').value, 0.15));

      const cur = calcTier(notional, feeTier, taxPct, depth, gas);
      const otcMaker = Math.max(0, notional - gas);
      const otcTaker = Math.max(0, notional * 0.99 - gas);

      P.setText('out-dex-net', P.fmtUsd(cur.net));
      P.setText('out-dex-drag', (zh() ? '综合损耗 -' : 'Total drag -') + P.fmtPct(cur.dragPct));
      P.setText('out-otc-maker', P.fmtUsd(otcMaker));
      P.setText('out-otc-taker', P.fmtUsd(otcTaker));
      P.setText('out-save', '+' + P.fmtUsd(otcMaker - cur.net));

      P.setText('bd-lp', '-' + P.fmtUsd(cur.lpFee) + ' (' + feeTier + '%)');
      P.setText('bd-slip', '-' + P.fmtUsd(cur.slipLoss));
      P.setText('bd-tax', '-' + P.fmtUsd(cur.taxLoss) + ' (' + taxPct + '%)');
      P.setText('bd-gas', '-' + P.fmtUsd(gas));

      const tbody = $('tbl-pcs-body');
      if (tbody) {
        tbody.replaceChildren();
        [0.01, 0.05, 0.25, 1.0].forEach((tier) => {
          const r = calcTier(notional, tier, taxPct, depth, gas);
          const tr = document.createElement('tr');
          if (Math.abs(tier - feeTier) < 0.001) tr.className = 'best-row';
          [
            tier.toFixed(2) + '%',
            '-' + P.fmtUsd(r.lpFee),
            '-' + P.fmtUsd(r.slipLoss),
            '-' + P.fmtUsd(r.taxLoss),
            P.fmtUsd(r.net),
            '+' + P.fmtUsd(otcMaker - r.net)
          ].forEach((txt) => {
            const td = document.createElement('td');
            td.textContent = txt;
            tr.append(td);
          });
          tbody.append(tr);
        });
      }

      renderBars('bars-pcs', [
        { label: 'DEX (' + feeTier + '% LP + ' + taxPct + '% Tax + Slip)', right: P.fmtUsd(cur.net), pct: (cur.net / notional) * 100, barClass: 'danger', valClass: 'loss' },
        { label: zh() ? '非托管 OTC 吃单 (Taker 1% · 0 税 0 滑点)' : 'OTC Taker (1% · 0 Tax · 0 Slip)', right: P.fmtUsd(otcTaker), pct: (otcTaker / notional) * 100, barClass: 'cyan' },
        { label: zh() ? '非托管 OTC 挂单 (Maker 0% · 0 税 0 滑点)' : 'OTC Maker (0% · 0 Tax · 0 Slip)', right: P.fmtUsd(otcMaker), pct: (otcMaker / notional) * 100 }
      ]);

      lastReport = [
        'Razor6714 PancakeSwap Tier & Sell-Tax Blade',
        'Notional: ' + P.fmtUsd(notional) + ' | Tier: ' + feeTier + '% | Sell Tax: ' + taxPct + '%',
        'DEX Net: ' + P.fmtUsd(cur.net) + ' (-' + P.fmtPct(cur.dragPct) + ')',
        'OTC Maker 0%: ' + P.fmtUsd(otcMaker) + ' | OTC Taker 1%: ' + P.fmtUsd(otcTaker),
        'Saved via OTC Maker: +' + P.fmtUsd(otcMaker - cur.net)
      ].join('\n');
    };

    document.querySelectorAll('[data-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        feeTier = P.num(btn.getAttribute('data-tier'), 0.25);
        document.querySelectorAll('[data-tier]').forEach((b) => b.classList.toggle('active', b === btn));
        update();
      });
    });

    bindInputs(['in-notional', 'in-tax', 'in-depth', 'in-gas'], update);
    bindPresets('[data-preset-tax]', 'in-tax', update);
    bindPresets('[data-preset-gas]', 'in-gas', update);
    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    document.addEventListener('razor:lang', update);
    update();
  }

  /* =========================================================
     7. MATCHA-HIDDEN-TAX — Cross-Route Waterfall Decomposer
     ========================================================= */
  function initMatcha() {
    let lastReport = '';

    const update = () => {
      const quote = Math.max(10, P.num($('in-quote').value, 20000));
      const unitPx = Math.max(0.0001, P.num($('in-unit-px').value, 1.0));
      const routerBps = Math.max(0, P.num($('in-router-bps').value, 15));
      const lpBps = Math.max(0, P.num($('in-lp-bps').value, 30));
      const slipPct = P.clamp(P.num($('in-slip').value, 1.25), 0, 25);
      const taxPct = P.clamp(P.num($('in-tax').value, 2.0), 0, 20);
      const gas = Math.max(0, P.num($('in-gas').value, 1.5));

      const routerLoss = quote * (routerBps / 10000);
      const lpLoss = quote * (lpBps / 10000);
      const slipLoss = quote * (slipPct / 100);
      const preTax = Math.max(0, quote - routerLoss - lpLoss - slipLoss);
      const taxLoss = preTax * (taxPct / 100);
      const trueNet = Math.max(0, preTax - taxLoss - gas);
      const totalDrag = quote - trueNet;
      const dragPct = (totalDrag / quote) * 100;
      const effUnitPx = (trueNet / quote) * unitPx;
      const otcMaker = Math.max(0, quote - gas);

      P.setText('out-true-net', P.fmtUsd(trueNet));
      P.setText('out-true-px', (zh() ? '真实单价 ' : 'True fill px ') + P.fmtUsd(effUnitPx, 4));
      P.setText('out-drag-usd', '-' + P.fmtUsd(totalDrag));
      P.setText('out-drag-bps', P.fmtBps(dragPct * 100) + ' (' + P.fmtPct(dragPct) + ')');
      P.setText('out-otc-save', '+' + P.fmtUsd(otcMaker - trueNet));

      renderBars('bars-matcha', [
        { label: zh() ? '1. 挂牌标称报价 (Headline Quote)' : '1. Headline Quoted Value', right: P.fmtUsd(quote) + ' (100%)', pct: 100, barClass: 'muted' },
        { label: zh() ? '2. 扣路由/聚合器费 (' + routerBps + ' bps)' : '2. Router Fee (' + routerBps + ' bps)', right: '-' + P.fmtUsd(routerLoss), pct: (routerLoss / quote) * 100 * 6, barClass: 'warn', valClass: 'warn' },
        { label: zh() ? '3. 扣底层 LP 池费 (' + lpBps + ' bps)' : '3. LP Pool Fee (' + lpBps + ' bps)', right: '-' + P.fmtUsd(lpLoss), pct: (lpLoss / quote) * 100 * 6, barClass: 'warn', valClass: 'warn' },
        { label: zh() ? '4. 扣执行滑点与价格冲击 (' + slipPct + '%)' : '4. Slippage & Impact (' + slipPct + '%)', right: '-' + P.fmtUsd(slipLoss), pct: (slipLoss / quote) * 100 * 4, barClass: 'danger', valClass: 'loss' },
        { label: zh() ? '5. 扣代币转账/卖出税 (' + taxPct + '%)' : '5. Token Sell Tax (' + taxPct + '%)', right: '-' + P.fmtUsd(taxLoss), pct: (taxLoss / quote) * 100 * 4, barClass: 'danger', valClass: 'loss' },
        { label: zh() ? '6. 扣链上 Gas 与授权费' : '6. Network Gas + Approval', right: '-' + P.fmtUsd(gas), pct: Math.min(100, (gas / quote) * 100 * 10), barClass: 'cyan' },
        { label: zh() ? '= 真实净到手金额 (True Net Fill)' : '= True Net Executed Proceeds', right: P.fmtUsd(trueNet) + ' (' + P.fmtPct(100 - dragPct) + ')', pct: (trueNet / quote) * 100 }
      ]);

      P.setText('bd-router', '-' + P.fmtUsd(routerLoss));
      P.setText('bd-lp', '-' + P.fmtUsd(lpLoss));
      P.setText('bd-slip', '-' + P.fmtUsd(slipLoss));
      P.setText('bd-tax', '-' + P.fmtUsd(taxLoss));
      P.setText('bd-gas', '-' + P.fmtUsd(gas));

      lastReport = [
        'Razor6714 Matcha / 0x Hidden Tax Waterfall',
        'Headline Quote: ' + P.fmtUsd(quote) + ' @ ' + P.fmtUsd(unitPx, 4),
        'Router: -' + P.fmtUsd(routerLoss) + ' | LP: -' + P.fmtUsd(lpLoss) + ' | Slip: -' + P.fmtUsd(slipLoss) + ' | Tax: -' + P.fmtUsd(taxLoss),
        'True Net Fill: ' + P.fmtUsd(trueNet) + ' (' + P.fmtUsd(effUnitPx, 4) + '/unit, -' + P.fmtBps(dragPct * 100) + ')'
      ].join('\n');
    };

    bindInputs(['in-quote', 'in-unit-px', 'in-router-bps', 'in-lp-bps', 'in-slip', 'in-tax', 'in-gas'], update);
    bindPresets('[data-preset-tax]', 'in-tax', update);
    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    document.addEventListener('razor:lang', update);
    update();
  }

  /* =========================================================
     8. DYDX-TIERS — Orderbook Maker/Taker Fee Tiers & Rebates
     ========================================================= */
  function initDydx() {
    const TIERS = [
      { id: 1, minVol: 0, label: '< $1M', makerBps: 1.0, takerBps: 5.0 },
      { id: 2, minVol: 1e6, label: '$1M – $5M', makerBps: 0.5, takerBps: 4.5 },
      { id: 3, minVol: 5e6, label: '$5M – $25M', makerBps: 0.0, takerBps: 4.0 },
      { id: 4, minVol: 25e6, label: '$25M – $100M', makerBps: -0.2, takerBps: 3.5 },
      { id: 5, minVol: 100e6, label: '$100M – $250M', makerBps: -0.5, takerBps: 3.0 },
      { id: 6, minVol: 250e6, label: '≥ $250M', makerBps: -1.1, takerBps: 2.5 }
    ];

    let lastReport = '';

    const update = () => {
      const vol30d = Math.max(1000, P.num($('in-vol').value, 5000000));
      const curMakerPct = P.clamp(P.num($('in-maker-cur').value, 25), 0, 100);
      const tgtMakerPct = P.clamp(P.num($('in-maker-tgt').value, 85), 0, 100);

      P.setText('val-maker-cur', curMakerPct + '% Maker / ' + (100 - curMakerPct) + '% Taker');
      P.setText('val-maker-tgt', tgtMakerPct + '% Maker / ' + (100 - tgtMakerPct) + '% Taker');

      let active = TIERS[0];
      TIERS.forEach((t) => { if (vol30d >= t.minVol) active = t; });

      const curMonthly = vol30d * ((curMakerPct / 100) * (active.makerBps / 10000) + ((100 - curMakerPct) / 100) * (active.takerBps / 10000));
      const tgtMonthly = vol30d * ((tgtMakerPct / 100) * (active.makerBps / 10000) + ((100 - tgtMakerPct) / 100) * (active.takerBps / 10000));
      const allTakerMonthly = vol30d * (active.takerBps / 10000);
      const annualSaveTgt = (curMonthly - tgtMonthly) * 12;
      const annualSaveZeroMaker = (allTakerMonthly - 0) * 12;

      P.setText('out-tier', 'Tier ' + active.id + ' (' + active.label + ')');
      P.setText('out-rates', 'Maker ' + active.makerBps + ' bps · Taker ' + active.takerBps + ' bps');
      P.setText('out-cur-yr', P.fmtUsd(curMonthly * 12, 0));
      P.setText('out-cur-mo', P.fmtUsd(curMonthly, 0) + (zh() ? '/月' : '/mo'));
      P.setText('out-tgt-yr', P.fmtUsd(tgtMonthly * 12, 0));
      P.setText('out-save-yr', (annualSaveTgt >= 0 ? '+' : '') + P.fmtUsd(annualSaveTgt, 0));
      P.setText('out-zero-save', P.fmtUsd(annualSaveZeroMaker, 0));

      const maxYr = Math.max(Math.abs(allTakerMonthly * 12), Math.abs(curMonthly * 12), 1);
      renderBars('bars-dydx', [
        { label: zh() ? '100% 市价吃单 (Taker 年成本)' : '100% Market Taker (Annual Cost)', right: P.fmtUsd(allTakerMonthly * 12, 0) + '/yr', pct: 100, barClass: 'danger', valClass: 'loss' },
        { label: (zh() ? '当前习惯 (' : 'Current Mix (') + curMakerPct + '% Maker)', right: P.fmtUsd(curMonthly * 12, 0) + '/yr', pct: (Math.max(0, curMonthly * 12) / maxYr) * 100, barClass: 'warn', valClass: 'warn' },
        { label: (zh() ? '目标限价挂单 (' : 'Target Limit Mix (') + tgtMakerPct + '% Maker)', right: P.fmtUsd(tgtMonthly * 12, 0) + '/yr', pct: (Math.max(0, tgtMonthly * 12) / maxYr) * 100, barClass: 'cyan' },
        { label: zh() ? '0% Maker 挂单基线 (如 AiLGNS OTC Maker)' : '0% Maker Baseline (AiLGNS OTC Maker)', right: '$0.00/yr (' + (zh() ? '省 ' : 'Save ') + P.fmtUsd(annualSaveZeroMaker, 0) + ')', pct: 2 }
      ]);

      const tbody = $('tbl-dydx-body');
      if (tbody) {
        tbody.replaceChildren();
        TIERS.forEach((t) => {
          const moT = vol30d * (t.takerBps / 10000);
          const moM = vol30d * (t.makerBps / 10000);
          const tr = document.createElement('tr');
          if (t.id === active.id) tr.className = 'best-row';
          [
            'Tier ' + t.id,
            t.label,
            t.makerBps.toFixed(1) + ' bps',
            t.takerBps.toFixed(1) + ' bps',
            P.fmtUsd(moT * 12, 0),
            (moM < 0 ? '+' : '') + P.fmtUsd(Math.abs(moM * 12), 0) + (moM < 0 ? (zh() ? ' 返佣' : ' rebate') : '')
          ].forEach((txt) => {
            const td = document.createElement('td');
            td.textContent = txt;
            tr.append(td);
          });
          tbody.append(tr);
        });
      }

      lastReport = [
        'Razor6714 dYdX Fee Tier Abacus',
        '30d Volume: ' + P.fmtUsd(vol30d, 0) + ' -> Tier ' + active.id + ' (Maker ' + active.makerBps + ' bps / Taker ' + active.takerBps + ' bps)',
        'Current (' + curMakerPct + '% Maker): ' + P.fmtUsd(curMonthly * 12, 0) + '/yr',
        'Target (' + tgtMakerPct + '% Maker): ' + P.fmtUsd(tgtMonthly * 12, 0) + '/yr | Annual Saved: ' + P.fmtUsd(annualSaveTgt, 0)
      ].join('\n');
    };

    bindInputs(['in-vol', 'in-maker-cur', 'in-maker-tgt'], update);
    bindPresets('[data-preset-vol]', 'in-vol', update);
    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    document.addEventListener('razor:lang', update);
    update();
  }

  /* =========================================================
     9. KYBERSWAP-SPLIT — Split Tranches & TWAP Slippage vs Gas
     ========================================================= */
  function initKyber() {
    let lastReport = '';

    function simulateSplits(notional, depth, recovery, lpFee, gasPerTx, sellTax, k) {
      let rx = depth;
      let ry = depth;
      let totalOut = 0;
      const sliceGross = notional / k;
      for (let i = 0; i < k; i++) {
        const dxEff = sliceGross * (1 - lpFee);
        const kConst = rx * ry;
        const out = ry - kConst / (rx + dxEff);
        totalOut += out;
        const rxNew = rx + dxEff;
        const ryNew = ry - out;
        // Arbitrage replenishment moves pool reserves fraction `recovery` back to equilibrium
        rx = rxNew + recovery * (depth - rxNew);
        ry = ryNew + recovery * (depth - ryNew);
      }
      const taxCost = totalOut * sellTax;
      const totalGas = k * gasPerTx;
      const net = Math.max(0, totalOut - taxCost - totalGas);
      const slipLoss = Math.max(0, notional * (1 - lpFee) - totalOut);
      return { k, net, slipLoss, totalGas, taxCost, dragPct: ((notional - net) / notional) * 100 };
    }

    const update = () => {
      const notional = Math.max(100, P.num($('in-notional').value, 50000));
      const depth = Math.max(1000, P.num($('in-depth').value, 200000));
      const recovery = P.clamp(P.num($('in-recovery').value, 65), 0, 100) / 100;
      const lpFee = P.clamp(P.num($('in-lpfee').value, 0.30), 0, 3) / 100;
      const gas = Math.max(0, P.num($('in-gas').value, 0.50));
      const tax = P.clamp(P.num($('in-tax').value, 0), 0, 20) / 100;

      P.setText('val-recovery', Math.round(recovery * 100) + '%');

      const ks = [1, 2, 3, 5, 10, 15, 20];
      const results = ks.map((k) => simulateSplits(notional, depth, recovery, lpFee, gas, tax, k));
      let best = results[0];
      results.forEach((r) => { if (r.net > best.net) best = r; });

      const oneShot = results[0];
      const otcMaker = Math.max(0, notional - gas);
      const otcTaker = Math.max(0, notional * 0.99 - gas);

      P.setText('out-best-k', best.k + (zh() ? ' 笔拆单最优' : ' slices optimal'));
      P.setText('out-best-net', P.fmtUsd(best.net));
      P.setText('out-oneshot-net', P.fmtUsd(oneShot.net));
      P.setText('out-split-gain', '+' + P.fmtUsd(best.net - oneShot.net));
      P.setText('out-otc-gain', '+' + P.fmtUsd(otcMaker - best.net));

      renderBars('bars-kyber', [
        { label: zh() ? '1 笔全卖 (One-Shot AMM)' : '1 Single Shot AMM', right: P.fmtUsd(oneShot.net) + ' (Gas ' + P.fmtUsd(oneShot.totalGas) + ')', pct: (oneShot.net / notional) * 100, barClass: 'danger', valClass: 'loss' },
        { label: (zh() ? '最优 TWAP 拆单 (' : 'Optimal TWAP Split (') + best.k + 'x)', right: P.fmtUsd(best.net) + ' (Gas ' + P.fmtUsd(best.totalGas) + ')', pct: (best.net / notional) * 100, barClass: 'warn', valClass: 'warn' },
        { label: zh() ? '非托管 OTC 吃单 (1% · 一次成交)' : 'Non-Custodial OTC Taker (1% · 1 Fill)', right: P.fmtUsd(otcTaker), pct: (otcTaker / notional) * 100, barClass: 'cyan' },
        { label: zh() ? '非托管 OTC 挂单 (0% · 一次成交)' : 'Non-Custodial OTC Maker (0% · 1 Fill)', right: P.fmtUsd(otcMaker), pct: (otcMaker / notional) * 100 }
      ]);

      const tbody = $('tbl-kyber-body');
      if (tbody) {
        tbody.replaceChildren();
        results.forEach((r) => {
          const tr = document.createElement('tr');
          if (r.k === best.k) tr.className = 'best-row';
          [
            r.k + (r.k === best.k ? (zh() ? ' ★ 最优' : ' ★ OPT') : ''),
            P.fmtUsd(notional / r.k, 0),
            '-' + P.fmtUsd(r.slipLoss),
            '-' + P.fmtUsd(r.totalGas),
            P.fmtUsd(r.net),
            '+' + P.fmtUsd(r.net - oneShot.net)
          ].forEach((txt) => {
            const td = document.createElement('td');
            td.textContent = txt;
            tr.append(td);
          });
          tbody.append(tr);
        });
      }

      lastReport = [
        'Razor6714 KyberSwap Split & TWAP Optimizer',
        'Sell: ' + P.fmtUsd(notional) + ' | Depth: ' + P.fmtUsd(depth) + ' | Arb Recovery: ' + Math.round(recovery * 100) + '%',
        '1-Shot Net: ' + P.fmtUsd(oneShot.net) + ' | Optimal ' + best.k + '-Split Net: ' + P.fmtUsd(best.net) + ' (+' + P.fmtUsd(best.net - oneShot.net) + ')',
        'OTC Maker 0%: ' + P.fmtUsd(otcMaker) + ' (+' + P.fmtUsd(otcMaker - best.net) + ' over best split)'
      ].join('\n');
    };

    bindInputs(['in-notional', 'in-depth', 'in-recovery', 'in-lpfee', 'in-gas', 'in-tax'], update);
    bindPresets('[data-preset-gas]', 'in-gas', update);
    bindPresets('[data-preset-tax]', 'in-tax', update);
    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    document.addEventListener('razor:lang', update);
    update();
  }

  /* =========================================================
     10. ODOS-BATCH-SWAP — 2-6 Token Batch Swap Comparator
     ========================================================= */
  function initOdos() {
    let rows = [
      { sym: 'gLGNS', usd: 6000, tax: 2.0, slip: 0.9 },
      { sym: 'LGNS', usd: 8500, tax: 0.0, slip: 0.6 },
      { sym: 'AiLGNS', usd: 5500, tax: 0.0, slip: 0.5 }
    ];
    let lastReport = '';

    const renderBasket = () => {
      const host = $('basket-list');
      if (!host) return;
      host.replaceChildren();
      rows.forEach((row, idx) => {
        const div = document.createElement('div');
        div.className = 'basket-row';

        const mkIn = (type, val, aria, onCh) => {
          const inp = document.createElement('input');
          inp.type = type;
          inp.value = val;
          inp.setAttribute('aria-label', aria);
          if (type === 'number') { inp.step = 'any'; inp.min = '0'; }
          inp.addEventListener('input', () => { onCh(inp.value); calc(); });
          return inp;
        };

        div.append(
          mkIn('text', row.sym, 'Token symbol', (v) => { rows[idx].sym = v || 'TOK'; }),
          mkIn('number', row.usd, 'USD value', (v) => { rows[idx].usd = Math.max(0, P.num(v, 0)); }),
          mkIn('number', row.tax, 'Sell tax %', (v) => { rows[idx].tax = P.clamp(P.num(v, 0), 0, 20); }),
          mkIn('number', row.slip, 'Est slippage %', (v) => { rows[idx].slip = P.clamp(P.num(v, 0), 0, 25); })
        );

        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'rm-btn';
        rm.textContent = '×';
        rm.title = zh() ? '移除币种' : 'Remove token';
        rm.disabled = rows.length <= 2;
        rm.addEventListener('click', () => {
          if (rows.length <= 2) return;
          rows.splice(idx, 1);
          renderBasket();
          calc();
        });
        div.append(rm);
        host.append(div);
      });
      const addBtn = $('btn-add-tok');
      if (addBtn) addBtn.disabled = rows.length >= 6;
    };

    const calc = () => {
      const target = ($('in-target') && $('in-target').value) || 'DAI';
      const gasSingle = Math.max(0, P.num($('in-gas-single').value, 0.80));
      const gasBatch = Math.max(0, P.num($('in-gas-batch').value, 1.10));
      const lpFee = P.clamp(P.num($('in-lpfee').value, 0.25), 0, 3) / 100;
      const effGain = P.clamp(P.num($('in-eff').value, 22), 0, 60) / 100;

      P.setText('val-eff', Math.round(effGain * 100) + '%');

      let totalUsd = 0;
      let sepNet = 0;
      let batchNet = 0;
      let totalTaxLoss = 0;
      let totalSlipSep = 0;
      let totalSlipBatch = 0;

      rows.forEach((r) => {
        const u = Math.max(0, r.usd);
        totalUsd += u;
        const lp = u * lpFee;
        const slipS = u * (r.slip / 100);
        const slipB = slipS * (1 - effGain);
        const taxS = Math.max(0, u - lp - slipS) * (r.tax / 100);
        const taxB = Math.max(0, u - lp - slipB) * (r.tax / 100);
        totalSlipSep += slipS;
        totalSlipBatch += slipB;
        totalTaxLoss += taxB;
        sepNet += Math.max(0, u - lp - slipS - taxS);
        batchNet += Math.max(0, u - lp - slipB - taxB);
      });

      const sepGasTotal = rows.length * gasSingle;
      sepNet = Math.max(0, sepNet - sepGasTotal);
      batchNet = Math.max(0, batchNet - gasBatch);
      const otcMakerNet = Math.max(0, totalUsd - gasBatch);
      const batchVsSep = batchNet - sepNet;

      P.setText('out-basket-total', P.fmtUsd(totalUsd));
      P.setText('out-basket-cnt', rows.length + (zh() ? ' 个币种 → ' : ' tokens → ') + target);
      P.setText('out-sep-net', P.fmtUsd(sepNet));
      P.setText('out-batch-net', P.fmtUsd(batchNet));
      P.setText('out-batch-save', (batchVsSep >= 0 ? '+' : '') + P.fmtUsd(batchVsSep));
      P.setText('out-otc-net', P.fmtUsd(otcMakerNet));

      const maxV = Math.max(totalUsd, 1);
      renderBars('bars-odos', [
        { label: (zh() ? '逐个单笔兑换 (' : 'Separate Swaps (') + rows.length + ' txs)', right: P.fmtUsd(sepNet) + ' (Gas ' + P.fmtUsd(sepGasTotal) + ')', pct: (sepNet / maxV) * 100, barClass: 'danger', valClass: 'loss' },
        { label: zh() ? 'Odos 风格一键聚合汇总 (1 tx)' : 'Odos-Style Atomic Batch (1 tx)', right: P.fmtUsd(batchNet) + ' (Gas ' + P.fmtUsd(gasBatch) + ')', pct: (batchNet / maxV) * 100, barClass: 'cyan' },
        { label: zh() ? '无卖出税/无滑点 OTC 挂单参考' : 'Zero-Tax / Zero-Slippage OTC Maker', right: P.fmtUsd(otcMakerNet), pct: (otcMakerNet / maxV) * 100 }
      ]);

      P.setText('bd-gas-save', P.fmtUsd(Math.max(0, sepGasTotal - gasBatch)));
      P.setText('bd-slip-save', P.fmtUsd(Math.max(0, totalSlipSep - totalSlipBatch)));
      P.setText('bd-tax-total', '-' + P.fmtUsd(totalTaxLoss));

      lastReport = [
        'Razor6714 Odos Multi-Token Batch Comparator',
        'Basket (' + rows.length + ' tokens -> ' + target + '): ' + P.fmtUsd(totalUsd),
        'Separate Swaps: ' + P.fmtUsd(sepNet) + ' | Batch Swap: ' + P.fmtUsd(batchNet) + ' (saved ' + P.fmtUsd(batchVsSep) + ')',
        'OTC Maker 0% Reference: ' + P.fmtUsd(otcMakerNet)
      ].join('\n');
    };

    const addBtn = $('btn-add-tok');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        if (rows.length >= 6) return;
        const presets = [
          { sym: 'WETH', usd: 4000, tax: 0, slip: 0.3 },
          { sym: 'WBTC', usd: 5000, tax: 0, slip: 0.35 },
          { sym: 'SOL', usd: 3000, tax: 0, slip: 0.4 }
        ];
        rows.push(presets[(rows.length - 3) % presets.length]);
        renderBasket();
        calc();
      });
    }

    bindInputs(['in-target', 'in-gas-single', 'in-gas-batch', 'in-lpfee', 'in-eff'], calc);
    const copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => P.copyText(lastReport, copyBtn));
    document.addEventListener('razor:lang', () => { renderBasket(); calc(); });
    renderBasket();
    calc();
  }

  /* =========================================================
     DISPATCHER
     ========================================================= */
  function bootCalc() {
    const main = document.querySelector('main[data-calc]');
    if (!main) return;
    const slug = main.getAttribute('data-calc');
    const map = {
      '1inch-slippage': init1inch,
      'hyperliquid-perp': initHyperliquid,
      'jupiter-dca': initJupiter,
      'cowswap-mev': initCowswap,
      'gmx-fees': initGmx,
      'pancakeswap-impact': initPancake,
      'matcha-hidden-tax': initMatcha,
      'dydx-tiers': initDydx,
      'kyberswap-split': initKyber,
      'odos-batch-swap': initOdos
    };
    if (map[slug]) map[slug]();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootCalc);
  else bootCalc();
})();
