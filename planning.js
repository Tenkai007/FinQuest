/* ============================================================
   planning.js — Serious Planning Dashboard Logic
   ============================================================ */
'use strict';

// ── State ──────────────────────────────────────────────────
let profile, goals, lifeEvents = [], scenarioRate = 6, zoomYears = null, isDragging = false;
let canvas, ctx, W, H;

document.addEventListener('DOMContentLoaded', () => {
  profile = FQ.profile || {};
  goals   = FQ.goals   || [];
  lifeEvents = FQ.load('lifeEvents', []);

  if (!profile.name) { navigate('onboarding.html'); return; }

  initParticles();
  setHeaderInfo();
  renderStats();
  renderGoalsList();
  renderEvents();
  initTimeline();
  renderShortfall();
});

// ── Header ─────────────────────────────────────────────────
function setHeaderInfo() {
  document.getElementById('hdr-age-badge').textContent = `Age ${profile.age || 25}`;
  document.getElementById('hdr-corpus-badge').textContent = formatCurrency(profile.savings || 0, true);
  document.getElementById('hdr-avatar').textContent = profile.avatar || '🦁';
}

// ── Stats ──────────────────────────────────────────────────
function renderStats() {
  const monthly = (profile.salary || 0) - (profile.expenses || 0);
  const savePct  = profile.salary ? Math.round(monthly / profile.salary * 100) : 0;
  const proj60  = calcFutureValue(profile.savings || 0, monthly, scenarioRate, Math.max(1, 60 - (profile.age || 25)));
  const onTrack = goals.filter(g => isGoalOnTrack(g)).length;

  animateNumber(document.getElementById('stat-corpus'),  0, profile.savings || 0, 1200, n => formatCurrency(n, true));
  animateNumber(document.getElementById('stat-monthly'), 0, monthly, 1000, n => formatCurrency(n, true));
  animateNumber(document.getElementById('stat-proj60'),  0, proj60, 1400, n => formatCurrency(n, true));

  document.getElementById('savings-rate-pct').textContent = `▲ ${savePct}% of income`;
  document.getElementById('savings-rate-pct').className = 'stat-trend ' + (savePct >= 20 ? 'trend-up' : 'trend-dn');
  document.getElementById('stat-ontrack').textContent = `${onTrack}/${goals.length}`;
  document.getElementById('stat-ontrack-sub').textContent = onTrack === goals.length ? '🎉 All on track!' : `${goals.length - onTrack} need attention`;
}

function isGoalOnTrack(goal) {
  const yearsLeft = goal.targetAge - (profile.age || 25);
  if (yearsLeft <= 0) return false;
  const monthly = (profile.salary || 0) - (profile.expenses || 0);
  const projected = calcFutureValue(profile.savings || 0, monthly, scenarioRate, yearsLeft);
  return projected >= goal.cost;
}

// ── Shortfall indicator ─────────────────────────────────────
function renderShortfall() {
  const bar = document.getElementById('shortfall-bar');
  const at  = goals.filter(g => !isGoalOnTrack(g));
  if (at.length === 0) {
    bar.className = 'shortfall-bar ok fade-in';
    document.getElementById('sf-icon').textContent = '✅';
    document.getElementById('sf-title').textContent = 'All goals are on track!';
    document.getElementById('sf-sub').textContent = 'Great job maintaining your savings rate.';
  } else {
    bar.className = 'shortfall-bar alert fade-in';
    document.getElementById('sf-icon').textContent = '⚠️';
    document.getElementById('sf-title').textContent = `${at.length} goal${at.length > 1 ? 's' : ''} at risk`;
    document.getElementById('sf-sub').textContent = at.map(g => g.label).join(', ') + ' may need more savings.';
  }
}

// ── Goals List ─────────────────────────────────────────────
function renderGoalsList() {
  const list = document.getElementById('goals-list');
  if (!goals.length) {
    list.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-dim)">No goals set. <a href="goals.html" style="color:var(--primary)">Add goals →</a></div>';
    return;
  }
  list.innerHTML = goals.map(g => {
    const yearsLeft = g.targetAge - (profile.age || 25);
    const monthly = (profile.salary || 0) - (profile.expenses || 0);
    const projected = yearsLeft > 0 ? calcFutureValue(profile.savings || 0, monthly, scenarioRate, yearsLeft) : 0;
    const surplus   = projected - g.cost;
    const pct       = Math.min(100, Math.max(0, Math.round((profile.savings / g.cost) * 100)));
    const onTrack   = surplus >= 0 && yearsLeft > 0;
    const statusCls = yearsLeft <= 0 ? 'status-fail' : onTrack ? 'status-ok' : 'status-risk';
    const statusTxt = yearsLeft <= 0 ? '⏰ Overdue' : onTrack ? '✅ On Track' : '⚠️ At Risk';

    return `<div class="goal-row" style="border-left:3px solid ${g.color}">
      <div class="goal-row-top">
        <div style="display:flex;align-items:center;gap:10px">
          <span class="goal-icon-sm">${g.icon}</span>
          <div class="goal-info">
            <h4>${g.label}</h4>
            <p>Target: Age ${g.targetAge} · ${yearsLeft > 0 ? yearsLeft + 'yrs left' : 'Past due'}</p>
          </div>
        </div>
        <span class="goal-status ${statusCls}">${statusTxt}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px">
        <span style="color:var(--text-muted)">Goal: <strong style="color:var(--text)">${formatCurrency(g.cost, true)}</strong></span>
        <span style="color:var(--text-muted)">Projected: <strong style="color:${onTrack?'var(--emerald)':'var(--rose)'}">${formatCurrency(Math.max(0,projected), true)}</strong></span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,${g.color},${g.color}99)"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-dim);margin-top:6px">
        <span>${pct}% saved</span>
        <span>${surplus >= 0 ? '+'  : ''}${formatCurrency(surplus, true)} ${surplus >= 0 ? 'surplus' : 'shortfall'}</span>
      </div>
    </div>`;
  }).join('');
}

// ── Life Events ─────────────────────────────────────────────
const EVENT_META = {
  salary_hike: { icon:'💰', label:'Salary Hike' },
  marriage:    { icon:'💒', label:'Marriage' },
  child:       { icon:'👶', label:'New Child' },
  health:      { icon:'🏥', label:'Health Issue' },
  loan:        { icon:'🏦', label:'Loan Taken' },
  windfall:    { icon:'🎰', label:'Windfall' },
};

function renderEvents() {
  const panel = document.getElementById('events-panel');
  if (!lifeEvents.length) {
    panel.innerHTML = '<div style="text-align:center;padding:32px;color:var(--text-dim)">No life events added yet.<br><small>Add events like salary hike, marriage, health issues...</small></div>';
    return;
  }
  panel.innerHTML = lifeEvents.sort((a,b) => a.age - b.age).map((ev, i) => {
    const m = EVENT_META[ev.type] || { icon:'📌', label: ev.type };
    const impact = ev.amount > 0 ? `+${formatCurrency(ev.amount,true)}` : formatCurrency(ev.amount,true);
    return `<div class="event-item" style="animation-delay:${i*0.08}s">
      <span class="event-icon">${m.icon}</span>
      <div class="event-info">
        <strong>${m.label}</strong>
        <span>Age ${ev.age} · Impact: <b style="color:${ev.amount>=0?'var(--emerald)':'var(--rose)'}">${impact}</b></span>
      </div>
      <span class="event-age">Age ${ev.age}</span>
      <button onclick="removeEvent(${i})" style="background:none;border:none;color:var(--text-dim);cursor:pointer;font-size:18px;padding:4px">×</button>
    </div>`;
  }).join('');
}

function openAddEvent() { document.getElementById('event-modal').classList.add('show'); }

function addEvent() {
  const type   = document.getElementById('event-type').value;
  const age    = +document.getElementById('event-age').value;
  const amount = +document.getElementById('event-amount').value;
  if (!type) { showToast('Select an event type','error'); return; }
  lifeEvents.push({ type, age, amount });
  FQ.save('lifeEvents', lifeEvents);
  document.getElementById('event-modal').classList.remove('show');
  renderEvents();
  drawTimeline();
  showToast(`${EVENT_META[type]?.icon || '📌'} Event added at age ${age}!`, 'success');
}

function removeEvent(i) {
  lifeEvents.splice(i, 1);
  FQ.save('lifeEvents', lifeEvents);
  renderEvents();
  drawTimeline();
}

// ── Section navigation ─────────────────────────────────────
function showSection(sec) {
  document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
  event.currentTarget?.classList?.add('active');
  const map = { timeline:'section-timeline', goals:'section-goals', events:'section-events', scenarios:'section-scenarios' };
  if (map[sec]) {
    const el = document.getElementById(map[sec]);
    if (el) { el.scrollIntoView({ behavior:'smooth', block:'start' }); }
  }
}

// ── Timeline Canvas ─────────────────────────────────────────
function initTimeline() {
  canvas = document.getElementById('timeline-canvas');
  ctx    = canvas.getContext('2d');
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  canvas.addEventListener('mousemove', onCanvasHover);
  canvas.addEventListener('mouseleave', () => { document.getElementById('milestone-tip').style.display = 'none'; });
  drawTimeline();
}

function resizeCanvas() {
  const wrap = canvas.parentElement;
  canvas.width  = W = wrap.clientWidth;
  canvas.height = H = 280;
  drawTimeline();
}

function setZoom(yrs, btn) {
  zoomYears = yrs;
  document.querySelectorAll('.zoom-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  drawTimeline();
}

function getProjectionData(rateOverride) {
  const rate    = rateOverride || scenarioRate;
  const age     = profile.age || 25;
  const endAge  = zoomYears ? age + zoomYears : 80;
  const monthly = (profile.salary || 0) - (profile.expenses || 0);
  const data    = [];

  for (let a = age; a <= endAge; a++) {
    let corpus = calcFutureValue(profile.savings || 0, monthly, rate, a - age);
    // Apply life events
    lifeEvents.filter(e => e.age <= a).forEach(e => {
      corpus += e.amount;
    });
    // Deduct goal costs when milestone reached
    goals.forEach(g => {
      if (g.targetAge <= a) corpus = Math.max(0, corpus - g.cost);
    });
    data.push({ age: a, corpus: Math.max(0, corpus) });
  }
  return data;
}

function drawTimeline() {
  if (!canvas) return;
  ctx.clearRect(0, 0, W, H);

  const data   = getProjectionData();
  if (!data.length) return;
  const maxVal = Math.max(...data.map(d => d.corpus), 1);
  const pad    = { t: 20, r: 20, b: 50, l: 70 };
  const cW     = W - pad.l - pad.r;
  const cH     = H - pad.t - pad.b;

  const toX = a  => pad.l + ((a - data[0].age) / (data[data.length-1].age - data[0].age || 1)) * cW;
  const toY = v  => pad.t + cH - (v / maxVal) * cH;

  // ── Grid lines ──
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + (cH / 4) * i;
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
    ctx.setLineDash([]);
    const val = maxVal * (1 - i/4);
    ctx.fillStyle = 'rgba(148,163,184,0.7)';
    ctx.font = '11px Inter';
    ctx.textAlign = 'right';
    ctx.fillText(formatCurrency(val, true), pad.l - 8, y + 4);
  }

  // ── Area fill (gradient under curve) ──
  const grad = ctx.createLinearGradient(0, pad.t, 0, H - pad.b);
  grad.addColorStop(0, 'rgba(99,102,241,0.35)');
  grad.addColorStop(1, 'rgba(99,102,241,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(toX(data[0].age), H - pad.b);
  data.forEach(d => ctx.lineTo(toX(d.age), toY(d.corpus)));
  ctx.lineTo(toX(data[data.length-1].age), H - pad.b);
  ctx.closePath();
  ctx.fill();

  // ── Smooth bezier curve ──
  ctx.strokeStyle = 'rgba(99,102,241,1)';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(99,102,241,0.5)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(toX(data[0].age), toY(data[0].corpus));
  for (let i = 1; i < data.length; i++) {
    const x0 = toX(data[i-1].age), y0 = toY(data[i-1].corpus);
    const x1 = toX(data[i].age),   y1 = toY(data[i].corpus);
    const mx  = (x0 + x1) / 2;
    ctx.bezierCurveTo(mx, y0, mx, y1, x1, y1);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  // ── Goal milestones ──
  goals.forEach(g => {
    if (g.targetAge < data[0].age || g.targetAge > data[data.length-1].age) return;
    const x = toX(g.targetAge);
    const d = data.find(d => d.age === g.targetAge) || data[data.length-1];
    const y = toY(d.corpus);
    // Vertical dashed line
    ctx.strokeStyle = g.color + 'aa';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4,5]);
    ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, H - pad.b); ctx.stroke();
    ctx.setLineDash([]);
    // Icon bubble
    ctx.fillStyle = g.color;
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = 'white';
    ctx.font = '13px serif';
    ctx.textAlign = 'center';
    ctx.fillText(g.icon, x, y + 5);
    // Age label at bottom
    ctx.fillStyle = g.color;
    ctx.font = 'bold 11px Inter';
    ctx.fillText(g.targetAge, x, H - pad.b + 16);
  });

  // ── Life events ──
  lifeEvents.forEach(ev => {
    if (ev.age < data[0].age || ev.age > data[data.length-1].age) return;
    const x = toX(ev.age);
    const m = EVENT_META[ev.type] || { icon: '📌' };
    ctx.fillStyle = ev.amount >= 0 ? 'var(--emerald)' : 'var(--rose)';
    ctx.font = '16px serif';
    ctx.textAlign = 'center';
    ctx.fillText(m.icon, x, pad.t + 16);
  });

  // ── Age axis ──
  ctx.fillStyle = 'rgba(148,163,184,0.7)';
  ctx.font = '11px Inter';
  ctx.textAlign = 'center';
  const step = Math.ceil((data[data.length-1].age - data[0].age) / 8);
  for (let a = data[0].age; a <= data[data.length-1].age; a += step) {
    ctx.fillText(a, toX(a), H - pad.b + 30);
  }
}

// ── Canvas hover tooltip ───────────────────────────────────
function onCanvasHover(e) {
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const data = getProjectionData();
  if (!data.length) return;
  const pad = { l: 70, r: 20, b: 50 };
  const cW  = W - pad.l - pad.r;
  const pct = (mx - pad.l) / cW;
  const idx = Math.max(0, Math.min(data.length-1, Math.round(pct * (data.length-1))));
  const d   = data[idx];
  if (!d) return;

  const tip = document.getElementById('milestone-tip');
  // Find nearby goal
  const nearGoal = goals.find(g => Math.abs(g.targetAge - d.age) <= 1);
  tip.innerHTML = `<strong>Age ${d.age}</strong> — ${formatCurrency(d.corpus, true)}${nearGoal ? `<br><span style="color:${nearGoal.color}">${nearGoal.icon} ${nearGoal.label}</span>` : ''}`;
  tip.style.display = 'block';
  tip.style.left = Math.min(e.offsetX + 10, canvas.offsetWidth - 180) + 'px';
  tip.style.top  = Math.max(8, e.offsetY - 40) + 'px';
}

// ── Scenario Simulation ─────────────────────────────────────
function selectScenario(el, name, rate) {
  document.querySelectorAll('.scenario-card').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  scenarioRate = rate;
  drawTimeline();
  renderStats();
  renderGoalsList();
  renderShortfall();

  const age = profile.age || 25;
  const proj60 = calcFutureValue(profile.savings||0, (profile.salary||0)-(profile.expenses||0), rate, 60-age);
  const resultEl = document.getElementById('scenario-result');
  resultEl.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;text-align:center">
      <div>
        <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.8px;margin-bottom:4px">Scenario</div>
        <div style="font-size:18px;font-weight:700">${name.charAt(0).toUpperCase()+name.slice(1)}</div>
      </div>
      <div>
        <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.8px;margin-bottom:4px">At Age 60</div>
        <div style="font-size:18px;font-weight:700;color:var(--amber)">${formatCurrency(proj60,true)}</div>
      </div>
      <div>
        <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.8px;margin-bottom:4px">Return Rate</div>
        <div style="font-size:18px;font-weight:700;color:var(--emerald)">${rate}% p.a.</div>
      </div>
    </div>
  `;
}

// ── AI Chatbot ─────────────────────────────────────────────
let chatOpen = false;
function toggleChatbot() {
  chatOpen = !chatOpen;
  document.getElementById('chatbot-panel').classList.toggle('open', chatOpen);
}

const AI_RESPONSES = {
  en: {
    sip:       'A SIP (Systematic Investment Plan) lets you invest a fixed amount monthly in mutual funds. Even ₹1,000/month at 12% for 20 years grows to ₹9.9 lakhs! 📈',
    save:      `Based on your profile, you should save at least ${profile ? Math.round(((profile.salary||0)-(profile.expenses||0))/(profile.salary||1)*100) : 20}% of your income monthly. That\'s ₹${profile ? formatCurrency((profile.salary||0)-(profile.expenses||0)) : 'N/A'}/month. 💪`,
    retire:    'For retirement, aim to save 25× your annual expenses. Use the Rule of 72: divide 72 by your return rate to know how fast money doubles. At 12%, it doubles in 6 years! 🏖️',
    shortfall: 'If you have a shortfall, you can: 1) Increase savings, 2) Extend the goal timeline, 3) Reduce the target amount, or 4) Take a loan. Consider increasing your SIP by 10% each year.',
    fd:        'Fixed Deposits are safe (5.5–7.5% p.a.) but lose to inflation. Better for emergency funds or short-term goals (<2 years). For long-term goals, equity is better. 📊',
    mf:        'Mutual Funds pool money from many investors. Equity MFs give 10–15% historically. Start with index funds — low cost, high diversification! 🌍',
    default:   'Great question! As your AI advisor, I suggest reviewing your savings rate and diversifying across equity, debt, and gold. Would you like a specific recommendation?',
  },
  hi: {
    sip:       'SIP (सिस्टमेटिक इन्वेस्टमेंट प्लान) से आप हर महीने एक तय रकम म्यूचुअल फंड में लगाते हैं। ₹1000/माह, 12% पर 20 साल में ₹9.9 लाख बन जाता है! 📈',
    save:      'आपको अपनी आय का कम से कम 20% बचाना चाहिए। आपातकालीन फंड के लिए 6 महीने का खर्च अलग रखें। 💪',
    retire:    'रिटायरमेंट के लिए अपने सालाना खर्च का 25 गुना जमा करना चाहिए। जल्दी शुरू करें — कंपाउंडिंग आपकी सबसे बड़ी ताकत है! 🏖️',
    default:   'अच्छा सवाल! नियमित बचत करें, SIP शुरू करें, और लक्ष्य के अनुसार निवेश करें। क्या आप कोई विशेष सलाह चाहते हैं?',
  },
};

function sendMessage() {
  const input = document.getElementById('chat-input');
  const msg   = input.value.trim();
  if (!msg) return;
  input.value = '';

  addChatMsg(msg, 'user');

  setTimeout(() => {
    const lang = document.getElementById('lang-select').value;
    const replies = AI_RESPONSES[lang] || AI_RESPONSES.en;
    const lower   = msg.toLowerCase();
    let reply     = replies.default;
    if (lower.includes('sip'))           reply = replies.sip;
    else if (lower.includes('save') || lower.includes('much')) reply = replies.save;
    else if (lower.includes('retire') || lower.includes('retirement')) reply = replies.retire;
    else if (lower.includes('shortfall') || lower.includes('risk')) reply = replies.shortfall || replies.default;
    else if (lower.includes('fd') || lower.includes('fixed')) reply = replies.fd || replies.default;
    else if (lower.includes('mutual') || lower.includes('fund')) reply = replies.mf || replies.default;
    addChatMsg(reply, 'bot');
  }, 600);
}

function addChatMsg(text, who) {
  const msgs = document.getElementById('chat-messages');
  const div  = document.createElement('div');
  div.className = `msg ${who}`;
  div.innerHTML = `<div class="bubble">${text}</div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

// Voice input
let recognition = null;
function toggleVoice() {
  const btn = document.getElementById('voice-btn');
  if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
    showToast('Voice not supported in this browser', 'error');
    return;
  }
  if (recognition) { recognition.stop(); recognition = null; btn.classList.remove('recording'); return; }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SR();
  const lang = document.getElementById('lang-select').value;
  recognition.lang = lang === 'hi' ? 'hi-IN' : lang === 'ta' ? 'ta-IN' : 'en-IN';
  recognition.onresult = e => {
    document.getElementById('chat-input').value = e.results[0][0].transcript;
    recognition = null; btn.classList.remove('recording');
    sendMessage();
  };
  recognition.onerror = () => { recognition = null; btn.classList.remove('recording'); };
  recognition.start();
  btn.classList.add('recording');
}

// Close modal on overlay click
document.getElementById('event-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove('show');
});
