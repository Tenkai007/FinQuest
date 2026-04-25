/* ============================================================
   FinQuest — app.js (Shared State + Utilities)
   ============================================================ */

'use strict';

// ── State Management ──────────────────────────────────────
const FQ = {
  save(key, val) { localStorage.setItem('fq_' + key, JSON.stringify(val)); },
  load(key, def = null) {
    try { const v = localStorage.getItem('fq_' + key); return v ? JSON.parse(v) : def; }
    catch { return def; }
  },
  clear() { Object.keys(localStorage).filter(k => k.startsWith('fq_')).forEach(k => localStorage.removeItem(k)); },

  get user() { return this.load('user', {}); },
  get profile() { return this.load('profile', {}); },
  get goals() { return this.load('goals', []); },
  get mode() { return this.load('mode', 'planning'); },
  get planData() { return this.load('planData', null); },
  get gameData() { return this.load('gameData', null); },

  setUser(u) { this.save('user', u); },
  setProfile(p) { this.save('profile', p); },
  setGoals(g) { this.save('goals', g); },
  setMode(m) { this.save('mode', m); },
  setPlanData(d) { this.save('planData', d); },
  setGameData(d) { this.save('gameData', d); },
};

// ── Navigation ────────────────────────────────────────────
function navigate(page) {
  document.body.style.opacity = '0';
  document.body.style.transition = 'opacity 0.3s ease';
  setTimeout(() => { window.location.href = page; }, 300);
}

// ── Toast Notifications ───────────────────────────────────
function showToast(msg, type = 'info', duration = 3500) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${icons[type] || '•'}</span><span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('out');
    setTimeout(() => toast.remove(), 350);
  }, duration);
}

// ── Particle Canvas ───────────────────────────────────────
function initParticles(canvasId = 'particles-canvas') {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, particles = [];

  const resize = () => {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  const colors = ['rgba(99,102,241,', 'rgba(139,92,246,', 'rgba(6,182,212,', 'rgba(245,158,11,'];
  for (let i = 0; i < 55; i++) {
    particles.push({
      x: Math.random() * (W || 1200),
      y: Math.random() * (H || 800),
      r: Math.random() * 2 + 0.5,
      dx: (Math.random() - 0.5) * 0.4,
      dy: (Math.random() - 0.5) * 0.4,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: Math.random() * 0.5 + 0.1,
    });
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => {
      p.x += p.dx; p.y += p.dy;
      if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color + p.alpha + ')';
      ctx.fill();
    });

    // Draw connecting lines
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 110) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(99,102,241,${0.08 * (1 - dist / 110)})`;
          ctx.lineWidth = 0.6;
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  }
  draw();
}

// ── Number Formatting ─────────────────────────────────────
function formatCurrency(n, compact = false) {
  if (n === undefined || n === null || isNaN(n)) return '₹0';
  if (compact) {
    if (n >= 1e7) return `₹${(n / 1e7).toFixed(1)}Cr`;
    if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)}L`;
    if (n >= 1e3) return `₹${(n / 1e3).toFixed(0)}K`;
  }
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

function animateNumber(el, from, to, duration = 1000, fmt = n => n) {
  const start = performance.now();
  function update(now) {
    const t = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - t, 4);
    el.textContent = fmt(Math.round(from + (to - from) * ease));
    if (t < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

// ── Age helpers ───────────────────────────────────────────
function getAge(dob) {
  if (!dob) return 25;
  const today = new Date();
  const birth = new Date(dob);
  let age = today.getFullYear() - birth.getFullYear();
  if (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate())) age--;
  return age;
}

// ── Financial Calculations ────────────────────────────────
function calcFutureValue(principal, monthly, rate, years) {
  // Monthly contribution FV + lump sum FV
  const r = rate / 12 / 100;
  const n = years * 12;
  const lumpFV = principal * Math.pow(1 + r, n);
  const contribFV = r > 0 ? monthly * (Math.pow(1 + r, n) - 1) / r : monthly * n;
  return lumpFV + contribFV;
}

function calcMonthlySavingsNeeded(target, currentSavings, rate, years) {
  if (years <= 0) return 0;
  const r = rate / 12 / 100;
  const n = years * 12;
  const lumpFV = currentSavings * Math.pow(1 + r, n);
  const gap = target - lumpFV;
  if (gap <= 0) return 0;
  return r > 0 ? gap * r / (Math.pow(1 + r, n) - 1) : gap / n;
}

// ── Goal icons / colors ───────────────────────────────────
const GOAL_META = {
  house: { icon: '🏠', label: 'Buy a House', color: '#6366f1', defaultCost: 5000000 },
  car: { icon: '🚗', label: 'Buy a Car', color: '#06b6d4', defaultCost: 800000 },
  education: { icon: '🎓', label: 'Higher Education', color: '#f59e0b', defaultCost: 1500000 },
  wedding: { icon: '💒', label: 'Dream Wedding', color: '#ec4899', defaultCost: 1200000 },
  travel: { icon: '✈️', label: 'World Tour', color: '#10b981', defaultCost: 500000 },
  business: { icon: '💼', label: 'Start a Business', color: '#8b5cf6', defaultCost: 2000000 },
  child: { icon: '👶', label: "Child's Education", color: '#f97316', defaultCost: 2500000 },
  retire: { icon: '🏖️', label: 'Retirement Corpus', color: '#14b8a6', defaultCost: 10000000 },
  other: { icon: '⭐', label: 'Custom Goal', color: '#94a3b8', defaultCost: 1000000 },
};

// ── Auth guard ────────────────────────────────────────────
function requireAuth() {
  const user = FQ.user;
  if (!user || !user.email) {
    navigate('index.html');
    return false;
  }
  return true;
}

function requireProfile() {
  if (!requireAuth()) return false;
  const profile = FQ.profile;
  if (!profile || !profile.name) {
    navigate('onboarding.html');
    return false;
  }
  return true;
}

// ── Page load animation ───────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.body.style.opacity = '0';
  requestAnimationFrame(() => {
    document.body.style.transition = 'opacity 0.5s ease';
    document.body.style.opacity = '1';
  });
});
