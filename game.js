/* ============================================================
   game.js — Gamified Portfolio Simulator Logic
   ============================================================ */
'use strict';

// ── Asset config ───────────────────────────────────────────
const ASSETS = [
  { key: 'stocks', label: 'Stocks', icon: '📈', color: '#6366f1', baseReturn: 12, risk: 0.30, min: 0, max: 100 },
  { key: 'bonds', label: 'Bonds', icon: '🏦', color: '#06b6d4', baseReturn: 7, risk: 0.08, min: 0, max: 100 },
  { key: 'realty', label: 'Real Estate', icon: '🏠', color: '#10b981', baseReturn: 9, risk: 0.15, min: 0, max: 100 },
  { key: 'gold', label: 'Gold', icon: '🥇', color: '#f59e0b', baseReturn: 8, risk: 0.18, min: 0, max: 100 },
  { key: 'crypto', label: 'Crypto', icon: '₿', color: '#f43f5e', baseReturn: 20, risk: 0.65, min: 0, max: 100 },
  { key: 'fd', label: 'Fixed Dep.', icon: '🔒', color: '#8b5cf6', baseReturn: 6, risk: 0.02, min: 0, max: 100 },
];

// ── Market Events Pool ─────────────────────────────────────
const EVENTS = [
  { id: 'crash', type: 'crash', icon: '📉', title: 'Market Crash!', color: '#f43f5e', glow: 'rgba(244,63,94,0.4)', desc: 'Equity markets plummeted by 35%. Panic selling is rampant.', impacts: { stocks: -0.35, crypto: -0.55, realty: -0.15, gold: +0.12, bonds: +0.05, fd: 0 } },
  { id: 'bull', type: 'bull', icon: '🐂', title: 'Bull Run!', color: '#10b981', glow: 'rgba(16,185,129,0.4)', desc: 'Markets surged 40%. Optimism is sky-high!', impacts: { stocks: +0.40, crypto: +0.65, realty: +0.20, gold: -0.08, bonds: -0.05, fd: 0 } },
  { id: 'inflation', type: 'macro', icon: '🔥', title: 'Inflation Spike!', color: '#f59e0b', glow: 'rgba(245,158,11,0.4)', desc: 'Inflation hits 8%. Purchasing power eroded sharply.', impacts: { stocks: -0.12, crypto: -0.10, realty: +0.10, gold: +0.18, bonds: -0.15, fd: -0.05 } },
  { id: 'rate_hike', type: 'macro', icon: '🏦', title: 'Interest Rate Hike', color: '#8b5cf6', glow: 'rgba(139,92,246,0.4)', desc: 'Central bank raised rates by 0.75%. Bond prices fell.', impacts: { stocks: -0.08, crypto: -0.12, realty: -0.05, gold: -0.02, bonds: -0.10, fd: +0.08 } },
  { id: 'black', type: 'black', icon: '🌑', title: 'Black Swan Event!', color: '#f43f5e', glow: 'rgba(244,63,94,0.5)', desc: 'An unexpected geopolitical crisis shook global markets.', impacts: { stocks: -0.28, crypto: -0.45, realty: -0.18, gold: +0.22, bonds: +0.08, fd: +0.02 } },
  { id: 'boom', type: 'bull', icon: '🚀', title: 'Tech Boom!', color: '#6366f1', glow: 'rgba(99,102,241,0.4)', desc: 'AI and tech stocks led a massive rally.', impacts: { stocks: +0.55, crypto: +0.80, realty: +0.05, gold: -0.05, bonds: -0.08, fd: 0 } },
  { id: 'recession', type: 'crash', icon: '🌧️', title: 'Recession Fears', color: '#f43f5e', glow: 'rgba(244,63,94,0.35)', desc: 'GDP contracted for 2 consecutive quarters.', impacts: { stocks: -0.22, crypto: -0.30, realty: -0.10, gold: +0.15, bonds: +0.10, fd: +0.03 } },
  { id: 'budget', type: 'macro', icon: '📋', title: 'Budget Bonanza!', color: '#10b981', glow: 'rgba(16,185,129,0.35)', desc: 'Government announced tax sops and infra spending.', impacts: { stocks: +0.18, crypto: 0, realty: +0.22, gold: 0, bonds: +0.05, fd: 0 } },
  { id: 'normal', type: 'normal', icon: '📊', title: 'Normal Year', color: '#94a3b8', glow: 'rgba(148,163,184,0.2)', desc: 'Markets moved in line with long-term averages.', impacts: { stocks: +0.12, crypto: +0.08, realty: +0.09, gold: +0.08, bonds: +0.07, fd: +0.06 } },
];

const TIPS = [
  'Diversification is key. Don\'t put all your money in one asset class!',
  'Gold acts as a safe haven during market crashes. Hold 10–15%.',
  'Crypto is high risk, high reward. Keep it under 10% of your portfolio.',
  'Bonds stabilize your portfolio. Increase allocation as you near goals.',
  'Real estate hedges against inflation. Great for 10+ year horizons.',
  'Fixed deposits protect capital. Use for short-term goals.',
  'Rebalance your portfolio annually to maintain target allocation.',
  'In a bull run, book partial profits and rebalance.',
];

// ── Game State ─────────────────────────────────────────────
let gState = {
  year: 0,
  initialCorpus: 0,
  portfolio: 0,
  allocation: { stocks: 30, bonds: 20, realty: 15, gold: 10, crypto: 5, fd: 20 },
  history: [],
  events: [],
  goalsHit: 0,
  scores: { goals: 0, risk: 0, diversify: 0, efficiency: 0 },
  currentEvent: null,
};

let profile, goals, nwCanvas, nwCtx, donutCanvas, donutCtx;

document.addEventListener('DOMContentLoaded', () => {
  profile = FQ.profile || {};
  goals = FQ.goals || [];
  initParticles();

  // Load saved game or fresh start
  const saved = FQ.gameData;
  if (saved) {
    gState = { ...gState, ...saved };
  } else {
    gState.initialCorpus = profile.savings || 50000;
    gState.portfolio = gState.initialCorpus;
    gState.history = [gState.portfolio];
  }

  buildAssets();
  renderGameGoals();
  renderDonut();
  renderNWChart();
  updateHUD();
  rotateTip();
  setInterval(rotateTip, 6000);
});

// ── Build Asset Sliders ────────────────────────────────────
function buildAssets() {
  const container = document.getElementById('assets-container');
  container.innerHTML = ASSETS.map(a => `
    <div class="asset-row">
      <div class="asset-top">
        <div class="asset-name">${a.icon} ${a.label}</div>
        <div class="asset-pct" id="pct-${a.key}" style="color:${a.color}">${gState.allocation[a.key]}%</div>
      </div>
      <div class="asset-track">
        <div class="asset-fill" id="fill-${a.key}" style="width:${gState.allocation[a.key]}%;background:${a.color}"></div>
      </div>
      <input type="range" class="fq-range asset-slider" min="0" max="100" step="5"
        value="${gState.allocation[a.key]}"
        oninput="updateAlloc('${a.key}', this.value)"
        style="--fill-color:${a.color}">
    </div>
  `).join('');
}

function updateAlloc(key, val) {
  gState.allocation[key] = +val;
  document.getElementById('pct-' + key).textContent = val + '%';
  document.getElementById('fill-' + key).style.width = val + '%';
  const total = Object.values(gState.allocation).reduce((s, v) => s + v, 0);
  const badge = document.getElementById('alloc-total-badge');
  const warn = document.getElementById('alloc-warning');
  badge.textContent = total + '%';
  if (total === 100) {
    badge.className = 'badge badge-emerald';
    warn.textContent = '✅ Perfect allocation!'; warn.className = 'alloc-warning alloc-ok';
  } else if (total < 100) {
    badge.className = 'badge badge-amber';
    warn.textContent = `⚠️ ${100 - total}% unallocated`; warn.className = 'alloc-warning';
  } else {
    badge.className = 'badge badge-rose';
    warn.textContent = `❌ Over-allocated by ${total - 100}%`; warn.className = 'alloc-warning';
  }
  renderDonut();
}

// ── Preset Portfolios ──────────────────────────────────────
function balancedPortfolio() {
  setAllocation({ stocks: 35, bonds: 25, realty: 15, gold: 10, crypto: 5, fd: 10 });
  showToast('⚖️ Balanced portfolio set!', 'info');
}
function aggressivePortfolio() {
  setAllocation({ stocks: 55, bonds: 5, realty: 10, gold: 5, crypto: 20, fd: 5 });
  showToast('🚀 Aggressive portfolio set!', 'info');
}
function randomizePortfolio() {
  const r = [Math.floor(Math.random() * 40) + 10, Math.floor(Math.random() * 20) + 5, Math.floor(Math.random() * 15) + 5, Math.floor(Math.random() * 15) + 5, Math.floor(Math.random() * 10), 0];
  const sum = r.reduce((s, v) => s + v, 0);
  const keys = Object.keys(gState.allocation);
  const norm = {};
  keys.forEach((k, i) => norm[k] = Math.round(r[i] / sum * 100));
  // Fix rounding
  const total = Object.values(norm).reduce((s, v) => s + v, 0);
  norm.fd += 100 - total;
  setAllocation(norm);
  showToast('🎲 Portfolio randomized!', 'info');
}

function setAllocation(alloc) {
  gState.allocation = { ...alloc };
  buildAssets();
  updateAlloc('stocks', alloc.stocks); // trigger badge update
}

// ── Advance Year ───────────────────────────────────────────
function advanceYear() {
  const total = Object.values(gState.allocation).reduce((s, v) => s + v, 0);
  if (total !== 100) { showToast('Portfolio must total exactly 100%!', 'error'); return; }

  const btn = document.getElementById('advance-btn');
  btn.disabled = true;
  btn.textContent = '⏳ Simulating...';

  setTimeout(() => {
    gState.year++;

    // Pick a random market event (weighted)
    const weights = [8, 8, 6, 6, 4, 5, 6, 5, 12]; // normal more likely
    const totalW = weights.reduce((s, v) => s + v, 0);
    let r = Math.random() * totalW, idx = 0;
    for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) { idx = i; break; } }
    const ev = EVENTS[idx];
    gState.currentEvent = ev;

    // Calculate year return
    let yearReturn = 0;
    ASSETS.forEach(a => {
      const alloc = gState.allocation[a.key] / 100;
      const evImpact = ev.impacts[a.key] || 0;
      const noise = (Math.random() - 0.5) * a.risk * 0.5;
      const ret = (a.baseReturn / 100) + evImpact + noise;
      yearReturn += alloc * ret;
    });

    // Monthly contribution
    const monthly = Math.max(0, (profile.salary || 0) - (profile.expenses || 0));
    gState.portfolio = gState.portfolio * (1 + yearReturn) + monthly * 12;
    gState.portfolio = Math.max(0, gState.portfolio);
    gState.history.push(gState.portfolio);

    // Record event
    gState.events.unshift({ ...ev, year: gState.year, returnPct: Math.round(yearReturn * 100) });

    // Check goals
    goals.forEach(g => {
      const simAge = (profile.age || 25) + gState.year;
      if (simAge >= g.targetAge && gState.portfolio >= g.cost) {
        const alreadyHit = gState.events.find(e => e.goalHit === g.key);
        if (!alreadyHit) {
          gState.goalsHit++;
          gState.portfolio -= g.cost; // deduct
          gState.scores.goals += 100;
          gState.events.unshift({ id: 'goal_' + g.key, icon: g.icon, title: `Goal: ${g.label} Achieved! 🎉`, color: '#10b981', glow: 'rgba(16,185,129,0.4)', desc: `You reached your ${g.label} goal at age ${g.targetAge}. Corpus deducted by ${formatCurrency(g.cost, true)}.`, returnPct: null, year: gState.year, goalHit: g.key });
          showToast(`${g.icon} ${g.label} goal achieved! 🎉`, 'success');
        }
      }
    });

    // Scores
    calcScores(yearReturn);
    FQ.setGameData(gState);

    // Show event overlay
    showEventOverlay(ev, yearReturn);
    renderFeed();
    updateHUD();
    renderNWChart();
    renderGameGoals();
    generateFeedback();
    document.getElementById('chart-rate-badge').textContent = `${yearReturn >= 0 ? '+' : ''}${Math.round(yearReturn * 100)}% this year`;
    document.getElementById('chart-rate-badge').className = `badge badge-${yearReturn >= 0 ? 'emerald' : 'rose'}`;

    btn.disabled = false;
    btn.innerHTML = '⏭️ Advance 1 Year';
  }, 600);
}

function showEventOverlay(ev, ret) {
  const overlay = document.getElementById('event-overlay');
  const splash = document.getElementById('event-splash');
  document.getElementById('sp-icon').textContent = ev.icon;
  document.getElementById('sp-title').textContent = ev.title;
  document.getElementById('sp-desc').textContent = ev.desc;
  document.getElementById('sp-impact').textContent = `Portfolio ${ret >= 0 ? '+' : ''}${Math.round(ret * 100)}%`;
  document.getElementById('sp-impact').style.color = ret >= 0 ? 'var(--emerald)' : 'var(--rose)';
  splash.style.setProperty('--splash-color', ev.color);
  splash.style.setProperty('--splash-glow', ev.glow);
  overlay.classList.add('show');
}

function dismissEvent() {
  document.getElementById('event-overlay').classList.remove('show');
}

// ── Score Calculation ──────────────────────────────────────
function calcScores(yearReturn) {
  // Diversification score
  const allocs = Object.values(gState.allocation);
  const nonZero = allocs.filter(v => v > 5).length;
  gState.scores.diversify = Math.min(500, nonZero * 80);

  // Risk score: penalize over-concentration in high-risk assets
  const highRisk = (gState.allocation.crypto || 0) + (gState.allocation.stocks || 0);
  gState.scores.risk = Math.max(0, 400 - Math.max(0, highRisk - 70) * 5);

  // Efficiency
  const idealReturn = gState.portfolio > 0 ? ((gState.portfolio - gState.initialCorpus) / gState.initialCorpus * 100) : 0;
  gState.scores.efficiency = Math.min(500, Math.max(0, Math.round(idealReturn * 1.5)));

  updateScoreUI();
}

function updateScoreUI() {
  const s = gState.scores;
  document.getElementById('score-goals').textContent = s.goals;
  document.getElementById('score-risk').textContent = s.risk;
  document.getElementById('score-diversify').textContent = s.diversify;
  document.getElementById('score-efficiency').textContent = s.efficiency;
  const total = s.goals + s.risk + s.diversify + s.efficiency;
  document.getElementById('total-score-val').textContent = total;
  document.getElementById('hud-score').textContent = total;

  const ranks = [[2000, '👑 Legend'], [1500, '🏆 Expert'], [1000, '💎 Pro'], [500, '⭐ Intermediate'], [0, '🌱 Beginner']];
  const rank = ranks.find(r => total >= r[0]);
  document.getElementById('score-rank').textContent = rank ? rank[1] : '🌱 Beginner';
}

// ── Feedback Card ──────────────────────────────────────────
function generateFeedback() {
  if (gState.year < 2) return;
  const fb = document.getElementById('feedback-card');
  fb.classList.add('show');

  const total = Object.values(gState.scores).reduce((s, v) => s + v, 0);
  const allocs = gState.allocation;
  let rating = '🏆', title = '', text = '';

  if (allocs.crypto > 30) {
    rating = '⚠️'; title = 'High-Risk Strategy Detected';
    text = 'Your heavy crypto allocation is extremely risky. While it can bring massive gains, one crash can wipe out years of growth. Consider balancing with stable assets like bonds and gold.';
  } else if ((allocs.stocks + allocs.realty) > 70 && gState.year > 5) {
    rating = '📈'; title = 'Aggressive Long-Term Strategy';
    text = `Your equity-heavy portfolio has worked well over ${gState.year} years due to your long investment horizon. This is a proven approach — stay the course!`;
  } else if ((allocs.fd + allocs.bonds) > 50) {
    rating = '🐢'; title = 'Conservative Approach';
    text = 'Your capital is protected, but returns may not beat inflation long-term. Consider shifting 10–15% more into equities for better growth.';
  } else if (allocs.gold > 20) {
    rating = '🥇'; title = 'Gold-Heavy Portfolio';
    text = 'Gold is a great hedge but shouldn\'t dominate your portfolio. Long-term, equity outperforms gold significantly. Use gold as insurance, not your main engine.';
  } else {
    rating = '✅'; title = 'Well-Diversified Portfolio';
    text = `Great balance! Your ${gState.year}-year diversified strategy has generated solid returns. Keep rebalancing annually and increase equity as time allows.`;
  }

  document.getElementById('fb-rating').textContent = rating;
  document.getElementById('fb-title').textContent = title;
  document.getElementById('fb-text').textContent = text;
}

// ── HUD Update ─────────────────────────────────────────────
function updateHUD() {
  document.getElementById('hud-year').textContent = gState.year;
  document.getElementById('hdr-year').textContent = `Year ${gState.year}`;
  document.getElementById('hud-portfolio').textContent = formatCurrency(gState.portfolio, true);
  document.getElementById('hud-goals').textContent = gState.goalsHit;
  const totalReturn = gState.initialCorpus > 0 ? ((gState.portfolio - gState.initialCorpus) / gState.initialCorpus * 100) : 0;
  const retEl = document.getElementById('hud-return');
  retEl.textContent = (totalReturn >= 0 ? '+' : '') + Math.round(totalReturn) + '%';
  retEl.className = 'hud-val ' + (totalReturn >= 0 ? 'text-emerald' : 'text-rose');
}

// ── Net Worth Chart ────────────────────────────────────────
function renderNWChart() {
  const canvas = document.getElementById('networth-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.offsetWidth || 600;
  const H = 160;
  canvas.width = W;
  canvas.height = H;
  ctx.clearRect(0, 0, W, H);

  const data = gState.history;
  if (data.length < 2) {
    ctx.fillStyle = 'rgba(99,102,241,0.5)';
    ctx.font = '14px Inter'; ctx.textAlign = 'center';
    ctx.fillText('Advance years to see your portfolio grow!', W / 2, H / 2);
    return;
  }
  const maxV = Math.max(...data) || 1;
  const pad = { t: 10, r: 10, b: 30, l: 10 };
  const cW = W - pad.l - pad.r;
  const cH = H - pad.t - pad.b;
  const toX = i => pad.l + (i / (data.length - 1)) * cW;
  const toY = v => pad.t + cH - (v / maxV) * cH;

  // Area
  const grad = ctx.createLinearGradient(0, pad.t, 0, H - pad.b);
  grad.addColorStop(0, 'rgba(16,185,129,0.35)');
  grad.addColorStop(1, 'rgba(16,185,129,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(toX(0), H - pad.b);
  data.forEach((v, i) => ctx.lineTo(toX(i), toY(v)));
  ctx.lineTo(toX(data.length - 1), H - pad.b);
  ctx.closePath(); ctx.fill();

  // Line
  ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(16,185,129,0.4)'; ctx.shadowBlur = 8;
  ctx.beginPath();
  data.forEach((v, i) => { if (i === 0) ctx.moveTo(toX(0), toY(v)); else { const mx = (toX(i - 1) + toX(i)) / 2; ctx.bezierCurveTo(mx, toY(data[i - 1]), mx, toY(v), toX(i), toY(v)); } });
  ctx.stroke(); ctx.shadowBlur = 0;

  // Year labels
  ctx.fillStyle = 'rgba(148,163,184,0.7)'; ctx.font = '10px Inter'; ctx.textAlign = 'center';
  const step = Math.max(1, Math.floor(data.length / 5));
  for (let i = 0; i < data.length; i += step) {
    ctx.fillText('Yr ' + i, toX(i), H - 5);
  }
}

// ── Donut Chart ────────────────────────────────────────────
function renderDonut() {
  const canvas = document.getElementById('donut-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 200, H = 200, R = 80, r = 50;
  canvas.width = W; canvas.height = H;
  ctx.clearRect(0, 0, W, H);

  const total = Object.values(gState.allocation).reduce((s, v) => s + v, 0) || 1;
  let startAngle = -Math.PI / 2;
  ASSETS.forEach(a => {
    const pct = gState.allocation[a.key] / total;
    const sweep = pct * Math.PI * 2;
    if (sweep === 0) return;
    ctx.fillStyle = a.color;
    ctx.beginPath();
    ctx.moveTo(W / 2, H / 2);
    ctx.arc(W / 2, H / 2, R, startAngle, startAngle + sweep);
    ctx.closePath(); ctx.fill();
    startAngle += sweep;
  });

  // Donut hole
  ctx.fillStyle = '#111118';
  ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2); ctx.fill();

  // Center text
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 14px Space Grotesk';
  ctx.textAlign = 'center';
  ctx.fillText(total + '%', W / 2, H / 2 + 5);
}

// ── Game Goals List ────────────────────────────────────────
function renderGameGoals() {
  const el = document.getElementById('game-goals-list');
  if (!goals.length) { el.innerHTML = '<div style="color:var(--text-dim);font-size:13px">No goals set.</div>'; return; }
  const simAge = (profile.age || 25) + gState.year;
  el.innerHTML = goals.map(g => {
    const hit = gState.events.some(e => e.goalHit === g.key);
    const near = !hit && Math.abs(g.targetAge - simAge) <= 2;
    return `<div class="game-goal-row">
      <span class="gg-icon">${g.icon}</span>
      <div class="gg-info">
        <div class="gg-name">${g.label}</div>
        <div class="gg-age">Age ${g.targetAge} · ${formatCurrency(g.cost, true)}</div>
      </div>
      <span class="gg-badge" style="background:${hit ? 'rgba(16,185,129,0.15)' : near ? 'rgba(245,158,11,0.15)' : 'rgba(255,255,255,0.06)'};color:${hit ? 'var(--emerald)' : near ? 'var(--amber)' : 'var(--text-dim)'}">
        ${hit ? '✅ Done' : near ? '⚡ Near!' : `Age ${g.targetAge}`}
      </span>
    </div>`;
  }).join('');
}

// ── Market Feed ────────────────────────────────────────────
function renderFeed() {
  const feed = document.getElementById('market-feed');
  if (!gState.events.length) { feed.innerHTML = '<div style="color:var(--text-dim);font-size:13px;text-align:center;padding:20px">Advance a year to see market events...</div>'; return; }
  feed.innerHTML = gState.events.slice(0, 10).map(ev => `
    <div class="market-event" style="--event-color:${ev.color || '#6366f1'}">
      <span class="ev-icon">${ev.icon}</span>
      <div class="ev-body">
        <div class="ev-title">${ev.title} <small style="color:var(--text-dim)">— Year ${ev.year}</small></div>
        <div class="ev-desc">${ev.desc}</div>
        ${ev.returnPct !== null && ev.returnPct !== undefined ? `<div class="ev-impact" style="color:${ev.returnPct >= 0 ? 'var(--emerald)' : 'var(--rose)'}">${ev.returnPct >= 0 ? '+' : ''}${ev.returnPct}% portfolio impact</div>` : ''}
      </div>
    </div>
  `).join('');
}

// ── Reset Game ─────────────────────────────────────────────
function resetGame() {
  gState = {
    year: 0, initialCorpus: profile.savings || 50000, portfolio: profile.savings || 50000,
    allocation: { stocks: 30, bonds: 20, realty: 15, gold: 10, crypto: 5, fd: 20 },
    history: [profile.savings || 50000], events: [], goalsHit: 0,
    scores: { goals: 0, risk: 0, diversify: 0, efficiency: 0 }, currentEvent: null,
  };
  FQ.setGameData(null);
  buildAssets();
  renderDonut();
  renderNWChart();
  renderFeed();
  renderGameGoals();
  updateHUD();
  updateScoreUI();
  document.getElementById('feedback-card').classList.remove('show');
  document.getElementById('chart-rate-badge').textContent = '+0% this year';
  document.getElementById('chart-rate-badge').className = 'badge badge-emerald';
  showToast('🔄 Simulation reset!', 'info');
}

// ── Tips rotator ───────────────────────────────────────────
let tipIdx = 0;
function rotateTip() {
  const el = document.getElementById('strategy-tip');
  if (!el) return;
  el.style.opacity = '0';
  setTimeout(() => {
    el.textContent = TIPS[tipIdx % TIPS.length];
    el.style.opacity = '1';
    el.style.transition = 'opacity 0.5s ease';
    tipIdx++;
  }, 300);
}
