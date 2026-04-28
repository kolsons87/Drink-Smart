
// ─── AVATAR PICKER ───────────────────────────────────────────────
const AVATARS = ['😀','😎','🥳','🤙','🧠','⚡','🎯','🏆','🍺','🌙','🔥','💎',
  '🦊','🐺','🦁','🐻','🎸','🚀','🌊','🏔️','🎲','💡','🎭','🤖'];
function showAvatarPicker(){
  const grid = document.getElementById('avatar-grid');
  const picker = document.getElementById('avatar-picker');
  if(!grid||!picker) return;
  var rows = '';
  AVATARS.forEach(function(e,i){
    rows += '<button onclick="selectAvatar('+i+')" style="font-size:24px;padding:6px;border:none;background:none;cursor:pointer;border-radius:8px;line-height:1;">'+e+'</button>';
  });
  grid.innerHTML = rows;
  picker.style.display='block';
  // Close on outside tap
  setTimeout(()=>{ document.addEventListener('click', _closeAvatarOnOutside, {once:true}); }, 50);
}
function _closeAvatarOnOutside(e){
  const picker=document.getElementById('avatar-picker');
  if(picker&&!picker.contains(e.target)&&!document.getElementById('prof-avatar').contains(e.target)){
    picker.style.display='none';
  } else if(picker&&!picker.contains(e.target)){
    picker.style.display='none';
  }
}
function closeAvatarPicker(){
  const p=document.getElementById('avatar-picker');if(p)p.style.display='none';
}
function selectAvatar(idx){ var emoji = AVATARS[idx];
  closeAvatarPicker();
  ls('ds_avatar', emoji);
  const av=document.getElementById('prof-avatar');if(av)av.textContent=emoji;
  const ua=document.getElementById('user-avatar');if(ua)ua.textContent=emoji;
  toast('Avatar updated');
}
function loadAvatar(){
  const saved=ls('ds_avatar');
  if(saved){
    const av=document.getElementById('prof-avatar');if(av)av.textContent=saved;
    const ua=document.getElementById('user-avatar');if(ua)ua.textContent=saved;
  }
}

// ─── OPTIMAL GUIDE COLLAPSIBLE ────────────────────────────────────
let _optimalOpen = true;
function goStats(){go('stats');}
function toggleOptimal(){
  _optimalOpen = !_optimalOpen;
  const wrap = document.getElementById('optimal-guide-wrap');
  const chevron = document.getElementById('opt-chevron');
  if(wrap) wrap.style.display = _optimalOpen ? 'block' : 'none';
  if(chevron) chevron.textContent = _optimalOpen ? '▼' : '▶';
}

// ─── THEME ───────────────────────────────────────────────────────
var _THEME_BTNS = ['auto','dark','light'];
function setTheme(mode) {
  localStorage.setItem('ds_theme', mode);
  applyTheme(mode);
  _THEME_BTNS.forEach(function(m) {
    var btn = document.getElementById('theme-opt-' + m);
    if (!btn) return;
    btn.style.background   = m === mode ? 'var(--purple)' : 'var(--bg3)';
    btn.style.color        = m === mode ? '#fff' : 'var(--text1)';
    btn.style.borderColor  = m === mode ? 'var(--purple)' : 'var(--border-md)';
  });
}
function applyTheme(mode) {
  document.body.classList.remove('dark-mode','light-mode');
  if (mode === 'dark')  document.body.classList.add('dark-mode');
  if (mode === 'light') document.body.classList.add('light-mode');
}

// ─── NUDGE SETTINGS RENDERER ─────────────────────────────────────
var _NI = [
  ['water',    'Water reminder',      'Nudges when water-to-drink ratio drops below 1:2'],
  ['food',     'Snack reminder',      'Suggests eating if no food logged after 45 min + 2 drinks'],
  ['pace',     'Pace warning',        'Alerts when drinking faster than 2.5 drinks per hour'],
  ['threshold','Personal limit',      'Warns when nearing your historical hangover threshold'],
  ['bac',      'BAC alert',           'Nudges when estimated BAC crosses 0.08'],
  ['stop',     'Stop suggestion',     'Suggests wrapping up when above your typical night'],
];
var _NI_ICONS = ['💧','🍟','⚡','🚦','📊','🌙'];
function _nudgeToggle(i, checked) {
  var key = _NI[i][0];
  setNudgeSetting(key, checked);
  renderNudgeSettings();
}
function renderNudgeSettings() {
  var el = document.getElementById('nudge-settings-list');
  if (!el) return;
  var s = getNudgeSettings();
  var rows = '';
  for (var i = 0; i < _NI.length; i++) {
    var key   = _NI[i][0];
    var label = _NI[i][1];
    var desc  = _NI[i][2];
    var icon  = _NI_ICONS[i];
    var on    = s[key] !== false;
    var bg    = on ? 'var(--teal)' : 'var(--bg3)';
    var lft   = on ? '21px' : '3px';
    var chk   = on ? ' checked' : '';
    rows +=
      '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--border);">' +
        '<div style="flex:1;">' +
          '<div style="font-size:13px;font-weight:600;color:var(--text1);">' + icon + ' ' + label + '</div>' +
          '<div style="font-size:11px;color:var(--text2);margin-top:3px;line-height:1.4;">' + desc + '</div>' +
        '</div>' +
        '<label style="position:relative;display:inline-block;width:44px;height:26px;flex-shrink:0;margin-top:2px;">' +
          '<input type="checkbox"' + chk + ' onchange="_nudgeToggle(' + i + ',this.checked)" style="opacity:0;width:0;height:0;position:absolute;">' +
          '<span style="position:absolute;cursor:pointer;inset:0;background:' + bg + ';border-radius:24px;transition:.2s;border:1px solid var(--border-md);"></span>' +
          '<span style="position:absolute;height:20px;width:20px;left:' + lft + ';top:3px;background:#fff;border-radius:50%;transition:.2s;box-shadow:0 1px 3px rgba(0,0,0,.3);"></span>' +
        '</label>' +
      '</div>';
  }
  el.innerHTML = rows;
}

// ═══════════════════════════════════════════════════════════
// NUDGE ENGINE — gentle in-session alerts
// Checks every minute (piggybacked on BAC ticker interval).
// All nudges respect a cooldown so they never repeat annoyingly.
// User controls which nudges are active via profile settings.
// ═══════════════════════════════════════════════════════════

const NUDGE_DEFAULTS = {
  water:     true,   // remind to drink water
  food:      true,   // remind to eat a snack
  pace:      true,   // warn if drinking too fast
  threshold: true,   // warn when approaching personal hangover threshold
  bac:       true,   // warn when BAC crosses 0.08
  stop:      true,   // suggest stopping for the night
};

// Last time each nudge fired (epoch ms). Prevents repeat spam.
const _nudgeFired = {};
// Minimum gap between the SAME nudge firing again (ms)
const NUDGE_COOLDOWN = {
  water:     45 * 60 * 1000,  // 45 min
  food:      60 * 60 * 1000,  // 60 min
  pace:      30 * 60 * 1000,  // 30 min
  threshold: 60 * 60 * 1000,  // 60 min (only fires once per session really)
  bac:       20 * 60 * 1000,  // 20 min
  stop:      90 * 60 * 1000,  // 90 min
};
let _nudgeDismissedThisSession = new Set();

function getNudgeSettings() {
  return ls('ds_nudges') || { ...NUDGE_DEFAULTS };
}

function setNudgeSetting(key, val) {
  const s = getNudgeSettings();
  s[key] = val;
  ls('ds_nudges', s);
}

function _canNudge(key) {
  if (_nudgeDismissedThisSession.has(key)) return false;
  const settings = getNudgeSettings();
  if (!settings[key]) return false;
  const last = _nudgeFired[key] || 0;
  return (Date.now() - last) > NUDGE_COOLDOWN[key];
}

function _fireNudge(key, icon, msg, action) {
  _nudgeFired[key] = Date.now();
  showNudgeBanner(icon, msg, action, key);
}

function checkNudges() {
  if (!live) return;
  // Skip all nudges during backlog (past session) entry — they're not relevant
  if (_sessionMode === 'backlog') return;
  const settings = getNudgeSettings();
  const now = Date.now();

  const mine = sessions.filter(x => !user || !x.user || x.user === user);
  const tot = totDrinks();
  const water = parseInt((document.getElementById('v-water')||{}).textContent) || 0;
  const foodBefore = parseInt((document.getElementById('food-before')||{}).value) || 0;
  const foodDuring = parseInt((document.getElementById('food-during')||{}).value) || 0;

  // ── Personal cliff warning ──
  if (_canNudge('threshold') && tot >= 2) {
    const cliffWarn = getCliffWarning(tot);
    if (cliffWarn && !cliffWarn.past) {
      _fireNudge('threshold', '🚦',
        cliffWarn.remaining === 1
          ? 'One more drink hits your personal cliff — historically where your mornings go from manageable to rough.'
          : cliffWarn.remaining + ' drinks from your cliff (' + cliffWarn.cliff + ' total). Based on your history.',
        null
      );
      return;
    }
  }

  // ── Water nudge ──
  // Fire if: drinks > 0, water ratio is low, and 45min since last
  if (_canNudge('water') && tot >= 2) {
    const ratio = tot > 0 ? water / tot : 1;
    if (ratio < 0.4) {
      _fireNudge('water', '💧',
        water === 0
          ? "Haven't logged any water yet — hydration is your #1 recovery tool."
          : `${tot} drinks, ${water} waters — try to catch up with a glass now.`,
        () => { adjLive('water', 1); toast('💧 Water logged!'); }
      );
      return; // one nudge at a time
    }
  }

  // ── Food nudge ──
  // Fire if: 2+ drinks in, no food logged at all, session > 45min
  const startStr = (document.getElementById('log-start')||{}).value;
  const dateStr  = (document.getElementById('log-date')||{}).value;
  let sessionElapsedMin = 0;
  if (startStr && dateStr) {
    sessionElapsedMin = (now - new Date(dateStr + 'T' + startStr + ':00').getTime()) / 60000;
  }
  if (_canNudge('food') && tot >= 2 && foodBefore === 0 && foodDuring === 0 && sessionElapsedMin > 45) {
    _fireNudge('food', '🍟',
      'No food logged yet — even a snack now slows alcohol absorption significantly.',
      null
    );
    return;
  }

  // ── Pace nudge ──
  // Fire if drinks/hr > 2.5 (well above metabolism rate)
  if (_canNudge('pace') && sessionElapsedMin > 30) {
    const dph = tot / (sessionElapsedMin / 60);
    if (dph > 2.5) {
      _fireNudge('pace', '⚡',
        `Pace is ${dph.toFixed(1)} drinks/hr — your body processes ~1/hr. Consider slowing down.`,
        null
      );
      return;
    }
  }

  // ── Personal threshold nudge ──
  // Fire when approaching the drink count where hangovers historically turn bad
  if (_canNudge('threshold') && mine.length >= 3) {
    const hangBuckets = {};
    mine.forEach(s => {
      if (s.hangover == null || s.hangover < 0) return;
      const d = DT.reduce((a, t) => a + (s.dc[t] || 0), 0);
      if (!hangBuckets[d]) hangBuckets[d] = { sum: 0, n: 0 };
      hangBuckets[d].sum += s.hangover;
      hangBuckets[d].n++;
    });
    const threshold = Object.keys(hangBuckets).map(Number).sort((a, b) => a - b)
      .find(k => hangBuckets[k].sum / hangBuckets[k].n >= 3);
    if (threshold != null && tot >= threshold - 1 && tot < threshold + 2) {
      _fireNudge('threshold', '🚦',
        `Based on your history, ${threshold} drinks is where mornings get rough. You're at ${tot}.`,
        null
      );
      return;
    }
  }

  // ── BAC nudge ──
  // Fire when estimated BAC crosses 0.08
  if (_canNudge('bac')) {
    const bacEl = document.querySelector('.bac-ticker-val');
    const bacVal = bacEl ? parseFloat(bacEl.textContent) : 0;
    if (bacVal >= 0.08) {
      _fireNudge('bac', '📊',
        `Estimated BAC is ${bacVal.toFixed(3)} — above the legal limit. Consider switching to water.`,
        null
      );
      return;
    }
  }

  // ── Stop nudge ──
  // Fire if: session > 3hrs, tot > personal avg + 2, BAC still elevated
  if (_canNudge('stop') && mine.length >= 3 && sessionElapsedMin > 180) {
    const avgTot = mine.reduce((a, s) => a + DT.reduce((b, t) => b + (s.dc[t] || 0), 0), 0) / mine.length;
    if (tot >= avgTot + 2) {
      _fireNudge('stop', '🌙',
        `You're ${Math.round(tot - avgTot)} drinks above your typical night. This is usually where recovery gets harder.`,
        null
      );
    }
  }
}

// ── In-app nudge banner ──
let _nudgeBannerTimer = null;
function showNudgeBanner(icon, msg, action, key) {
  // Remove any existing nudge
  const existing = document.getElementById('nudge-banner');
  if (existing) existing.remove();
  clearTimeout(_nudgeBannerTimer);

  const el = document.createElement('div');
  el.id = 'nudge-banner';
  el.style.cssText = [
    'position:fixed', 'bottom:90px', 'left:12px', 'right:12px', 'z-index:800',
    'background:var(--bg1)', 'border:1.5px solid var(--purple)',
    'border-radius:16px', 'padding:12px 14px',
    'box-shadow:0 4px 24px rgba(0,0,0,0.4)',
    'display:flex', 'align-items:flex-start', 'gap:10px',
    'animation:nudgeIn .3s ease',
  ].join(';');

  el.innerHTML =
    '<div style="font-size:22px;line-height:1;flex-shrink:0;">' + icon + '</div>' +
    '<div style="flex:1;min-width:0;">' +
      '<div style="font-size:13px;color:var(--text0);font-weight:600;line-height:1.4;">' + msg + '</div>' +
      (action
        ? '<button onclick="(arguments[0].stopPropagation(),this._action())" style="margin-top:6px;padding:5px 12px;border-radius:20px;border:none;background:var(--purple);color:#fff;font-size:11px;font-weight:700;cursor:pointer;font-family:var(--font);">Do it</button>'
        : '') +
    '</div>' +
    '<button onclick="dismissNudge(\'' + key + '\')" style="background:none;border:none;color:var(--text2);font-size:16px;cursor:pointer;padding:0;flex-shrink:0;line-height:1;">✕</button>';

  if (action) {
    const btn = el.querySelector('button');
    if (btn) btn._action = action;
  }

  document.body.appendChild(el);

  // Auto-dismiss after 12 seconds
  _nudgeBannerTimer = setTimeout(() => {
    const b = document.getElementById('nudge-banner');
    if (b) { b.style.opacity = '0'; b.style.transition = 'opacity .4s'; setTimeout(() => b.remove(), 400); }
  }, 12000);
}

function dismissNudge(key) {
  _nudgeDismissedThisSession.add(key);
  const b = document.getElementById('nudge-banner');
  if (b) { b.style.opacity = '0'; b.style.transition = 'opacity .3s'; setTimeout(() => b.remove(), 300); }
  clearTimeout(_nudgeBannerTimer);
}

function resetNudgesForSession() {
  _nudgeDismissedThisSession = new Set();
  Object.keys(_nudgeFired).forEach(k => delete _nudgeFired[k]);
}

// ─── GARMIN CONNECT (stub — OAuth coming soon) ───
function connectGarmin(){
  document.getElementById('garmin-status').textContent='Garmin OAuth coming soon';
  toast('Garmin integration is in development', 2500);
}
const FOOD=['nothing','snack','half meal','full meal','feast'];
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const DT=['Beer','Wine','Spirits','Cocktails','Shots','Seltzers','Cider','Other'];
// Hangover scale: 0=None, 1=Mild, 2=Manageable, 3=Rough, 4=Bad, 5=Awful
const HANG_LABELS = ['None','Mild','Ok','Rough','Bad','Awful'];
function hangColor(v){
  if(v==null||v<0)return 'var(--text2)';
  if(v<=1)return 'var(--teal)';
  if(v<=2)return 'var(--blue)';
  if(v<=3)return 'var(--amber)';
  return 'var(--red)';
}


const BEER_TYPES=['Lager','IPA','Stout','Wheat','Sour','Pale Ale','Porter','Hard Seltzer'];
const BEER_SIZES=['Can (12oz)','Tallboy (16oz)','Pint (16oz)','Large Pint (20oz)','Liter (33oz)','Pitcher (60oz)','Bottle (12oz)'];
const SHOT_LIQUORS=['Tequila','Whiskey','Vodka','Rum','Gin','Bourbon','Brandy','Mezcal','Other'];
const SYMPTOMS=['Headache','Nausea','Fatigue','Anxiety','Dehydration','Light sensitivity','Sound sensitivity','Dizziness','Brain fog','Upset stomach','Sweating','Shakiness','Body aches','Dry mouth','Regret 😬'];

let sessions=[],user='',live=null,profile={},friends=[];
let rec={hangover:-1,symptomRanks:{},sleep:0,remedies:[],rsteps:0,effectiveness:5,notes:''};
let toastT,saveT,editIdx=-1;
const dc={};DT.forEach(t=>dc[t]=0);
// drinkLog: per-drink entries [ {id, type, abv, size_oz, subtype, time} ]
let drinkLog = [];
// dd[t] mirrors last drinkLog entry per type — used as BAC fallback for old sessions
const dd={};DT.forEach(t=>dd[t]={abv:'',size:'',type:''});
let bac=[],venues=[],setting='',taggedFriends=[],hr=[],peopleCount=1,drinkTimeline=[];

// Replace these with your actual project values from
// Cloud sync removed — localStorage only

// ── WHOOP OAUTH CONFIG ──
// Replace 'YOUR_WHOOP_CLIENT_ID' with your actual client ID from developer.whoop.com
// The backend secret lives ONLY in Netlify environment variables (WHOOP_CLIENT_SECRET).
const WHOOP_CLIENT_ID = 'YOUR_WHOOP_CLIENT_ID';
const WHOOP_REDIRECT = window.location.origin + '/';
const WHOOP_SCOPES = 'read:recovery read:sleep read:workout read:profile read:body_measurement';

// ════════════════════════════════════════════════════
// DB ABSTRACTION LAYER
// All reads/writes go through DB.* — today it uses
// localStorage, cloud sync happens in the background
// ════════════════════════════════════════════════════

// ── AUTH ──
let _authMode = 'signin';
function authTab(mode) {
  _authMode = mode;
  document.getElementById('at-signin').classList.toggle('active', mode === 'signin');
  document.getElementById('at-signup').classList.toggle('active', mode === 'signup');
  document.getElementById('auth-btn').textContent = mode === 'signin' ? 'Sign in' : 'Create account';
  document.getElementById('auth-name-wrap').style.display = mode === 'signup' ? 'block' : 'none';
  document.getElementById('auth-password').autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
  document.getElementById('auth-err').textContent = '';
}

async function doAuth() { const e=document.getElementById('auth-err');if(e)e.textContent='Cloud accounts not available — local mode only.'; }

function guestMode() {
  ls('sl_guest', true);
  hideAuthScreen();
  toast('Running in guest mode — data stays on this device', 2000);
}

function hideAuthScreen() { document.getElementById('auth-screen').classList.remove('show'); }
function toggleAuth() {
  // No cloud auth in this build — show info toast.
  toast('Running in local mode — data stays on this device', 2500);
}

function updateAccountUI() {
  const infoEl = document.getElementById('account-info');
  const btnEl = document.getElementById('auth-toggle-btn');
  if (!infoEl) return;
  infoEl.innerHTML = `<div style="font-size:13px;color:var(--text2);">
    📱 Running in local mode — all data is stored on this device.<br><br>
    Cloud sync &amp; Whoop OAuth coming soon. Data is yours, always.
  </div>`;
  if (btnEl) btnEl.style.display = 'none';
}

async function syncUp() { /* cloud sync not implemented — localStorage only */ }

async function syncDown() { /* cloud sync not implemented — localStorage only */ }

// ── WHOOP INTEGRATION ──
function connectWhoop() {
  if (WHOOP_CLIENT_ID === 'YOUR_WHOOP_CLIENT_ID') {
    // In production, set VITE_WHOOP_CLIENT_ID in your Netlify env vars.
    // Vite exposes it as import.meta.env.VITE_WHOOP_CLIENT_ID at build time.
    // For now, show a helpful message.
    alert('Whoop integration: set VITE_WHOOP_CLIENT_ID in your Netlify environment variables and redeploy.');
    return;
  }
  const state = Math.random().toString(36).slice(2);
  ls('whoop_state', state);
  const url = `https://api.prod.whoop.com/oauth/oauth2/auth?response_type=code&client_id=${WHOOP_CLIENT_ID}&redirect_uri=${encodeURIComponent(WHOOP_REDIRECT)}&scope=${encodeURIComponent(WHOOP_SCOPES)}&state=${state}`;
  window.location.href = url;
}

async function handleWhoopCallback() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const state = params.get('state');
  if (!code || state !== ls('whoop_state')) return;
  // Clean URL immediately
  window.history.replaceState({}, '', window.location.pathname);
  toast('Connecting Whoop…', 3000);
  try {
    // Server-side token exchange via Netlify Function (keeps client_secret off the browser)
    const res = await fetch('/.netlify/functions/whoop-token', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ code, grant_type: 'authorization_code' }),
    });
    const data = await res.json();
    if (!res.ok || !data.access_token) {
      throw new Error(data.error || 'Token exchange failed');
    }
    ls('whoop_token', data.access_token);
    if (data.refresh_token) ls('whoop_refresh_token', data.refresh_token);
    // Expire after (expires_in - 60s buffer) — stored as epoch ms
    if (data.expires_in) ls('whoop_token_expiry', Date.now() + (data.expires_in - 60) * 1000);
    toast('Whoop connected! ✓', 2500);
    const whoopData = await fetchWhoopData();
    updateWhoopUI(whoopData);
  } catch (err) {
    console.error('Whoop callback error:', err);
    updateWhoopUI({ connected: false, message: err.message || 'Connection failed — try again.' });
  }
}

async function fetchWhoopData() {
  const token = ls('whoop_token');
  if (!token) return null;
  try {
    // Recovery (most recent)
    const rec = await fetch('https://api.prod.whoop.com/developer/v1/recovery?limit=1', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => r.json());
    // Sleep (most recent)
    const sleep = await fetch('https://api.prod.whoop.com/developer/v1/activity/sleep?limit=1', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => r.json());
    const latest = (rec&&rec.records&&rec.records[0])||null;
    const latestSleep = (sleep&&sleep.records&&sleep.records[0])||null;
    return {
      recoveryScore: latest&&latest.score&&latest.score.recovery_score,
      hrv: latest&&latest.score&&latest.score.hrv_rmssd_milli ? Math.round(latest.score.hrv_rmssd_milli) : null,
      restingHR: latest&&latest.score&&latest.score.resting_heart_rate,
      sleepPerf: latestSleep&&latestSleep.score&&latestSleep.score.sleep_performance_percentage,
      strain: latest&&latest.score&&latest.score.strain,
    };
  } catch(e) {
    console.error('Whoop fetch error:', e);
    return null;
  }
}

function updateWhoopUI(data) {
  const statusEl = document.getElementById('whoop-status');
  const btnEl = document.getElementById('whoop-btn');
  const dataEl = document.getElementById('whoop-data');
  if (!statusEl) return;
  if (data&&data.connected===false) {
    statusEl.style.color = 'var(--red)';
    statusEl.textContent = data.message || 'Connection failed';
    return;
  }
  if (!data) {
    statusEl.style.color = 'var(--text2)'; statusEl.textContent = 'Not connected'; return;
  }
  statusEl.style.color = 'var(--teal)';
  statusEl.textContent = 'Connected ✓';
  btnEl.className = 'integration-btn disconnect';
  btnEl.textContent = 'Disconnect';
  btnEl.onclick = () => { ls('whoop_token', null); updateWhoopUI(null); };
  if (data.recoveryScore != null || data.hrv != null) {
    dataEl.style.display = 'grid';
    dataEl.innerHTML = [
      data.recoveryScore != null ? { v: data.recoveryScore + '%', l: 'Recovery' } : null,
      data.hrv != null ? { v: data.hrv + 'ms', l: 'HRV' } : null,
      data.restingHR != null ? { v: data.restingHR + 'bpm', l: 'Resting HR' } : null,
      data.sleepPerf != null ? { v: data.sleepPerf + '%', l: 'Sleep' } : null,
      data.strain != null ? { v: data.strain.toFixed(1), l: 'Strain' } : null,
    ].filter(Boolean).map(d => `<div class="integration-stat"><div class="integration-stat-val">${d.v}</div><div class="integration-stat-lbl">${d.l}</div></div>`).join('');
  }
}

// ── HEALTHKIT INTEGRATION ──
// On web: all methods are no-ops.
// On iOS (Capacitor): the native @capacitor-community/health plugin is accessed
// via window.CapacitorCustomPlatform or the global Capacitor bridge.
// See src/js/healthkit.js for the full implementation — loaded by capacitor-healthkit.js
// which is added to the Xcode project via ios-setup.sh.
const HealthKit = {
  async requestPermissions() {
    if (typeof window !== 'undefined' && window.Capacitor && window.Health) {
      try { return await window.Health.requestAuthorization({ read: ['steps','sleepAnalysis','restingHeartRate','heartRateVariabilitySDNN','oxygenSaturation','respiratoryRate'], write: [] }); }
      catch(e) { console.warn('[HealthKit] Permission error:', e); return false; }
    }
    return false;
  },
  async getStepsForDate(dateStr) {
    if (typeof window === 'undefined' || !window.Health) return null;
    try {
      const s = new Date(dateStr+'T00:00:00'), e = new Date(dateStr+'T23:59:59');
      const r = await window.Health.queryAggregated({ startDate:s.toISOString(), endDate:e.toISOString(), dataType:'steps', bucket:'day' });
      const total = (r||[]).reduce((sum,x)=>sum+(x.value||0),0);
      return total > 0 ? total : null;
    } catch(e) { return null; }
  },
  async getSleepForDate(dateStr) {
    if (typeof window === 'undefined' || !window.Health) return null;
    try {
      const end = new Date(dateStr+'T12:00:00'), start = new Date(end.getTime()-86400000);
      const r = await window.Health.query({ startDate:start.toISOString(), endDate:end.toISOString(), dataType:'sleepAnalysis' });
      if (!r||!r.length) return null;
      const ms = r.filter(x=>x.value==='ASLEEP'||x.value==='ASLEEP_CORE'||x.value==='ASLEEP_DEEP')
                  .reduce((s,x)=>s+Math.max(0,new Date(x.endDate)-new Date(x.startDate)),0);
      const dur = Math.round(ms/60000);
      return dur>30 ? { duration_min:dur, quality_score:Math.min(100,Math.round(dur/450*100)) } : null;
    } catch(e) { return null; }
  },
  async getRestingHRForDate(dateStr) {
    if (typeof window === 'undefined' || !window.Health) return null;
    try {
      const s = new Date(dateStr+'T00:00:00'), e = new Date(dateStr+'T23:59:59');
      const r = await window.Health.query({ startDate:s.toISOString(), endDate:e.toISOString(), dataType:'restingHeartRate' });
      if (!r||!r.length) return null;
      const vals = r.map(x=>x.value).filter(v=>v>0);
      return vals.length ? Math.round(vals.reduce((a,b)=>a+b)/vals.length) : null;
    } catch(e) { return null; }
  },
  async getHRVForDate(dateStr) {
    if (typeof window === 'undefined' || !window.Health) return null;
    try {
      const s = new Date(dateStr+'T00:00:00'), e = new Date(dateStr+'T23:59:59');
      const r = await window.Health.query({ startDate:s.toISOString(), endDate:e.toISOString(), dataType:'heartRateVariabilitySDNN' });
      if (!r||!r.length) return null;
      const vals = r.map(x=>x.value*1000).filter(v=>v>0);
      return vals.length ? Math.round(vals.reduce((a,b)=>a+b)/vals.length) : null;
    } catch(e) { return null; }
  },
  async getBloodOxygenForDate(dateStr) { return null; },
  async getRespiratoryRateForDate(dateStr) { return null; },
  async prefillRecovery(sessionDate) {
    const permitted = await this.requestPermissions();
    if (!permitted) return {};
    const next = new Date(sessionDate+'T12:00:00');
    next.setDate(next.getDate()+1);
    const d = next.toISOString().split('T')[0];
    const [hr,hrv,steps,sleep] = await Promise.all([this.getRestingHRForDate(d),this.getHRVForDate(d),this.getStepsForDate(d),this.getSleepForDate(d)]);
    if(hr){const el=document.getElementById('v-rec-hr');if(el){el.value=hr;rec.recHR=hr;}}
    if(steps){const el=document.getElementById('v-rsteps');if(el){el.textContent=steps.toLocaleString();rec.rsteps=steps;}}
    if(sleep&&sleep.quality_score){selSleep(Math.max(1,Math.round(sleep.quality_score/20)));}
    const filled=[hr&&'HR',steps&&'steps',sleep&&'sleep'].filter(Boolean);
    if(filled.length) toast('📱 HealthKit: filled '+filled.join(', '),2500);
    return {hr,hrv,steps,sleep};
  }
};

// LOCAL STORAGE LAYER (existing, unchanged)
function ls(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v));}catch(e){return null;}}
// ─── 21+ DISCLAIMER ───
function showAgeDisclaimer(){
  const ov=document.createElement('div');
  ov.id='age-ov';
  ov.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.93);display:flex;align-items:center;justify-content:center;padding:24px;';
  ov.innerHTML=`<div style="max-width:380px;width:100%;background:var(--bg1);border:1.5px solid var(--border);border-radius:20px;padding:32px 24px;text-align:center;">
    <div style="font-size:44px;margin-bottom:14px;">🍺</div>
    <div style="font-size:21px;font-weight:800;color:var(--text0);margin-bottom:8px;">Drink Smart</div>
    <div style="font-size:12px;font-weight:700;color:var(--amber);text-transform:uppercase;letter-spacing:.08em;margin-bottom:18px;">Must be 21+ to use this app</div>
    <div style="font-size:13px;color:var(--text2);line-height:1.65;margin-bottom:22px;text-align:left;">
      For adults of legal drinking age only. Drink Smart tracks consumption for personal analytics and awareness — it does not encourage drinking.<br><br>
      <strong style="color:var(--amber);">BAC estimates are educational only</strong> — not a certified breathalyzer. Individual results vary based on metabolism, medications, and health. <strong style="color:var(--red);">Never drive after drinking.</strong><br><br>
      <span style="font-size:11px;color:var(--text3);">By entering you confirm you are of legal drinking age in your jurisdiction.</span>
    </div>
    <div style="display:flex;gap:10px;flex-direction:column;">
      <button onclick="confirmAge(true)" style="width:100%;padding:14px;border-radius:var(--radius-pill);border:none;background:var(--teal);color:#fff;font-size:15px;font-weight:700;cursor:pointer;font-family:var(--font);">I am 21 or older — Enter</button>
      <button onclick="confirmAge(false)" style="width:100%;padding:12px;border-radius:var(--radius-pill);border:1px solid var(--border);background:transparent;color:var(--text2);font-size:13px;cursor:pointer;font-family:var(--font);">I am under 21 — Exit</button>
    </div>
  </div>`;
  document.body.appendChild(ov);
}
function confirmAge(ok){
  if(ok){ls('sl_age_ok',true);const e=document.getElementById('age-ov');if(e)e.remove();}
  else{window.location.href='https://www.google.com';}
}
function toast(m,d=1800){const el=document.getElementById('toast');el.textContent=m||'saved';el.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('show'),d);}


// ─── QUICK LOG (FAB shortcuts during live session) ────────────────
function quickDrink(){
  // Add 1 of the most recent drink type, or Beer as default
  const lastType = drinkLog.length ? drinkLog[drinkLog.length-1].type : 'Beer';
  adjDrink(lastType, 1);
  toast('+1 ' + lastType + ' 🍹', 1200);
}
function quickWater(){
  adjLive('water', 1);
  toast('+1 water 💧', 1000);
}

// ─── DATA EXPORT / CLEAR ─────────────────────────────────────────
function exportData(){
  const data = {
    sessions, profile, friends, user,
    exported: new Date().toISOString(),
    version: '1.0'
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'drink-smart-export-' + new Date().toISOString().split('T')[0] + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Data exported ✓');
}
function clearData(){
  if(!confirm('Delete ALL data? This cannot be undone.')) return;
  if(!confirm('Are you sure? All sessions, profile, and history will be erased.')) return;
  ['sl_s','sl_l','sl_r','sl_u','sl_p','sl_f','sl_nav','sl_linked',
   'ds_theme','ds_nudges','ds_avatar','whoop_token','whoop_refresh_token',
   'whoop_token_expiry','whoop_state'].forEach(k => localStorage.removeItem(k));
  location.reload();
}

// ─── SESSION GOAL / INTENTION MODAL ──────────────────────────────
function openGoalModal(){
  const m = document.getElementById('goal-modal');
  if(m) m.classList.add('open');
}
function closeGoalModal(){
  const m = document.getElementById('goal-modal');
  if(m) m.classList.remove('open');
}
function saveGoal(){
  const inp = document.getElementById('goal-input');
  const sel = document.getElementById('goal-drinks');
  if(inp && inp.value.trim()){
    ls('sl_intent', {
      goal: inp.value.trim(),
      maxDrinks: sel ? parseInt(sel.value)||0 : 0,
      set: new Date().toISOString()
    });
    toast('Goal set ✓');
  }
  closeGoalModal();
  confirmNew();
}

function load(){
  // 21+ Age disclaimer — shown once per device
  if (!ls('sl_age_ok')) { showAgeDisclaimer(); }

  // Handle Whoop OAuth callback
  if (window.location.search.includes('code=')) { handleWhoopCallback(); }
  // Apply saved session section order
  applySessionOrder();
  // Apply saved drink type order
  var _savedOrder=loadDTOrder();if(_savedOrder){while(DT.length)DT.pop();_savedOrder.forEach(function(t){DT.push(t);});}
  sessions=ls('sl_s')||[];user=ls('sl_u')||'';live=ls('sl_l')||null;
  rec=ls('sl_r')||{hangover:-1,symptomRanks:{},sleep:0,remedies:[],rsteps:0,effectiveness:5,notes:'',recHR:null};
  profile=ls('sl_p')||{};friends=ls('sl_f')||[];
  buildDrinkRows();buildSymptoms();
  if(user){setUserUI(user);}
  loadProfile();
  loadAvatar();
  loadBanner();
  updateProfileDisplay();
  // ── SESSION STATE ON LOAD ──────────────────────────────────────
  // Always start on session tab showing start-screen.
  // If there's a live session, check if it's stale (no edit in 12hrs).
  // Stale = treat as closed and ready for recovery.
  // Fresh = show "Continue Session" button.
  if(live) {
    var nowMs = Date.now();
    var lastEdit = live.lastEdit || live._ts || 0;
    var twelveHrs = 12 * 60 * 60 * 1000;
    var isStale = lastEdit > 0 && (nowMs - lastEdit) > twelveHrs;
    if(isStale) {
      // Auto-close: treat as a closed session awaiting recovery
      live.closed = true;
      live.duration = live.start && live.end ? calcDur(live.start, live.end) : null;
      sessions.unshift(live);
      ls('sl_s', sessions);
      ls('sl_l', null);
      live = null;
      // Show recovery prompt
      document.getElementById('start-screen').style.display='flex';
      document.getElementById('live-form').style.display='none';
      setTimeout(function(){ toast('Your session from earlier was saved. Log your recovery!', 3000); }, 800);
    } else {
      // Fresh session: show start screen with Continue button
      document.getElementById('start-screen').style.display='flex';
      document.getElementById('live-form').style.display='none';
      var contBtn = document.getElementById('continue-session-btn');
      if(contBtn) {
        contBtn.style.display = 'block';
        var sessionLabel = live.date ? ' · ' + live.date : '';
        var drinkCount = DT.reduce(function(a,t){return a+(live.dc&&live.dc[t]||0);},0);
        contBtn.textContent = '▶ Continue Session' + sessionLabel + (drinkCount?' ('+drinkCount+' drinks)':'');
      }
    }
  } else {
    document.getElementById('start-screen').style.display='flex';
    document.getElementById('live-form').style.display='none';
    var contBtn2 = document.getElementById('continue-session-btn');
    if(contBtn2) contBtn2.style.display='none';
  }
  restoreRecUI();refresh();refreshFriendsTab();
  navStyle=ls('sl_nav')||'fab';
  applyNavStyle(navStyle); // adds body.nav-fab or body.nav-bar
  applyTheme(ls('ds_theme')||'auto');
  setTheme(ls('ds_theme')||'auto');
  renderNudgeSettings();
  _historySort = ls('ds_history_sort') || 'date-desc';
  updateNavFabActive('session');
  // Safety net: save live session immediately before page unload
  window.addEventListener('beforeunload', function() {
    if (live) { persistLive(); }
  });
}

function setUserUI(n){
  var uname = document.getElementById('uname');
  if(uname) uname.textContent = profile.username ? '@'+profile.username : n;
  var ua = document.getElementById('user-avatar');
  if(ua && n) ua.textContent=n[0].toUpperCase();
  var pa = document.getElementById('prof-avatar');
  if(pa && n) pa.textContent=n[0].toUpperCase();
  var pn = document.getElementById('prof-name');
  if(pn) pn.textContent=n;
  updateProfileDisplay();
  const nameInput = document.getElementById('prof-name-input');
  if(nameInput) nameInput.value = n;
}

function saveName(){
  const inp = document.getElementById('prof-name-input');
  if(!inp) return;
  const n = inp.value.trim();
  if(!n){ toast('Enter a name first'); inp.focus(); return; }
  user = n;
  ls('sl_u', user);
  setUserUI(user);
  toast('Name saved ✓');
}

function loadProfile(){
  ['age','sex','height','weight','phone','notes'].forEach(f=>{
    const el=document.getElementById('prof-'+f);
    if(el&&profile[f]!=null&&profile[f]!==undefined) el.value=profile[f];
  });
  // Populate name input
  const nameInput = document.getElementById('prof-name-input');
  if(nameInput && user) nameInput.value = user;
}

function validateProfile(field, el){
  const v = parseFloat(el.value);
  if(field==='age' && (v<13||v>120)) { el.value=''; toast('Enter age 13-120'); return; }
  if(field==='weight' && (v<50||v>600)) { el.value=''; toast('Enter weight in lbs'); return; }
  saveProfile();
}
function saveProfile(){
  // Preserve social fields — only overwrite form-driven fields
  var social = { username: profile.username, bio: profile.bio, bannerIdx: profile.bannerIdx };
  profile = Object.assign({}, social);
  ['age','sex','height','weight','phone','notes'].forEach(function(f){
    var el = document.getElementById('prof-'+f); if(el) profile[f] = el.value;
  });
  if(live) updateBACTicker();
  ls('sl_p', profile);
}

function startSession(){
  document.getElementById('start-screen').style.display='none';
  document.getElementById('live-form').style.display='block';
  document.getElementById('live-pip').style.display='block';
  if(!live){ initFresh(); } // always fresh when starting new
  else { restoreLive(); }   // resuming existing session — restore state
  // Re-select active chip now that live-form is visible, so +/- buttons are active
  selectChip(_activeChip || DT[0]);
  persistLive();             // ensure live object exists before BAC ticker runs
  resetNudgesForSession();
  startBACTicker();
  showFAB(true);
}

function initFresh(){
  const now=new Date();
  document.getElementById('log-date').value=now.toISOString().split('T')[0];
  const hh=String(now.getHours()).padStart(2,'0'),mm=String(now.getMinutes()).padStart(2,'0');
  document.getElementById('log-start').value=hh+':'+mm;
  document.getElementById('log-end').value='';
  drinkLog=[];DT.forEach(t=>{dc[t]=0;dd[t]={abv:'',size:'',type:''};const dv=document.getElementById('dv-'+t);if(dv)dv.textContent='0';const dr=document.getElementById('dr-'+t);if(dr)dr.classList.remove('has');const det=document.getElementById('dd-'+t);if(det)det.textContent='';});
  document.getElementById('total-drinks-display').textContent='0';
  document.getElementById('v-bars').textContent='1'; // default 1 venue
  document.getElementById('v-water').textContent='0';
  document.getElementById('v-steps').value=0;
  ['food-before','food-during','food-after'].forEach(id=>document.getElementById(id).value=0);
  updFood('food-before','fb-lbl');updFood('food-during','fd-lbl');updFood('food-after','fa-lbl');
  ['cal-before','cal-during','cal-after'].forEach(id=>document.getElementById(id).value='');
  bac=[];renderBAC();hr=[];renderHR();venues=[];setting='';taggedFriends=[];peopleCount=1;drinkTimeline=[];
  _activeChip = null;
  // Clear drink detail summaries below each type row
  DT.forEach(function(t){
    var s=document.getElementById('dd-summary-'+t);if(s)s.innerHTML='';
    var b=document.getElementById('detail-btn-'+t);if(b)b.textContent='+ Add details';
  });
  const pel=document.getElementById('v-people');if(pel)pel.value=1;
  document.querySelectorAll('.venue-btn').forEach(b=>b.classList.remove('sel'));
  document.querySelectorAll('.io-btn').forEach(b=>b.classList.remove('sel'));
  document.getElementById('venue-other').value='';
  document.getElementById('other-wrap').classList.remove('show');
  buildFriendTagGrid();
  updateBanner();
}

function restoreLive(){
  const s=live;
  document.getElementById('log-date').value=s.date||'';
  document.getElementById('log-start').value=s.start||'';
  document.getElementById('log-end').value=s.end||'';
  drinkLog=s.drinkLog||[];DT.forEach(t=>{dc[t]=s.dc[t]||0;if(s.dd&&s.dd[t])dd[t]=s.dd[t];const dv=document.getElementById('dv-'+t);if(dv)dv.textContent=dc[t];const dr=document.getElementById('dr-'+t);if(dr)dr.classList.toggle('has',dc[t]>0);updDrinkDetail(t);});
  document.getElementById('total-drinks-display').textContent=totDrinks();
  document.getElementById('v-bars').textContent=s.bars||0;
  document.getElementById('v-water').textContent=s.water||0;
  document.getElementById('v-steps').value=s.steps||0;
  ['before','during','after'].forEach(p=>{document.getElementById('food-'+p).value=s['f'+p]||0;updFood('food-'+p,p[0]+p[1]+'-lbl');document.getElementById('cal-'+p).value=s['c'+p]||'';});
  bac=s.bac||[];renderBAC();
  drinkTimeline=s.drinkTimeline||[];
  hr=s.hr||[];renderHR();
  venues=s.venues||[];setting=s.setting||'';
  taggedFriends=s.taggedFriends||[];
  peopleCount=s.peopleCount||1;
  const pel=document.getElementById('v-people');if(pel)pel.value=peopleCount;
  document.querySelectorAll('.venue-btn').forEach(b=>b.classList.toggle('sel',venues.includes(b.dataset.v)));
  document.querySelectorAll('.io-btn').forEach(b=>b.classList.toggle('sel',b.dataset.io===setting));
  document.getElementById('other-wrap').classList.toggle('show',venues.includes('Other'));
  if(s.venueOther)document.getElementById('venue-other').value=s.venueOther;
  buildFriendTagGrid();
  document.getElementById('live-pip').style.display='block';
  updateBanner();
  // Refresh chip UI after restore
  DT.forEach(function(t){
    var chipEl=document.getElementById('dr-'+t);
    if(chipEl){chipEl.classList.toggle('has',(dc[t]||0)>0);var cv=document.getElementById('dv-'+t);if(cv)cv.textContent=dc[t]||0;}
  });
  if(_activeChip) selectChip(_activeChip, true); else if(DT[0]) selectChip(DT[0], true);
}


// ─── RESET / SYNC RECOVERY FORM FROM rec OBJECT ─────────────────
// Called whenever the recovery tab is opened to ensure DOM matches state
function resetRecoveryForm() {
  // Hangover buttons
  document.querySelectorAll('.h-btn').forEach(function(b){
    b.classList.toggle('on', parseInt(b.dataset.v) === rec.hangover);
  });
  var recDetail = document.getElementById('recovery-detail');
  if (recDetail) recDetail.style.display = (rec.hangover > 0) ? 'block' : 'none';

  // Sleep buttons
  document.querySelectorAll('.sleep-btn').forEach(function(b){
    b.classList.toggle('on', parseInt(b.dataset.s) === rec.sleep);
  });

  // Symptom buttons
  document.querySelectorAll('.symptom-btn').forEach(function(b){
    b.classList.remove('on');
    const rk = b.querySelector('.symptom-rank');
    if (rk) rk.textContent = '';
  });
  if (rec.symptomRanks) {
    Object.entries(rec.symptomRanks).forEach(function(pair){
      const btn = document.querySelector('.symptom-btn[data-s="' + pair[0] + '"]');
      if (btn) {
        btn.classList.add('sel');
        const rk = btn.querySelector('.symptom-rank');
        if (rk) rk.textContent = '#' + pair[1];
      }
    });
  }

  // Remedy pills
  document.querySelectorAll('.remedy-pill').forEach(function(b){
    b.classList.toggle('sel', (rec.remedies || []).indexOf(b.dataset.r) >= 0);
  });

  // Input fields
  var notesEl = document.getElementById('rec-notes');
  if (notesEl) notesEl.value = rec.notes || '';

  var effEl = document.getElementById('eff-sl');
  if (effEl) { effEl.value = rec.effectiveness || 5; if (typeof updEffLbl === 'function') updEffLbl(effEl.value); }

  var rstEl = document.getElementById('v-rsteps');
  if (rstEl) rstEl.textContent = (rec.rsteps || 0).toLocaleString();

  var hrEl = document.getElementById('v-rec-hr');
  if (hrEl) hrEl.value = rec.recHR || '';

  document.querySelectorAll('.fun-btn').forEach(function(b){b.classList.remove('on');});
  var funLbl=document.getElementById('fun-lbl');if(funLbl)funLbl.textContent='—';
  var wakeEl = document.getElementById('hang-wake');
  if (wakeEl) wakeEl.value = '';  // hangover duration always clears for new entry

  var endEl = document.getElementById('hang-end');
  if (endEl) endEl.value = '';

  updateLinked();
}

function restoreRecUI(){
  if(rec.hangover>=0){document.querySelectorAll('.h-btn').forEach(b=>b.classList.toggle('on',parseInt(b.dataset.v)===rec.hangover));if(rec.hangover>0)document.getElementById('recovery-detail').style.display='block';}
  if(rec.symptomRanks){Object.entries(rec.symptomRanks).forEach(([s,r])=>{const b=document.querySelector('.symptom-btn[data-s="'+s+'"]');if(b){b.classList.add('sel');const rk=b.querySelector('.symptom-rank');if(rk)rk.textContent='#'+r;}});}
  if(rec.sleep){document.querySelectorAll('.sleep-btn').forEach(b=>b.classList.toggle('on',parseInt(b.dataset.s)===rec.sleep));}
  document.querySelectorAll('[data-r]').forEach(b=>b.classList.toggle('sel',(rec.remedies||[]).includes(b.dataset.r)));
  document.getElementById('v-rsteps').textContent=(rec.rsteps||0).toLocaleString();
  if(rec.recHR){const el=document.getElementById('v-rec-hr');if(el)el.value=rec.recHR;}
  document.getElementById('eff-sl').value=rec.effectiveness||5;
  updEffLbl(rec.effectiveness||5);
  if(rec.notes)document.getElementById('rec-notes').value=rec.notes;
  updateLinked();
}


// Drink type icons for chips
var DRINK_ICONS = {
  Beer:'🍺', Wine:'🍷', Spirits:'🥃', Cocktails:'🍹',
  Shots:'🥂', Seltzers:'🫧', Cider:'🍎', Other:'🥤'
};

// Currently selected chip
var _activeChip = null;

function buildDrinkRows(){
  // Build chip row
  var chipsEl = document.getElementById('drink-chips');
  if(!chipsEl) return;
  chipsEl.innerHTML = DT.map(function(t){
    return '<div class="drink-chip" id="dr-'+t+'" onclick="selectChip(\'' + t + '\')">' +
      '<div class="drink-chip-icon">' + (DRINK_ICONS[t]||'🍶') + '</div>' +
      '<div class="drink-chip-name">' + t + '</div>' +
      '<div class="drink-chip-count" id="dv-'+t+'">0</div>' +
    '</div>';
  }).join('');

  // Select first chip by default
  if(!_activeChip) selectChip(DT[0], true);
}

function selectChip(t, silent){
  _activeChip = t;
  // Update chip highlight
  DT.forEach(function(type){
    var el = document.getElementById('dr-'+type);
    if(el) el.classList.toggle('active', type===t);
  });
  // Update control panel
  var ctrl = document.getElementById('drink-control');
  if(ctrl) ctrl.style.display = 'block';
  var nameEl  = document.getElementById('dc-name');
  var detEl   = document.getElementById('dc-detail');
  var countEl = document.getElementById('dc-count');
  var editBtn = document.getElementById('dc-edit-btn');
  if(nameEl)  nameEl.textContent  = (DRINK_ICONS[t]||'') + ' ' + t;
  if(countEl) countEl.textContent = dc[t] || 0;
  if(editBtn) editBtn.onclick = function(){ openDrinkModal(t); };
  // +/- buttons use _activeChip via inline onclick — no closure wiring needed
  // Show detail line
  updateChipDetail(t);
  // Show per-drink entries
  renderChipEntries(t);
}

function updateChipDetail(t){
  var detEl = document.getElementById('dc-detail');
  if(!detEl) return;
  var entries = drinkLog.filter(function(e){return e.type===t;});
  if(!entries.length){
    detEl.textContent = 'tap + to log · ✏️ Details to set ABV & size';
    return;
  }
  var last = entries[entries.length-1];
  var parts = [];
  if(last.subtype) parts.push(last.subtype);
  if(last.abv)     parts.push(last.abv + '% ABV');
  if(last.size_oz) parts.push(last.size_oz + 'oz');
  detEl.textContent = parts.length ? parts.join(' · ') : 'tap ✏️ Details to add info';
}

function renderChipEntries(t){
  var el = document.getElementById('dc-entries');
  if(!el) return;
  var _rs = saveScroll();
  var entries = drinkLog.filter(function(e){return e.type===t;});
  if(!entries.length){ el.style.display='none'; el.innerHTML=''; _rs(); return; }
  el.style.display = 'block';
  el.innerHTML = entries.map(function(e, i){
    var label = (e.subtype||t) + ' · ' + e.abv + '% · ' + e.size_oz + 'oz' + (e.usedDefaults?' (avg)':'');
    return '<div style="display:flex;align-items:center;justify-content:space-between;padding:4px 0;font-size:12px;color:var(--text2);">' +
      '<span>#'+(i+1)+' ' + label + '</span>' +
      '<div style="display:flex;gap:6px;">' +
        '<button onclick="editDrinkEntry(\'' + e.id + '\')" style="font-size:11px;padding:2px 8px;border-radius:4px;border:1px solid var(--border);background:var(--bg3);color:var(--text2);cursor:pointer;font-family:var(--font);">edit</button>' +
        '<button onclick="removeDrinkEntry(\'' + e.id + '\')" style="font-size:11px;padding:2px 6px;border-radius:4px;border:none;background:transparent;color:var(--red);cursor:pointer;font-family:var(--font);">✕</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function renderDrinkSummary(t){
  // Update chip count badge
  var chipCount = document.getElementById('dv-'+t);
  if(chipCount) chipCount.textContent = dc[t] || 0;
  // Always update dc-count if this type is the active chip
  if(_activeChip === t){
    var countEl = document.getElementById('dc-count');
    if(countEl) countEl.textContent = dc[t] || 0;
    updateChipDetail(t);
    renderChipEntries(t);
  }
  // Mark chip as has (has drinks)
  var chipEl = document.getElementById('dr-'+t);
  if(chipEl) chipEl.classList.toggle('has', (dc[t]||0) > 0);
  const el = document.getElementById('dd-summary-'+t);
  if(!el) return;
  const entries = drinkLog.filter(e=>e.type===t);
  if(!entries.length){ el.innerHTML=''; return; }

  // Update the "+ Add details" button label once drinks are logged
  const btn = document.getElementById('detail-btn-'+t);
  if(btn){
    const allDefault = entries.every(e=>e.usedDefaults);
    btn.textContent = allDefault ? '+ Add details' : '✏️ Edit details';
  }

  el.innerHTML = '<div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;">' +
    entries.map((e,i) => {
      const isDefault = e.usedDefaults;
      const label = (e.subtype ? e.subtype : t) + ' · ' + e.abv + '% ABV · ' + e.size_oz + 'oz';
      return '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
        '<span style="font-size:11px;color:var(--text2);">#'+(i+1)+'</span>' +
        '<span class="drink-tag">' + (e.subtype||t) + '</span>' +
        '<span class="drink-tag" style="color:var(--amber);">' + e.abv + '% · ' + e.size_oz + 'oz</span>' +
        (isDefault ? '<span style="font-size:10px;color:var(--text3);">avg</span>' : '') +
        '<button onclick="editDrinkEntry(\'' + e.id + '\')" style="font-size:10px;padding:1px 7px;border-radius:4px;border:1px solid var(--border);background:var(--bg3);color:var(--text2);cursor:pointer;font-family:var(--font);">edit</button>' +
        '<button onclick="removeDrinkEntry(\'' + e.id + '\')" style="font-size:10px;padding:1px 6px;border-radius:4px;border:none;background:transparent;color:var(--red);cursor:pointer;font-family:var(--font);">✕</button>' +
      '</div>';
    }).join('') +
  '</div>';
}


// Auto-fill ABV when user selects a drink style
function autoFillABV(type, subtype) {
  var abvEl = document.getElementById('ddm-abv');
  if (!abvEl) return;
  // Only auto-fill if the field is empty or still at the type default
  // (don't overwrite something the user typed themselves)
  var currentVal = parseFloat(abvEl.value);
  var typeDefault = (DRINK_DEFAULTS[type]||{abv:5}).abv;
  var isDefault = !abvEl.value || Math.abs(currentVal - typeDefault) < 0.1;
  if (subtype && SUBTYPE_ABV[subtype]) {
    abvEl.value = SUBTYPE_ABV[subtype];
    // Update the hint to show what was auto-filled
    var hint = document.getElementById('ddm-abv-hint');
    if (hint) hint.textContent = 'Auto-filled for ' + subtype;
  } else if (isDefault) {
    abvEl.value = typeDefault;
  }
}

function openDrinkModal(type, editId){
  // If editing a specific entry use it; otherwise pre-fill from the last logged entry of this type
  const existing = editId
    ? drinkLog.find(e=>e.id===editId)
    : drinkLog.filter(e=>e.type===type).pop() || null;
  const modal = document.getElementById('drink-detail-modal');
  const def = DRINK_DEFAULTS[type];

  document.getElementById('ddm-title').textContent = editId ? 'Edit ' + type : 'Details for ' + type;
  document.getElementById('ddm-type').value = type;
  document.getElementById('ddm-edit-id').value = editId||'';

  // Subtype / style
  const subtypeRow = document.getElementById('ddm-subtype-row');
  const subtypeSel = document.getElementById('ddm-subtype');
  const subtypeOpts = {
    Beer:         ['Lager','Light Lager','Pale Ale','IPA','Double / Imperial IPA','Wheat','Hefeweizen','Stout','Imperial Stout','Porter','Sour','Belgian','Amber / Red Ale'],
    Wine:         ['Red','White','Rosé','Sparkling / Champagne','Prosecco','Dessert','Fortified (Port)'],
    Spirits:      SHOT_LIQUORS,
    Cocktails:    ['Classic (Old Fashioned, Negroni)','Long (Mojito, G&T)','Sour (Margarita, Whiskey Sour)','Martini','Shot-based','Frozen','Low-ABV / Spritz'],
    Shots:        SHOT_LIQUORS,
    Seltzers:     ['White Claw','Truly','Bud Light Seltzer','High Noon','Vizzy','Other Brand'],
    Cider:        ['Dry','Sweet','Semi-sweet','Traditional / Hard'],
    Other:        [],
  };
  const opts = subtypeOpts[type]||[];
  if(opts.length){
    subtypeSel.innerHTML='<option value="">Select style…</option>'+opts.map(o=>`<option value="${o}">${o}</option>`).join('');
    subtypeSel.value = (existing&&existing.subtype)||'';
    subtypeSel.onchange = function(){ autoFillABV(type, this.value); };
    subtypeRow.style.display='';
  } else {
    subtypeRow.style.display='none';
  }

  // Custom name (Other type)
  const nameRow = document.getElementById('ddm-name-row');
  const nameEl  = document.getElementById('ddm-name');
  if(type==='Other'){
    nameEl.value = (existing&&existing.subtype)||'';
    nameRow.style.display='';
    subtypeRow.style.display='none';
  } else {
    nameRow.style.display='none';
  }

  // Size options
  const sizeRow = document.getElementById('ddm-size-row');
  const sizeSel = document.getElementById('ddm-size');
  const sizeOpts = {
    Beer:         [['Standard (12oz)','12'],['Tallboy (16oz)','16'],['Pint (16oz)','16'],['Large Pint (20oz)','20'],['Liter (33oz)','33'],['Pitcher (60oz)','60']],
    Wine:     [['Standard (5oz)','5'],['Large (8oz)','8'],['Bottle (750ml)','25.4']],
    Spirits:  [['Single (1.5oz)','1.5'],['Double (3oz)','3']],
    Shots:    [['Single (1.5oz)','1.5'],['Double (3oz)','3']],
    Cocktails:[['Standard (4oz)','4'],['Large (8oz)','8']],
    Seltzers: [['Can (12oz)','12'],['Tallboy (16oz)','16']],
    Cider:    [['Can (12oz)','12'],['Pint (16oz)','16']],
    Other:    null,
  };
  const szOpts = sizeOpts[type];
  if(szOpts){
    sizeSel.innerHTML='<option value="">Default</option>'+szOpts.map(([l,v])=>`<option value="${v}">${l}</option>`).join('');
    sizeSel.value = (existing&&existing.size_oz)||'';
    document.getElementById('ddm-size-oz-row').style.display='none';
    sizeRow.style.display='';
  } else {
    // Other: manual oz input
    sizeRow.style.display='none';
    const sizeOzRow = document.getElementById('ddm-size-oz-row');
    document.getElementById('ddm-size-oz').value = (existing&&existing.size_oz)||'';
    sizeOzRow.style.display='';
  }

  // ABV
  const abvEl = document.getElementById('ddm-abv');
  abvEl.value = (existing&&existing.abv)||'';
  abvEl.placeholder = 'Default ' + def.abv + '%';

  // ABV hint
  const hints = {
    Beer:'light 3-4 · std 5 · IPA 6-8 · high 9+',
    Wine:'sparkling 11 · table 12-14 · port 18-20',
    Spirits:'standard 40 · whiskey 40-50 · overproof 60+',
    Cocktails:'spritz 8-10 · long 11-14 · classic 20-25',
    Shots:'standard 40% · overproof 50-60+',
    Seltzers:'standard 5%',
    Cider:'dry 4-5 · sweet 5-7',
    Other:'enter actual ABV for accuracy',
  };
  document.getElementById('ddm-abv-hint').textContent = hints[type]||'';
  // Force numeric keyboard on iOS — type=number alone isn't reliable in modals
  const abvInp = document.getElementById('ddm-abv');
  if(abvInp){
    abvInp.setAttribute('inputmode','decimal');
    abvInp.setAttribute('pattern','[0-9]*\.?[0-9]*');
    // Pre-fill ABV from subtype lookup, then existing entry, then type default
    var initSub = (existing&&existing.subtype)||'';
    var initABV = (existing&&existing.abv) ? existing.abv
      : (initSub && SUBTYPE_ABV[initSub]) ? SUBTYPE_ABV[initSub]
      : (DRINK_DEFAULTS[type]||{abv:5}).abv;
    abvInp.value = initABV;
  }

  modal.classList.add('open');
}

function saveDrinkEntry(){
  const type    = document.getElementById('ddm-type').value;
  const editId  = document.getElementById('ddm-edit-id').value;
  const abvRaw  = document.getElementById('ddm-abv').value;
  const abv     = abvRaw ? parseFloat(abvRaw) : null;
  const nameEl  = document.getElementById('ddm-name');
  const subSel  = document.getElementById('ddm-subtype');
  const subtype = type==='Other' ? (nameEl.value||'') : (subSel.value||'');
  const sizeEl  = document.getElementById('ddm-size');
  const sizeOzEl= document.getElementById('ddm-size-oz');
  const size_oz = sizeEl.style.display!=='none' ? (sizeEl.value ? parseFloat(sizeEl.value) : null)
                                                 : (sizeOzEl.value ? parseFloat(sizeOzEl.value) : null);
  const def = DRINK_DEFAULTS[type];
  const entry = {
    id:      editId || (Date.now()+Math.random()).toString(36),
    type,
    subtype,
    abv:     abv != null ? abv : def.abv,
    usedDefaults: false,
    size_oz: size_oz || def.oz,
    time:    editId ? ((drinkLog.find(function(e){return e.id===editId;})||{time:Date.now()}).time) : Date.now(),
  };
  if(editId){
    const idx = drinkLog.findIndex(e=>e.id===editId);
    if(idx>=0) drinkLog[idx]=entry;
  } else {
    drinkLog.push(entry);
    dc[type] = (dc[type]||0)+1;
    drinkTimeline.push({type, time:entry.time});
    document.getElementById('dv-'+type).textContent=dc[type];
    document.getElementById('dr-'+type).classList.add('has');
    document.getElementById('total-drinks-display').textContent=totDrinks();
  }
  // Sync dd[type] with last entry of this type for backward compat
  const last = drinkLog.filter(e=>e.type===type).pop();
  if(last) dd[type]={abv:last.abv, size:last.size_oz+'oz', type:last.subtype};
  closeDrinkModal();
  renderDrinkSummary(type);
  debounce();
  updateBACTicker();
}

function editDrinkEntry(id){
  const e = drinkLog.find(x=>x.id===id);
  if(!e) return;
  openDrinkModal(e.type, id);
}

function removeDrinkEntry(id){
  const e = drinkLog.find(x=>x.id===id);
  if(!e) return;
  drinkLog = drinkLog.filter(x=>x.id!==id);
  dc[e.type] = Math.max(0,(dc[e.type]||1)-1);
  // Remove from timeline
  const ti = drinkTimeline.findIndex(x=>x.type===e.type);
  if(ti>=0) drinkTimeline.splice(ti,1);
  document.getElementById('dv-'+e.type).textContent=dc[e.type];
  document.getElementById('dr-'+e.type).classList.toggle('has',dc[e.type]>0);
  document.getElementById('total-drinks-display').textContent=totDrinks();
  // Sync dd[type]
  const last = drinkLog.filter(x=>x.type===e.type).pop();
  dd[e.type] = last ? {abv:last.abv,size:last.size_oz+'oz',type:last.subtype} : {abv:'',size:'',type:''};
  renderDrinkSummary(e.type);
  debounce();
  updateBACTicker();
}

function closeDrinkModal(){
  document.getElementById('drink-detail-modal').classList.remove('open');
}

function updDrinkDetail(t){ renderDrinkSummary(t); }
function togDetail(t){ openDrinkModal(t); }
function saveDd(t,f,v){ dd[t][f]=v; debounce(); }

function updDrinkDetail(t){const d=dd[t];const el=document.getElementById('dd-'+t);if(!el)return;const parts=[];if(d.type)parts.push(d.type);if(d.abv)parts.push(d.abv+'% ABV');el.textContent=parts.join(' · ');}
function togDetail(t){const el=document.getElementById('dm-'+t);el.classList.toggle('open');if(el.classList.contains('open')){const abv=el.querySelector('input[type=number]');if(abv&&dd[t].abv)abv.value=dd[t].abv;const sel=el.querySelector('select');if(sel&&dd[t].type)sel.value=dd[t].type;}}
function saveDd(t,f,v){dd[t][f]=v;updDrinkDetail(t);debounce();}

function buildSymptoms(){
  document.getElementById('symptom-grid').innerHTML=SYMPTOMS.map(s=>`<button class="symptom-btn" data-s="${s}" onclick="togSymptom(this)"><span>${s}</span><span class="symptom-rank"></span></button>`).join('');
}

function totDrinks(){return DT.reduce((a,t)=>a+dc[t],0);}
function adjDrink(t,d){
  if(d>0){
    // Log immediately using last-used details for this type (or defaults).
    // User can tap "+ Add Details" chip afterwards if they want to customise.
    const prev = drinkLog.filter(e=>e.type===t).pop();
    const def  = DRINK_DEFAULTS[t];
    // Check user-saved defaults for this drink type
    const userDefs = loadDefaultDrinks();
    const userDef  = userDefs[t] || null;
    const entry = {
      id:      (Date.now()+Math.random()).toString(36),
      type:    t,
      subtype: prev ? prev.subtype : (userDef ? userDef.subtype : ''),
      abv:     prev ? prev.abv     : (userDef && userDef.abv  ? userDef.abv  : def.abv),
      size_oz: prev ? prev.size_oz : (userDef && userDef.size_oz ? userDef.size_oz : def.oz),
      time:    Date.now(),
      usedDefaults: !prev && !userDef,
    };
    drinkLog.push(entry);
    drinkTimeline.push({type:t, time:entry.time});
    dc[t] = (dc[t]||0)+1;
    var _dvEl=document.getElementById('dv-'+t);if(_dvEl)_dvEl.textContent=dc[t];
    var _drEl=document.getElementById('dr-'+t);if(_drEl)_drEl.classList.add('has');
    document.getElementById('total-drinks-display').textContent = totDrinks();
    // Update big count in control panel immediately
    if(_activeChip === t){ var _cc=document.getElementById('dc-count');if(_cc)_cc.textContent=dc[t]; }
    // Sync dd[type] for backward compat
    dd[t] = {abv:entry.abv, size:entry.size_oz+'oz', type:entry.subtype};
    renderDrinkSummary(t);
    persistLive();       // save immediately — don't wait for debounce
    clearTimeout(saveT); // cancel any pending debounce toast
    saveT = setTimeout(function(){ toast('saved'); renderGoalCheck(); }, 400);
    updateBACTicker();
  } else if(d<0){
    const last = drinkLog.filter(e=>e.type===t).pop();
    if(last) removeDrinkEntry(last.id);
  }
}
function adjPeople(d){
  const el=document.getElementById('v-people');
  peopleCount=Math.max(1,Math.min(50,(parseInt(el.value)||1)+d));
  el.value=peopleCount;
  debounce();
}

function adjLive(f,d){const el=document.getElementById('v-'+f);el.textContent=Math.max(0,(parseInt(el.textContent)||0)+d);persistLive();updateBACTicker();clearTimeout(saveT);saveT=setTimeout(function(){toast('saved');},400);}
function adjSteps(d){const el=document.getElementById('v-steps');el.value=Math.max(0,(parseInt(el.value)||0)+d);debounce();}
function adjRSteps(d){const el=document.getElementById('v-rsteps');const v=Math.max(0,(parseInt(el.textContent.replace(/,/g,''))||0)+d);el.textContent=v.toLocaleString();rec.rsteps=v;ls('sl_r',rec);}
function adjRecHR(d){
  const el=document.getElementById('v-rec-hr');
  const cur=parseInt(el.value)||60;
  const v=Math.max(45,Math.min(220,cur+d));
  el.value=v;rec.recHR=v;ls('sl_r',rec);
}
function updFood(slId,lblId){document.getElementById(lblId).textContent=FOOD[parseInt(document.getElementById(slId).value)];}
function updEffLbl(v){document.getElementById('eff-lbl').textContent=v+' / 10';}

function togVenue(btn){btn.classList.toggle('sel');const v=btn.dataset.v,i=venues.indexOf(v);if(i>=0)venues.splice(i,1);else venues.push(v);document.getElementById('other-wrap').classList.toggle('show',venues.includes('Other'));debounce();}
function selIO(btn){document.querySelectorAll('.io-btn').forEach(b=>b.classList.remove('sel'));btn.classList.add('sel');setting=btn.dataset.io;debounce();}

function addBAC(){const t=document.getElementById('bac-time').value,v=parseFloat(document.getElementById('bac-val').value);if(!t){toast('⏰ Please enter a time for this reading',2500);return;}if(isNaN(v)||v<0||v>0.4){toast('Enter a BAC between 0.00 and 0.40',2200);return;}bac.push({time:t,val:v});bac.sort((a,b)=>a.time.localeCompare(b.time));document.getElementById('bac-val').value='';renderBAC();debounce();}
function removeBAC(i){bac.splice(i,1);renderBAC();debounce();}
function renderBAC(){document.getElementById('bac-list').innerHTML=bac.map((r,i)=>`<div class="bac-item"><span>${r.time}</span><span class="bac-num">${r.val.toFixed(3)}</span><button class="del-btn" onclick="removeBAC(${i})">✕</button></div>`).join('');}
function addHR(){
  const t=document.getElementById('hr-time').value;
  const v=parseInt(document.getElementById('hr-val').value);
  if(!t||isNaN(v)||v<30||v>220){alert('Valid time & BPM (30–220) needed');return;}
  hr.push({time:t,val:v});hr.sort((a,b)=>a.time.localeCompare(b.time));
  document.getElementById('hr-val').value='';renderHR();debounce();
}
function removeHR(i){hr.splice(i,1);renderHR();debounce();}
function renderHR(){
  const el=document.getElementById('hr-list');if(!el)return;
  el.innerHTML=hr.map((r,i)=>`<div class="bac-item"><span>${r.time}</span><span class="bac-num" style="color:var(--red);">${r.val} bpm</span><button class="del-btn" onclick="removeHR(${i})">✕</button></div>`).join('');
}

function selHang(v){rec.hangover=v;document.querySelectorAll('.h-btn').forEach(b=>b.classList.toggle('on',parseInt(b.dataset.v)===v));document.getElementById('recovery-detail').style.display=v>0?'block':'none';ls('sl_r',rec);toast('saved');}

function togSymptom(btn){
  const s=btn.dataset.s,rankEl=btn.querySelector('.symptom-rank');
  if(btn.classList.contains('sel')){
    delete rec.symptomRanks[s];btn.classList.remove('sel');rankEl.textContent='';
    const sorted=Object.entries(rec.symptomRanks).sort((a,b)=>a[1]-b[1]);
    sorted.forEach(([sym],idx)=>{rec.symptomRanks[sym]=idx+1;const b2=document.querySelector('.symptom-btn[data-s="'+sym+'"]');if(b2){const r2=b2.querySelector('.symptom-rank');if(r2)r2.textContent='#'+(idx+1);}});
  } else {
    btn.classList.add('sel');const next=Object.keys(rec.symptomRanks).length+1;rec.symptomRanks[s]=next;rankEl.textContent='#'+next;
  }
  ls('sl_r',rec);
}

function selSleep(v){rec.sleep=v;document.querySelectorAll('.sleep-btn').forEach(b=>b.classList.toggle('on',parseInt(b.dataset.s)===v));ls('sl_r',rec);toast('saved');}
function togR(btn){btn.classList.toggle('sel');const r=btn.dataset.r,i=(rec.remedies||[]).indexOf(r);if(i>=0)rec.remedies.splice(i,1);else{rec.remedies=rec.remedies||[];rec.remedies.push(r);}ls('sl_r',rec);toast('saved');}
function saveRecState(){rec.effectiveness=parseInt(document.getElementById('eff-sl').value);rec.notes=document.getElementById('rec-notes').value;const hrEl=document.getElementById('v-rec-hr');if(hrEl&&hrEl.value)rec.recHR=parseInt(hrEl.value)||null;ls('sl_r',rec);}
function autoSave(){debounce();}
// ─── DRINK DEFAULTS & ALCOHOL CALC HELPERS ───

// Per-subtype ABV defaults — auto-filled when user selects a style
// Based on NIAAA/TTB data and industry averages
const SUBTYPE_ABV = {
  // Beer
  'Light Lager':           4.2,
  'Lager':                 4.8,
  'Pale Ale':              5.5,
  'IPA':                   6.5,
  'Double / Imperial IPA': 8.5,
  'Wheat':                 4.9,
  'Hefeweizen':            5.0,
  'Stout':                 5.5,
  'Imperial Stout':        9.5,
  'Porter':                5.4,
  'Sour':                  4.5,
  'Belgian':               7.5,
  'Amber / Red Ale':       5.5,
  // Wine
  'Red':                   13.5,
  'White':                 12.0,
  'Rosé':                  11.5,
  'Sparkling / Champagne': 12.0,
  'Prosecco':              11.0,
  'Dessert':               18.0,
  'Fortified (Port)':      20.0,
  // Spirits (neat/on rocks — not cocktail ABV)
  'Vodka':                 40.0,
  'Gin':                   40.0,
  'Tequila':               40.0,
  'Mezcal':               40.0,
  'Rum':                   40.0,
  'Whiskey':               40.0,
  'Bourbon':               43.0,
  'Scotch':                40.0,
  'Brandy':                40.0,
  'Cognac':                40.0,
  // Cocktails
  'Classic (Old Fashioned, Negroni)': 24.0,
  'Long (Mojito, G&T)':              11.0,
  'Sour (Margarita, Whiskey Sour)':  15.0,
  'Martini':                         22.0,
  'Shot-based':                      20.0,
  'Low-ABV / Spritz':                 8.0,
  'Frozen':                          10.0,
  // Seltzers
  'White Claw':            5.0,
  'Truly':                 5.0,
  'Bud Light Seltzer':     5.0,
  'High Noon':             4.5,
  'Vizzy':                 5.0,
  // Cider
  'Dry':                   5.5,
  'Sweet':                 5.0,
  'Semi-sweet':            5.0,
  'Traditional / Hard':    6.5,
};

const DRINK_DEFAULTS = {
  // oz = typical serving size, abv = category average
  Beer:      { oz: 12,  abv: 5.0  }, // avg US beer ~5%
  Wine:      { oz: 5,   abv: 12.5 }, // avg table wine ~12-13%
  Spirits:   { oz: 1.5, abv: 40.0 }, // standard 80-proof
  Cocktails: { oz: 4,   abv: 14.0 }, // avg mixed drink
  Shots:     { oz: 1.5, abv: 40.0 }, // standard shot
  Seltzers:  { oz: 12,  abv: 5.0  }, // most hard seltzers 5%
  Cider:     { oz: 12,  abv: 5.0  }, // avg hard cider
  Other:     { oz: 12,  abv: 5.0  },
};
const SIZE_OZ = {
  'Can (12oz)':12,'Tallboy (16oz)':16,'Pint (16oz)':16,
  'Large Pint (20oz)':20,'Liter (33oz)':33,'Pitcher (60oz)':60,
  'Bottle (12oz)':12,'Standard (5oz)':5,'Large (8oz)':8,'Bottle (750ml)':25.4,
  'Single':1.5,'Double':3.0,'Single (1.5oz)':1.5,'Double (3oz)':3.0,
};
function calcTotalAlcoholGrams(dc, dd, log) {
  // Prefer drinkLog entries (per-drink accurate) over flat dd averages
  const entries = log || drinkLog;
  if(entries && entries.length){
    return entries.reduce((total, e) => {
      const abv = parseFloat(e.abv) || (DRINK_DEFAULTS[e.type]||{abv:5}).abv;
      const oz  = parseFloat(e.size_oz) || (DRINK_DEFAULTS[e.type]||{oz:12}).oz;
      return total + oz * 29.5735 * (abv / 100) * 0.789;
    }, 0);
  }
  // Fallback: use flat dd (for historical sessions with no drinkLog)
  return DT.reduce((total, t) => {
    const count = dc[t] || 0;
    if (!count) return total;
    const det = (dd && dd[t]) || {};
    const def = DRINK_DEFAULTS[t] || {abv:5,oz:12};
    const abv = parseFloat(det.abv) || def.abv;
    const oz  = det.size_oz ? parseFloat(det.size_oz) : (SIZE_OZ[det.size] || def.oz);
    return total + count * oz * 29.5735 * (abv / 100) * 0.789;
  }, 0);
}


// ─── SCROLL PRESERVATION ─────────────────────────────────────────
// Prevents page jumping to top when innerHTML updates cause reflow.
// Use: var restore = saveScroll(); ...DOM changes...; restore();
function saveScroll() {
  var el = document.getElementById('app-content') || document.documentElement;
  var y = el.scrollTop || 0;
  return function() {
    requestAnimationFrame(function() {
      el.scrollTop = y;
    });
  };
}


// ─── MORE MENU (bottom nav bar popup) ────────────────────────────
var _moreMenuOpen = false;

function toggleMoreMenu() {
  _moreMenuOpen ? closeMoreMenu() : openMoreMenu();
}

function openMoreMenu() {
  _moreMenuOpen = true;
  var overlay = document.getElementById('more-menu-overlay');
  var popup   = document.getElementById('more-menu-popup');
  if (overlay) overlay.style.display = 'block';
  if (popup)   popup.style.display   = 'block';
  // Highlight the More button
  var btn = document.getElementById('bnb-more-bar');
  if (btn) btn.classList.add('active');
}

function closeMoreMenu() {
  _moreMenuOpen = false;
  var overlay = document.getElementById('more-menu-overlay');
  var popup   = document.getElementById('more-menu-popup');
  if (overlay) overlay.style.display = 'none';
  if (popup)   popup.style.display   = 'none';
  var btn = document.getElementById('bnb-more-bar');
  if (btn) btn.classList.remove('active');
}

function goMore(tab) {
  closeMoreMenu();
  go(tab);
  // Highlight active in More menu buttons for secondary tabs
  document.querySelectorAll('.more-menu-btn').forEach(function(b) {
    b.classList.remove('active');
  });
  var activeBtn = document.querySelector('.more-menu-btn[onclick="goMore(\'' + tab + '\')"]');
  if (activeBtn) activeBtn.classList.add('active');
}


// ─── COLLAPSIBLE SECTIONS ─────────────────────────────────────────
function toggleSection(id) {
  var header = document.querySelector('[onclick="toggleSection(\'' + id + '\')"]');
  var body   = document.getElementById(id + '-body');
  if (!header || !body) return;
  var isOpen = !body.classList.contains('closed');
  body.classList.toggle('closed', isOpen);
  header.classList.toggle('open', !isOpen);
}


// ─── HANGOVER BY DRINK COUNT ─────────────────────────────────────
var _hangView = 'cards';
function toggleHangView() {
  _hangView = _hangView === 'cards' ? 'graph' : 'cards';
  var btn = document.getElementById('hang-view-toggle');
  if(btn) btn.textContent = _hangView === 'graph' ? 'Cards' : 'Graph';
  renderHangByDrinks();
}
function renderHangByDrinks() {
  var el = document.getElementById('hang-by-drinks');
  if(!el) return;
  var mine = sessions.filter(function(x){return !user||!x.user||x.user===user;});
  var hbd = {};
  mine.forEach(function(s){
    if(s.hangover==null||s.hangover<0)return;
    var d=DT.reduce(function(a,t){return a+(s.dc[t]||0);},0);
    var b=Math.min(12,d<=1?1:d<=2?2:d<=3?3:d<=4?4:d<=5?5:d<=6?6:d<=8?8:d<=10?10:12);
    if(!hbd[b])hbd[b]={sum:0,n:0};
    hbd[b].sum+=s.hangover;hbd[b].n++;
  });
  var keys=Object.keys(hbd).map(Number).sort(function(a,b){return a-b;});
  if(!keys.length){el.innerHTML='<div class="empty">Need sessions with hangover logged.</div>';return;}
  if(_hangView==='graph'){
    var W=300,H=120,pL=24,pB=28,pT=8,pR=8,cW=W-pL-pR,cH=H-pB-pT;
    var bW=Math.max(4,Math.min(28,(cW/keys.length)-4));
    var bars=keys.map(function(k,i){
      var avg=hbd[k].sum/hbd[k].n;
      var x=pL+(keys.length>1?i/(keys.length-1):0.5)*cW;
      var bH=(avg/5)*cH,y=pT+cH-bH;
      var col=avg>=4?'var(--red)':avg>=3?'var(--amber)':avg>=2?'#5b9cf6':'var(--teal)';
      return '<rect x="'+(x-bW/2).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bW+'" height="'+bH.toFixed(1)+'" rx="3" fill="'+col+'"/>'+
        '<text x="'+x.toFixed(1)+'" y="'+(H-10).toFixed(1)+'" text-anchor="middle" font-size="8" fill="var(--text2)">'+(k===12?'12+':k)+'</text>'+
        '<text x="'+x.toFixed(1)+'" y="'+(y-3).toFixed(1)+'" text-anchor="middle" font-size="7" fill="'+col+'">'+avg.toFixed(1)+'</text>';
    }).join('');
    var yL=[0,1,2,3,4,5].map(function(v){var y=pT+cH-(v/5)*cH;return '<text x="'+(pL-3)+'" y="'+(y+3)+'" text-anchor="end" font-size="7" fill="var(--text3)">'+v+'</text>';}).join('');
    el.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;max-width:'+W+'px;">'+yL+bars+
      '<text x="'+(pL+cW/2)+'" y="'+H+'" text-anchor="middle" font-size="8" fill="var(--text2)">drinks</text></svg>'+
      '<div style="font-size:10px;color:var(--text3);margin-top:4px;">Bar height = avg hangover severity (0–5)</div>';
  } else {
    el.innerHTML='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:8px;">'+
      keys.map(function(k){
        var avg=hbd[k].sum/hbd[k].n;
        var col=avg>=3?'var(--red)':avg>=2?'var(--amber)':'var(--teal)';
        return '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px;text-align:center;">'+
          '<div style="font-size:18px;font-weight:800;color:'+col+';">'+avg.toFixed(1)+'</div>'+
          '<div style="font-size:10px;color:var(--text2);">'+(k===12?'12+':k)+' drinks</div>'+
          '<div style="font-size:10px;color:var(--text3);">'+hbd[k].n+'×</div></div>';
      }).join('')+'</div>';
  }
}


// ─── SPECIAL EVENT ───────────────────────────────────────────────
var _specialEvent = '';
function togEvent(btn) {
  var val = btn.dataset.e;
  document.querySelectorAll('.event-chip').forEach(function(b){b.classList.remove('sel');});
  if(_specialEvent===val){
    _specialEvent='';
    document.getElementById('event-notes').style.display='none';
  } else {
    _specialEvent=val; btn.classList.add('sel');
    document.getElementById('event-notes').style.display=val==='Other'?'block':'none';
  }
  autoSave();
}


// ─── SESSION PREVIEW POPUP ───────────────────────────────────────

function deleteLinkedSession(id) {
  if(!confirm('Delete this session? This cannot be undone.')) return;
  var idx = sessions.findIndex(function(s){ return String(s.id) === String(id); });
  if(idx >= 0){
    sessions.splice(idx, 1);
    ls('sl_s', sessions);
    refresh();
    toast('Session deleted');
  }
}

function showSessionPreview(sessionId) {
  var s = sessions.find(function(x){return String(x.id)===String(sessionId);});
  if(!s) return;
  var modal = document.getElementById('session-preview-modal');
  var body  = document.getElementById('session-preview-body');
  if(!modal||!body) return;

  var tot = DT.reduce(function(a,t){return a+(s.dc[t]||0);},0);
  var drinks = DT.filter(function(t){return (s.dc[t]||0)>0;})
    .map(function(t){return s.dc[t]+' '+t;}).join(', ');
  var venues = (s.venues||[]).filter(function(v){return v!=='Other';}).join(', ');
  var food = [];
  if(s.fbefore>0) food.push('Before: '+(['nothing','light','moderate','full meal','feast'][s.fbefore]||s.fbefore));
  if(s.fduring>0) food.push('During: '+(['nothing','light','moderate','full meal','feast'][s.fduring]||s.fduring));
  if(s.fafter>0)  food.push('After: ' +(['nothing','light','moderate','full meal','feast'][s.fafter]||s.fafter));

  var rows = [
    ['📅 Date', s.date||'—'],
    ['🍹 Drinks', tot ? drinks : '—'],
    ['💧 Water', (s.water||0)+' glasses'],
    ['🍔 Food', food.length?food.join(' · '):'nothing logged'],
    ['📍 Venues', venues||'—'],
    ['⏱️ Duration', s.duration?s.duration.toFixed(1)+'h':'—'],
    ['👥 People', s.peopleCount>1?s.peopleCount:'—'],
  ];
  if(s.specialEvent) rows.push(['🎉 Event', s.specialEvent]);
  if(s.notes||s.editNotes) rows.push(['📝 Notes', s.notes||s.editNotes]);

  body.innerHTML = rows.map(function(r){
    return '<div class="kpi-row"><span class="kpi-name">'+r[0]+'</span><span class="kpi-val" style="color:var(--text1);font-size:12px;text-align:right;max-width:55%;word-break:break-word;">'+r[1]+'</span></div>';
  }).join('');

  modal.style.display = 'flex';
}
function closeSessionPreview() {
  var modal = document.getElementById('session-preview-modal');
  if(modal) modal.style.display = 'none';
}


// ─── CALENDAR VIEW ───────────────────────────────────────────────
var _calYear  = new Date().getFullYear();
var _calMonth = new Date().getMonth(); // 0-based
var _historyView = 'calendar';
var _calSelectedDate = null;

var MONTH_NAMES = ['January','February','March','April','May','June',
                   'July','August','September','October','November','December'];

function setHistoryView(view) {
  _historyView = view;
  ls('ds_hist_view', view);
  var calView  = document.getElementById('history-cal-view');
  var listView = document.getElementById('history-list-view');
  var calBtn   = document.getElementById('hv-cal');
  var listBtn  = document.getElementById('hv-list');

  if (view === 'calendar') {
    if(calView)  calView.style.display  = 'block';
    if(listView) listView.style.display = 'none';
    if(calBtn)  { calBtn.style.background=  'var(--purple)'; calBtn.style.color = '#fff'; }
    if(listBtn) { listBtn.style.background= 'var(--bg3)';    listBtn.style.color= 'var(--text2)'; }
    renderCalendar();
  } else {
    if(calView)  calView.style.display  = 'none';
    if(listView) listView.style.display = 'block';
    if(calBtn)  { calBtn.style.background=  'var(--bg3)';    calBtn.style.color = 'var(--text2)'; }
    if(listBtn) { listBtn.style.background= 'var(--purple)'; listBtn.style.color= '#fff'; }
    renderSessions();
  }
}

function calNav(dir) {
  _calMonth += dir;
  if (_calMonth > 11) { _calMonth = 0;  _calYear++; }
  if (_calMonth < 0)  { _calMonth = 11; _calYear--; }
  _calSelectedDate = null;
  var det = document.getElementById('cal-detail');
  if(det) det.style.display = 'none';
  renderCalendar();
}

function renderCalendar() {
  var grid  = document.getElementById('cal-grid');
  var label = document.getElementById('cal-month-label');
  if (!grid || !label) return;

  label.textContent = MONTH_NAMES[_calMonth] + ' ' + _calYear;

  // Build a map: dateStr → [sessions]
  var mine = sessions.filter(function(x){ return !user||!x.user||x.user===user; });
  var byDate = {};
  mine.forEach(function(s) {
    var d = s.date || '';
    if (!d) return;
    if (!byDate[d]) byDate[d] = [];
    byDate[d].push(s);
  });

  // First day of month and days in month
  var firstDay  = new Date(_calYear, _calMonth, 1).getDay(); // 0=Sun
  var daysInMon = new Date(_calYear, _calMonth + 1, 0).getDate();
  var today     = new Date().toISOString().split('T')[0];

  var cells = '';

  // Empty cells before first day
  for (var e = 0; e < firstDay; e++) {
    cells += '<div></div>';
  }

  for (var day = 1; day <= daysInMon; day++) {
    var mm    = String(_calMonth + 1).padStart(2, '0');
    var dd    = String(day).padStart(2, '0');
    var dateStr = _calYear + '-' + mm + '-' + dd;
    var daySessions = byDate[dateStr] || [];
    var isToday   = dateStr === today;
    var isSelected = dateStr === _calSelectedDate;
    var hasSessions = daySessions.length > 0;

    // Determine dot color from worst hangover of the day
    var dotColor = '';
    if (hasSessions) {
      var hangs = daySessions.map(function(s){ return s.hangover; }).filter(function(h){ return h!=null && h>=0; });
      if (!hangs.length) {
        dotColor = 'var(--purple)'; // no recovery logged
      } else {
        var worst = Math.max.apply(null, hangs);
        dotColor = worst >= 4 ? 'var(--red)' : worst >= 2 ? 'var(--amber)' : 'var(--teal)';
      }
    }

    var cellStyle = [
      'position:relative',
      'aspect-ratio:1',
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'justify-content:center',
      'border-radius:8px',
      'cursor:' + (hasSessions ? 'pointer' : 'default'),
      'background:' + (isSelected ? 'var(--purple)' : isToday ? 'rgba(108,79,212,.12)' : 'transparent'),
      'border:' + (isToday && !isSelected ? '1.5px solid var(--purple)' : '1.5px solid transparent'),
      'transition:background .12s',
      '-webkit-tap-highlight-color:transparent',
    ].join(';');

    var dayNumColor = isSelected ? '#fff' : isToday ? 'var(--purple)' : hasSessions ? 'var(--text0)' : 'var(--text3)';
    var dayNumWeight = (isToday || hasSessions) ? '700' : '400';

    cells += '<div style="' + cellStyle + '"' + (hasSessions ? ' onclick="calSelectDay(\'' + dateStr + '\')"' : '') + '>';
    cells += '<span style="font-size:13px;font-weight:' + dayNumWeight + ';color:' + dayNumColor + ';line-height:1;">' + day + '</span>';
    if (hasSessions) {
      // Dot(s) — up to 3 dots for multiple sessions
      cells += '<div style="display:flex;gap:2px;margin-top:3px;">';
      var dots = Math.min(3, daySessions.length);
      for (var di = 0; di < dots; di++) {
        cells += '<div style="width:5px;height:5px;border-radius:50%;background:' + (isSelected ? 'rgba(255,255,255,.8)' : dotColor) + ';"></div>';
      }
      cells += '</div>';
    }
    cells += '</div>';
  }

  grid.innerHTML = cells;
}

function calSelectDay(dateStr) {
  _calSelectedDate = dateStr;
  renderCalendar(); // re-render to update selected state

  var mine = sessions.filter(function(x){ return !user||!x.user||x.user===user; });
  var daySessions = mine.filter(function(s){ return s.date === dateStr; });
  var det = document.getElementById('cal-detail');
  if (!det) return;

  if (!daySessions.length) {
    det.style.display = 'none';
    return;
  }

  var html = daySessions.map(function(s) {
    var tot = DT.reduce(function(a,t){return a+(s.dc[t]||0);},0);
    var typeList = DT.filter(function(t){return (s.dc[t]||0)>0;}).map(function(t){return s.dc[t]+' '+t;}).join(', ');
    var venues   = (s.venues||[]).filter(function(v){return v!=='Other';}).join(', ');
    var hang = s.hangover != null && s.hangover >= 0 ? s.hangover : null;
    var hangCol = hang == null ? 'var(--text3)' : hangColor(hang);
    var hangLbl = hang == null ? 'No recovery logged' : (HANG_LABELS[hang]||hang) + ' (' + hang + '/5)';
    var timeStr = s.start ? s.start + (s.end ? ' → ' + s.end : '') : '';
    var recSc = s.recScore != null ? s.recScore : null;
    var funR  = s.funRating ? s.funRating + '/5' : '';
    var special = s.specialEvent ? '🎉 ' + s.specialEvent : '';
    var taggedNames = (s.taggedFriends||[]).map(function(id){
      var fnd = friends_list_ref.find(function(ff){return ff.id===id;});
      return fnd ? fnd.name : null;
    }).filter(Boolean).join(', ');
    var friends = taggedNames;

    return '<div class="card" style="margin-bottom:8px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">' +
        '<div>' +
          '<div style="font-size:15px;font-weight:800;color:var(--text0);">' + dateStr + '</div>' +
          (timeStr ? '<div style="font-size:12px;color:var(--text2);margin-top:2px;">⏱ ' + timeStr + '</div>' : '') +
          (special  ? '<div style="font-size:12px;color:var(--amber);margin-top:2px;">' + special + '</div>' : '') +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          (recSc!=null ? '<div style="font-size:11px;font-weight:700;color:var(--teal);">💚' + recSc + '</div>' : '') +
          '<button onclick="openEditModal(\'' + s.id + '\')" style="padding:5px 12px;border-radius:var(--radius-sm);border:1px solid var(--border-md);background:var(--bg3);color:var(--text2);font-size:11px;font-weight:600;cursor:pointer;font-family:var(--font);">Edit</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">' +
        _calStatTile('🍹 Drinks', tot ? typeList : '—', 'var(--purple)') +
        _calStatTile('💧 Water',  (s.water||0) + ' glasses', 'var(--teal)') +
        _calStatTile('🤕 Hangover', hangLbl, hangCol) +
        _calStatTile('😴 Sleep', s.sleep != null ? s.sleep + '/5' : '—', 'var(--blue)') +
      '</div>' +
      (venues ? '<div style="font-size:12px;color:var(--text2);margin-bottom:6px;">📍 ' + venues + '</div>' : '') +
      (friends ? '<div style="font-size:12px;color:var(--text2);margin-bottom:6px;">👥 ' + friends + '</div>' : '') +
      (funR ? '<div style="font-size:12px;color:var(--teal);">Fun: ' + funR + '</div>' : '') +
    '</div>';
  }).join('');

  det.innerHTML = html;
  det.style.display = 'block';
  // Scroll to detail
  setTimeout(function(){
    det.scrollIntoView({behavior:'smooth', block:'nearest'});
  }, 50);
}

// Helper for stat tiles in day detail
function _calStatTile(label, value, color) {
  return '<div style="background:var(--bg2);border-radius:var(--radius-sm);padding:8px 10px;">' +
    '<div style="font-size:10px;color:var(--text2);margin-bottom:2px;">' + label + '</div>' +
    '<div style="font-size:13px;font-weight:700;color:' + color + ';line-height:1.3;">' + value + '</div>' +
  '</div>';
}

// Reference to friends list (avoids closure issues with 'friends' global)
var friends_list_ref = [];


// ─── CANONICAL AVG HANGOVER ──────────────────────────────────────
// Single source of truth used everywhere in the app
function getAvgHangover(sessionArr) {
  var withH = (sessionArr||[]).filter(function(s){return s.hangover!=null&&s.hangover>=0;});
  if(!withH.length) return null;
  return (withH.reduce(function(a,s){return a+s.hangover;},0)/withH.length);
}


// ─── SOCIAL PROFILE ──────────────────────────────────────────────
// username: stored in profile.username, must be unique (checked against friends list)
// displayName: stored in 'user' (existing key, full compat)
// bio: stored in profile.bio

function openEditProfile() {
  var modal = document.getElementById('edit-profile-modal');
  if (!modal) return;
  // Pre-fill social fields
  var nameEl = document.getElementById('prof-name-input');
  var userEl  = document.getElementById('prof-username-input');
  var bioEl   = document.getElementById('prof-bio-input');
  if (nameEl) nameEl.value = user || '';
  if (userEl) userEl.value = (profile.username || '').replace('@','');
  if (bioEl)  { bioEl.value = profile.bio || ''; updateBioCount(); }
  var statusEl = document.getElementById('username-status');
  if (statusEl) statusEl.textContent = '';
  // Pre-fill personal info fields
  ['age','sex','height','weight','notes'].forEach(function(f) {
    var el = document.getElementById('prof-'+f);
    if (el && profile[f] != null && profile[f] !== undefined) el.value = profile[f];
  });
  modal.style.display = 'flex';
}

function closeEditProfile() {
  var modal = document.getElementById('edit-profile-modal');
  if (modal) modal.style.display = 'none';
}

function updateBioCount() {
  var bioEl    = document.getElementById('prof-bio-input');
  var countEl  = document.getElementById('bio-char-count');
  if (bioEl && countEl) countEl.textContent = (bioEl.value || '').length;
}

function updateProfilePreview() {
  updateBioCount();
}

function checkUsername(raw) {
  var statusEl = document.getElementById('username-status');
  if (!statusEl) return;
  var val = raw.replace(/[^a-zA-Z0-9_]/g,'').toLowerCase();
  // Sync cleaned value back
  var inp = document.getElementById('prof-username-input');
  if (inp && inp.value !== val) { inp.value = val; }
  if (!val) { statusEl.textContent = ''; return; }
  if (val.length < 3) {
    statusEl.textContent = 'Too short — minimum 3 characters';
    statusEl.style.color = 'var(--red)';
    return;
  }
  // Check uniqueness against friends list (local device scope)
  var takenByFriend = friends.find(function(f) {
    return f.username && f.username.toLowerCase() === val.toLowerCase();
  });
  // Check if it's the user's own current username (always valid)
  var isOwn = profile.username && profile.username.toLowerCase() === val.toLowerCase();
  if (takenByFriend && !isOwn) {
    statusEl.textContent = '@' + val + ' is already taken';
    statusEl.style.color = 'var(--red)';
  } else {
    statusEl.textContent = '@' + val + ' is available ✓';
    statusEl.style.color = 'var(--teal)';
  }
}

function saveProfileSocial() {
  var nameEl = document.getElementById('prof-name-input');
  var userEl  = document.getElementById('prof-username-input');
  var bioEl   = document.getElementById('prof-bio-input');
  var statusEl = document.getElementById('username-status');

  var displayName = nameEl ? nameEl.value.trim() : '';
  var username    = userEl  ? userEl.value.trim().toLowerCase().replace(/[^a-z0-9_]/g,'') : '';
  var bio         = bioEl   ? bioEl.value.trim() : '';

  if (!displayName) { toast('Please enter a display name'); nameEl && nameEl.focus(); return; }
  if (!username || username.length < 3) { toast('Username must be at least 3 characters'); userEl && userEl.focus(); return; }

  // Uniqueness check
  var takenByFriend = friends.find(function(f) {
    return f.username && f.username.toLowerCase() === username && f.id !== 'self';
  });
  var isOwn = profile.username && profile.username.toLowerCase() === username;
  if (takenByFriend && !isOwn) {
    if (statusEl) { statusEl.textContent = '@' + username + ' is already taken'; statusEl.style.color = 'var(--red)'; }
    toast('That username is taken — pick another');
    return;
  }

  // Save
  user = displayName;
  ls('sl_u', user);
  profile.username = username;
  profile.bio = bio;
  // saveProfile merges — so call it AFTER setting social fields
  saveProfile();
  setUserUI(user);
  updateProfileDisplay();
  closeEditProfile();
  toast('Profile saved ✓');
}

function updateProfileDisplay() {
  // Display name
  var nameEl = document.getElementById('prof-name');
  if (nameEl) nameEl.textContent = user || 'Your Name';

  // Username
  var unEl = document.getElementById('prof-username-display');
  if (unEl) unEl.textContent = profile.username ? '@' + profile.username : '@username';

  // Bio
  var bioEl = document.getElementById('prof-bio-display');
  if (bioEl) {
    bioEl.textContent = profile.bio || '';
    bioEl.style.display = profile.bio ? 'block' : 'none';
  }

  // Header chip
  var unameEl = document.getElementById('uname');
  if (unameEl) unameEl.textContent = profile.username ? '@' + profile.username : (user || 'profile');
}

function showBannerPicker() {
  // Cycle through gradient presets
  var banner = document.getElementById('prof-banner');
  if (!banner) return;
  var gradients = [
    'linear-gradient(135deg,var(--purple) 0%,var(--teal) 100%)',
    'linear-gradient(135deg,var(--red) 0%,var(--amber) 100%)',
    'linear-gradient(135deg,#1a1a2e 0%,var(--purple) 100%)',
    'linear-gradient(135deg,var(--teal) 0%,#1a6b8a 100%)',
    'linear-gradient(135deg,var(--amber) 0%,var(--red) 100%)',
    'linear-gradient(135deg,#2d1b69 0%,var(--teal) 100%)',
  ];
  var current = profile.bannerIdx || 0;
  var next = (current + 1) % gradients.length;
  profile.bannerIdx = next;
  banner.style.background = gradients[next];
  saveProfile();
}

function loadBanner() {
  var banner = document.getElementById('prof-banner');
  if (!banner) return;
  var gradients = [
    'linear-gradient(135deg,var(--purple) 0%,var(--teal) 100%)',
    'linear-gradient(135deg,var(--red) 0%,var(--amber) 100%)',
    'linear-gradient(135deg,#1a1a2e 0%,var(--purple) 100%)',
    'linear-gradient(135deg,var(--teal) 0%,#1a6b8a 100%)',
    'linear-gradient(135deg,var(--amber) 0%,var(--red) 100%)',
    'linear-gradient(135deg,#2d1b69 0%,var(--teal) 100%)',
  ];
  if (profile.bannerIdx != null) banner.style.background = gradients[profile.bannerIdx % gradients.length];
}

// ─── BAC TICKER ───
let _bacInterval = null;

function startBACTicker() {
  updateBACTicker();
  checkNudges();
  if (_bacInterval) clearInterval(_bacInterval);
  _bacInterval = setInterval(() => {
    updateBACTicker();
    checkNudges();
  }, 60000); // refresh every minute
}

function stopBACTicker() {
  if (_bacInterval) { clearInterval(_bacInterval); _bacInterval = null; }
  const wrap = document.getElementById('bac-ticker-wrap');
  if (wrap) wrap.innerHTML = '';
}

// Hangover risk: power-curve model — marginals increase with each drink
// Defined outside updateBACTicker so it works in strict-mode environments (iOS Safari)
function calcHangRisk(drinks, bacPeak, hydRatio, foodSc, congenRatio, pace) {
  if (drinks === 0) return 0;
  const n = drinks;
  const pivot = Math.pow(8, 1.8); // pivot at 8: peak steepness at 5-8 drinks
  const drinkBase = 100 * Math.pow(n, 1.8) / (Math.pow(n, 1.8) + pivot);
  const bacAmp     = 1 + Math.min(0.4, bacPeak * 3.0);
  const hydProtect  = 1 - Math.min(1, hydRatio) * 0.35;
  const foodProtect = 1 - Math.min(1, foodSc) * 0.22;
  const sugaryAdd   = 1 + Math.min(1, congenRatio) * 0.18;
  const paceAdd     = 1 + Math.max(0, (pace - 1.5) / 4) * 0.15;
  return Math.max(0, Math.min(100, drinkBase * bacAmp * hydProtect * foodProtect * sugaryAdd * paceAdd));
}

function updateBACTicker() {
  var wrap = document.getElementById('bac-ticker-wrap');
  if (!wrap) return;

  // Only show when live form is visible or a live session exists
  var liveForm = document.getElementById('live-form');
  if (!live && (!liveForm || liveForm.style.display === 'none')) return;

  // ── Profile ──────────────────────────────────────────────────────
  var w   = parseFloat(profile.weight) || 160;
  var sex = (profile.sex || 'male').toLowerCase();
  var age = parseFloat(profile.age) || 30;
  var rBase = sex === 'female' ? 0.55 : (sex === 'other' ? 0.61 : 0.68);
  var r = Math.max(0.44, rBase - Math.max(0, age - 30) * 0.001);
  var wKg = w * 0.453592;

  // ── Drink count ───────────────────────────────────────────────────
  var tot = totDrinks();
  if (tot === 0) {
    wrap.innerHTML = '<div class="bac-ticker"><div class="bac-ticker-label">' +
      '<span>📊 Est. Peak BAC</span>' +
      '<span style="font-size:9px;color:var(--text2);">⚠️ Estimate only · Never drive</span>' +
      '</div><div style="font-size:13px;color:var(--text2);padding:6px 0;">Log drinks to see your estimated peak BAC</div></div>';
    return;
  }

  try {

  // ── Inputs ────────────────────────────────────────────────────────
  var waterEl    = document.getElementById('v-water');
  var waterCount = waterEl ? (parseInt(waterEl.textContent) || 0) : 0;
  var foodBefore = parseInt((document.getElementById('food-before') || {}).value) || 0;
  var foodDuring = parseInt((document.getElementById('food-during') || {}).value) || 0;
  var now        = Date.now();

  // ── Session start time ────────────────────────────────────────────
  var startStr = (document.getElementById('log-start') || {}).value || '';
  var dateStr  = (document.getElementById('log-date')  || {}).value || '';
  var sessionStart = now; // default: right now
  if (startStr && dateStr) {
    var parsed = new Date(dateStr + 'T' + startStr + ':00').getTime();
    if (!isNaN(parsed) && parsed <= now) sessionStart = parsed;
  }

  // ── Build per-drink grams list ────────────────────────────────────
  // Each entry: { grams, loggedAt }
  // loggedAt is the timestamp when the drink was logged (for past sessions)
  // For the BAC PEAK calculation we don't care about timing — just total grams.
  // Timing only matters for "current BAC" (live sessions).
  var drinks = [];

  // ── Determine session end time for past-session distribution ──────
  var endStr = (document.getElementById('log-end') || {}).value || '';
  var sessionEnd = now;
  if (endStr && dateStr) {
    var parsedEnd = new Date(dateStr + 'T' + endStr + ':00').getTime();
    if (!isNaN(parsedEnd) && parsedEnd > sessionStart) sessionEnd = parsedEnd;
  }
  var isPastSession = (_sessionMode === 'backlog') || (sessionEnd < now - 60000);

  if (drinkLog && drinkLog.length > 0) {
    // Use the actual logged entries — each has its own ABV and size
    for (var i = 0; i < drinkLog.length; i++) {
      var e   = drinkLog[i];
      var abv = parseFloat(e.abv) || (DRINK_DEFAULTS[e.type] || {abv:5}).abv || 5;
      var oz  = parseFloat(e.size_oz) || (DRINK_DEFAULTS[e.type] || {oz:12}).oz || 12;
      var grams = oz * 29.5735 * (abv / 100) * 0.789;
      var loggedAt;
      if (isPastSession && e.time && e.time <= sessionStart + 60000) {
        // Past session: timestamps were set to "now" when logged — distribute evenly
        // Space drinks evenly across the session duration
        var spanMs = Math.max(sessionEnd - sessionStart, 3600000); // at least 1hr
        var interval = spanMs / drinkLog.length;
        loggedAt = sessionStart + (i * interval) + (interval * 0.5);
      } else {
        loggedAt = e.time || now;
      }
      drinks.push({ grams: grams, loggedAt: loggedAt });
    }
    // If dc[] has more drinks than drinkLog (edge case), fill with defaults
    if (drinkLog.length < tot) {
      var extra = tot - drinkLog.length;
      for (var j = 0; j < extra; j++) {
        drinks.push({ grams: 14, loggedAt: now });
      }
    }
  } else {
    // No drinkLog — use dc[] counts with DRINK_DEFAULTS, distribute evenly
    var DT2 = ['Beer','Wine','Spirits','Cocktails','Shots','Seltzers','Cider','Other'];
    var allGrams = [];
    for (var k = 0; k < DT2.length; k++) {
      var t2   = DT2[k];
      var cnt  = dc[t2] || 0;
      var def  = DRINK_DEFAULTS[t2] || {oz:12, abv:5};
      var g2   = def.oz * 29.5735 * (def.abv / 100) * 0.789;
      for (var m = 0; m < cnt; m++) allGrams.push(g2);
    }
    var spanMs2 = Math.max(sessionEnd - sessionStart, 3600000);
    for (var n = 0; n < allGrams.length; n++) {
      var interval2 = spanMs2 / allGrams.length;
      drinks.push({ grams: allGrams[n], loggedAt: sessionStart + (n * interval2) + (interval2 * 0.5) });
    }
  }

  // ── Total alcohol (grams) ─────────────────────────────────────────
  var totalGrams = 0;
  for (var d = 0; d < drinks.length; d++) totalGrams += drinks[d].grams;

  // ── Widmark peak BAC ──────────────────────────────────────────────
  // Peak BAC = total alcohol absorbed / (r * body weight in grams)
  // This is the theoretical maximum before any metabolism.
  var rawPeakBAC = (totalGrams * 100) / (r * wKg * 1000);

  // ── Modifiers ─────────────────────────────────────────────────────
  // Food: reduces peak BAC by slowing/reducing absorption
  var foodFactor = 1 - Math.min(0.35, (foodBefore * 0.07) + (foodDuring * 0.03));

  // Water: mild dilution effect on peak
  var waterFactor = 1 - Math.min(0.35, waterCount * 0.07);

  // ── Estimated peak BAC ────────────────────────────────────────────
  var peakBAC = rawPeakBAC * foodFactor * waterFactor;

  // ── Current BAC using per-drink timing ───────────────────────────
  // Each drink contributes to BAC independently based on when it was consumed.
  // Absorption: 30-90 min after consumption (food slows it).
  // Metabolism: 0.015 BAC/hr once absorbed.
  var METABOLISM = 0.015;
  var absDelay = (0.5 + (foodBefore / 4) * 0.5) * 3600000; // ms
  var currentBAC = 0;
  for (var ci = 0; ci < drinks.length; ci++) {
    var dk = drinks[ci];
    var drinkBAC = (dk.grams * 100) / (r * wKg * 1000) * foodFactor * waterFactor;
    var timeSinceDrinkMs = Math.max(0, now - dk.loggedAt);
    var absorbedMs = Math.max(0, timeSinceDrinkMs - absDelay);
    var absorbedHrs = absorbedMs / 3600000;
    var metabolizedDrink = Math.min(drinkBAC, METABOLISM * absorbedHrs);
    currentBAC += Math.max(0, drinkBAC - metabolizedDrink);
  }
  currentBAC = Math.max(0, currentBAC);
  var sessionElapsedHrs = Math.max(0, (now - sessionStart) / 3600000);
  var isPastPeakApprox = sessionElapsedHrs > 1.5;
  var metabolized = Math.max(0, peakBAC - currentBAC);

  // ── Display value ─────────────────────────────────────────────────
  // Show peakBAC — it's always non-zero if drinks are logged.
  // For a live session still building: show peak they're heading toward.
  // For a past session: show the peak they reached.
  var displayBAC = peakBAC; // always the peak
  var isPastPeak = metabolized > 0.001 || isPastPeakApprox;

  // ── Labels and colors ─────────────────────────────────────────────
  var col    = displayBAC >= 0.15 ? 'var(--red)'
             : displayBAC >= 0.08 ? 'var(--amber)'
             : displayBAC >= 0.04 ? 'var(--blue)'
             : 'var(--teal)';

  var statusText = isPastPeak
    ? (currentBAC > 0.01 ? 'Metabolizing — ~' + (currentBAC / METABOLISM).toFixed(1) + 'hr to clear' : 'Cleared ✅')
    : (displayBAC >= 0.15 ? 'High — slow down 🛑'
     : displayBAC >= 0.08 ? 'Over legal limit 🚫'
     : displayBAC >= 0.04 ? 'Moderately impaired'
     : 'Mildly impaired');

  var pct = Math.min(100, (displayBAC / 0.25) * 100);
  var legalNote = currentBAC > 0.08
    ? ' · legal in ~' + ((currentBAC - 0.08) / METABOLISM).toFixed(1) + 'hr'
    : '';

  // ── Hangover risk ─────────────────────────────────────────────────
  var dph = sessionElapsedHrs > 0 ? tot / sessionElapsedHrs : tot;
  var hydR = tot > 0 ? Math.min(1, waterCount / tot) : 1;
  var foodSc = Math.min(1, (foodBefore * 0.6 + foodDuring * 0.4) / 4);
  var sugary = 0;
  if (drinkLog.length > 0) {
    for (var si = 0; si < drinkLog.length; si++) {
      if (['Cocktails','Cider','Shots'].indexOf(drinkLog[si].type) >= 0) sugary++;
    }
  }
  var congR = tot > 0 ? sugary / tot : 0;
  var hangRisk  = Math.round(calcHangRisk(tot, displayBAC, hydR, foodSc, congR, dph));
  var avgGrams  = totalGrams / Math.max(1, drinks.length);
  var nextPeak  = ((totalGrams + avgGrams) * 100) / (r * wKg * 1000) * foodFactor * waterFactor;
  var hangRisk1 = Math.round(calcHangRisk(tot + 1, nextPeak, hydR, foodSc, congR, dph));
  var marginal  = Math.max(0, hangRisk1 - hangRisk);
  var hangCol   = hangRisk >= 70 ? 'var(--red)' : hangRisk >= 45 ? 'var(--amber)' : hangRisk >= 20 ? 'var(--blue)' : 'var(--teal)';
  var hangLbl   = hangRisk >= 70 ? 'High risk 🤕' : hangRisk >= 45 ? 'Moderate risk' : hangRisk >= 20 ? 'Low risk' : 'Minimal risk ✓';

  // ── Factor notes ──────────────────────────────────────────────────
  var factors = [];
  if (displayBAC >= 0.08)                  factors.push('BAC ' + displayBAC.toFixed(2));
  if (congR > 0.4)                         factors.push('sugary/dark drinks');
  if (waterCount < tot * 0.4 && tot >= 2)  factors.push('low hydration');
  if (foodBefore === 0 && tot >= 2)        factors.push('no food');
  if (dph > 2)                             factors.push('fast pace');
  var factorStr = factors.length ? factors.join(' · ') : 'looking good';

  var tips = [];
  if (waterCount < tot - 1 && tot >= 2)                      tips.push('💧 drink water now');
  else if (foodBefore === 0 && foodDuring === 0 && tot >= 2) tips.push('🍟 eat something');
  else if (dph > 2)                                          tips.push('⏱️ slow your pace');
  var tipStr = tips.length ? tips[0] : '';

  // ── Basis note ────────────────────────────────────────────────────
  var basisNote = 'Based on ' + w + 'lb ' + (sex === 'male' || sex === 'female' ? sex : '') +
    (profile.age ? ', age ' + profile.age : '') + ' · Widmark formula · individual results vary';

  // ── Render ────────────────────────────────────────────────────────
  var peakLabel = isPastPeak ? '📊 Peak BAC was' : '📊 Est. Peak BAC';

  var _restoreScroll = saveScroll();
  wrap.innerHTML =
    '<div class="bac-ticker">' +
      '<div class="bac-ticker-label">' +
        '<span>' + peakLabel + '</span>' +
        '<span style="font-size:9px;color:var(--text2);">⚠️ Estimate only · Never drive · Not a breathalyzer</span>' +
      '</div>' +
      '<div class="bac-ticker-main">' +
        '<div class="bac-ticker-val" style="color:' + col + ';">' + displayBAC.toFixed(3) + '</div>' +
        '<div class="bac-ticker-side">' +
          '<div class="bac-ticker-sub">' + statusText + '</div>' +
          '<div class="bac-ticker-eta">' + legalNote + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="bac-bar-wrap">' +
        '<div class="bac-bar-track"><div class="bac-bar-fill" style="width:' + pct.toFixed(1) + '%;background:' + col + ';"></div></div>' +
        '<div class="bac-zones"><span>0.00</span><span>0.08</span><span>0.15</span><span>0.25</span></div>' +
      '</div>' +
      '<div class="hang-risk-wrap" style="margin-top:10px;border-top:1px solid var(--border);padding-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">' +
          '<span style="font-size:11px;font-weight:700;color:var(--text2);text-transform:uppercase;letter-spacing:.06em;">🤕 Tonight\'s Hangover Risk</span>' +
          '<span style="font-size:13px;font-weight:800;color:' + hangCol + ';">' + hangRisk + '% <span style="font-size:11px;font-weight:600;">' + hangLbl + '</span></span>' +
          '<span style="font-size:11px;color:var(--text2);">+1 drink: <span style="font-weight:700;color:' + (marginal >= 15 ? 'var(--red)' : marginal >= 8 ? 'var(--amber)' : 'var(--text2)') + ';">+' + marginal + '%</span></span>' +
        '</div>' +
        '<div class="bac-bar-track">' +
          '<div style="height:100%;border-radius:4px;background:' + hangCol + ';width:' + hangRisk + '%;transition:width .5s ease;"></div>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;margin-top:5px;flex-wrap:wrap;gap:4px;">' +
          '<span style="font-size:10px;color:var(--text2);">' + factorStr + '</span>' +
          (tipStr ? '<span style="font-size:10px;color:' + hangCol + ';font-weight:600;">' + tipStr + '</span>' : '') +
        '</div>' +
      '</div>' +
      '<div style="font-size:9px;color:var(--text2);margin-top:6px;">' + basisNote + '</div>' +
    '</div>';
  _restoreScroll();

  } catch(err) {
    console.warn('[BAC]', err);
    wrap.innerHTML = '<div class="bac-ticker"><div class="bac-ticker-label"><span>📊 Est. Peak BAC</span></div>' +
      '<div style="font-size:12px;color:var(--text2);padding:4px 0;">Error: ' + (err.message||err) + '</div></div>';
  }
}


function debounce(){clearTimeout(saveT);saveT=setTimeout(()=>{persistLive();toast('saved');updateBACTicker();renderGoalCheck();},400);}

function persistLive(){
  live={
    id:live?live.id:Date.now(),
    date:document.getElementById('log-date').value,
    start:document.getElementById('log-start').value,
    end:document.getElementById('log-end').value,
    dow:new Date((document.getElementById('log-date').value||new Date().toISOString().split('T')[0])+'T12:00:00').getDay(),
    dc:{...dc},dd:JSON.parse(JSON.stringify(dd)),
    bars:parseInt(document.getElementById('v-bars').textContent)||1,
    water:parseInt(document.getElementById('v-water').textContent)||0,
    steps:parseInt(document.getElementById('v-steps').value)||0,
    bac:[...bac],hr:[...hr],drinkTimeline:[...drinkTimeline],drinkLog:JSON.parse(JSON.stringify(drinkLog)),
    fbefore:parseInt(document.getElementById('food-before').value)||0,
    fduring:parseInt(document.getElementById('food-during').value)||0,
    fafter:parseInt(document.getElementById('food-after').value)||0,
    cbefore:parseInt(document.getElementById('cal-before').value)||0,
    cduring:parseInt(document.getElementById('cal-during').value)||0,
    cafter:parseInt(document.getElementById('cal-after').value)||0,
    venues:[...venues],venueOther:document.getElementById('venue-other').value,setting,
    taggedFriends:[...taggedFriends],
    peopleCount,
    hangover:null,symptomRanks:{},sleep:null,remedies:[],effectiveness:null,rsteps:null,
    user,score:null,closed:false
  };
  live._ts = Date.now(); live.lastEdit = Date.now();
  ls('sl_l',live);updateBanner();
}

function updateBanner(){
  const el=document.getElementById('active-banner');
  if(!live){el.innerHTML='';return;}
  const tot=totDrinks();
  const vl=venues.filter(v=>v!=='Other').join(', ')+(venues.includes('Other')&&document.getElementById('venue-other').value?' + '+document.getElementById('venue-other').value:'');
  el.innerHTML=`<div class="live-banner"><div><div class="live-banner-label"><span class="live-pip" style="display:inline-block;"></span> Live Session</div><div class="live-banner-meta">${live.date||'today'} · ${tot} drinks${peopleCount>1?' · '+peopleCount+' people':''}${vl?' · '+vl:''}</div></div><button class="live-banner-close" onclick="closeSession()">Close</button></div>`;
}

function calcDur(s,e){if(!s||!e)return null;const[sh,sm]=s.split(':').map(Number),[eh,em]=e.split(':').map(Number);let m=(eh*60+em)-(sh*60+sm);if(m<0)m+=1440;return Math.round(m/6)/10;}

function closeSession(){
  if(!live){alert('No active session.');return;}
  // Auto-fill end time if blank
  const endEl=document.getElementById('log-end');
  if(!endEl.value){
    const now=new Date();
    endEl.value=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  }
  persistLive();live.closed=true;live.duration=calcDur(live.start,live.end);
  const closedSession={...live};
  sessions.unshift(live);ls('sl_s',sessions);ls('sl_l',null);live=null;
  document.getElementById('live-pip').style.display='none';
  document.getElementById('live-form').style.display='none';
  document.getElementById('start-screen').style.display='flex';
  var _cb=document.getElementById('continue-session-btn');if(_cb)_cb.style.display='none';
  stopBACTicker();showFAB(false);closeNavFab();
  // Full reset: clear all session form state
  initFresh();
  // Also clear the BAC ticker wrap
  var bw=document.getElementById('bac-ticker-wrap');if(bw)bw.innerHTML='';
  // Scroll content to top
  var ac=document.getElementById('app-content');if(ac)ac.scrollTop=0;
  refresh();updateLinked();
  go('recovery');
  setTimeout(()=>showPostSessionPrediction(closedSession),300);
  toast('Session closed — log recovery!',2500);
}


// ─── SESSION MODE (live vs backlog) ──────────────────────────────
let _sessionMode = 'live'; // 'live' | 'backlog'
function setSessionMode(mode) {
  _sessionMode = mode;
  const liveBtn    = document.getElementById('mode-live');
  const backlogBtn = document.getElementById('mode-backlog');
  const desc       = document.getElementById('start-mode-desc');
  if (liveBtn) {
    liveBtn.style.background   = mode === 'live' ? 'var(--purple)' : 'var(--bg3)';
    liveBtn.style.color        = mode === 'live' ? '#fff' : 'var(--text2)';
  }
  if (backlogBtn) {
    backlogBtn.style.background = mode === 'backlog' ? 'var(--purple)' : 'var(--bg3)';
    backlogBtn.style.color      = mode === 'backlog' ? '#fff' : 'var(--text2)';
  }
  if (desc) {
    desc.textContent = mode === 'live'
      ? 'Track drinks, food & hydration in real time.'
      : 'Log a session from a previous night. Fill in the date and times.';
  }
}

function confirmNew(){
  if(live&&totDrinks()>0){
    if(!confirm('Close current session and start fresh?'))return;
    closeSession();
    setTimeout(()=>{live=null;ls('sl_l',null);initFresh();_applySessionMode();},100);
    return;
  }
  live=null;ls('sl_l',null);initFresh();
  _applySessionMode();
}
function _applySessionMode(){
  if(_sessionMode==='backlog'){
    const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
    document.getElementById('log-date').value=yesterday.toISOString().split('T')[0];
    document.getElementById('log-start').value='';
    document.getElementById('log-end').value='';
    startSession();
    toast('Logging a past session — fill in the date and times',3000);
  } else {
    startSession();
  }
}
function cancelSession(){
  if(totDrinks()>0){
    if(!confirm('Discard this session? All logged drinks will be lost.')) return;
    var _db=document.getElementById('continue-session-btn');if(_db)_db.style.display='none';
  }
  live=null; ls('sl_l',null);
  stopBACTicker(); showFAB(false); closeNavFab();
  drinkLog=[]; drinkTimeline=[];
  DT.forEach(t=>{ dc[t]=0; dd[t]={abv:'',size:'',type:''}; });
  document.getElementById('live-pip').style.display='none';
  document.getElementById('live-form').style.display='none';
  document.getElementById('start-screen').style.display='flex';
  var _cb=document.getElementById('continue-session-btn');if(_cb)_cb.style.display='none';
  go('session');
  initFresh();
  toast('Session discarded');
}

function saveRecovery(){
  // Find the most recent closed session that needs recovery
  const mine=sessions.filter(x=>!user||!x.user||x.user===user);
  const pending=mine.filter(s=>s.closed&&s.hangover==null);
  if(!pending.length){
    // Check if there's a linked session via sl_linked
    const linkedId=ls('sl_linked');
    const linked=linkedId?mine.find(s=>String(s.id)===String(linkedId)):null;
    if(!linked){alert('No session needs recovery right now.');return;}
    var t=linked;
  } else {
    var t=pending[0];
  }
  t.hangover=rec.hangover>=0?rec.hangover:null;
  // Hangover duration: from wake-up time to end time
  const wakeEl=document.getElementById('hang-wake');
  const endEl2=document.getElementById('hang-end');
  if(wakeEl&&endEl2&&wakeEl.value&&endEl2.value){
    const [wh,wm]=wakeEl.value.split(':').map(Number);
    const [eh,em]=endEl2.value.split(':').map(Number);
    let durMin=(eh*60+em)-(wh*60+wm);
    if(durMin<0)durMin+=1440;
    t.hangoverDurationHrs=Math.round(durMin/6)/10;
    t.hangoverWake=wakeEl.value;
    t.hangoverEnd=endEl2.value;
  }
  t.symptomRanks={...rec.symptomRanks};
  t.sleep=rec.sleep||null;
  t.remedies=[...rec.remedies];
  t.effectiveness=parseInt(document.getElementById('eff-sl').value);
  t.rsteps=rec.rsteps||0;
  t.recHR=rec.recHR||null;
  t.notes=document.getElementById('rec-notes').value;
  t.score=optScore(t);
  t.nightScore=nightOutScore(t);
  t.recScore=recoveryScore(t).score;
  if(rec.funRating) t.funRating=rec.funRating;
  // apply hangover/sleep to same-day sessions
  sessions.filter(s=>s.date===t.date&&s.id!==t.id).forEach(s=>{s.hangover=t.hangover;s.sleep=t.sleep;});
  ls('sl_s',sessions);
  ls('sl_linked',null);
  const blank={hangover:-1,symptomRanks:{},sleep:0,remedies:[],rsteps:0,effectiveness:5,notes:''};
  ls('sl_r',blank);rec={...blank};
  // Reset all recovery DOM elements to blank state
  document.querySelectorAll('.h-btn').forEach(function(b){b.classList.remove('on');});
  document.querySelectorAll('.symptom-btn').forEach(function(b){b.classList.remove('on');});
  document.querySelectorAll('.remedy-pill').forEach(function(b){b.classList.remove('sel');});
  var recDetail = document.getElementById('recovery-detail');
  if(recDetail) recDetail.style.display='none';
  var _wakeEl = document.getElementById('hang-wake');if(_wakeEl)_wakeEl.value='';
  var _endEl  = document.getElementById('hang-end');if(_endEl)_endEl.value='';
  var notesEl= document.getElementById('rec-notes');if(notesEl)notesEl.value='';
  var effEl  = document.getElementById('eff-sl');if(effEl)effEl.value=5;
  var rstEl  = document.getElementById('v-rsteps');if(rstEl)rstEl.textContent='0';
  var recHREl= document.getElementById('rec-hr');if(recHREl)recHREl.value='';
  if(typeof updEffLbl==='function')updEffLbl(5);
  // Hide the recovery form and show success state
  document.getElementById('recovery-entry-wrap').style.display='none';
  const successEl=document.getElementById('recovery-success');
  if(successEl){
    successEl.style.display='block';
    successEl.innerHTML='<div style="text-align:center;padding:32px 16px;">' +
      '<div style="font-size:48px;margin-bottom:12px;">🎉</div>' +
      '<div style="font-size:18px;font-weight:800;color:var(--teal);margin-bottom:8px;">Recovery saved!</div>' +
      '<div style="font-size:13px;color:var(--text2);margin-bottom:20px;">Your stats have been updated.</div>' +
      '<button onclick="goStats()" style="padding:12px 28px;border-radius:var(--radius-pill);border:none;background:var(--teal);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:var(--font);">View Stats</button>' +
    '</div>';
  }
  refresh();updateRecoveryBadge();updateRecoveryScoreRing();toast('Recovery saved! 🎉',2500);
}

function updateLinked(){
  // Linked sessions are clickable to show a preview popup
  const el=document.getElementById('linked-session');
  if(!el)return;
  const mine=sessions.filter(x=>!user||!x.user||x.user===user);
  const pending=mine.filter(s=>s.closed&&s.hangover==null);
  const linkedId=ls('sl_linked');
  const linked=linkedId?mine.find(s=>String(s.id)===String(linkedId)):null;
  const x=linked||pending[0]||mine[0];
  if(!x){el.innerHTML='<div class="empty">No sessions yet. Log a session first, then come back to log your recovery.</div>';return;}
  const tot=DT.reduce((a,t)=>a+(x.dc[t]||0),0);
  const vl=(x.venues||[]).filter(v=>v!=='Other').join(', ');
  el.innerHTML=`<div onclick="showSessionPreview('${x.id}')" style="cursor:pointer;">
  <div style="font-size:14px;font-weight:700;color:var(--text0);">${x.date}${x.start?' · '+x.start:''}${x.end?' – '+x.end:''}</div>
  <div class="badges" style="margin-top:7px;"><span class="badge b-purple">${tot} drinks</span><span class="badge b-teal">${x.bars||0} venues · ${x.water||0}W</span>${vl?'<span class="badge b-gray">'+vl+'</span>':''}${x.hangover!=null?'<span class="badge b-teal">recovery logged ✓</span>':'<span class="badge b-amber">tap for summary · awaiting recovery</span>'}</div>
</div>
<button onclick="deleteLinkedSession('${x.id}')" style="margin-top:10px;width:100%;padding:8px;border-radius:var(--radius-sm);border:1px solid var(--red);background:transparent;color:var(--red);font-size:12px;font-weight:600;cursor:pointer;font-family:var(--font);">🗑️ Delete this session</button>`;
}

// nightOutScore removed — stub kept for old session data compatibility
function nightOutScore(s){ return null; }



// ─── RECOVERY SCORE FILTER ───────────────────────────────────────
let _recFilter = '90'; // default last 90 days
let _recSessionId = null;

function setRecFilter(filter) {
  _recFilter = filter;
  _recSessionId = null;

  // Update button styles
  ['all','30','90','session','custom'].forEach(f => {
    const btn = document.getElementById('rf-' + f);
    if (!btn) return;
    const active = f === filter;
    btn.style.background    = active ? 'var(--teal)' : 'var(--bg3)';
    btn.style.color         = active ? '#fff' : 'var(--text2)';
    btn.style.borderColor   = active ? 'var(--teal)' : 'var(--border-md)';
  });

  const picker = document.getElementById('rec-session-picker');
  if (picker) picker.style.display = filter === 'session' ? 'block' : 'none';
  const datePicker = document.getElementById('rec-date-picker');
  if (datePicker) datePicker.style.display = filter === 'custom' ? 'flex' : 'none';

  if (filter === 'session') {
    // Populate session dropdown
    const sel = document.getElementById('rec-session-select');
    if (sel) {
      const mine = sessions.filter(x => !user || !x.user || x.user === user)
        .filter(s => s.recScore != null || s.hangover != null);
      sel.innerHTML = '<option value="">Select a session…</option>' +
        mine.map(s => {
          const tot = DT.reduce((a,t)=>a+(s.dc[t]||0),0);
          const sc = s.recScore || recoveryScore(s).score;
          return '<option value="' + s.id + '">' + (s.date||'Unknown') + ' · ' + tot + ' drinks · ' + sc + '/100</option>';
        }).join('');
    }
  } else {
    updateRecoveryScoreRing();
  }
}

function applySessionFilter() {
  const sel = document.getElementById('rec-session-select');
  if (!sel || !sel.value) return;
  _recSessionId = sel.value;
  updateRecoveryScoreRing();
}

// ─── RECOVERY SCORE RING ─────────────────────────────────────────
function updateRecoveryScoreRing() {
  const numEl  = document.getElementById('rec-score-num');
  const arcEl  = document.getElementById('rec-arc');
  const descEl = document.getElementById('rec-score-desc');
  const subEl  = document.getElementById('rec-score-sub');
  if (!numEl || !arcEl) return;

  const mine = sessions.filter(x=>!user||!x.user||x.user===user);
  // Backfill recScore for sessions that have hangover but no stored score
  mine.filter(x=>x.recScore==null&&x.hangover!=null).forEach(x=>{x.recScore=recoveryScore(x).score;});

  let score = null;
  let subLabel = '';

  if (_recFilter === 'session' && _recSessionId) {
    // Single session view
    const s = mine.find(x => String(x.id) === String(_recSessionId));
    if (s) {
      score = s.recScore != null ? s.recScore : (s.hangover != null ? recoveryScore(s).score : null);
      subLabel = s.date || '';
    }
  } else {
    // Aggregate: filter by date range then average
    const now = new Date();
    let filtered = mine.filter(x => x.recScore != null);
    if (_recFilter === '30') {
      const cutoff = new Date(now - 30 * 86400000).toISOString().split('T')[0];
      filtered = filtered.filter(x => (x.date||'') >= cutoff);
      subLabel = 'Last 30 days · ' + filtered.length + ' session' + (filtered.length !== 1 ? 's' : '');
    } else if (_recFilter === '90') {
      const cutoff = new Date(now - 90 * 86400000).toISOString().split('T')[0];
      filtered = filtered.filter(x => (x.date||'') >= cutoff);
      subLabel = 'Last 90 days · ' + filtered.length + ' session' + (filtered.length !== 1 ? 's' : '');
    } else if (_recFilter === 'custom') {
      const fromEl = document.getElementById('rec-date-from');
      const toEl   = document.getElementById('rec-date-to');
      const from   = fromEl ? fromEl.value : '';
      const to     = toEl   ? toEl.value   : '';
      if (from) filtered = filtered.filter(x => (x.date||'') >= from);
      if (to)   filtered = filtered.filter(x => (x.date||'') <= to);
      subLabel = (from||'start') + ' → ' + (to||'today') + ' · ' + filtered.length + ' session' + (filtered.length !== 1 ? 's' : '');
    } else {
      subLabel = 'All time · ' + filtered.length + ' session' + (filtered.length !== 1 ? 's' : '');
    }
    if (filtered.length > 0) {
      score = Math.round(filtered.reduce((a, x) => a + x.recScore, 0) / filtered.length);
    }
  }

  if (score == null) {
    numEl.textContent = '—';
    arcEl.style.strokeDashoffset = '238.8';
    if (descEl) descEl.textContent = 'Save a recovery to see your score.';
    if (subEl)  subEl.textContent = '';
    return;
  }

  numEl.textContent = score;
  const offset = (238.8 * (1 - score / 100)).toFixed(1);
  arcEl.style.strokeDashoffset = offset;
  const col = score >= 75 ? '#2dd4a0' : score >= 50 ? '#5b9cf6' : score >= 30 ? '#f5a623' : '#ff5a5a';
  arcEl.setAttribute('stroke', col);

  const label = score >= 75 ? 'Great recovery 🌟' : score >= 50 ? 'Decent recovery' : score >= 30 ? 'Rough morning' : 'Bad night 😵';
  if (descEl) descEl.textContent = label + ' · Factors: hangover, hydration, food, sleep, HR.';
  if (subEl)  subEl.textContent  = subLabel;
}

// ─── RECOVERY SCORE (health-focused, 0-100) ───
// How well you set yourself up to feel good the next day
function recoveryScore(s){
  const tot=DT.reduce((a,t)=>a+(s.dc[t]||0),0);
  const hangLogged=s.hangover!=null&&s.hangover>=0;
  const hang=hangLogged?s.hangover:null;

  // hang=0 always = 100, perfect outcome = perfect score
  if(hang===0) return {score:100, hasRecovery:true};

  // Floors (base with no wellness) and ceilings (max with perfect wellness)
  // Every tier is reachable: 90s need hang=1+great data, 80s hang=1+good data,
  // 70s need hang=2+great data, etc.
  var floors   = [100, 70, 50, 30, 15, 5];
  var ceilings = [100, 92, 75, 55, 35, 20];
  var base    = hang!=null ? floors[hang]   : 55;
  var ceiling = hang!=null ? ceilings[hang] : 72;
  var gap = ceiling - base;

  // Wellness fills the gap between floor and ceiling
  var sleepRaw  = s.sleep ? ((s.sleep-1)/4) : null;
  var sleepFill = sleepRaw!=null ? sleepRaw*0.45 : 0.15;
  var hydRaw    = tot>0 ? Math.min(1,(s.water||0)/(tot*0.6)) : 1;
  var hydFill   = hydRaw*0.30;
  var foodRaw   = Math.min(1,((s.fbefore||0)*0.6+(s.fduring||0)*0.3+(s.fafter||0)*0.1)/3);
  var foodFill  = foodRaw*0.15;
  var hrRaw     = s.recHR ? Math.max(0,Math.min(1,1-(s.recHR-55)/40)) : null;
  var bonus     = (hrRaw!=null?hrRaw*0.05:0)+((s.rsteps||0)>=3000?0.05:(s.rsteps||0)>=1000?0.02:0);
  var fill      = Math.min(1, sleepFill+hydFill+foodFill+bonus);

  return {score:Math.round(Math.min(ceiling, base+gap*fill)), hasRecovery:hangLogged};
}

function optScore(s){
  const r=recoveryScore(s);
  return r.score;
}

function openRecoveryForSession(id){
  const idx=sessions.findIndex(s=>String(s.id)===String(id));
  if(idx<0)return;
  const s=sessions[idx];
  // Don't reorder sessions — just link and navigate
  ls('sl_linked',s.id);
  go('recovery');
  updateLinked();
  toast('Log recovery for '+s.date,2000);
}

function updateRecoveryBadge(){
  const mine=sessions.filter(x=>!user||!x.user||x.user===user);
  const pending=mine.some(s=>s.hangover==null&&s.closed);
  ['nav-circle-recovery'].forEach(id=>{
    const el=document.getElementById(id);
    if(!el)return;
    let badge=el.querySelector('.rec-pending-badge');
    if(pending&&!badge){badge=document.createElement('div');badge.className='rec-pending-badge';badge.style.cssText='position:absolute;top:-2px;right:-2px;width:10px;height:10px;border-radius:50%;background:var(--amber);border:2px solid var(--bg0);';el.style.position='relative';el.appendChild(badge);}
    else if(!pending&&badge)badge.remove();
  });
  const bnb=document.getElementById('bnb-recovery');
  if(bnb){
    let badge=bnb.querySelector('.rec-pending-badge');
    if(pending&&!badge){badge=document.createElement('div');badge.className='rec-pending-badge';badge.style.cssText='position:absolute;top:2px;right:6px;width:8px;height:8px;border-radius:50%;background:var(--amber);';bnb.style.position='relative';bnb.appendChild(badge);}
    else if(!pending&&badge)badge.remove();
  }
  const recBanner=document.getElementById('recovery-pending-banner');
  if(recBanner){
    const firstPending=mine.find(s=>s.hangover==null&&s.closed);
    if(firstPending){
      recBanner.style.display='block';
      recBanner.innerHTML=`<div style="background:var(--amber-dim);border:1.5px solid var(--amber);border-radius:var(--radius);padding:12px 16px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;"><div><div style="font-size:11px;font-weight:700;color:var(--amber);text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px;">⏳ Recovery pending</div><div style="font-size:13px;font-weight:600;color:var(--text0);">${firstPending.date} needs logging</div></div><button style="font-size:12px;font-weight:700;padding:7px 14px;border-radius:var(--radius-pill);border:none;background:var(--amber);color:#fff;cursor:pointer;font-family:var(--font);" onclick="openRecoveryForSession('${firstPending.id}')">Log now</button></div>`;
    } else {
      recBanner.style.display='none';
    }
  }
}

function openEditModal(id){
  const idx=sessions.findIndex(s=>String(s.id)===String(id));
  if(idx<0){toast('Session not found');return;}
  openEdit(idx);
}
function openEdit(i){
  editIdx=i;const s=sessions[i];
  const tot=DT.reduce((a,t)=>a+(s.dc[t]||0),0);
  window._editDrinks=null;
  document.getElementById('edit-body').innerHTML=`
    <div class="input-label">Date</div>
    <input type="date" id="ed-date" value="${s.date||''}" style="margin-bottom:10px;">
    <div class="time-row" style="margin-top:0;margin-bottom:10px;">
      <div><div class="input-label">Start</div><input type="time" id="ed-start" value="${s.start||''}"></div>
      <div><div class="input-label">End</div><input type="time" id="ed-end" value="${s.end||''}"></div>
    </div>

    <div class="input-label">Drinks</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px;">
      ${DT.map(t=>`<div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px 10px;">
        <span style="font-size:13px;color:var(--text1);">${t}</span>
        <input type="number" min="0" max="50" value="${s.dc&&s.dc[t]!=null?s.dc[t]:0}" style="width:52px;text-align:center;padding:4px;font-size:14px;" onchange="if(!window._editDrinks)window._editDrinks={};window._editDrinks['${t}']=Math.max(0,parseInt(this.value)||0)">
      </div>`).join('')}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
      <div><div class="input-label">Waters 💧</div><input type="number" id="ed-water" min="0" max="50" value="${s.water||0}"></div>
      <div><div class="input-label">People 👥</div><input type="number" id="ed-people" min="1" max="50" value="${s.peopleCount||1}"></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
      <div><div class="input-label">Venues visited</div><input type="number" id="ed-bars" min="0" max="20" value="${s.bars||0}"></div>
      <div><div class="input-label">Steps</div><input type="number" id="ed-steps" min="0" value="${s.steps||''}"></div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px;">
      <div><div class="input-label">Food before</div><select id="ed-fbefore">${FOOD.map((f,i)=>`<option value="${i}"${(s.fbefore||0)===i?' selected':''}>${f}</option>`).join('')}</select></div>
      <div><div class="input-label">Food during</div><select id="ed-fduring">${FOOD.map((f,i)=>`<option value="${i}"${(s.fduring||0)===i?' selected':''}>${f}</option>`).join('')}</select></div>
      <div><div class="input-label">Food after</div><select id="ed-fafter">${FOOD.map((f,i)=>`<option value="${i}"${(s.fafter||0)===i?' selected':''}>${f}</option>`).join('')}</select></div>
    </div>

    <div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:10px;">
      <div class="card-title teal" style="margin-bottom:8px;">😴 Recovery</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
        <div><div class="input-label">Hangover (0-5)</div><input type="number" id="ed-hangover" min="0" max="5" value="${s.hangover!=null?s.hangover:''}" placeholder="not logged"></div>
        <div><div class="input-label">Sleep quality (1-5)</div><input type="number" id="ed-sleep" min="1" max="5" value="${s.sleep||''}" placeholder="not logged"></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
        <div><div class="input-label">Morning HR (bpm)</div><input type="number" id="ed-rechr" min="30" max="220" value="${s.recHR||''}" placeholder="optional"></div>
        <div><div class="input-label">HRV (ms)</div><input type="number" id="ed-hrv" min="0" max="200" value="${s.hrv||''}" placeholder="optional"></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div><div class="input-label">Recovery steps</div><input type="number" id="ed-rsteps" min="0" value="${s.rsteps||''}" placeholder="next day steps"></div>
        <div><div class="input-label">Remedy effectiveness (1-10)</div><input type="number" id="ed-eff" min="1" max="10" value="${s.effectiveness||''}" placeholder="optional"></div>
      </div>
    </div>

    <div style="border-top:1px solid var(--border);margin:12px 0 10px;padding-top:12px;">
      <div class="card-title teal" style="margin-bottom:10px;">😴 Recovery (optional)</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
        <div><div class="input-label">Wake-up time</div><input type="time" id="ed-hang-wake" value="${s.hangoverWake||''}"></div>
        <div><div class="input-label">Felt OK by</div><input type="time" id="ed-hang-end" value="${s.hangoverEnd||''}"></div>
      </div>
      <div class="input-label">Remedies used</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
        ${['Water','Caffeine','Gatorade','Food','Sleep','Pain reliever','Vitamins','Greasy food','Exercise','Fresh air'].map(function(r){
          var sel=(s.remedies||[]).includes(r)?'sel':'';
          return '<button class="remedy-pill ed-remedy-btn '+sel+'" data-r="'+r+'" onclick="toggleEdRemedy(this)">'+r+'</button>';
        }).join('')}
      </div>
    </div>
    <div class="input-label">Notes</div>
    <textarea id="ed-notes" placeholder="Anything to add…" style="margin-bottom:16px;">${s.editNotes||s.notes||''}</textarea>
    <button class="btn-primary" onclick="saveEdit()">Save Changes</button>
    <button class="btn-danger" onclick="deleteSession(${i})">Delete session</button>`;
  document.getElementById('edit-modal').classList.add('open');
}

function saveEdit(){
  if(editIdx<0)return;
  const s=sessions[editIdx];
  s.date=document.getElementById('ed-date').value;
  s.start=document.getElementById('ed-start').value;
  s.end=document.getElementById('ed-end').value;
  s.water=parseInt(document.getElementById('ed-water').value)||0;
  s.bars=parseInt(document.getElementById('ed-bars').value)||0;
  s.peopleCount=parseInt(document.getElementById('ed-people').value)||1;
  s.steps=parseInt(document.getElementById('ed-steps').value)||0;
  s.fbefore=parseInt(document.getElementById('ed-fbefore').value)||0;
  s.fduring=parseInt(document.getElementById('ed-fduring').value)||0;
  s.fafter=parseInt(document.getElementById('ed-fafter').value)||0;
  const hangVal=document.getElementById('ed-hangover').value;
  s.hangover=hangVal!==''?Math.min(5,Math.max(0,parseInt(hangVal))):null;
  const sleepVal=document.getElementById('ed-sleep').value;
  s.sleep=sleepVal!==''?Math.min(5,Math.max(1,parseInt(sleepVal))):null;
  const recHRVal=document.getElementById('ed-rechr').value;
  s.recHR=recHRVal!==''?parseInt(recHRVal):null;
  const hrvVal=document.getElementById('ed-hrv').value;
  s.hrv=hrvVal!==''?parseInt(hrvVal):null;
  const rstepsVal=document.getElementById('ed-rsteps').value;
  s.rsteps=rstepsVal!==''?parseInt(rstepsVal):null;
  const effVal=document.getElementById('ed-eff').value;
  s.effectiveness=effVal!==''?parseInt(effVal):null;
  // Hangover duration
  const hwake=document.getElementById('ed-hang-wake').value;
  const hend=document.getElementById('ed-hang-end').value;
  if(hwake&&hend){
    const wm=hwake.split(':').map(Number),em=hend.split(':').map(Number);
    var dur=(em[0]*60+em[1])-(wm[0]*60+wm[1]);
    if(dur<0)dur+=1440;
    s.hangoverDurationHrs=Math.round(dur/6)/10;
    s.hangoverWake=hwake;s.hangoverEnd=hend;
  }
  // Remedies from checkboxes
  var editRemedies=[];
  document.querySelectorAll('.ed-remedy-btn.sel').forEach(function(b){editRemedies.push(b.dataset.r);});
  if(editRemedies.length)s.remedies=editRemedies;
  s.editNotes=document.getElementById('ed-notes').value;
  s.duration=calcDur(s.start,s.end);
  s.dow=new Date(s.date+'T12:00:00').getDay();
  if(window._editDrinks){if(!s.dc)s.dc={};Object.entries(window._editDrinks).forEach(([t,v])=>{s.dc[t]=v;});window._editDrinks=null;}
  s.nightScore=null;s.recScore=recoveryScore(s).score;s.score=s.recScore;
  ls('sl_s',sessions);closeModal();refresh();updateRecoveryBadge();toast('Session updated');
}

function deleteSession(i){
  if(!confirm('Delete this session?'))return;
  sessions.splice(i,1);ls('sl_s',sessions);closeModal();refresh();toast('Session deleted');
}

function closeModal(){document.getElementById('edit-modal').classList.remove('open');editIdx=-1;}

// ─── SESSION HISTORY RENDERER ───

// ─── HISTORY SORT ────────────────────────────────────────────────
let _historySort = 'date-desc'; // default: newest first

function setHistorySort(val) {
  _historySort = val;
  ls('ds_history_sort', val);
  if(_historyView === 'list') renderSessions();
}

function renderSessions(){
  const el = document.getElementById('session-list');
  if(!el) return;
  const mine = sessions.filter(x=>!user||!x.user||x.user===user);
  if(!mine.length){ el.innerHTML='<div class="empty">No completed sessions yet.</div>'; return; }

  // Sort sessions before grouping
  const sorted = [...mine].sort((a, b) => {
    const totA = DT.reduce((s,t)=>s+(a.dc[t]||0),0);
    const totB = DT.reduce((s,t)=>s+(b.dc[t]||0),0);
    switch(_historySort) {
      case 'date-asc':      return (a.date||'').localeCompare(b.date||'');
      case 'drinks-desc':   return totB - totA;
      case 'drinks-asc':    return totA - totB;
      case 'hangover-desc': return ((b.hangover!=null?b.hangover:-1)) - ((a.hangover!=null?a.hangover:-1));
      case 'hangover-asc':  return ((a.hangover!=null?a.hangover:99)) - ((b.hangover!=null?b.hangover:99));
      case 'score-desc':    return ((b.recScore!=null?b.recScore:-1)) - ((a.recScore!=null?a.recScore:-1));
      case 'score-asc':     return ((a.recScore!=null?a.recScore:99)) - ((b.recScore!=null?b.recScore:99));
      default:              return (b.date||'').localeCompare(a.date||''); // date-desc
    }
  });

  // Group same-day sessions together (preserving sort order within days)
  const groups = {};
  const dateOrder = [];
  sorted.forEach(s=>{
    const d=s.date||'unknown';
    if(!groups[d]){ groups[d]=[]; dateOrder.push(d); }
    groups[d].push(s);
  });
  // Deduplicate dateOrder while preserving first-seen order
  const sortedDates = [...new Set(dateOrder)];

  el.innerHTML = sortedDates.map(date=>{
    const ds = groups[date];
    const isGrouped = ds.length > 1;

    // Helper: render one session row (used for both single and grouped)
    function sessionRow(s, compact) {
      const tot   = DT.reduce((a,t)=>a+(s.dc[t]||0),0);
      const hang  = s.hangover!=null&&s.hangover>=0 ? s.hangover : null;
      const hangCol = hang==null?'var(--text2)':hangColor(hang);
      const recSc = s.recScore!=null ? s.recScore : null;
      const typeList = DT.filter(t=>(s.dc[t]||0)>0).map(t=>`${s.dc[t]} ${t}`).join(', ');
      const timeStr = s.start ? s.start + (s.end ? '–'+s.end : '') : '';
      if (compact) {
        // Sub-row inside a grouped day — shows each session individually
        return `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid var(--border);">
          <div style="flex:1;min-width:0;">
            <div style="font-size:12px;font-weight:700;color:var(--text1);">${timeStr||'Session '+(ds.indexOf(s)+1)}</div>
            <div style="font-size:11px;color:var(--text2);margin-top:1px;">${typeList||'No drinks'} · ${s.water||0}W 💧</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            ${recSc!=null?`<span style="font-size:11px;font-weight:700;color:var(--teal);">💚${recSc}</span>`:''}
            ${hang!=null?`<span style="font-size:11px;font-weight:700;color:${hangCol};">🤕${hang}/5</span>`:
              '<span style="font-size:10px;color:var(--amber);">no recovery</span>'}
            <button onclick="event.stopPropagation();openEditModal('${s.id}')"
              style="padding:4px 10px;border-radius:var(--radius-sm);border:1px solid var(--border-md);background:var(--bg3);color:var(--text2);font-size:11px;font-weight:600;cursor:pointer;font-family:var(--font);">Edit</button>
          </div>
        </div>`;
      } else {
        // Full single-session card
        const venues = (s.venues||[]).filter(v=>v!=='Other').join(', ');
        const dur = s.duration ? ' · '+s.duration.toFixed(1)+'h' : '';
        return `<div class="session-card" onclick="openEditModal('${s.id}')">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div>
              <div style="font-size:14px;font-weight:700;color:var(--text0);">${date}</div>
              <div style="font-size:12px;color:var(--text2);margin-top:2px;">${typeList||'No drinks logged'}${dur}</div>
              ${venues?`<div style="font-size:11px;color:var(--text2);margin-top:2px;">📍 ${venues}</div>`:''}
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0;">
              ${recSc!=null?`<div style="font-size:11px;font-weight:700;color:var(--teal);">💚 ${recSc}</div>`:''}
              ${hang!=null?`<div style="font-size:11px;font-weight:700;color:${hangCol};">🤕 ${hang}/5</div>`:''}
            </div>
          </div>
          <div class="badges" style="margin-top:8px;flex-wrap:wrap;">
            <span class="badge b-purple">${tot} drink${tot!==1?'s':''}</span>
            <span class="badge b-teal">${s.water||0}W 💧</span>
            ${hang==null?'<span class="badge b-amber">log recovery →</span>':''}
          </div>
        </div>`;
      }
    }

    if (!isGrouped) {
      return sessionRow(ds[0], false);
    }

    // Grouped day: show summary header + individual sub-rows, each with own Edit button
    const tot   = ds.reduce((a,s)=>a+DT.reduce((b,t)=>b+(s.dc[t]||0),0),0);
    const water  = ds.reduce((a,s)=>a+(s.water||0),0);
    const anyPendingRec = ds.some(s=>s.hangover==null);

    return `<div class="session-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <div>
          <div style="font-size:14px;font-weight:700;color:var(--text0);">${date} <span style="font-size:11px;color:var(--purple);font-weight:600;">${ds.length} sessions</span></div>
          <div style="font-size:11px;color:var(--text2);margin-top:2px;">${tot} drinks total · ${water}W 💧</div>
        </div>
        ${anyPendingRec?'<span class="badge b-amber" style="font-size:10px;">recovery needed</span>':''}
      </div>
      ${ds.map(s=>sessionRow(s,true)).join('')}
    </div>`;
  }).join('');
}

function refresh(){
  renderSessions(); // always re-render history list
  updateRecoveryScoreRing();
  renderCliffCard();
  renderHangByDrinks();
  const mine=sessions.filter(x=>!user||!x.user||x.user===user);
  document.getElementById('s-count').textContent=mine.length;
  var pfsc=document.getElementById('prof-sessions-count');if(pfsc)pfsc.textContent=mine.length;
  var pffc=document.getElementById('prof-friends-count');if(pffc)pffc.textContent=friends.length;
  var withFunR2=mine.filter(function(x){return x.funRating;});
  var pfaf=document.getElementById('prof-avg-fun');if(pfaf)pfaf.textContent=withFunR2.length?(withFunR2.reduce(function(a,x){return a+x.funRating;},0)/withFunR2.length).toFixed(1):'—';
  var pfah=document.getElementById('prof-avg-hang');
  var _pah=getAvgHangover(mine);
  if(pfah)pfah.textContent=_pah!=null?_pah.toFixed(1)+'/5':'—';
  updateLinked();
  if(!mine.length){
    document.getElementById('profile-stats').innerHTML='<div class="empty">Log sessions to see your stats.</div>';
    return;
  }
  // ── PROFILE STATS CARD ──
  // Rendered here so profile tab always shows real data
  const _tots=mine.map(s=>DT.reduce((a,t)=>a+(s.dc[t]||0),0));
  const _avgD=(_tots.reduce((a,v)=>a+v,0)/mine.length).toFixed(1);
  const _wDur=mine.filter(x=>x.duration&&x.duration>0);
  const _avgDPH=_wDur.length?(_wDur.reduce((a,x)=>a+(DT.reduce((b,t)=>b+(x.dc[t]||0),0)/x.duration),0)/_wDur.length):null;
  const _wH=mine.filter(x=>x.hangover!=null&&x.hangover>=0);
  const _avgH=_wH.length?(_wH.reduce((a,x)=>a+x.hangover,0)/_wH.length).toFixed(1):null;
  // Hangover duration: hours from wake to feeling ok
  const _wHangDur=mine.filter(x=>x.hangoverDurationHrs!=null&&x.hangoverDurationHrs>0);
  const _avgHangDur=_wHangDur.length?(_wHangDur.reduce((a,x)=>a+x.hangoverDurationHrs,0)/_wHangDur.length).toFixed(1):null;
  // Drinks per hangover hour correlation
  const _drinkHangCorr=_wHangDur.length>2?(()=>{
    const pairs=_wHangDur.map(x=>({d:DT.reduce((a,t)=>a+(x.dc[t]||0),0),h:x.hangoverDurationHrs}));
    const avgD2=pairs.reduce((a,p)=>a+p.d,0)/pairs.length;
    const avgH2=pairs.reduce((a,p)=>a+p.h,0)/pairs.length;
    return pairs.reduce((a,p)=>a+(p.d-avgD2)*(p.h-avgH2)/pairs.length,0) > 0 ? 'positive' : 'negative';
  })():null;
  const _wRec=mine.filter(x=>x.recScore!=null);
  const _avgRec=_wRec.length?Math.round(_wRec.reduce((a,x)=>a+x.recScore,0)/_wRec.length):null;
  const _wSl=mine.filter(x=>x.sleep);
  const _avgSl=_wSl.length?(_wSl.reduce((a,x)=>a+x.sleep,0)/_wSl.length).toFixed(1):null;
  const _wW=mine.reduce((a,x)=>a+(x.water||0),0)/mine.length;
  const _hydR=parseFloat(_avgD)>0?(_wW/parseFloat(_avgD)).toFixed(2):null;
  const _totalDrinks=_tots.reduce((a,v)=>a+v,0);
  const _SUGARY=['Cocktails','Seltzers','Cider'];
  const _sugPct=_totalDrinks>0?Math.round(mine.reduce((a,s)=>a+_SUGARY.reduce((b,t)=>b+(s.dc[t]||0),0),0)/_totalDrinks*100):0;
  const _statRows=[
    ['Sessions',mine.length,'var(--purple)'],
    ['Avg drinks/night',_avgD,'var(--amber)'],
    ['Avg hangover',_avgH!=null?_avgH+'/5':'—','var(--red)'],
    ['Avg recovery',_avgRec!=null?_avgRec+'/100':'—','var(--teal)'],
    ['Drinks/hr',_avgDPH?_avgDPH.toFixed(2)+'/hr':'—','var(--blue)'],
    ['Hydration',_hydR?_hydR+'x':'—','var(--teal)'],
    ['Avg sleep',_avgSl?_avgSl+'/5':'—','var(--purple)'],
    ['Sugary %',_sugPct+'%',_sugPct>40?'var(--red)':_sugPct>20?'var(--amber)':'var(--teal)'],
  ];
  document.getElementById('profile-stats').innerHTML=
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">'+
    _statRows.map(function(r){
      return '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;text-align:center;">'+
        '<div style="font-size:20px;font-weight:800;color:'+r[2]+';">'+r[1]+'</div>'+
        '<div style="font-size:10px;color:var(--text2);margin-top:3px;font-weight:600;">'+r[0]+'</div>'+
      '</div>';
    }).join('')+
    '</div>';

  // ── SUGARY DRINK TYPES (Cocktails, Seltzers, Cider + shots w/ mixers flagged) ──
  const SUGARY_TYPES=['Cocktails','Seltzers','Cider'];

  // ── CORE TOTALS ──
  const tots=mine.map(s=>DT.reduce((a,t)=>a+(s.dc[t]||0),0));
  const avgD=(tots.reduce((a,v)=>a+v,0)/mine.length);
  const avgDStr=avgD.toFixed(1);
  const avgW=mine.reduce((a,x)=>a+(x.water||0),0)/mine.length;
  const hydR=avgD>0?(avgW/avgD).toFixed(2):'—';
  document.getElementById('s-drinks').textContent=avgDStr;
  document.getElementById('s-hyd').textContent=hydR==='—'?'—':hydR+'x';

  // ── DRINKS PER HOUR ──
  const wDur=mine.filter(x=>x.duration&&x.duration>0);
  const avgDPH=wDur.length?(wDur.reduce((a,x)=>a+(DT.reduce((b,t)=>b+(x.dc[t]||0),0)/x.duration),0)/wDur.length):null;
  document.getElementById('s-dph').textContent=avgDPH?avgDPH.toFixed(1)+'/hr':'—';
  document.getElementById('kpi-dph').textContent=avgDPH?avgDPH.toFixed(2)+' drinks/hr':'—';
  document.getElementById('kpi-dpses').textContent=avgDStr+' drinks';
  if(wDur.length)document.getElementById('kpi-dur').textContent=(wDur.reduce((a,x)=>a+x.duration,0)/wDur.length).toFixed(1)+'h';

  // ── VENUES PER SESSION ──
  const wVen=mine.filter(x=>x.bars>0);
  const avgVen=wVen.length?(wVen.reduce((a,x)=>a+(x.bars||0),0)/wVen.length):null;
  document.getElementById('s-venues').textContent=avgVen?avgVen.toFixed(1):'—';
  document.getElementById('kpi-venues').textContent=avgVen?avgVen.toFixed(1)+' venues/session':'—';

  // ── SUGARY DRINK % ──
  const totalDrinks=tots.reduce((a,v)=>a+v,0);
  const totalSugary=mine.reduce((a,s)=>a+SUGARY_TYPES.reduce((b,t)=>b+(s.dc[t]||0),0),0);
  const sugaryPct=totalDrinks>0?Math.round(totalSugary/totalDrinks*100):0;
  document.getElementById('s-sugary').textContent=sugaryPct+'%';
  document.getElementById('kpi-sugary').textContent=sugaryPct+'% of all drinks';
  const avgWater=mine.reduce((a,x)=>a+(x.water||0),0)/mine.length;
  const avgDrinks2=mine.reduce((a,x)=>a+DT.reduce((b,t)=>b+(x.dc[t]||0),0),0)/mine.length;
  const hydKPI=avgDrinks2>0?(avgWater/avgDrinks2).toFixed(2):'—';
  var hydEl=document.getElementById('kpi-hyd');if(hydEl)hydEl.textContent=hydKPI==='—'?'—':hydKPI+'x';

  // ── HANGOVER ──
  const wH=mine.filter(x=>x.hangover!=null&&x.hangover>=0);
  const _avgHangRaw = getAvgHangover(mine);
  const avgH = _avgHangRaw != null ? _avgHangRaw.toFixed(1) : '—';
  document.getElementById('s-hang').textContent=avgH!=='—'?avgH+'/5':'—';

  // ── FOOD ──
  const avgFB=mine.reduce((a,x)=>a+(x.fbefore||0),0)/mine.length;
  const avgFD=mine.reduce((a,x)=>a+(x.fduring||0),0)/mine.length;
  const avgFA=mine.reduce((a,x)=>a+(x.fafter||0),0)/mine.length;
  document.getElementById('kpi-fb').textContent=FOOD[Math.round(avgFB)];
  document.getElementById('kpi-fd').textContent=FOOD[Math.round(avgFD)];
  document.getElementById('kpi-fa').textContent=FOOD[Math.round(avgFA)];

  // ── STEPS ──
  const wS=mine.filter(x=>x.steps>0);
  if(wS.length)document.getElementById('kpi-steps').textContent=Math.round(wS.reduce((a,x)=>a+x.steps,0)/wS.length).toLocaleString();

  // ── BAC STATS ──
  const wB=mine.filter(x=>x.bac&&x.bac.length);
  let peaks=[];
  if(wB.length){
    peaks=wB.map(x=>Math.max(...x.bac.map(r=>r.val)));
    document.getElementById('kpi-bac').textContent=(peaks.reduce((a,v)=>a+v,0)/peaks.length).toFixed(3);
    const wBH=wB.filter(x=>x.hangover!=null&&x.hangover>=0);
    if(wBH.length>1){
      const pk=wBH.map(x=>Math.max(...x.bac.map(r=>r.val)));
      const hg=wBH.map(x=>x.hangover);
      const n=pk.length,sx=pk.reduce((a,v)=>a+v,0),sy=hg.reduce((a,v)=>a+v,0);
      const sxy=pk.reduce((a,v,i)=>a+v*hg[i],0),sxx=pk.reduce((a,v)=>a+v*v,0),syy=hg.reduce((a,v)=>a+v*v,0);
      const denom=Math.sqrt((n*sxx-sx*sx)*(n*syy-sy*sy));
      const c=denom?((n*sxy-sx*sy)/denom):NaN;
      document.getElementById('kpi-bac-hang').textContent=isNaN(c)?'—':c.toFixed(2);
    }
  }

  // ── EST. BAC AT SESSION END ──
  // Use stored estimated BAC from closed sessions (computed at close time using Widmark)
  const w=parseFloat(profile.weight)||160;
  const sex=(profile.sex||'male').toLowerCase();
  const r=sex==='female'?0.55:0.68;
  const wKg=w*0.453592;
  const bacEnds=mine.filter(x=>x.duration&&x.duration>0).map(x=>{
    const totalG=calcTotalAlcoholGrams(x.dc||{},x.dd||{});
    const rawBAC=(totalG*100)/(r*wKg*1000);
    const fb=x.fbefore||0,fd=x.fduring||0;
    const foodFactor=1-Math.min(0.40,fb*0.07+fd*0.04);
    return Math.max(0,rawBAC*foodFactor-0.015*x.duration);
  }).filter(v=>v>=0);
  const avgBACEnd=bacEnds.length?(bacEnds.reduce((a,v)=>a+v,0)/bacEnds.length):null;
  if(avgBACEnd!=null){
    document.getElementById('s-bac-end').textContent=avgBACEnd.toFixed(3);
    document.getElementById('kpi-bac-end').textContent=avgBACEnd.toFixed(3);
  }

  // ── PEAK BAC HOUR ──
  const hourCounts={};
  wB.forEach(s=>{
    if(!s.bac||!s.start)return;
    const maxEntry=s.bac.reduce((a,b)=>b.val>a.val?b:a,s.bac[0]);
    if(!maxEntry)return;
    const hr=parseInt(maxEntry.time.split(':')[0]);
    hourCounts[hr]=(hourCounts[hr]||0)+1;
  });
  const peakHourEntry=Object.entries(hourCounts).sort((a,b)=>b[1]-a[1])[0];
  document.getElementById('ins-peak-hour').textContent=peakHourEntry
    ? (parseInt(peakHourEntry[0])>12?(parseInt(peakHourEntry[0])-12)+':00 PM':peakHourEntry[0]+':00 '+( parseInt(peakHourEntry[0])>=12?'PM':'AM'))
    : 'need BAC readings';

  // ── SLEEP ──
  const wSl=mine.filter(x=>x.sleep);
  if(wSl.length)document.getElementById('kpi-sleep').textContent=(wSl.reduce((a,x)=>a+x.sleep,0)/wSl.length).toFixed(1)+'/5';
  const wHDur=mine.filter(x=>x.hangoverDurationHrs&&x.hangoverDurationHrs>0);
  var hangDurEl=document.getElementById('kpi-hang-dur');if(hangDurEl)hangDurEl.textContent=wHDur.length?(wHDur.reduce((a,x)=>a+x.hangoverDurationHrs,0)/wHDur.length).toFixed(1)+'h':'—';
  const wE=mine.filter(x=>x.effectiveness!=null);
  if(wE.length)document.getElementById('kpi-eff').textContent=(wE.reduce((a,x)=>a+x.effectiveness,0)/wE.length).toFixed(1)+'/10';

  // ── HR STATS ──
  const wHR=mine.filter(x=>x.hr&&x.hr.length);
  if(wHR.length){
    const hrPeaks=wHR.map(x=>Math.max(...x.hr.map(r=>r.val)));
    document.getElementById('kpi-hr-peak').textContent=Math.round(hrPeaks.reduce((a,v)=>a+v,0)/hrPeaks.length)+' bpm';
  }
  const wMHR=mine.filter(x=>x.recHR);
  if(wMHR.length){
    document.getElementById('kpi-hr-morning').textContent=Math.round(wMHR.reduce((a,x)=>a+x.recHR,0)/wMHR.length)+' bpm';
    const wMHRH=wMHR.filter(x=>x.hangover!=null&&x.hangover>=0);
    if(wMHRH.length>1){
      const hrs=wMHRH.map(x=>x.recHR),hgs=wMHRH.map(x=>x.hangover);
      const n=hrs.length,sx=hrs.reduce((a,v)=>a+v,0),sy=hgs.reduce((a,v)=>a+v,0);
      const sxy=hrs.reduce((a,v,i)=>a+v*hgs[i],0),sxx=hrs.reduce((a,v)=>a+v*v,0),syy=hgs.reduce((a,v)=>a+v*v,0);
      const denom=Math.sqrt((n*sxx-sx*sx)*(n*syy-sy*sy));
      const c=denom?((n*sxy-sx*sy)/denom):NaN;
      document.getElementById('kpi-hr-hang').textContent=isNaN(c)?'—':c.toFixed(2);
    }
  }

  // ── SLEEP BY DRINK COUNT TABLE ──
  const sleepByDrinks={};
  mine.forEach(s=>{
    const d=DT.reduce((a,t)=>a+(s.dc[t]||0),0);
    const bucket=Math.min(12,d<=1?1:d<=2?2:d<=3?3:d<=4?4:d<=5?5:d<=6?6:d<=8?8:d<=10?10:12);
    if(s.sleep){if(!sleepByDrinks[bucket])sleepByDrinks[bucket]={sum:0,n:0};sleepByDrinks[bucket].sum+=s.sleep;sleepByDrinks[bucket].n++;}
  });
  const sleepKeys=Object.keys(sleepByDrinks).map(Number).sort((a,b)=>a-b);
  document.getElementById('sleep-by-drinks').innerHTML=sleepKeys.length?
    '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:8px;">'+
    sleepKeys.map(k=>{
      const avg=sleepByDrinks[k].sum/sleepByDrinks[k].n;
      const col=avg>=4?'var(--teal)':avg>=3?'var(--amber)':'var(--red)';
      return`<div style="background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px;text-align:center;">
        <div style="font-size:18px;font-weight:800;color:${col};">${avg.toFixed(1)}</div>
        <div style="font-size:10px;color:var(--text2);">${k===12?'12+':k} drinks</div>
        <div style="font-size:10px;color:var(--text3);">${sleepByDrinks[k].n}×</div>
      </div>`;
    }).join('')+'</div>'
    :'<div class="empty">Need sessions with sleep logged.</div>';

  // ── HANGOVER BY DRINK COUNT TABLE ──
  renderHangByDrinks();


  // ── HANG THRESHOLD: drinks where hangover hits 3+ ──
  const _hbd2={};
  mine.forEach(function(s){
    if(s.hangover==null||s.hangover<0)return;
    var _d=DT.reduce(function(a,t){return a+(s.dc[t]||0);},0);
    var _b=Math.min(12,_d<=1?1:_d<=2?2:_d<=3?3:_d<=4?4:_d<=5?5:_d<=6?6:_d<=8?8:_d<=10?10:12);
    if(!_hbd2[_b])_hbd2[_b]={sum:0,n:0};_hbd2[_b].sum+=s.hangover;_hbd2[_b].n++;
  });
  var _hkeys2=Object.keys(_hbd2).map(Number).sort(function(a,b){return a-b;});
  var _thresh2=null;
  for(var _ki=0;_ki<_hkeys2.length;_ki++){if(_hbd2[_hkeys2[_ki]].sum/_hbd2[_hkeys2[_ki]].n>=3){_thresh2=_hkeys2[_ki];break;}}
  document.getElementById('ins-hang-threshold').textContent=_thresh2!=null
    ? _thresh2+' drinks → avg '+(_hbd2[_thresh2].sum/_hbd2[_thresh2].n).toFixed(1)+'/5'
    : 'not reached yet';

  // ── WORST HANGOVER EVER ──
  const worstSession=wH.reduce((a,x)=>x.hangover>a.hangover?x:a,wH[0]);
  if(worstSession){
    const wDrinks=DT.reduce((a,t)=>a+(worstSession.dc[t]||0),0);
    document.getElementById('ins-worst-drinks').textContent=wDrinks+' drinks ('+worstSession.hangover+'/5 on '+worstSession.date+')';
  }

  // ── DRINK BREAKDOWN ──
  const typeTot={};DT.forEach(t=>{typeTot[t]=mine.reduce((a,x)=>a+(x.dc[t]||0),0);});
  const grand=Object.values(typeTot).reduce((a,v)=>a+v,0);
  const sortedTypes=DT.filter(t=>typeTot[t]>0).sort((a,b)=>typeTot[b]-typeTot[a]);
  document.getElementById('drink-breakdown').innerHTML=grand?sortedTypes.map(t=>{
    const p=Math.round(typeTot[t]/grand*100);
    const isSugary=SUGARY_TYPES.includes(t);
    return`<div class="bar-wrap"><div class="bar-label"><span>${t}${isSugary?' 🍬':''}</span><span>${typeTot[t]} (${p}%)</span></div><div class="bar-track"><div class="bar-fill" style="width:${p}%;background:${isSugary?'var(--amber)':'var(--purple)'};"></div></div></div>`;
  }).join(''):'<div class="empty">No data yet.</div>';
  document.getElementById('ins-common').textContent=sortedTypes[0]||'—';

  // ── DRINK → HANGOVER ──
  const drinkHang={};
  DT.forEach(t=>{const sw=mine.filter(x=>(x.dc[t]||0)>0&&x.hangover!=null&&x.hangover>=0);if(sw.length>=2)drinkHang[t]=sw.reduce((a,x)=>a+x.hangover,0)/sw.length;});
  const wd=Object.entries(drinkHang).sort((a,b)=>b[1]-a[1])[0];
  document.getElementById('ins-worst-drink').textContent=wd?wd[0]+' (avg '+wd[1].toFixed(1)+'/5)':'need more data';

  // ── VENUE BREAKDOWN ──
  const vm={};
  mine.forEach(x=>{const vs=x.venues&&x.venues.length?x.venues:(x.venue?[x.venue]:[]);vs.forEach(v=>{const vk=v==='Other'&&x.venueOther?x.venueOther:v;if(!vm[vk])vm[vk]={count:0,hT:0,hN:0};vm[vk].count++;if(x.hangover!=null&&x.hangover>=0){vm[vk].hT+=x.hangover;vm[vk].hN++;}});});
  const ve=Object.entries(vm);
  document.getElementById('venue-breakdown').innerHTML=ve.length?ve.sort((a,b)=>b[1].count-a[1].count).map(([v,d])=>{const ah=d.hN?(d.hT/d.hN).toFixed(1):'—';const col=d.hN?(parseFloat(ah)>=3?'var(--red)':parseFloat(ah)>=2?'var(--amber)':'var(--teal)'):'var(--text2)';return`<div class="kpi-row"><span class="kpi-name">${v} <span style="color:var(--text2);font-size:10px;">(${d.count}×)</span></span><span class="kpi-val" style="color:${col};">${ah}/5</span></div>`;}).join(''):'<div class="empty">No venue data yet.</div>';
  const wv=ve.filter(([,d])=>d.hN>0).sort((a,b)=>(b[1].hT/b[1].hN)-(a[1].hT/a[1].hN))[0];
  document.getElementById('ins-venue').textContent=wv?wv[0]:'need more data';

  // ── REMEDIES ──
  const rc={};mine.forEach(x=>(x.remedies||[]).forEach(r=>{rc[r]=(rc[r]||0)+1;}));
  const tr=Object.entries(rc).sort((a,b)=>b[1]-a[1])[0];
  document.getElementById('ins-remedy').textContent=tr?tr[0]:'—';

  // ── TOP SYMPTOM ──
  const sc={};mine.forEach(x=>Object.entries(x.symptomRanks||{}).forEach(([s,r])=>{if(!sc[s])sc[s]=0;sc[s]+=(6-r);}));
  const ts=Object.entries(sc).sort((a,b)=>b[1]-a[1])[0];
  document.getElementById('ins-symptom').textContent=ts?ts[0]:'need more data';

  // ── DAY OF WEEK ──
  const dowC=Array(7).fill(0),dowH=Array(7).fill(0),dowN=Array(7).fill(0);
  mine.forEach(x=>{if(x.dow!=null){dowC[x.dow]++;if(x.hangover!=null&&x.hangover>=0){dowH[x.dow]+=x.hangover;dowN[x.dow]++;}}});
  const maxC=Math.max(...dowC,1);
  document.getElementById('dow-grid').innerHTML=DAYS.map((d,i)=>{const h=Math.round((dowC[i]/maxC)*50);const ah=dowN[i]?dowH[i]/dowN[i]:null;const col=dowC[i]===0?'var(--bg3)':ah&&ah>=3?'var(--red)':ah&&ah>=2?'var(--amber)':'var(--teal)';return`<div class="dow-col"><div class="dow-day">${d}</div><div class="dow-bar-wrap"><div class="dow-bar" style="height:${h}px;background:${col};width:100%;"></div></div><div class="dow-val">${dowC[i]||''}</div></div>`;}).join('');
  const active=dowN.map((n,i)=>n?{i,avg:dowH[i]/n}:null).filter(Boolean);
  if(active.length){const bd=active.reduce((a,x)=>x.avg<a.avg?x:a);const wd2=active.reduce((a,x)=>x.avg>a.avg?x:a);document.getElementById('ins-best-day').textContent=DAYS[bd.i]+' ('+bd.avg.toFixed(1)+')';document.getElementById('ins-worst-day').textContent=DAYS[wd2.i]+' ('+wd2.avg.toFixed(1)+')';}

  // ── KRIs — rich stat cards rendered dynamically ──
  const avgHNum = wH.length ? (wH.reduce((a,x)=>a+x.hangover,0)/wH.length) : null;

  // Drinks-per-hour from sessions with real-time tracked timeline (more accurate than count/duration)
  const dphSessions = wDur.map(x=>({dph: DT.reduce((a,t)=>a+(x.dc[t]||0),0)/x.duration, dur: x.duration}));
  const peakDPH = dphSessions.length ? Math.max(...dphSessions.map(x=>x.dph)) : null;

  // Sugary drink impact on hangover
  const sugaryHang = mine.filter(x=>x.hangover!=null&&x.hangover>=0&&
    ['Cocktails','Seltzers','Cider'].some(t=>(x.dc[t]||0)>0));
  const nonSugaryHang = mine.filter(x=>x.hangover!=null&&x.hangover>=0&&
    ['Cocktails','Seltzers','Cider'].every(t=>(x.dc[t]||0)===0));
  const sugaryHangAvg = sugaryHang.length ? sugaryHang.reduce((a,x)=>a+x.hangover,0)/sugaryHang.length : null;
  const nonSugaryHangAvg = nonSugaryHang.length ? nonSugaryHang.reduce((a,x)=>a+x.hangover,0)/nonSugaryHang.length : null;
  const sugaryHangDelta = (sugaryHangAvg!=null&&nonSugaryHangAvg!=null) ? (sugaryHangAvg-nonSugaryHangAvg) : null;

  // Drink count threshold where avg hangover first hits 3+
  const hangThresholdDrinks = (() => {
    const buckets={};
    mine.forEach(s=>{
      if(s.hangover==null||s.hangover<0)return;
      const d=DT.reduce((a,t)=>a+(s.dc[t]||0),0);
      if(!buckets[d])buckets[d]={sum:0,n:0};
      buckets[d].sum+=s.hangover;buckets[d].n++;
    });
    const sorted=Object.keys(buckets).map(Number).sort((a,b)=>a-b);
    return sorted.find(k=>buckets[k].sum/buckets[k].n>=3)||null;
  })();

  // Recovery score trend (last 5 vs prior 5)
  const withRec=mine.filter(x=>x.recScore!=null||x.hangover!=null);
  const recScores=withRec.map(x=>x.recScore!=null?x.recScore:(100-(x.hangover||0)*20));
  const recTrend=recScores.length>=6
    ? (recScores.slice(-5).reduce((a,v)=>a+v,0)/5) - (recScores.slice(-10,-5).reduce((a,v)=>a+v,0)/5)
    : null;

  // Hydration
  const hydRatio = avgD>0 ? (avgW/avgD) : 1;

  function kriCard(icon, label, value, risk, desc, extra=''){
    // risk: 0=ok(teal), 0.5=warn(amber), 1=bad(red), -1=neutral(purple)
    const col = risk<0?'var(--purple)':risk>=0.7?'var(--red)':risk>=0.4?'var(--amber)':'var(--teal)';
    const badge = risk<0?'info':risk>=0.7?'risk':risk>=0.4?'warn':'ok';
    return `<div class="kri-row" style="display:flex;flex-direction:column;gap:4px;">
      <div class="kri-meta" style="display:flex;align-items:center;justify-content:space-between;">
        <span class="kri-label">${icon} ${label}</span>
        <span class="kri-val-badge ${badge}" style="background:${col}1a;color:${col};border:1px solid ${col}44;border-radius:20px;padding:2px 10px;font-size:12px;font-weight:700;white-space:nowrap;">${value}</span>
      </div>
      <div class="kri-desc" style="font-size:12px;color:var(--text2);line-height:1.5;">${desc}</div>
      ${extra?`<div style="margin-top:4px;">${extra}</div>`:''}
      ${risk>=0?`<div class="bar-track" style="margin-top:4px;"><div class="bar-fill" style="width:${Math.round(Math.min(1,risk)*100)}%;background:${col};transition:width .4s;"></div></div>`:''}
    </div>`;
  }

  const kris = [];

  // 1. Drinking pace
  kris.push(kriCard('⚡','Avg drinking pace',
    avgDPH ? avgDPH.toFixed(2)+' drinks/hr' : '—',
    avgDPH ? Math.min(1,Math.max(0,(avgDPH-1)/2)) : 0,
    avgDPH==null ? 'Log session start/end times to calculate.' :
    avgDPH<=1 ? 'Optimal — body metabolizes ~1 drink/hr. You\'re pacing well.' :
    avgDPH<=1.5 ? 'Good — slightly above metabolism rate but manageable.' :
    avgDPH<=2 ? 'Moderate — BAC rising faster than metabolism. Slow down between rounds.' :
    'Fast — significantly outpacing metabolism. High BAC risk every session.'
  ));

  // 2. Dehydration risk
  kris.push(kriCard('💧','Hydration ratio',
    hydRatio>=0 ? hydRatio.toFixed(2)+'x waters/drink' : '—',
    Math.max(0,1-hydRatio),
    hydRatio>=1 ? 'Excellent — keeping pace with alcohol. This is the target.' :
    hydRatio>=0.6 ? 'Moderate — close, but try to add one more water per session.' :
    hydRatio>=0.3 ? 'Low — dehydration likely contributing to hangover severity.' :
    'Very low — drinking very little water relative to alcohol consumed.'
  ));

  // 3. Hangover severity
  kris.push(kriCard('🤕','Avg hangover severity',
    avgHNum!=null ? avgHNum.toFixed(2)+'/5' : '—',
    avgHNum!=null ? avgHNum/5 : 0,
    avgHNum==null ? 'Log recovery to start tracking.' :
    avgHNum<=1 ? 'Excellent — consistently clean mornings. Habits are working.' :
    avgHNum<=2 ? 'Good — mild hangovers. Minor adjustments could eliminate these.' :
    avgHNum<=3 ? 'Moderate — rough mornings are common. Key levers: food, water, pace.' :
    'High — significant impact on next-day performance. Priority to address.'
  ));

  // 4. Hangover threshold
  kris.push(kriCard('🚦','Personal hangover threshold',
    hangThresholdDrinks!=null ? hangThresholdDrinks+' drinks → avg 3+/5' : 'not yet reached',
    hangThresholdDrinks!=null ? Math.min(1,(10-hangThresholdDrinks)/8) : 0,
    hangThresholdDrinks==null ? 'Keep logging — this shows the drink count where hangovers consistently turn bad.' :
    hangThresholdDrinks<=3 ? 'Low threshold — 3 or fewer drinks reliably triggers a rough (3/5) or worse morning.' :
    hangThresholdDrinks<=5 ? 'Your rough-morning zone starts at '+hangThresholdDrinks+' drinks. Stay below this for clean next days.' :
    'Threshold is '+hangThresholdDrinks+' drinks — you have solid tolerance, but still watch pace and hydration.'
  ));

  // 5. High-volume sessions
  const hdcPct=mine.filter(x=>DT.reduce((a,t)=>a+(x.dc[t]||0),0)>8).length/mine.length;
  kris.push(kriCard('📈','High-volume sessions (8+ drinks)',
    Math.round(hdcPct*100)+'% of sessions',
    hdcPct,
    hdcPct===0 ? 'No high-volume sessions — great.' :
    hdcPct<0.15 ? 'Occasional high-volume sessions. Manageable if recovery is good.' :
    hdcPct<0.4 ? 'Frequent 8+ drink sessions — this is the strongest predictor of rough mornings.' :
    'Majority of sessions are high-volume. Reducing by even 2 drinks per session would significantly improve recovery.'
  ));

  // 6. Sugary drink impact
  const sugaryVal = sugaryPct+'% of drinks'+(sugaryHangDelta!=null?' · '+( sugaryHangDelta>0?'+':'')+sugaryHangDelta.toFixed(1)+' avg hang':'');
  kris.push(kriCard('🍬','Sugary drink exposure',
    sugaryVal,
    sugaryPct/100,
    sugaryPct===0 ? 'No sugary drinks logged.' :
    sugaryHangDelta!=null && sugaryHangDelta>0.3
      ? `Sessions with cocktails/seltzers average ${sugaryHangDelta.toFixed(1)} pts worse hangover than sessions without. Meaningful signal.`
      : sugaryPct<25 ? 'Low sugary ratio. Sugary mixers can mask intoxication and accelerate absorption.' :
      sugaryPct<50 ? 'Moderate — watch for sessions where cocktails dominate. They tend to hide how fast BAC rises.' :
      'High — sugary drinks dominate. Compare hangover scores on cocktail nights vs. non-cocktail nights in your history.'
  ));

  // 7. Pre-drink food
  const foodRisk=1-(avgFB/4);
  kris.push(kriCard('🍽️','Pre-drink meal consistency',
    FOOD[Math.round(avgFB)],
    foodRisk,
    avgFB>=3 ? 'Solid habit — consistently eating before. Highest-impact protective behavior.' :
    avgFB>=2 ? 'Moderate — a bigger meal before would meaningfully lower your peak BAC.' :
    avgFB>=1 ? 'Light snacking only. A real meal (protein + fat + carbs) could reduce peak BAC by 30-40%.' :
    'Skipping pre-drink meals consistently. This is the single highest-leverage change available.'
  ));

  // 8. Recovery score trend
  if(recTrend!=null){
    kris.push(kriCard('📉','Recovery score trend (last 5 vs prev 5)',
      (recTrend>=0?'+':'')+recTrend.toFixed(1)+' pts',
      recTrend>=-5 ? 0 : recTrend>=-15 ? 0.4 : 0.8,
      recTrend>=5 ? 'Improving — your habits are getting better. Keep going.' :
      recTrend>=-5 ? 'Stable — consistent recovery. Look for one variable to optimize.' :
      recTrend>=-15 ? 'Declining slightly — check if drink volume or sugary drinks have increased.' :
      'Significant decline — something has shifted. Review food, hydration, or session frequency.'
    ));
  }



  // ── KPI COLOR CODING ──
  var kpiColors = {
    'kpi-dph':    avgDPH ? (avgDPH<=1?'var(--teal)':avgDPH<=2?'var(--amber)':'var(--red)') : 'var(--text2)',
    'kpi-hyd':    hydKPI==='—'?'var(--text2)':(parseFloat(hydKPI)>=0.8?'var(--teal)':parseFloat(hydKPI)>=0.4?'var(--amber)':'var(--red)'),
    'kpi-sugary': sugaryPct<=20?'var(--teal)':sugaryPct<=40?'var(--amber)':'var(--red)',
    'kpi-fb':     avgFB>=3?'var(--teal)':avgFB>=1?'var(--amber)':'var(--red)',
    'kpi-fd':     avgFD>=2?'var(--teal)':'var(--text2)',
    'kpi-fa':     'var(--text2)',
    'kpi-sleep':  'var(--text2)',
  };
  Object.keys(kpiColors).forEach(function(id){
    var el=document.getElementById(id);
    if(el)el.style.color=kpiColors[id];
  });

  document.getElementById('kri-grid').innerHTML=kris.join('');

  // Run predictor if already populated
  runPredictor();
}

// ── HANGOVER PREDICTOR ──
function runPredictor(){
  const drinks=parseFloat((document.getElementById('pred-drinks')||{}).value);
  const hours=parseFloat((document.getElementById('pred-hours')||{}).value);
  const food=parseInt((document.getElementById('pred-food')||{}).value)||2;
  const water=parseFloat((document.getElementById('pred-water')||{}).value)||0;
  const drinkType=(document.getElementById('pred-type')||{value:''}).value;
  const sugary=parseInt((document.getElementById('pred-sugary')||{}).value)||0;
  const el=document.getElementById('predictor-result');
  if(!el)return;

  if(!drinks||!hours){
    el.innerHTML='<span style="color:var(--text2);font-size:13px;">Fill in drinks and hours above ↑</span>';
    return;
  }

  const mine=sessions.filter(x=>!user||!x.user||x.user===user);
  const wH=mine.filter(x=>x.hangover!=null&&x.hangover>=0&&DT.reduce((a,t)=>a+(x.dc[t]||0),0)>0);

  // Base prediction from drink count (linear from historical data or fallback curve)
  let pred;
  if(wH.length>=3){
    // Use personal history: fit drinks → hangover from past sessions
    const filtered=drinkType?wH.filter(s=>(s.dc[drinkType]||0)>0):wH;
    const pool=filtered.length>=2?filtered:wH;
    const avgD=pool.reduce((a,x)=>a+DT.reduce((b,t)=>b+(x.dc[t]||0),0),0)/pool.length;
    const avgHH=pool.reduce((a,x)=>a+x.hangover,0)/pool.length;
    // Slope from user data
    const slope=pool.length>1?(()=>{
      const xs=pool.map(x=>DT.reduce((a,t)=>a+(x.dc[t]||0),0));
      const ys=pool.map(x=>x.hangover);
      const mx=xs.reduce((a,v)=>a+v,0)/xs.length;
      const my=ys.reduce((a,v)=>a+v,0)/ys.length;
      const num=xs.reduce((a,v,i)=>a+(v-mx)*(ys[i]-my),0);
      const den=xs.reduce((a,v)=>a+(v-mx)*(v-mx),0);
      return den?num/den:0.2;
    })():0.2;
    pred=avgHH+slope*(drinks-avgD);
  } else {
    // Fallback: generic curve before enough data
    pred=drinks<=2?0.5:drinks<=4?1.5:drinks<=6?2.5:drinks<=8?3.5:4.5;
  }

  // Modifiers
  pred-=(food/4)*0.8;          // full meal = -0.8
  pred-=(water/Math.max(1,drinks))*0.5; // good hydration = -0.5
  pred+=(hours<2?0.3:0);       // short session = more concentrated
  pred+=(sugary/2)*0.4;        // sugary drinks = +0-0.4
  pred+=(drinks/Math.max(1,hours)>3?0.5:0); // fast pace bonus risk
  pred=Math.max(0,Math.min(5,pred));

  const col=pred<=1.5?'var(--teal)':pred<=3?'var(--amber)':'var(--red)';
  const label=pred<=0.5?'None 🌟':pred<=1.5?'Mild ✅':pred<=2.5?'Ok 👍':pred<=3.5?'Rough ⚠️':pred<=4.5?'Bad 😕':'Awful 💀';
  const tips=[];
  if(food<2)tips.push('Eat a real meal before');
  if(water<drinks*0.5)tips.push('Match water 1:1 with drinks');
  if(drinks/hours>2.5)tips.push('Slow the pace to ≤2/hr');
  if(sugary>0)tips.push('Swap sugary mixers for soda water');
  const confidence=wH.length>=10?'High confidence':'Low confidence — log more sessions to improve accuracy';

  el.innerHTML=`
    <div style="width:100%;">
      <div style="font-size:28px;font-weight:900;color:${col};margin-bottom:4px;">${pred.toFixed(1)}<span style="font-size:14px;font-weight:500;color:var(--text2);">/5</span></div>
      <div style="font-size:14px;font-weight:700;color:${col};margin-bottom:10px;">${label}</div>
      ${tips.length?`<div style="font-size:11px;color:var(--text2);margin-bottom:8px;text-align:left;"><strong style="color:var(--teal);">To improve:</strong> ${tips.join(' · ')}</div>`:''}
      <div style="font-size:10px;color:var(--text3);">📊 ${confidence} · Based on ${wH.length} logged sessions</div>
    </div>`;
}




// ─── FUN SCORE ───────────────────────────────────────────────────
// fun is stored on session as s.funRating (1-5, explicit user rating)
// funScore (0-100) computed from rating + social signals

function selFun(v) {
  rec.funRating = v;
  document.querySelectorAll('.fun-btn').forEach(function(b){
    b.classList.toggle('on', parseInt(b.dataset.v) === v);
  });
  var lbl = ['','1 — meh','2 — ok','3 — good','4 — great','5 — epic'][v] || '';
  var el = document.getElementById('fun-lbl');
  if(el) el.textContent = lbl;
  ls('sl_r', rec);
}

function computeFunScore(s) {
  // Explicit rating is the anchor (50 pts)
  var rating   = s.funRating ? (s.funRating / 5) * 50 : null;
  var base     = rating != null ? rating : 20; // neutral default if not rated

  // Duration factor (15 pts) — longer than avg = more fun
  var mine     = sessions.filter(function(x){return !user||!x.user||x.user===user;});
  var avgDur   = mine.filter(function(x){return x.duration>0;}).reduce(function(a,x){return a+x.duration;},0) /
                 Math.max(1, mine.filter(function(x){return x.duration>0;}).length);
  var durFactor= s.duration && avgDur > 0 ? Math.min(15, (s.duration / avgDur) * 10) : 5;

  // Social factor (20 pts) — people, tagged friends, venues
  var friends  = (s.taggedFriends||[]).length;
  var people   = (s.peopleCount||1) - 1; // excluding self
  var venues   = s.bars || 0;
  var socialPts= Math.min(20, friends * 5 + Math.min(5, people * 2) + Math.min(5, venues * 2));

  // Special event (15 pts)
  var eventPts = s.specialEvent ? 15 : 0;

  return Math.round(Math.min(100, base + durFactor + socialPts + eventPts));
}

// ─── PERSONAL CLIFF ──────────────────────────────────────────────
// Analyses past sessions to find where YOUR hangover severity
// jumps sharply — the personal "cliff" drink count.
// Returns { cliff, safeMax, curve, confidence, slope }
function computePersonalCliff(sessions, user) {
  const mine = sessions.filter(x=>!user||!x.user||x.user===user);
  const withH = mine.filter(s => s.hangover != null && s.hangover >= 0);

  if (withH.length < 3) return null; // not enough data

  // Build bucket: drinks -> [hangover scores]
  const buckets = {};
  withH.forEach(s => {
    const d = DT.reduce((a,t) => a+(s.dc[t]||0), 0);
    if (!buckets[d]) buckets[d] = [];
    buckets[d].push(s.hangover);
  });

  // Compute avg hangover per drink count, sorted
  const curve = Object.keys(buckets)
    .map(Number)
    .sort((a,b) => a-b)
    .map(d => ({
      drinks: d,
      avg: buckets[d].reduce((a,v)=>a+v,0) / buckets[d].length,
      n: buckets[d].length
    }));

  if (curve.length < 2) return null;

  // Linear regression: slope tells us how much each additional drink hurts
  const xs = curve.map(p => p.drinks);
  const ys = curve.map(p => p.avg);
  const mx = xs.reduce((a,v)=>a+v,0)/xs.length;
  const my = ys.reduce((a,v)=>a+v,0)/ys.length;
  const num = xs.reduce((a,v,i)=>a+(v-mx)*(ys[i]-my),0);
  const den = xs.reduce((a,v)=>a+(v-mx)*(v-mx),0);
  const slope = den ? num/den : 0;

  // ── CLIFF: average drink count across all sessions with hangover >= 4 ──
  // Much more robust than "biggest single step jump" — directly answers:
  // "on average, how many drinks does it take before you have a bad morning?"
  const badSessions = withH.filter(s => s.hangover >= 4); // Bad (4) or Awful (5)
  let cliffDrinks = null;
  let cliffAvgHang = null;
  if (badSessions.length >= 1) {
    const drinkCounts = badSessions.map(s => DT.reduce((a,t)=>a+(s.dc[t]||0), 0));
    // Average drink count across all bad nights, rounded to nearest whole drink
    cliffDrinks = Math.round(drinkCounts.reduce((a,v)=>a+v,0) / drinkCounts.length);
    cliffAvgHang = (badSessions.reduce((a,s)=>a+s.hangover,0) / badSessions.length).toFixed(1);
  }

  // Also keep the jump method as a secondary signal (used for chart annotation)
  let maxJump = 0, jumpCliff = null;
  for (let i = 1; i < curve.length; i++) {
    const jump = curve[i].avg - curve[i-1].avg;
    if (jump > maxJump) { maxJump = jump; jumpCliff = curve[i].drinks; }
  }

  // "Safe max" = highest drink count with avg hangover <= 1.5
  const safePoints = curve.filter(p => p.avg <= 1.5);
  const safeMax = safePoints.length ? Math.max(...safePoints.map(p=>p.drinks)) : null;

  const confidence = withH.length >= 10 ? 'high' : withH.length >= 5 ? 'medium' : 'low';

  return { cliff: cliffDrinks, cliffAvgHang, badCount: badSessions.length,
           safeMax, curve, slope, maxJump, jumpCliff, confidence, n: withH.length };
}

// Render cliff chart as inline SVG bar chart
function renderCliffChart(data, currentDrinks) {
  if (!data || !data.curve || data.curve.length < 2) return null;

  const curve = data.curve;
  const maxD = Math.max(...curve.map(p=>p.drinks), currentDrinks||0, 10);
  const W = 280, H = 90, padL = 8, padR = 8, padT = 8, padB = 20;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  // Bar for each drink count in curve
  const barW = Math.max(4, Math.min(20, chartW / (maxD + 1) - 2));

  const bars = curve.map(p => {
    const x = padL + (p.drinks / maxD) * chartW;
    const barH = (p.avg / 5) * chartH;
    const y = padT + chartH - barH;
    const col = p.avg <= 1 ? '#2dd4a0' : p.avg <= 2 ? '#5b9cf6' : p.avg <= 3 ? '#f5a623' : '#ff5a5a';
    return `<rect x="${(x-barW/2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${barH.toFixed(1)}" rx="2" fill="${col}" opacity="0.85"/>
      <text x="${x.toFixed(1)}" y="${(H-5).toFixed(1)}" text-anchor="middle" font-size="8" fill="var(--text2)">${p.drinks}</text>`;
  }).join('');

  // Cliff line
  let cliffLine = '';
  if (data.cliff != null) {
    const cx = padL + (data.cliff / maxD) * chartW;
    cliffLine = `<line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padT+chartH}" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="3,2" opacity="0.8"/>
      <text x="${(cx+3).toFixed(1)}" y="${(padT+10).toFixed(1)}" font-size="8" fill="var(--red)">cliff</text>`;
  }

  // Current position marker
  let curMarker = '';
  if (currentDrinks > 0) {
    const cx = padL + (currentDrinks / maxD) * chartW;
    curMarker = `<line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padT+chartH}" stroke="var(--purple)" stroke-width="2" opacity="0.9"/>
      <text x="${(cx+3).toFixed(1)}" y="${(padT+22).toFixed(1)}" font-size="8" fill="var(--purple)">now</text>`;
  }

  // Y-axis labels
  const yLabels = [0,1,2,3,4,5].map(v => {
    const y = padT + chartH - (v/5)*chartH;
    return `<text x="${(padL-2).toFixed(1)}" y="${(y+3).toFixed(1)}" text-anchor="end" font-size="7" fill="var(--text3)">${v}</text>`;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-width:${W}px;margin:8px 0;">
    ${yLabels}${bars}${cliffLine}${curMarker}
    <text x="${(padL+chartW/2).toFixed(1)}" y="${(H-1)}" text-anchor="middle" font-size="8" fill="var(--text2)">drinks</text>
  </svg>`;
}

// Render the full cliff card for the stats page
function renderCliffCard() {
  const el = document.getElementById('cliff-card-body');
  if (!el) return;
  const data = computePersonalCliff(sessions, user);

  if (!data) {
    el.innerHTML = '<div class="empty" style="padding:8px 0;">Log at least 3 sessions with recovery to see your personal cliff.</div>';
    return;
  }

  const cliffText = data.cliff != null
    ? `Your bad nights (4–5/5 hangover) happen at an average of <strong style="color:var(--red);">${data.cliff} drinks</strong> — that's your cliff. Based on ${data.badCount} session${data.badCount!==1?'s':''} with a bad hangover${data.cliffAvgHang ? ', avg severity '+data.cliffAvgHang+'/5' : ''}.`
    : 'No sessions with a 4+ hangover logged yet. Keep tracking to find your cliff.';

  const safeText = data.safeMax != null
    ? `Nights under <strong style="color:var(--teal);">${data.safeMax} drinks</strong> consistently stay below a 1.5/5 hangover.`
    : '';

  const slopeText = data.slope > 0
    ? `Each additional drink adds ~${(data.slope * 10).toFixed(0)}% more hangover severity on average.`
    : '';

  const confBadge = data.confidence === 'high' ? '🟢 High confidence'
    : data.confidence === 'medium' ? '🟡 Medium confidence — keep logging'
    : '🔴 Low confidence — need more data';

  const chart = renderCliffChart(data, 0) || '';

  el.innerHTML =
    `<div style="font-size:13px;color:var(--text1);line-height:1.6;margin-bottom:10px;">${cliffText}${safeText ? '<br>' + safeText : ''}${slopeText ? '<br><span style="color:var(--text2);font-size:12px;">' + slopeText + '</span>' : ''}</div>` +
    chart +
    `<div style="font-size:10px;color:var(--text3);margin-top:4px;">${confBadge} · ${data.n} sessions with recovery logged</div>`;
}

// Live cliff nudge — call from updateBACTicker or checkNudges
function getCliffWarning(currentDrinks) {
  const data = computePersonalCliff(sessions, user);
  if (!data || data.cliff == null) return null;
  const remaining = data.cliff - currentDrinks;
  if (remaining <= 0) return { past: true, cliff: data.cliff, badCount: data.badCount };
  if (remaining <= 2) return { past: false, cliff: data.cliff, remaining, badCount: data.badCount };
  return null;
}




// ─── SESSION SCREEN REORDER ──────────────────────────────────────
// Sections the user can reorder. Key maps to the comment marker in HTML.
var SESSION_SECTIONS_DEFAULT = [
  { key:'drinks',  label:'🍹 Drinks',          icon:'🍹' },
  { key:'water',   label:'💧 Water',           icon:'💧' },
  { key:'venues',  label:'📍 Venues',          icon:'📍' },
  { key:'food',    label:'🍔 Food',            icon:'🍔' },
  { key:'people',  label:'👥 People',          icon:'👥' },
  { key:'steps',   label:'👟 Steps',           icon:'👟' },
  { key:'bac',     label:'🩺 BAC Readings',    icon:'🩺' },
  { key:'hr',      label:'❤️ Heart Rate',      icon:'❤️' },
];

function loadSessionOrder() {
  var saved = ls('ds_session_order');
  if (!saved || !Array.isArray(saved) || saved.length !== SESSION_SECTIONS_DEFAULT.length) return null;
  return saved;
}

function getSessionOrder() {
  return loadSessionOrder() || SESSION_SECTIONS_DEFAULT.map(function(s){ return s.key; });
}

function openSessionReorder() {
  var modal = document.getElementById('session-reorder-modal');
  if (modal) { modal.style.display = 'flex'; renderSessionSectionList(); }
}

function closeSessionReorder() {
  var modal = document.getElementById('session-reorder-modal');
  if (modal) modal.style.display = 'none';
}

function resetSessionOrder() {
  ls('ds_session_order', null);
  applySessionOrder();
  renderSessionSectionList();
  toast('Reset to default ✓');
}

function renderSessionSectionList() {
  var el = document.getElementById('session-section-list');
  if (!el) return;
  var order = getSessionOrder();
  var html = '';
  order.forEach(function(key, i) {
    var sec = SESSION_SECTIONS_DEFAULT.find(function(s){ return s.key === key; }) || {key:key, label:key, icon:'•'};
    html += '<div class="reorder-row" id="ssr-' + i + '" data-idx="' + i + '" data-key="' + key + '">' +
      '<div style="display:flex;align-items:center;flex:1;gap:10px;">' +
        '<span style="font-size:20px;">' + sec.icon + '</span>' +
        '<span style="font-size:14px;font-weight:600;color:var(--text1);">' + sec.label + '</span>' +
      '</div>' +
      '<div class="dor-handle" ontouchstart="_ssrTouchStart(event,' + i + ')" ontouchmove="_ssrTouchMove(event)" ontouchend="_ssrTouchEnd(event)" ' +
        'onmousedown="_ssrMouseDown(event,' + i + ')" style="padding:10px 8px;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;">' +
        '<svg width="16" height="20" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<circle cx="5" cy="4" r="1.5" fill="var(--text3)"/><circle cx="11" cy="4" r="1.5" fill="var(--text3)"/>' +
          '<circle cx="5" cy="10" r="1.5" fill="var(--text3)"/><circle cx="11" cy="10" r="1.5" fill="var(--text3)"/>' +
          '<circle cx="5" cy="16" r="1.5" fill="var(--text3)"/><circle cx="11" cy="16" r="1.5" fill="var(--text3)"/>' +
        '</svg>' +
      '</div>' +
    '</div>';
  });
  el.innerHTML = html;
}

function _ssrCommitOrder(from, to) {
  if (from === to) return;
  var order = getSessionOrder();
  var moved = order.splice(from, 1)[0];
  order.splice(to, 0, moved);
  ls('ds_session_order', order);
  applySessionOrder();
  renderSessionSectionList();
  toast('Order saved ✓');
}

function applySessionOrder() {
  var order = getSessionOrder();
  var liveForm = document.getElementById('live-form');
  if (!liveForm) return;

  // Map each key to its card element by its comment marker
  var sections = {
    drinks:  liveForm.querySelector('#drink-chips') ? liveForm.querySelector('#drink-chips').closest('.card') : null,
    water:   liveForm.querySelector('#v-water') ? liveForm.querySelector('#v-water').closest('.card') : null,
    venues:  liveForm.querySelector('#v-bars') ? liveForm.querySelector('#v-bars').closest('.card') : null,
    food:    liveForm.querySelector('#food-before') ? liveForm.querySelector('#food-before').closest('.card') : null,
    people:  liveForm.querySelector('#v-people') ? liveForm.querySelector('#v-people').closest('.card') : null,
    steps:   liveForm.querySelector('#v-steps') ? liveForm.querySelector('#v-steps').closest('.card') : null,
    bac:     liveForm.querySelector('#bac-time') ? liveForm.querySelector('#bac-time').closest('.card') : null,
    hr:      liveForm.querySelector('#hr-time') ? liveForm.querySelector('#hr-time').closest('.card') : null,
  };

  // Find the anchor — date card stays at top, bac-ticker stays before people
  var dateCard   = liveForm.querySelector('#log-date') ? liveForm.querySelector('#log-date').closest('.card') : null;
  var bacTicker  = document.getElementById('bac-ticker-wrap');
  var anchorAfter = dateCard; // insert sections after date card

  order.forEach(function(key) {
    var card = sections[key];
    if (!card) return;
    // Insert after current anchor
    if (anchorAfter && anchorAfter.nextSibling) {
      liveForm.insertBefore(card, anchorAfter.nextSibling);
    } else if (liveForm.contains(card)) {
      liveForm.appendChild(card);
    }
    anchorAfter = card;
    // Keep BAC ticker right after food
    if (key === 'food' && bacTicker) {
      liveForm.insertBefore(bacTicker, card.nextSibling);
      anchorAfter = bacTicker;
    }
  });
}

// ── SSR drag state (reuses same pattern as drink reorder) ──
var _ssrState = { active:false, fromIdx:null, toIdx:null, clone:null, offsetY:0, rowHeight:52 };

function _ssrGetRows() { return Array.from(document.querySelectorAll('#session-section-list .reorder-row')); }

function _ssrCreateClone(row, pageY) {
  var rect = row.getBoundingClientRect();
  var clone = row.cloneNode(true);
  clone.id = 'ssr-clone';
  clone.style.cssText = 'position:fixed;left:'+rect.left+'px;top:'+rect.top+'px;width:'+rect.width+'px;background:var(--bg1);border:2px solid var(--purple);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.25);z-index:10000;pointer-events:none;opacity:0.95;';
  document.body.appendChild(clone);
  _ssrState.offsetY = pageY - rect.top;
  return clone;
}

function _ssrMoveClone(clientY, pageY) {
  if (!_ssrState.clone) return;
  _ssrState.clone.style.top = (pageY - _ssrState.offsetY) + 'px';
  var container = document.getElementById('session-section-list');
  if (!container) return;
  var cRect = container.getBoundingClientRect();
  var relY  = clientY - cRect.top;
  var newTo = Math.max(0, Math.min(SESSION_SECTIONS_DEFAULT.length-1, Math.floor(relY / _ssrState.rowHeight)));
  if (newTo !== _ssrState.toIdx) {
    _ssrState.toIdx = newTo;
    _ssrGetRows().forEach(function(r, i) {
      var idx = parseInt(r.dataset.idx);
      var shift = 0;
      if (idx !== _ssrState.fromIdx) {
        if (_ssrState.fromIdx < _ssrState.toIdx) {
          if (idx > _ssrState.fromIdx && idx <= _ssrState.toIdx) shift = -_ssrState.rowHeight;
        } else {
          if (idx >= _ssrState.toIdx && idx < _ssrState.fromIdx) shift = _ssrState.rowHeight;
        }
      }
      r.style.transform = 'translateY(' + shift + 'px)';
      r.style.transition = 'transform .15s ease';
    });
  }
}

function _ssrCommit() {
  if (!_ssrState.active) return;
  if (_ssrState.clone) { _ssrState.clone.remove(); _ssrState.clone = null; }
  _ssrGetRows().forEach(function(r){ r.style.transform=''; r.style.transition=''; r.style.opacity=''; });
  var from = _ssrState.fromIdx, to = _ssrState.toIdx;
  _ssrState.active = false; _ssrState.fromIdx = null; _ssrState.toIdx = null;
  if (from !== null && to !== null && from !== to) _ssrCommitOrder(from, to);
}

function _ssrTouchStart(e, idx) {
  e.stopPropagation();
  _ssrState.active = true; _ssrState.fromIdx = idx; _ssrState.toIdx = idx;
  var row = document.getElementById('ssr-' + idx);
  _ssrState.rowHeight = row ? row.offsetHeight : 52;
  if (row) row.style.opacity = '0.3';
  _ssrState.clone = _ssrCreateClone(row, e.touches[0].pageY);
}
function _ssrTouchMove(e) { e.preventDefault(); if (_ssrState.active) _ssrMoveClone(e.touches[0].clientY, e.touches[0].pageY); }
function _ssrTouchEnd(e) { _ssrCommit(); }

function _ssrMouseDown(e, idx) {
  e.preventDefault();
  _ssrState.active = true; _ssrState.fromIdx = idx; _ssrState.toIdx = idx;
  var row = document.getElementById('ssr-' + idx);
  _ssrState.rowHeight = row ? row.offsetHeight : 52;
  if (row) row.style.opacity = '0.3';
  _ssrState.clone = _ssrCreateClone(row, e.pageY);
  document.addEventListener('mousemove', _ssrMouseMove);
  document.addEventListener('mouseup',   _ssrMouseUp);
}
function _ssrMouseMove(e) { _ssrMoveClone(e.clientY, e.pageY); }
function _ssrMouseUp(e) {
  document.removeEventListener('mousemove', _ssrMouseMove);
  document.removeEventListener('mouseup',   _ssrMouseUp);
  _ssrCommit();
}


// ─── DRINK DEFAULTS POPUP (from reorder list tap) ────────────────
function openDrinkDefaultsModal(idx) {
  var t   = DT[idx];
  if (!t) return;
  var modal = document.getElementById('drink-defaults-modal');
  var title = document.getElementById('ddm-defaults-title');
  var body  = document.getElementById('ddm-defaults-body');
  if (!modal || !title || !body) return;

  var saved = loadDefaultDrinks();
  var d     = saved[t] || null;
  var def2  = DRINK_DEFAULTS[t] || {abv:5, oz:12};

  var subtypeOpts2 = {
    Beer:      ['Lager','Light Lager','Pale Ale','IPA','Double / Imperial IPA','Wheat','Hefeweizen','Stout','Imperial Stout','Porter','Sour','Belgian','Amber / Red Ale'],
    Wine:      ['Red','White','Rosé','Sparkling / Champagne','Prosecco','Dessert','Fortified (Port)'],
    Spirits:   ['Vodka','Gin','Tequila','Mezcal','Rum','Whiskey','Bourbon','Scotch','Brandy','Cognac','Other'],
    Cocktails: ['Classic (Old Fashioned, Negroni)','Long (Mojito, G&T)','Sour (Margarita, Whiskey Sour)','Martini','Shot-based','Frozen','Low-ABV / Spritz'],
    Shots:     ['Vodka','Gin','Tequila','Mezcal','Rum','Whiskey','Bourbon','Scotch','Brandy','Cognac','Other'],
    Seltzers:  ['White Claw','Truly','Bud Light Seltzer','High Noon','Vizzy','Other Brand'],
    Cider:     ['Dry','Sweet','Semi-sweet','Traditional / Hard'],
    Other:     [],
  };
  var sizeOpts2 = {
    Beer:      [['Standard (12oz)','12'],['Tallboy (16oz)','16'],['Pint (16oz)','16'],['Large Pint (20oz)','20'],['Liter (33oz)','33']],
    Wine:      [['Standard (5oz)','5'],['Large (8oz)','8'],['Bottle (750ml)','25.4']],
    Spirits:   [['Single (1.5oz)','1.5'],['Double (3oz)','3']],
    Shots:     [['Single (1.5oz)','1.5'],['Double (3oz)','3']],
    Cocktails: [['Standard (4oz)','4'],['Large (8oz)','8']],
    Seltzers:  [['Can (12oz)','12'],['Tallboy (16oz)','16']],
    Cider:     [['Can (12oz)','12'],['Pint (16oz)','16']],
    Other:     null,
  };
  var abvHints2 = {
    Beer:'light 3-4 · std 5 · IPA 6-8 · high 9+',
    Wine:'sparkling 11 · table 12-14 · port 18-20',
    Spirits:'standard 40 · whiskey 40-50',
    Cocktails:'spritz 8-10 · long 11-14 · classic 20-25',
    Shots:'standard 40%', Seltzers:'standard 5%',
    Cider:'dry 4-5 · sweet 5-7', Other:'enter actual ABV',
  };

  var savedSub = d ? (d.subtype||'') : '';
  var savedAbv = d ? d.abv  : def2.abv;
  var savedOz  = d ? d.size_oz : def2.oz;
  var subtypes = subtypeOpts2[t] || [];
  var sizes    = sizeOpts2[t];

  title.textContent = (DRINK_ICONS[t]||'') + ' ' + t + ' defaults';

  var html = '';

  // Style select
  if (subtypes.length) {
    html += '<div style="margin-bottom:14px;"><div class="input-label">Style</div>';
    html += '<select id="ddp-sub" onchange="_ddpAutoABV(this.value)" style="width:100%;padding:10px;border-radius:var(--radius-sm);border:1px solid var(--border-md);background:var(--bg2);color:var(--text1);font-family:var(--font);font-size:14px;">';
    html += '<option value="">Select style…</option>';
    subtypes.forEach(function(s) {
      html += '<option value="' + s + '"' + (savedSub === s ? ' selected' : '') + '>' + s + '</option>';
    });
    html += '</select></div>';
  }

  // Size
  if (sizes) {
    html += '<div style="margin-bottom:14px;"><div class="input-label">Serving size</div>';
    html += '<select id="ddp-oz" style="width:100%;padding:10px;border-radius:var(--radius-sm);border:1px solid var(--border-md);background:var(--bg2);color:var(--text1);font-family:var(--font);font-size:14px;">';
    html += '<option value="">Default</option>';
    sizes.forEach(function(sz) {
      html += '<option value="' + sz[1] + '"' + (String(savedOz) === String(sz[1]) ? ' selected' : '') + '>' + sz[0] + '</option>';
    });
    html += '</select></div>';
  } else {
    html += '<div style="margin-bottom:14px;"><div class="input-label">Size (oz)</div>';
    html += '<input type="number" id="ddp-oz" value="' + savedOz + '" min="1" max="64" inputmode="decimal" style="width:100%;"></div>';
  }

  // ABV
  html += '<div style="margin-bottom:20px;"><div class="input-label">ABV %</div>';
  html += '<input type="number" id="ddp-abv" value="' + savedAbv + '" min="0" max="100" step="0.1" inputmode="decimal" placeholder="' + def2.abv + '" style="width:100%;">';
  if (abvHints2[t]) html += '<div style="font-size:10px;color:var(--text2);margin-top:4px;">' + abvHints2[t] + '</div>';
  html += '</div>';

  // Buttons
  html += '<div style="display:flex;gap:10px;">';
  html += '<button onclick="_ddpSave(' + idx + ')" style="flex:1;padding:13px;border-radius:var(--radius-sm);border:none;background:var(--purple);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:var(--font);">Save as default</button>';
  if (d) {
    html += '<button onclick="_ddpClear(' + idx + ')" style="padding:13px 16px;border-radius:var(--radius-sm);border:1px solid var(--border);background:var(--bg3);color:var(--text2);font-size:13px;cursor:pointer;font-family:var(--font);">Reset</button>';
  }
  html += '</div>';

  body.innerHTML = html;
  modal.style.display = 'flex';
  // Store current type index for save
  modal.dataset.idx = idx;
}

function _ddpAutoABV(subtype) {
  var abvEl = document.getElementById('ddp-abv');
  if (!abvEl || !subtype) return;
  if (SUBTYPE_ABV[subtype]) abvEl.value = SUBTYPE_ABV[subtype];
}

function _ddpSave(idx) {
  var t   = DT[idx];
  var abv = document.getElementById('ddp-abv');
  var oz  = document.getElementById('ddp-oz');
  var sub = document.getElementById('ddp-sub');
  saveDefaultDrink(t, abv?abv.value:'', oz?oz.value:'', sub?sub.value:'');
  closeDrinkDefaultsModal();
  renderDrinkReorder(); // refresh "custom" badges
}

function _ddpClear(idx) {
  clearDefaultDrink(DT[idx]);
  closeDrinkDefaultsModal();
  renderDrinkReorder();
}

function closeDrinkDefaultsModal() {
  var modal = document.getElementById('drink-defaults-modal');
  if (modal) modal.style.display = 'none';
}

// ─── DRINK TYPE ORDER ─────────────────────────────────────────────
const DT_DEFAULT = ['Beer','Wine','Spirits','Cocktails','Shots','Seltzers','Cider','Other'];

function loadDTOrder() {
  var saved = ls('ds_dt_order');
  if (!saved || !Array.isArray(saved) || saved.length !== DT_DEFAULT.length) return null;
  // Validate all types present
  if (!DT_DEFAULT.every(function(t){ return saved.indexOf(t) >= 0; })) return null;
  return saved;
}

function saveDTOrder(order) {
  ls('ds_dt_order', order);
  // Apply to live DT array
  while(DT.length) DT.pop();
  order.forEach(function(t){ DT.push(t); });
  // Rebuild chips with new order
  buildDrinkRows();
}

function renderDrinkReorder() {
  var el = document.getElementById('drink-order-list');
  if (!el) return;
  var html = '';
  DT.forEach(function(t, i) {
    html +=
      '<div class="reorder-row" id="dor-' + i + '" data-idx="' + i + '" data-type="' + t + '">' +
        // Tap area — opens default drink settings for this type
        '<div onclick="_dorOpenDetails(' + i + ')" style="display:flex;align-items:center;flex:1;gap:10px;cursor:pointer;padding:4px 0;">' +
          '<span style="font-size:22px;">' + (DRINK_ICONS[t]||'🥤') + '</span>' +
          '<div>' +
            '<div style="font-size:14px;font-weight:600;color:var(--text1);">' + t + '</div>' +
            '<div style="font-size:11px;color:var(--text2);">tap to edit defaults</div>' +
          '</div>' +
        '</div>' +
        // Drag handle — touch/drag here to reorder
        '<div class="dor-handle" ontouchstart="_dorTouchStart(event,' + i + ')" ontouchmove="_dorTouchMove(event)" ontouchend="_dorTouchEnd(event)" ' +
          'onmousedown="_dorMouseDown(event,' + i + ')" style="padding:10px 8px;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;">' +
          '<svg width="16" height="20" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">' +
            '<circle cx="5" cy="4" r="1.5" fill="var(--text3)"/><circle cx="11" cy="4" r="1.5" fill="var(--text3)"/>' +
            '<circle cx="5" cy="10" r="1.5" fill="var(--text3)"/><circle cx="11" cy="10" r="1.5" fill="var(--text3)"/>' +
            '<circle cx="5" cy="16" r="1.5" fill="var(--text3)"/><circle cx="11" cy="16" r="1.5" fill="var(--text3)"/>' +
          '</svg>' +
        '</div>' +
      '</div>';
  });
  el.innerHTML = html;
}

function _dorOpenDetails(idx) {
  openDrinkDefaultsModal(idx);
}

// ── REAL-TIME DRAG (touch + mouse) ──────────────────────────────
var _dorState = {
  active: false,
  fromIdx: null,
  toIdx: null,
  clone: null,
  startY: 0,
  offsetY: 0,
  rowHeight: 56,
};

function _dorGetRows() {
  return Array.from(document.querySelectorAll('.reorder-row'));
}

function _dorCreateClone(row, pageY) {
  var rect = row.getBoundingClientRect();
  var clone = row.cloneNode(true);
  clone.id = 'dor-clone';
  clone.style.cssText = [
    'position:fixed',
    'left:' + rect.left + 'px',
    'top:' + rect.top + 'px',
    'width:' + rect.width + 'px',
    'background:var(--bg1)',
    'border:2px solid var(--purple)',
    'border-radius:12px',
    'box-shadow:0 8px 24px rgba(0,0,0,.25)',
    'z-index:9999',
    'pointer-events:none',
    'opacity:0.95',
    'transition:none',
  ].join(';');
  document.body.appendChild(clone);
  _dorState.offsetY = pageY - rect.top;  // pageY vs fixed rect.top both include scroll
  return clone;
}

function _dorMoveClone(clientY, pageY) {
  if (!_dorState.clone) return;
  _dorState.clone.style.top = (pageY - _dorState.offsetY) + 'px';
  // Slot calculation uses clientY + getBoundingClientRect (both viewport-relative)
  var rows = _dorGetRows();
  var container = document.getElementById('drink-order-list');
  if (!container) return;
  var cRect = container.getBoundingClientRect();
  var relY = clientY - cRect.top;
  var newTo = Math.max(0, Math.min(DT.length - 1, Math.floor(relY / _dorState.rowHeight)));
  if (newTo !== _dorState.toIdx) {
    _dorState.toIdx = newTo;
    // Visual gap — shift rows to show landing position
    rows.forEach(function(r, i) {
      var idx = parseInt(r.dataset.idx);
      var shift = 0;
      if (idx !== _dorState.fromIdx) {
        if (_dorState.fromIdx < _dorState.toIdx) {
          if (idx > _dorState.fromIdx && idx <= _dorState.toIdx) shift = -_dorState.rowHeight;
        } else {
          if (idx >= _dorState.toIdx && idx < _dorState.fromIdx) shift = _dorState.rowHeight;
        }
      }
      r.style.transform = 'translateY(' + shift + 'px)';
      r.style.transition = 'transform .15s ease';
    });
  }
}

function _dorCommit() {
  if (!_dorState.active) return;
  // Remove clone
  if (_dorState.clone) { _dorState.clone.remove(); _dorState.clone = null; }
  // Reset row transforms
  _dorGetRows().forEach(function(r) { r.style.transform=''; r.style.transition=''; r.style.opacity=''; });
  var from = _dorState.fromIdx, to = _dorState.toIdx;
  _dorState.active = false; _dorState.fromIdx = null; _dorState.toIdx = null;
  if (from === null || to === null || from === to) return;
  var newOrder = DT.slice();
  var moved = newOrder.splice(from, 1)[0];
  newOrder.splice(to, 0, moved);
  saveDTOrder(newOrder);
  renderDrinkReorder();
  toast('Order saved ✓');
}

// Touch handlers
function _dorTouchStart(e, idx) {
  e.stopPropagation();
  _dorState.active = true;
  _dorState.fromIdx = idx;
  _dorState.toIdx = idx;
  var row = document.getElementById('dor-' + idx);
  _dorState.rowHeight = row ? row.offsetHeight : 56;
  row.style.opacity = '0.3';
  _dorState.clone = _dorCreateClone(row, e.touches[0].pageY);
}
function _dorTouchMove(e) {
  e.preventDefault();
  if (!_dorState.active) return;
  _dorMoveClone(e.touches[0].clientY, e.touches[0].pageY);
}
function _dorTouchEnd(e) {
  _dorCommit();
}

// Mouse handlers (desktop)
function _dorMouseDown(e, idx) {
  e.preventDefault();
  _dorState.active = true;
  _dorState.fromIdx = idx;
  _dorState.toIdx = idx;
  var row = document.getElementById('dor-' + idx);
  _dorState.rowHeight = row ? row.offsetHeight : 56;
  row.style.opacity = '0.3';
  _dorState.clone = _dorCreateClone(row, e.pageY);
  document.addEventListener('mousemove', _dorMouseMove);
  document.addEventListener('mouseup', _dorMouseUp);
}
function _dorMouseMove(e) { _dorMoveClone(e.clientY, e.pageY); }
function _dorMouseUp(e) {
  document.removeEventListener('mousemove', _dorMouseMove);
  document.removeEventListener('mouseup', _dorMouseUp);
  _dorCommit();
}

// ─── DEFAULT DRINKS SETTINGS ─────────────────────────────────────
// Users can save their typical drink (type, ABV, size) as a default
// so every + tap uses it without needing to open the detail modal.

const DEFAULT_DRINK_KEYS = 'ds_default_drinks'; // localStorage key

function loadDefaultDrinks() {
  return ls(DEFAULT_DRINK_KEYS) || {};
}


function _saveDrinkDefault(idx){
  var t   = DT[idx];
  var abv = document.getElementById('dds-abv-' + idx);
  var oz  = document.getElementById('dds-oz-'  + idx);
  var sub = document.getElementById('dds-sub-' + idx);
  saveDefaultDrink(t, abv?abv.value:'', oz?oz.value:'', sub?sub.value:'');
}
function saveDefaultDrink(type, abv, size_oz, subtype) {
  var defaults = loadDefaultDrinks();
  defaults[type] = { abv: parseFloat(abv)||null, size_oz: parseFloat(size_oz)||null, subtype: subtype||'' };
  ls(DEFAULT_DRINK_KEYS, defaults);
  toast('Default saved for ' + type + ' ✓');
}



function _ddsAutoFillABV(idx, subtype) {
  var abvEl = document.getElementById('dds-abv-' + idx);
  if (!abvEl || !subtype) return;
  if (SUBTYPE_ABV[subtype]) abvEl.value = SUBTYPE_ABV[subtype];
}

function _clearDrinkDefault(idx){ clearDefaultDrink(DT[idx]); }
function clearDefaultDrink(type) {
  var defaults = loadDefaultDrinks();
  delete defaults[type];
  ls(DEFAULT_DRINK_KEYS, defaults);
  toast(type + ' default cleared');
}

function renderDefaultDrinkSettings() {
  var el = document.getElementById('default-drinks-list');
  if (!el) return;
  var saved = loadDefaultDrinks();

  var subtypeOpts = {
    Beer:         ['Lager','Light Lager','Pale Ale','IPA','Double / Imperial IPA','Wheat','Hefeweizen','Stout','Imperial Stout','Porter','Sour','Belgian','Amber / Red Ale'],
    Wine:         ['Red','White','Ros\u00e9','Sparkling / Champagne','Prosecco','Dessert','Fortified (Port)'],
    Spirits:      ['Vodka','Gin','Tequila','Mezcal','Rum','Whiskey','Bourbon','Scotch','Brandy','Cognac','Other'],
    Cocktails:    ['Classic (Old Fashioned, Negroni)','Long (Mojito, G&T)','Sour (Margarita, Whiskey Sour)','Martini','Shot-based','Frozen','Low-ABV / Spritz'],
    Shots:        ['Vodka','Gin','Tequila','Mezcal','Rum','Whiskey','Bourbon','Scotch','Brandy','Cognac','Other'],
    Seltzers:     ['White Claw','Truly','Bud Light Seltzer','High Noon','Vizzy','Other Brand'],
    Cider:        ['Dry','Sweet','Semi-sweet','Traditional / Hard'],
    Other:        [],
  };

  var sizeOpts = {
    Beer:         [['Standard (12oz)','12'],['Tallboy (16oz)','16'],['Pint (16oz)','16'],['Large Pint (20oz)','20'],['Liter (33oz)','33']],
    Wine:         [['Standard (5oz)','5'],['Large (8oz)','8'],['Bottle (750ml)','25.4']],
    Spirits:      [['Single (1.5oz)','1.5'],['Double (3oz)','3']],
    Shots:        [['Single (1.5oz)','1.5'],['Double (3oz)','3']],
    Cocktails:    [['Standard (4oz)','4'],['Large (8oz)','8']],
    Seltzers:     [['Can (12oz)','12'],['Tallboy (16oz)','16']],
    Cider:        [['Can (12oz)','12'],['Pint (16oz)','16']],
    Other:        null,
  };

  var abvHints = {
    Beer:'light 3-4 · std 5 · IPA 6-8 · high 9+',
    Wine:'sparkling 11 · table 12-14 · port 18-20',
    Spirits:'standard 40 · whiskey 40-50 · overproof 60+',
    Cocktails:'spritz 8-10 · long 11-14 · classic 20-25',
    Shots:'standard 40% · overproof 50-60+',
    Seltzers:'standard 5%',
    Cider:'dry 4-5 · sweet 5-7',
    Other:'enter actual ABV for accuracy',
  };

  var html = '';
  for (var ki = 0; ki < DT.length; ki++) {
    var t    = DT[ki];
    var d    = saved[t] || null;
    var def2 = DRINK_DEFAULTS[t] || {abv:5, oz:12};
    var savedAbv  = d ? d.abv  : def2.abv;
    var savedOz   = d ? d.size_oz : def2.oz;
    var savedSub  = d ? (d.subtype||'') : '';
    var hasSaved  = !!d;
    var subtypes  = subtypeOpts[t] || [];
    var sizes     = sizeOpts[t];

    html += '<div style="padding:14px 0;border-bottom:1px solid var(--border);">';
    // Header row
    html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">';
    html +=   '<span style="font-size:14px;font-weight:700;color:var(--text0);">' + t;
    if (hasSaved) html += ' <span style="font-size:10px;font-weight:600;color:var(--teal);background:var(--teal-dim);padding:2px 7px;border-radius:20px;">custom</span>';
    html +=   '</span>';
    if (hasSaved) {
      html += '<button onclick="_clearDrinkDefault(' + ki + ')" style="font-size:11px;padding:4px 10px;border-radius:var(--radius-pill);border:1px solid var(--border);background:var(--bg3);color:var(--text2);cursor:pointer;font-family:var(--font);">Reset</button>';
    }
    html += '</div>';

    // Style/subtype select (same as modal)
    if (subtypes.length) {
      html += '<div style="margin-bottom:8px;">';
      html +=   '<div class="input-label">Style</div>';
      html +=   '<select id="dds-sub-' + ki + '" onchange="_ddsAutoFillABV(' + ki + ',this.value)" style="width:100%;padding:10px;border-radius:var(--radius-sm);border:1px solid var(--border-md);background:var(--bg2);color:var(--text1);font-family:var(--font);font-size:14px;">';
      html +=     '<option value="">Select style\u2026</option>';
      for (var si = 0; si < subtypes.length; si++) {
        html += '<option value="' + subtypes[si] + '"' + (savedSub === subtypes[si] ? ' selected' : '') + '>' + subtypes[si] + '</option>';
      }
      html +=   '</select>';
      html += '</div>';
    }

    // Size select (same as modal)
    if (sizes) {
      html += '<div style="margin-bottom:8px;">';
      html +=   '<div class="input-label">Serving size</div>';
      html +=   '<select id="dds-oz-' + ki + '" style="width:100%;padding:10px;border-radius:var(--radius-sm);border:1px solid var(--border-md);background:var(--bg2);color:var(--text1);font-family:var(--font);font-size:14px;">';
      html +=     '<option value="">Default</option>';
      for (var zi = 0; zi < sizes.length; zi++) {
        html += '<option value="' + sizes[zi][1] + '"' + (String(savedOz) === String(sizes[zi][1]) ? ' selected' : '') + '>' + sizes[zi][0] + '</option>';
      }
      html +=   '</select>';
      html += '</div>';
    } else {
      // Other: manual oz
      html += '<div style="margin-bottom:8px;">';
      html +=   '<div class="input-label">Size (oz)</div>';
      html +=   '<input type="number" id="dds-oz-' + ki + '" value="' + savedOz + '" min="1" max="64" inputmode="decimal" style="width:100%;">';
      html += '</div>';
    }

    // ABV input (same as modal)
    html += '<div style="margin-bottom:10px;">';
    html +=   '<div class="input-label">ABV %</div>';
    html +=   '<input type="number" id="dds-abv-' + ki + '" value="' + savedAbv + '" min="0" max="100" step="0.1" inputmode="decimal" placeholder="Default ' + def2.abv + '%" style="width:100%;">';
    if (abvHints[t]) html += '<div style="font-size:10px;color:var(--text2);margin-top:3px;">' + abvHints[t] + '</div>';
    html += '</div>';

    // Save button
    html += '<button onclick="_saveDrinkDefault(' + ki + ')" style="width:100%;padding:11px;border-radius:var(--radius-sm);border:none;background:var(--purple);color:#fff;font-size:13px;font-weight:700;cursor:pointer;font-family:var(--font);">Save as my default ' + t + '</button>';
    html += '</div>';
  }

  el.innerHTML = html;
}

// ─── ACHIEVEMENTS ────────────────────────────────────────────────
const ACHIEVEMENTS = [
  { icon:'🎯', name:'First Session',       desc:'Log your first session',
    check: m => m.length >= 1 },
  { icon:'📊', name:'Data Nerd',           desc:'Log 10 sessions',
    check: m => m.length >= 10 },
  { icon:'💧', name:'Hydration Hero',      desc:'Match water to drinks in a session',
    check: m => m.some(s=>s.water>=DT.reduce((a,t)=>a+(s.dc[t]||0),0)&&DT.reduce((a,t)=>a+(s.dc[t]||0),0)>0) },
  { icon:'🥗', name:'Full Stomach',        desc:'Eat a full meal before drinking',
    check: m => m.some(s=>(s.fbefore||0)>=3) },
  { icon:'😇', name:'Clean Morning',       desc:'Log a hangover of 0',
    check: m => m.some(s=>s.hangover===0) },
  { icon:'⭐', name:'High Scorer',         desc:'Earn a recovery score of 80+',
    check: m => m.some(s=>(s.recScore||s.score||0)>=80) },
  { icon:'🏃', name:'Active Recovery',     desc:'Log 5,000+ steps on a recovery day',
    check: m => m.some(s=>(s.rsteps||0)>=5000) },
  { icon:'💤', name:'Sleep Champion',      desc:'Log sleep quality of 5 after drinking',
    check: m => m.some(s=>s.sleep===5) },
  { icon:'🚰', name:'Water Champion',      desc:'Log 5+ waters in a session',
    check: m => m.some(s=>(s.water||0)>=5) },
  { icon:'🗺️', name:'Bar Hopper',          desc:'Visit 3+ venues in one night',
    check: m => m.some(s=>(s.bars||0)>=3) },
  { icon:'🧘', name:'Mindful Drinker',     desc:'Log an intention before 3 sessions',
    check: m => m.filter(s=>s.intention||s.goal).length>=3 },
  { icon:'📅', name:'Consistent Logger',   desc:'Log sessions in 3 different months',
    check: m => new Set(m.map(s=>(s.date||'').slice(0,7))).size>=3 },
  { icon:'🤝', name:'Social Butterfly',    desc:'Log a session with 5+ people',
    check: m => m.some(s=>(s.peopleCount||1)>=5) },
  { icon:'🩺', name:'Recovery Tracker',    desc:'Log recovery for 5 sessions',
    check: m => m.filter(s=>s.hangover!=null&&s.hangover>=0).length>=5 },
  { icon:'🏆', name:'Veteran',             desc:'Log 25 sessions',
    check: m => m.length >= 25 },
  { icon:'💊', name:'Remedy Tester',       desc:'Try 5 different remedies',
    check: m => new Set(m.flatMap(s=>s.remedies||[])).size>=5 },
];

function renderAchievements(){
  const mine=sessions.filter(x=>!user||!x.user||x.user===user);
  document.getElementById('ach-grid').innerHTML=ACHIEVEMENTS.map(a=>{
    const unlocked=a.check(mine);
    return`<div class="ach-card${unlocked?' unlocked':''}">
      <div class="ach-icon">${a.icon}</div>
      <div class="ach-name">${a.name}</div>
      <div class="ach-desc">${a.desc}</div>
    </div>`;
  }).join('');
}

// ─── STREAKS & PRs ───
function renderStreaksAndPRs(){
  const mine=sessions.filter(x=>!user||!x.user||x.user===user);
  if(!mine.length)return;
  // Clean streak (hangover ≤ 1)
  const sorted=[...mine].sort((a,b)=>a.date.localeCompare(b.date));
  let clean=0,water=0,cleanBest=0,waterBest=0;
  sorted.forEach(s=>{
    if(s.hangover!=null&&s.hangover<=1){clean++;cleanBest=Math.max(cleanBest,clean);}else if(s.hangover!=null)clean=0;
    const tot=DT.reduce((a,t)=>a+(s.dc[t]||0),0);
    if(s.water>=tot&&tot>0){water++;waterBest=Math.max(waterBest,water);}else if(tot>0)water=0;
  });
  document.getElementById('streak-clean').textContent=cleanBest||0;
  document.getElementById('streak-water').textContent=waterBest||0;
  document.getElementById('streak-sessions').textContent=mine.length;
  // PRs
  // Compute recScore on-the-fly for sessions that have hangover data but no saved score
  mine.filter(x=>x.recScore==null&&x.hangover!=null).forEach(x=>{x.recScore=recoveryScore(x).score;});
  const scored=mine.filter(x=>x.recScore!=null||x.score!=null);
  document.getElementById('pr-score').textContent=scored.length?Math.max(...scored.map(x=>x.recScore||x.score||0))+'/100':'—';
  const withDur=mine.filter(x=>x.duration);
  document.getElementById('pr-duration').textContent=withDur.length?Math.max(...withDur.map(x=>x.duration))+'h':'—';
  const drinkCounts=mine.map(s=>DT.reduce((a,t)=>a+(s.dc[t]||0),0));
  document.getElementById('pr-drinks').textContent=drinkCounts.length?Math.max(...drinkCounts):'—';
  document.getElementById('pr-bars').textContent=mine.length?Math.max(...mine.map(x=>x.bars||0)):'—';
  const withSleep=mine.filter(x=>x.sleep);
  document.getElementById('pr-sleep').textContent=withSleep.length?Math.max(...withSleep.map(x=>x.sleep))+'/5':'—';
  // Best month (lowest avg hangover)
  const byMonth={};
  mine.filter(x=>x.hangover!=null&&x.hangover>=0).forEach(x=>{const m=x.date.slice(0,7);if(!byMonth[m])byMonth[m]=[];byMonth[m].push(x.hangover);});
  const monthAvgs=Object.entries(byMonth).filter(([,v])=>v.length>=2).map(([m,v])=>({m,avg:v.reduce((a,b)=>a+b,0)/v.length}));
  if(monthAvgs.length){const best=monthAvgs.reduce((a,b)=>b.avg<a.avg?b:a);document.getElementById('pr-month').textContent=best.m+' ('+best.avg.toFixed(1)+' avg)';}
}

// ─── REPORT CARD ───
let reportDate=new Date();
function reportPrev(){reportDate=new Date(reportDate.getFullYear(),reportDate.getMonth()-1,1);renderReportCard();}
function reportNext(){const n=new Date();if(reportDate.getFullYear()===n.getFullYear()&&reportDate.getMonth()===n.getMonth())return;reportDate=new Date(reportDate.getFullYear(),reportDate.getMonth()+1,1);renderReportCard();}
function renderReportCard(){
  const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const y=reportDate.getFullYear(),m=reportDate.getMonth();
  document.getElementById('report-month-label').textContent=MONTHS[m]+' '+y;
  const prefix=`${y}-${String(m+1).padStart(2,'0')}`;
  const mine=sessions.filter(x=>(!user||!x.user||x.user===user)&&(x.date||'').startsWith(prefix));
  const el=document.getElementById('report-card-body');
  if(!mine.length){el.innerHTML='<div class="empty">No sessions logged this month.</div>';return;}
  const tots=mine.map(s=>DT.reduce((a,t)=>a+(s.dc[t]||0),0));
  const avgD=(tots.reduce((a,v)=>a+v,0)/mine.length).toFixed(1);
  const avgW=(mine.reduce((a,x)=>a+(x.water||0),0)/mine.length).toFixed(1);
  const wH=mine.filter(x=>x.hangover!=null&&x.hangover>=0);
  const avgH=wH.length?(wH.reduce((a,x)=>a+x.hangover,0)/wH.length).toFixed(1):'—';
  const hydR=parseFloat(avgD)>0?(parseFloat(avgW)/parseFloat(avgD)).toFixed(2):'—';
  const scored=mine.filter(x=>x.score!=null);
  const avgScore=scored.length?Math.round(scored.reduce((a,x)=>a+x.score,0)/scored.length):'—';
  // Grade
  let grade='C',gradeColor='var(--amber)';
  if(avgScore!=='—'){
    if(avgScore>=85){grade='A+';gradeColor='var(--teal)';}
    else if(avgScore>=75){grade='A';gradeColor='var(--teal)';}
    else if(avgScore>=65){grade='B+';gradeColor='var(--blue)';}
    else if(avgScore>=55){grade='B';gradeColor='var(--blue)';}
    else if(avgScore>=45){grade='C+';gradeColor='var(--amber)';}
    else if(avgScore>=35){grade='C';gradeColor='var(--amber)';}
    else{grade='D';gradeColor='var(--red)';}
  } else if(avgH!=='—'){
    if(parseFloat(avgH)<=0.5)grade='A',gradeColor='var(--teal)';
    else if(parseFloat(avgH)<=1.5)grade='B',gradeColor='var(--blue)';
    else if(parseFloat(avgH)<=2.5)grade='C',gradeColor='var(--amber)';
    else grade='D',gradeColor='var(--red)';
  }
  el.innerHTML=`
    <div class="report-grade">
      <div class="report-grade-letter" style="color:${gradeColor};">${grade}</div>
      <div class="report-grade-label">${mine.length} session${mine.length!==1?'s':''} · Avg score ${avgScore}/100</div>
    </div>
    <div class="kpi-row"><span class="kpi-name">Sessions</span><span class="kpi-val">${mine.length}</span></div>
    <div class="kpi-row"><span class="kpi-name">Avg drinks/night</span><span class="kpi-val" style="color:var(--amber);">${avgD}</span></div>
    <div class="kpi-row"><span class="kpi-name">Avg hangover</span><span class="kpi-val" style="color:var(--red);">${avgH}/5</span></div>
    <div class="kpi-row"><span class="kpi-name">Hydration ratio</span><span class="kpi-val" style="color:var(--teal);">${hydR}</span></div>
    <div class="kpi-row"><span class="kpi-name">Avg optimal score</span><span class="kpi-val" style="color:var(--purple);">${avgScore}/100</span></div>`;
}
function shareReport(){
  const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const y=reportDate.getFullYear(),m=reportDate.getMonth();
  const prefix=`${y}-${String(m+1).padStart(2,'0')}`;
  const mine=sessions.filter(x=>(!user||!x.user||x.user===user)&&(x.date||'').startsWith(prefix));
  if(!mine.length){toast('No data for this month');return;}
  const tots=mine.map(s=>DT.reduce((a,t)=>a+(s.dc[t]||0),0));
  const avgD=(tots.reduce((a,v)=>a+v,0)/mine.length).toFixed(1);
  const avgW=(mine.reduce((a,x)=>a+(x.water||0),0)/mine.length).toFixed(1);
  const wH=mine.filter(x=>x.hangover!=null&&x.hangover>=0);
  const avgH=wH.length?(wH.reduce((a,x)=>a+x.hangover,0)/wH.length).toFixed(1):'—';
  const scored=mine.filter(x=>x.score!=null);
  const avgScore=scored.length?Math.round(scored.reduce((a,x)=>a+x.score,0)/scored.length):'—';
  const text=`🍹 Drink Smart — ${MONTHS[m]} ${y}\n${'━'.repeat(22)}\nSessions: ${mine.length}\nAvg drinks: ${avgD}\nAvg hangover: ${avgH}/5\nHydration: ${avgW} waters avg\nOptimal score: ${avgScore}/100\n${'━'.repeat(22)}\nTracked with Drink Smart 📊`;
  navigator.clipboard.writeText(text).then(()=>toast('Copied to clipboard! 📋',2000)).catch(()=>toast('Copy failed — try again'));
}

// ─── WEEKLY STREAK ───
// ─── FRIENDS ───
function addFriend(){
  const inp=document.getElementById('friend-name-input');
  const n=(inp.value||'').trim();
  if(!n)return;
  if(friends.find(f=>f.name.toLowerCase()===n.toLowerCase())){toast('Already added!');return;}
  friends.push({id:Date.now(),name:n});
  ls('sl_f',friends);inp.value='';
  renderFriendsList();buildFriendTagGrid();refreshFriendsTab();toast(n+' added');
}

function removeFriend(id){
  if(!confirm('Remove this friend?'))return;
  friends=friends.filter(f=>f.id!==id);
  ls('sl_f',friends);
  taggedFriends=taggedFriends.filter(fid=>fid!==id);
  renderFriendsList();buildFriendTagGrid();refreshFriendsTab();toast('Removed');
}

function renderFriendsList(){
  const el=document.getElementById('friends-list');
  if(!friends.length){el.innerHTML='<div class="empty">No friends yet. Add some above!</div>';return;}
  el.innerHTML=friends.map(f=>`
    <div class="friend-item">
      <div class="friend-avatar">${f.name[0].toUpperCase()}</div>
      <div class="friend-info">
        <div class="friend-name">${f.name}</div>
        <div class="friend-meta">${sessions.filter(s=>(s.taggedFriends||[]).includes(f.id)).length} shared sessions</div>
      </div>
      <div class="friend-actions">
        <button class="friend-action-btn danger" onclick="removeFriend(${f.id})">Remove</button>
      </div>
    </div>`).join('');
}

function buildFriendTagGrid(){
  const el=document.getElementById('friend-tag-grid');
  if(!el)return;
  if(!friends.length){el.innerHTML='<div style="font-size:12px;color:var(--text2);">No friends yet — add them in the Friends tab →</div>';return;}
  el.innerHTML=friends.map(f=>`
    <button class="friend-tag-btn${taggedFriends.includes(f.id)?' sel':''}" onclick="togFriendTag(${f.id},this)">
      <span class="ftag-av">${f.name[0].toUpperCase()}</span>${f.name}
    </button>`).join('');
}

function togFriendTag(id,btn){
  btn.classList.toggle('sel');
  const i=taggedFriends.indexOf(id);
  if(i>=0)taggedFriends.splice(i,1);else taggedFriends.push(id);
  debounce();
}

function refreshFriendsTab(){
  renderFriendsList();

  // Populate friend filter dropdown
  var filterEl = document.getElementById('friend-filter');
  if(filterEl) {
    var currentFilter = filterEl.value;
    filterEl.innerHTML = '<option value="">All friends</option>' +
      friends.map(function(f){ return '<option value="'+f.id+'"'+(currentFilter===f.id?' selected':'')+'>'+f.name+'</option>'; }).join('');
  }

  // ── SESSION HISTORY (last 5, filtered) ──
  var filterFid = filterEl ? filterEl.value : '';
  var tagged = sessions.filter(function(s){
    if(!(s.taggedFriends&&s.taggedFriends.length)) return false;
    if(filterFid) return s.taggedFriends.includes(filterFid);
    return true;
  });
  var fses = document.getElementById('friend-sessions');
  if(fses) fses.innerHTML = tagged.length ? tagged.slice(0,5).map(function(s){
    var tot = DT.reduce(function(a,t){return a+(s.dc[t]||0);},0);
    var fnames = (s.taggedFriends||[]).map(function(id){var f=friends.find(function(ff){return ff.id===id;});return f?f.name:'?';}).join(', ');
    var funSc = s.funRating ? s.funRating+'/5' : '';
    return '<div style="padding:9px 0;border-bottom:1px solid var(--border);">'+
      '<div style="font-size:12px;color:var(--text2);margin-bottom:5px;">'+s.date+(DAYS[s.dow]?' · '+DAYS[s.dow]:'')+
        (funSc?' <span style="color:var(--amber);font-weight:700;">'+funSc+'</span>':'')+'</div>'+
      '<div class="badges">'+
        '<span class="badge b-purple">'+tot+' drinks</span>'+
        (s.hangover!=null?'<span class="badge b-red">hang '+s.hangover+'/5</span>':'')+
        '<span class="badge b-teal" style="background:var(--purple-dim);color:var(--purple);">with '+fnames+'</span>'+
        (s.specialEvent?'<span class="badge b-amber">'+s.specialEvent+'</span>':'')+
      '</div></div>';
  }).join('') : '<div class="empty">Tag friends in sessions to see history.</div>';

  // ── TOP 5 DRINKING BUDDIES ──
  var fstat = document.getElementById('friend-stats');
  if(!fstat) return;
  if(!friends.length){fstat.innerHTML='<div class="empty">Add friends above to start tracking.</div>';return;}

  var buddyData = friends.map(function(f){
    var fw = sessions.filter(function(s){return (s.taggedFriends||[]).includes(f.id);});
    if(!fw.length) return null;
    var avgDr = (fw.reduce(function(a,s){return a+DT.reduce(function(b,t){return b+(s.dc[t]||0);},0);},0)/fw.length).toFixed(1);
    var wH = fw.filter(function(s){return s.hangover!=null&&s.hangover>=0;});
    var avgH = wH.length ? (wH.reduce(function(a,s){return a+s.hangover;},0)/wH.length).toFixed(1) : null;
    var withFun = fw.filter(function(s){return s.funRating;});
    var avgFun = withFun.length ? (withFun.reduce(function(a,s){return a+s.funRating;},0)/withFun.length).toFixed(1) : null;
    return {f:f, sessions:fw.length, avgDr:avgDr, avgH:avgH, avgFun:avgFun};
  }).filter(Boolean).sort(function(a,b){return b.sessions-a.sessions;}).slice(0,5);

  fstat.innerHTML = buddyData.length ? buddyData.map(function(b,i){
    var hangCol = b.avgH==null?'var(--text2)':parseFloat(b.avgH)>=3?'var(--red)':parseFloat(b.avgH)>=2?'var(--amber)':'var(--teal)';
    var medal = ['🥇','🥈','🥉','4️⃣','5️⃣'][i]||'';
    return '<div class="friend-item" style="padding:10px 0;border-bottom:1px solid var(--border);">'+
      '<div style="font-size:20px;margin-right:4px;">'+medal+'</div>'+
      '<div class="friend-avatar" style="width:36px;height:36px;font-size:14px;">'+b.f.name[0].toUpperCase()+'</div>'+
      '<div class="friend-info" style="flex:1;">'+
        '<div class="friend-name" style="font-size:14px;">'+b.f.name+'</div>'+
        '<div class="friend-meta">'+b.sessions+' sessions · avg '+b.avgDr+' drinks'+
          (b.avgH?' · hang <span style="color:'+hangCol+';font-weight:700;">'+b.avgH+'/5</span>':'')+
          (b.avgFun?' · fun '+b.avgFun+'/5':'')+
        '</div>'+
      '</div>'+
    '</div>';
  }).join('') : '<div class="empty">Tag friends in sessions to build your rankings.</div>';

  // ── FUN SOCIAL STATS ──
  var funEl = document.getElementById('fun-social-stats');
  if(funEl) {
    var allTagged = sessions.filter(function(s){return s.taggedFriends&&s.taggedFriends.length;});
    var withFunR  = allTagged.filter(function(s){return s.funRating;});
    var soloFun   = sessions.filter(function(s){return !(s.taggedFriends&&s.taggedFriends.length)&&s.funRating;});
    var avgGroupFun = withFunR.length ? (withFunR.reduce(function(a,s){return a+s.funRating;},0)/withFunR.length).toFixed(1) : '—';
    var avgSoloFun  = soloFun.length  ? (soloFun.reduce(function(a,s){return a+s.funRating;},0)/soloFun.length).toFixed(1)  : '—';
    var mostFunBuddy = buddyData.filter(function(b){return b.avgFun;}).sort(function(a,b){return parseFloat(b.avgFun)-parseFloat(a.avgFun);})[0];
    var rows = [
      ['Avg fun with friends', avgGroupFun!=='—'?avgGroupFun+'/5':'—', 'var(--teal)'],
      ['Avg fun solo', avgSoloFun!=='—'?avgSoloFun+'/5':'—', 'var(--teal)'],
      ['Most fun buddy', mostFunBuddy?mostFunBuddy.f.name+' ('+mostFunBuddy.avgFun+')':'—', 'var(--teal)'],
      ['Total social sessions', allTagged.length, 'var(--teal)'],
    ];
    funEl.innerHTML = rows.map(function(r){
      return '<div class="kpi-row"><span class="kpi-name">'+r[0]+'</span><span class="kpi-val" style="color:'+r[2]+';">'+r[1]+'</span></div>';
    }).join('');
  }

  // ── MOST FUN NIGHTS RANKING ──
  var rankEl = document.getElementById('fun-nights-ranking');
  if(rankEl) {
    var scoredNights = sessions
      .filter(function(s){return s.funRating || (s.taggedFriends&&s.taggedFriends.length) || s.duration>2;})
      .map(function(s){ return {s:s, score:computeFunScore(s)}; })
      .sort(function(a,b){return b.score-a.score;})
      .slice(0,10);
    rankEl.innerHTML = scoredNights.length ? scoredNights.map(function(item,i){
      var s = item.s;
      var tot = DT.reduce(function(a,t){return a+(s.dc[t]||0);},0);
      var medal = i===0?'🥇':i===1?'🥈':i===2?'🥉':'#'+(i+1);
      var funLabel = s.funRating ? s.funRating+'/5' : 'not rated';
      return '<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border);">'+
        '<span style="font-size:16px;flex-shrink:0;">'+medal+'</span>'+
        '<div style="flex:1;">'+
          '<div style="font-size:13px;font-weight:600;color:var(--text1);">'+s.date+(s.specialEvent?' · '+s.specialEvent:'')+
            (s.taggedFriends&&s.taggedFriends.length?' · 👥'+s.taggedFriends.length:'')+'</div>'+
          '<div style="font-size:11px;color:var(--text2);">'+tot+' drinks · fun '+funLabel+'</div>'+
        '</div>'+
        '<div style="font-size:14px;font-weight:800;color:var(--amber);">'+item.score+'</div>'+
      '</div>';
    }).join('') : '<div class="empty">Log and rate more sessions to rank your nights.</div>';
  }

  // ── TOP VENUES BY FUN ──
  var venueEl = document.getElementById('fun-venues');
  if(venueEl) {
    var vm = {};
    sessions.forEach(function(s){
      var vs = s.venues&&s.venues.length ? s.venues : (s.venue?[s.venue]:[]);
      vs.filter(function(v){return v&&v!=='Other';}).forEach(function(v){
        if(!vm[v]) vm[v]={funSum:0,funN:0,count:0};
        vm[v].count++;
        if(s.funRating){vm[v].funSum+=s.funRating;vm[v].funN++;}
      });
    });
    var venues = Object.entries(vm)
      .filter(function(e){return e[1].funN>0;})
      .map(function(e){return {name:e[0],avgFun:(e[1].funSum/e[1].funN).toFixed(1),count:e[1].count};})
      .sort(function(a,b){return parseFloat(b.avgFun)-parseFloat(a.avgFun);})
      .slice(0,5);
    venueEl.innerHTML = venues.length ? venues.map(function(v,i){
      return '<div class="kpi-row"><span class="kpi-name">'+(i===0?'🥇':i===1?'🥈':i===2?'🥉':i+1+'.  ')+' '+v.name+' <span style="font-size:10px;color:var(--text2);">('+v.count+'×)</span></span>'+
        '<span class="kpi-val" style="color:var(--teal);">'+v.avgFun+'/5</span></div>';
    }).join('') : '<div class="empty">Tag venues in sessions and rate your fun to see rankings.</div>';
  }
}

// ─── OPTIMAL GUIDE ───

// ─── RISK FLAGS (Optimal tab) ─────────────────────────────────────
function toggleEdRemedy(btn){btn.classList.toggle('sel');}
function renderRiskFlags() {
  const el = document.getElementById('risk-flags');
  if (!el) return;
  const mine = sessions.filter(x => !user || !x.user || x.user === user);
  const withH = mine.filter(s => s.hangover != null && s.hangover >= 0);
  if (!mine.length) { el.innerHTML = '<div class="empty">Log sessions to see risk patterns.</div>'; return; }

  const flags = [];

  // Sugary drink → hangover correlation
  const sugaryNights = mine.filter(s => s.hangover != null && s.hangover >= 0 &&
    ['Cocktails','Seltzers','Cider'].some(t => (s.dc[t]||0) > 0));
  const cleanNights = withH.filter(s =>
    ['Cocktails','Seltzers','Cider'].every(t => (s.dc[t]||0) === 0));
  if (sugaryNights.length >= 2 && cleanNights.length >= 2) {
    const sA = sugaryNights.reduce((a,s)=>a+s.hangover,0)/sugaryNights.length;
    const cA = cleanNights.reduce((a,s)=>a+s.hangover,0)/cleanNights.length;
    const delta = sA - cA;
    if (delta > 0.3) {
      flags.push({icon:'🍬', label:'Sugary drinks', col:'var(--amber)',
        text:'Cocktail/cider nights average '+sA.toFixed(1)+'/5 hangover vs '+cA.toFixed(1)+'/5 on beer/wine nights. Congeners and sugar are amplifying your mornings.'});
    }
  }

  // Pace risk
  const wDur = mine.filter(x => x.duration && x.duration > 0);
  if (wDur.length >= 3) {
    const avgDPH = wDur.reduce((a,x)=>a+(DT.reduce((b,t)=>b+(x.dc[t]||0),0)/x.duration),0)/wDur.length;
    if (avgDPH > 1.5) {
      flags.push({icon:'⚡', label:'Pace', col:'var(--amber)',
        text:'Average drinking pace is '+avgDPH.toFixed(1)+' drinks/hr — above your body\'s ~1/hr metabolism rate. This spikes BAC faster.'});
    }
  }

  // Low hydration
  const avgD = mine.reduce((a,s)=>a+DT.reduce((b,t)=>b+(s.dc[t]||0),0),0)/mine.length;
  const avgW = mine.reduce((a,s)=>a+(s.water||0),0)/mine.length;
  const hydR = avgD > 0 ? avgW/avgD : 1;
  if (hydR < 0.4) {
    flags.push({icon:'💧', label:'Low hydration', col:'var(--red)',
      text:'Averaging '+avgW.toFixed(1)+' waters per night vs '+avgD.toFixed(1)+' drinks — a ratio of '+hydR.toFixed(2)+'x. Dehydration is one of the biggest hangover drivers.'});
  }

  // Personal cliff warning
  const cliffData = computePersonalCliff(sessions, user);
  if (cliffData && cliffData.cliff != null) {
    flags.push({icon:'🏔️', label:'Personal cliff at '+cliffData.cliff+' drinks', col:'var(--red)',
      text:'Your hangover severity jumps sharply at '+cliffData.cliff+' drinks. Safe max (avg hangover ≤1.5) is '+(cliffData.safeMax||'unknown')+' drinks. '+(cliffData.confidence==='high'?'High confidence from '+cliffData.n+' sessions.':'Log more sessions to improve accuracy.')});
  }

  // Recovery score trend
  const scored = mine.filter(x => x.recScore != null);
  if (scored.length >= 4) {
    const recent = scored.slice(0,3).reduce((a,x)=>a+x.recScore,0)/3;
    const older  = scored.slice(3,6).reduce((a,x)=>a+x.recScore,0)/Math.min(3,scored.slice(3,6).length);
    const trend  = recent - older;
    if (trend < -5) {
      flags.push({icon:'📉', label:'Recovery declining', col:'var(--red)',
        text:'Your last 3 recovery scores averaged '+Math.round(recent)+' vs '+Math.round(older)+' before that — a '+Math.abs(Math.round(trend))+'-point drop. Look at what changed.'});
    } else if (trend > 5) {
      flags.push({icon:'📈', label:'Recovery improving', col:'var(--teal)',
        text:'Last 3 sessions averaged '+Math.round(recent)+' vs '+Math.round(older)+' before — up '+Math.round(trend)+' points. Keep going.'});
    }
  }

  // Food before drinking
  const noFood = mine.filter(s => (s.fbefore||0) === 0 && (s.fduring||0) === 0 &&
    DT.reduce((a,t)=>a+(s.dc[t]||0),0) >= 3).length;
  if (noFood >= 3) {
    flags.push({icon:'🍽️', label:'Often drinking without food', col:'var(--amber)',
      text:noFood+' of your sessions had 3+ drinks with no food logged. Eating before drinking slows absorption and can cut hangover severity by 20-35%.'});
  }

  if (!flags.length) {
    el.innerHTML = '<div style="font-size:13px;color:var(--teal);">✓ No major risk patterns detected — keep it up!</div>';
    return;
  }

  var hasFlags = flags.length > 0;
  el.innerHTML = hasFlags ? flags.map(function(f) {
    return '<div style="padding:10px 0;border-bottom:1px solid var(--border);">'+
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">'+
        '<span style="font-size:16px;">'+f.icon+'</span>'+
        '<span style="font-size:13px;font-weight:700;color:'+f.col+';">'+f.label+'</span>'+
      '</div>'+
      '<div style="font-size:12px;color:var(--text2);line-height:1.5;">'+f.text+'</div>'+
    '</div>';
  }).join('') : '';
  var rfc = document.getElementById('risk-flags-card');
  if (rfc) rfc.style.display = hasFlags ? 'block' : 'none';
}

function buildOptimalGuide(){
  updateRecoveryScoreRing();
  renderRiskFlags();
  const w=parseFloat(profile.weight)||0;
  const sex=profile.sex||'';
  const el=document.getElementById('guide-timeline');
  const basis=document.getElementById('guide-basis');
  if(!w){el.innerHTML='<div class="empty" style="padding:8px 0;">Add your weight in Profile to get a personalized guide.</div>';return;}

  // Widmark formula constants
  const r=sex==='female'?0.55:0.68; // body water ratio
  const metabolismPerHr=0.015; // avg BAC metabolized per hour
  const wKg=w*0.453592;

  // Compute target: how many drinks to reach ~0.06 BAC (sweet spot fun without severe impairment)
  // BAC = (drinks * 14 * 1000) / (r * wKg * 1000) - time*metabolism
  // For 4hr session targeting 0.06 peak
  const targetBAC=0.065;
  const sessionHrs=4;
  const optDrinks=Math.round((targetBAC+(sessionHrs*metabolismPerHr))*r*wKg*1000/14000*10)/10;
  const safeDrinks=Math.max(2,Math.round(optDrinks));
  const maxDrinks=Math.round(optDrinks*1.4);

  // Water: 1 glass per drink + 1 before + 1 end-of-night
  const optWater=safeDrinks+2;
  // Pace: drinks per hour
  const pace=(safeDrinks/sessionHrs).toFixed(1);

  // Use history to personalize if available
  const mine=sessions.filter(x=>!user||!x.user||x.user===user);
  const wH=mine.filter(x=>x.hangover!=null&&x.hangover>=0);
  let drinkTip='';
  if(wH.length>=3){
    const tots=wH.map(s=>DT.reduce((a,t)=>a+(s.dc[t]||0),0));
    const goodSessions=wH.filter((s,i)=>s.hangover<=1);
    if(goodSessions.length){
      const avgGoodDrinks=(goodSessions.reduce((a,s)=>a+DT.reduce((b,t)=>b+(s.dc[t]||0),0),0)/goodSessions.length).toFixed(1);
      drinkTip=`Your best nights average ${avgGoodDrinks} drinks — we used that to calibrate.`;
    }
  }
  if(drinkTip)basis.textContent=`Based on your ${w}lb body weight${sex?' ('+sex+')':''} & ${mine.length} logged sessions. ${drinkTip}`;
  else basis.textContent=`Based on your ${w}lb body weight${sex?' ('+sex+')':', add sex in Profile for more accuracy'}. Widmark formula.`;

  const steps=[
    {
      time:'2–3 hrs before',dot:'var(--amber)',timeCol:'var(--amber)',
      title:'Eat a solid meal 🍽️',
      desc:'A full meal (protein + fat + carbs) slows alcohol absorption significantly. This is the single highest-impact thing you can do.',
      pills:[{c:'gp-amber',t:'Full meal'},{c:'gp-amber',t:'500–800 cal'},{c:'gp-amber',t:'protein + fat'}]
    },
    {
      time:'30 min before',dot:'var(--teal)',timeCol:'var(--teal)',
      title:'Pre-hydrate 💧',
      desc:'Drink 1–2 large glasses of water before your first drink. Alcohol is a diuretic — start ahead of the deficit.',
      pills:[{c:'gp-teal',t:'2 glasses water'},{c:'gp-teal',t:'electrolytes optional'}]
    },
    {
      time:'During — first half',dot:'var(--purple)',timeCol:'var(--purple)',
      title:`Pace yourself — aim for ${pace} drinks/hr 🍹`,
      desc:`Sweet spot for a ${sessionHrs}hr session is ${safeDrinks}–${maxDrinks} drinks total. Your estimated peak BAC would be ~${targetBAC.toFixed(2)}–${(targetBAC+0.03).toFixed(2)}.`,
      pills:[{c:'gp-purple',t:safeDrinks+'–'+maxDrinks+' drinks total'},{c:'gp-purple',t:pace+' drinks/hr'},{c:'gp-teal',t:'1 water per drink'}]
    },
    {
      time:'During — every drink',dot:'var(--teal)',timeCol:'var(--teal)',
      title:`Match each drink with water 💧`,
      desc:`Target ${optWater} glasses total across the night. Sip water between drinks — not just at the end.`,
      pills:[{c:'gp-teal',t:optWater+' glasses water total'},{c:'gp-teal',t:'sip between drinks'}]
    },
    {
      time:'Halfway through',dot:'var(--amber)',timeCol:'var(--amber)',
      title:'Snack if you can 🍟',
      desc:'Even bar snacks (fries, nuts, bread) slow absorption and keep your stomach from being empty.',
      pills:[{c:'gp-amber',t:'any food helps'},{c:'gp-amber',t:'carbs + fat preferred'}]
    },
    {
      time:'Last drink of night',dot:'var(--red)',timeCol:'var(--red)',
      title:'Stop drinking 1–2hrs before sleep 🛑',
      desc:`Your liver processes ~${metabolismPerHr} BAC/hr. Stopping early means lower BAC at bedtime and dramatically better sleep quality.`,
      pills:[{c:'gp-red',t:'stop 1–2hrs before bed'},{c:'gp-teal',t:'drink water now'}]
    },
    {
      time:'Before bed',dot:'var(--teal)',timeCol:'var(--teal)',
      title:'Hydrate + prep recovery 🌙',
      desc:'Drink 2–3 glasses of water before sleeping. Leave more water and electrolytes on your nightstand. Take a vitamin B complex if you have one.',
      pills:[{c:'gp-teal',t:'2–3 glasses water'},{c:'gp-teal',t:'electrolytes'},{c:'gp-purple',t:'vitamin B optional'}]
    },
    {
      time:'Next morning',dot:'var(--green',timeCol:'var(--teal)',
      title:'Recovery protocol 🌅',
      desc:'Rehydrate first. Eat within 1–2hrs of waking (eggs + toast is ideal). Light exercise if you can manage it increases metabolism and mood.',
      pills:[{c:'gp-teal',t:'rehydrate first'},{c:'gp-amber',t:'eat within 2hrs'},{c:'gp-teal',t:'light walk'}]
    }
  ];

  el.innerHTML=steps.map(s=>`
    <div class="guide-step">
      <div class="guide-dot" style="background:${s.dot};"></div>
      <div class="guide-step-time" style="color:${s.timeCol};">${s.time}</div>
      <div class="guide-step-title">${s.title}</div>
      <div class="guide-step-desc">${s.desc}</div>
      <div class="guide-step-pills">${s.pills.map(p=>`<span class="guide-pill ${p.c}">${p.t}</span>`).join('')}</div>
    </div>`).join('');
}

// ─── NAV: FAB (default) + BOTTOM BAR (optional) ───
let navFabOpen = false;
let currentTab = 'session';
let navStyle = 'fab'; // 'fab' (default) or 'bar'

// Called on session start (true) and session end (false)
// Shows/hides the quick-log shortcuts (+Drink / +Water)
function showFAB(visible) {
  const ql = document.getElementById('quick-log-items');
  if (!ql) return;
  ql.style.display = visible ? 'flex' : 'none';
}

function setNavStyle(style) {
  navStyle = style;
  ls('sl_nav', style);
  applyNavStyle(style);
  updateNavFabActive(currentTab);
  // Re-activate current tab so content is visible in the new nav style
  go(currentTab);
  toast(style === 'fab' ? 'FAB menu active' : 'Bottom bar active');
}

function applyNavStyle(style) {
  document.body.classList.remove('nav-fab', 'nav-bar');
  document.body.classList.add(style === 'bar' ? 'nav-bar' : 'nav-fab');
  // Update profile toggle button states
  const fabBtn = document.getElementById('nav-opt-fab');
  const barBtn = document.getElementById('nav-opt-bar');
  if (fabBtn) { fabBtn.style.background = style==='fab'?'var(--purple)':'var(--bg3)'; fabBtn.style.color = style==='fab'?'#fff':'var(--text1)'; fabBtn.style.borderColor = style==='fab'?'var(--purple)':'var(--border-md)'; }
  if (barBtn) { barBtn.style.background = style==='bar'?'var(--purple)':'var(--bg3)'; barBtn.style.color = style==='bar'?'#fff':'var(--text1)'; barBtn.style.borderColor = style==='bar'?'var(--purple)':'var(--border-md)'; }
}

function toggleNavFab() {
  navFabOpen = !navFabOpen;
  const wrap = document.getElementById('nav-fab-wrap');
  if (wrap) wrap.classList.toggle('menu-open', navFabOpen);
  const menu = document.getElementById('nav-fab-menu');
  if (menu) menu.classList.toggle('open', navFabOpen);
  const trigger = document.getElementById('nav-fab-trigger');
  if (trigger) { trigger.classList.toggle('open', navFabOpen); trigger.textContent = navFabOpen ? '✕' : '☰'; }
  const overlay = document.getElementById('nav-fab-overlay');
  if (overlay) overlay.classList.toggle('show', navFabOpen);
}

function closeNavFab() {
  navFabOpen = false;
  const wrap = document.getElementById('nav-fab-wrap');
  if (wrap) wrap.classList.remove('menu-open');
  const menu = document.getElementById('nav-fab-menu');
  if (menu) menu.classList.remove('open');
  const trigger = document.getElementById('nav-fab-trigger');
  if (trigger) { trigger.classList.remove('open'); trigger.textContent = '☰'; }
  const overlay = document.getElementById('nav-fab-overlay');
  if (overlay) overlay.classList.remove('show');
}

function goFab(tab) { closeNavFab(); go(tab); }

function updateNavFabActive(tab) {
  const tabs = ['session','recovery','stats','history','optimal','friends','more','profile']; // optimal redirects to stats
  tabs.forEach(t => {
    // FAB chips + circles
    const chip   = document.getElementById('nav-chip-'  + t);
    const circle = document.getElementById('nav-circle-' + t);
    if (chip)   chip.classList.toggle('active-chip',   t === tab);
    if (circle) circle.classList.toggle('active-circle', t === tab);
    // Bottom bar primary buttons
    const bnb = document.getElementById('bnb-' + t);
    if (bnb) bnb.classList.toggle('active', t === tab);
  });
  // More menu button — highlight when any secondary tab is active
  const secondaryTabs = ['history','friends','more','profile','settings'];
  const moreBtn = document.getElementById('bnb-more-bar');
  if (moreBtn) moreBtn.classList.toggle('active', secondaryTabs.indexOf(tab) >= 0);
  // More menu item highlight
  document.querySelectorAll('.more-menu-btn').forEach(function(b) { b.classList.remove('active'); });
  if (secondaryTabs.indexOf(tab) >= 0) {
    var activeMoreBtn = document.querySelector('.more-menu-btn[onclick="goMore(\'' + tab + '\')"]');
    if (activeMoreBtn) activeMoreBtn.classList.add('active');
  }
  // Close more menu when navigating to a primary tab
  if (['session','recovery','stats','optimal'].indexOf(tab) >= 0) closeMoreMenu();
}

function go(tab){
  currentTab=tab;
  document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById('tab-'+tab).classList.add('active');
  updateNavFabActive(tab);
  // Close more menu if open and navigating to a primary tab via FAB
  if (['session','recovery','stats','optimal'].indexOf(tab) >= 0) closeMoreMenu();
  var _ac=document.getElementById('app-content');if(_ac)_ac.scrollTo({top:0,behavior:'smooth'});
  // Recovery tab: warn if no session needs logging (don't block, just inform)
  if(tab==='recovery'){
    // Show entry form, hide success card
    const ew=document.getElementById('recovery-entry-wrap');if(ew)ew.style.display='block';
    const sw=document.getElementById('recovery-success');if(sw)sw.style.display='none';
    resetRecoveryForm(); // always sync form from rec object
    const _mine=sessions.filter(x=>!user||!x.user||x.user===user);
    const _pending=_mine.filter(s=>s.closed&&s.hangover==null);
    const _linkedId=ls('sl_linked');
    const _linked=_linkedId?_mine.find(s=>String(s.id)===String(_linkedId)):null;
    const _hasTarget=_pending.length>0||!!_linked;
    const noRecMsg=document.getElementById('recovery-no-session-msg');
    const entryWrap=document.getElementById('recovery-entry-wrap');
    if(noRecMsg) noRecMsg.style.display=_hasTarget?'none':'block';
    if(entryWrap) entryWrap.style.display=_hasTarget?'block':'none';
  }

  // When tapping Session from FAB/nav, always show the start screen first.
  // The live-form is still accessible via the active-session banner.
  if(tab==='session'){
    if(live){
      // Show the live form (logging screen) — back button at top gets them to start screen
      document.getElementById('live-form').style.display='block';
      document.getElementById('start-screen').style.display='none';
      renderGoalCheck();
      buildFriendTagGrid(); // refresh friend tags in case friends were added/removed
    } else {
      document.getElementById('start-screen').style.display='flex';
      document.getElementById('live-form').style.display='none';
    }
  }

  if(tab==='stats'){setRecFilter(_recFilter);refresh();buildOptimalGuide();}
  if(tab==='history'){
    // Restore saved view preference
    var savedHV = ls('ds_hist_view') || 'calendar';
    _historyView = savedHV;
    friends_list_ref = friends; // keep reference for calendar detail
    if(savedHV === 'list') {
      setHistoryView('list');
    } else {
      setHistoryView('calendar');
    }
  }
  if(tab==='optimal'){go('stats');return;} // merged into stats
  if(tab==='friends')refreshFriendsTab();
  if(tab==='more'){renderReportCard();renderAchievements();renderStreaksAndPRs();}
  if(tab==='profile'){updateAccountUI();loadWhoopData();setTheme(ls('ds_theme')||'auto');applyNavStyle(navStyle);renderDrinkReorder();loadBanner();updateProfileDisplay();}
  if(tab==='settings'){updateAccountUI();loadWhoopData();renderNudgeSettings();loadProfile();var _ns=ls('ds_nav')||navStyle||'fab';setTheme(ls('ds_theme')||'auto');applyNavStyle(_ns);}
}

// Show the session START screen (main menu) — used by ← Menu back button
// while a live session is running
function showSessionMenu(){
  currentTab='session';
  document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
  document.getElementById('tab-session').classList.add('active');
  updateNavFabActive('session');
  document.getElementById('start-screen').style.display='flex';
  document.getElementById('live-form').style.display='none';
  var _ac=document.getElementById('app-content');if(_ac)_ac.scrollTo({top:0,behavior:'smooth'});
}

async function loadWhoopData() {
  const token = ls('whoop_token');
  if (!token) { updateWhoopUI(null); return; }
  const data = await fetchWhoopData();
  updateWhoopUI(data);
}

function closeScoreInfo(){document.getElementById('score-info-modal').classList.remove('open');}

const SCORE_INFO={
  night:{
    title:'🎉 Night Out Score',
    body:`<div style="font-size:13px;color:var(--text1);line-height:1.6;margin-bottom:16px;">Scores the <strong style="color:var(--text0);">quality of the night relative to itself</strong> — a quiet 1-hour drink with one friend scores just as well as a 5-hour bar crawl. Nothing here rewards drinking more.</div>
    ${[
      {icon:'🍹',col:'var(--amber)',name:'Drink pace',pts:'35 pts',desc:'Sweet spot is 1–2 drinks/hr. 1 drink over 1 hour = perfect. 8 drinks over 4 hours = perfect. Rushing or barely drinking both score lower.'},
      {icon:'👥',col:'var(--amber)',name:'People with you',pts:'30 pts',desc:'Solo = 0. One friend = already scores well. 4+ people = full 30 pts. Use the people counter in the session tab.'},
      {icon:'⏱️',col:'var(--amber)',name:'Time out',pts:'20 pts',desc:'Any duration counts — longer nights score higher up to ~4hrs. A 1-hour drink still gets partial credit. Doesn\'t penalize short sessions.'},
      {icon:'🍽️',col:'var(--amber)',name:'Experience',pts:'15 pts',desc:'Mix of eating during (60%) and moving between venues (40%). Neither is required — just rewards a fuller evening.'},
    ].map(r=>`<div style="display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--border);">
      <div style="width:36px;height:36px;border-radius:var(--radius-sm);background:var(--amber-dim);border:1px solid rgba(245,166,35,.3);display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">${r.icon}</div>
      <div><div style="display:flex;justify-content:space-between;margin-bottom:3px;"><span style="font-size:13px;font-weight:700;color:var(--text0);">${r.name}</span><span style="font-size:12px;font-weight:700;color:${r.col};">${r.pts}</span></div>
      <div style="font-size:12px;color:var(--text2);line-height:1.5;">${r.desc}</div></div></div>`).join('')}`
  },
  recovery:{
    title:'💚 Recovery Score',
    body:`<div style="font-size:13px;color:var(--text1);line-height:1.6;margin-bottom:16px;">Measures how well you looked after yourself. <strong style="color:var(--text0);">Log your recovery</strong> to get the full score — hangover outcome is the biggest factor.</div>
    ${[
      {icon:'😵',col:'var(--teal)',name:'Hangover outcome',pts:'40 pts',desc:'No hangover = 40 pts. Worst (5/5) = 0 pts. Defaults to 20 if recovery not logged yet.'},
      {icon:'💧',col:'var(--teal)',name:'Hydration',pts:'25 pts',desc:'Target: 1 glass of water per 2 drinks. The easiest win for your recovery score.'},
      {icon:'🍔',col:'var(--teal)',name:'Food buffer',pts:'20 pts',desc:'Pre-drink food (60%), during (25%), after (15%). Eating before drinking is the single biggest health lever.'},
      {icon:'😴',col:'var(--teal)',name:'Sleep quality',pts:'10 pts',desc:'Logged in the recovery tab. Terrible = 0, Great = 10. Defaults to 5 if not logged.'},
      {icon:'❤️',col:'var(--teal)',name:'Morning HR',pts:'5 pts',desc:'Optional bonus. Log your resting HR in recovery. Lower = less stressed = better score.'},
    ].map(r=>`<div style="display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--border);">
      <div style="width:36px;height:36px;border-radius:var(--radius-sm);background:var(--teal-dim);border:1px solid rgba(45,212,160,.3);display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">${r.icon}</div>
      <div><div style="display:flex;justify-content:space-between;margin-bottom:3px;"><span style="font-size:13px;font-weight:700;color:var(--text0);">${r.name}</span><span style="font-size:12px;font-weight:700;color:${r.col};">${r.pts}</span></div>
      <div style="font-size:12px;color:var(--text2);line-height:1.5;">${r.desc}</div></div></div>`).join('')}`
  }
};

function openScoreInfo(which){
  const modal=document.getElementById('score-info-modal');
  const title=document.getElementById('score-info-title');
  const body=document.getElementById('score-info-body');
  if(which==='both'){
    title.textContent='How scores work';
    body.innerHTML=`<div style="font-size:13px;color:var(--text1);line-height:1.6;margin-bottom:16px;">Every session gets two scores once you close it and log your recovery.</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;">
      <div style="background:var(--amber-dim);border:1px solid rgba(245,166,35,.3);border-radius:var(--radius-sm);padding:12px;text-align:center;cursor:pointer;" onclick="openScoreInfo('night')"><div style="font-size:22px;margin-bottom:4px;">🎉</div><div style="font-size:13px;font-weight:700;color:var(--amber);">Night Out</div><div style="font-size:11px;color:var(--text2);margin-top:3px;">Quality of the night</div><div style="font-size:11px;color:var(--amber);margin-top:6px;">Tap to learn more →</div></div>
      <div style="background:var(--teal-dim);border:1px solid rgba(45,212,160,.3);border-radius:var(--radius-sm);padding:12px;text-align:center;cursor:pointer;" onclick="openScoreInfo('recovery')"><div style="font-size:22px;margin-bottom:4px;">💚</div><div style="font-size:13px;font-weight:700;color:var(--teal);">Recovery</div><div style="font-size:11px;color:var(--text2);margin-top:3px;">How well you looked after yourself</div><div style="font-size:11px;color:var(--teal);margin-top:6px;">Tap to learn more →</div></div>
    </div>
    <div style="font-size:12px;color:var(--text2);line-height:1.6;padding:10px;background:var(--bg2);border-radius:var(--radius-sm);">💡 A great night out and a great recovery <strong style="color:var(--text0);">aren't opposites</strong> — the best sessions score well on both.</div>`;
  } else {
    const info=SCORE_INFO[which];
    title.textContent=info.title;
    body.innerHTML=info.body;
  }
  modal.classList.add('open');
}

// ─── MOBILE TAP FIXES ───
// Remove 300ms delay and prevent double-tap zoom on iOS Safari
(function(){
  // Fast-tap: fire click on touchend immediately for buttons
  document.addEventListener('touchstart',function(){},{passive:true});
  // Prevent double-tap zoom without blocking single taps
  let last=0;
  document.addEventListener('touchend',function(e){
    const now=Date.now();
    const gap=now-last;
    last=now;
    if(gap<300&&gap>0){
      e.preventDefault();
    }
  },{passive:false});
})();

load();
