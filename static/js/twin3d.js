
// =====================================================================
// AIML DEPARTMENT DIGITAL TWIN — twin3d.js
// Basaveshwar Engineering College, Bagalkot
// Blue / Black / Purple Cinematic 3D Experience
// =====================================================================

const API_BASE = '/api';
const OFFICIAL_PLACEMENT_PAGE = 'https://becbgk.edu/departments/ug/ai-and-ml/placements';
const OFFICIAL_PLACEMENT_RATES = [
  {year:2025, rate:88.88},
  {year:2024, rate:82.08},
  {year:2023, rate:98.24}
];
const OFFICIAL_PLACEMENT_PHOTOS = [
  'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/placements/top-2025-01.webp',
  'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/placements/top-2025-02.webp',
  'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/placements/top-2025-03.webp'
];
const DT = {
  token: localStorage.getItem('aiml_token') || null,
  user: null,
  twinData: null,
  charts: {},
  activeZone: null,
  activeModal: null,
  scene: null, camera: null, renderer: null, raycaster: null, mouse: null,
  buildings: [], hoveredBuilding: null, animFrame: null
};

// ─── API ─────────────────────────────────────────────────────────────
async function api(ep, method='GET', body=null) {
  const h = { 'Content-Type': 'application/json' };
  if (DT.token) h['Authorization'] = 'Bearer ' + DT.token;
  try {
    const r = await fetch(API_BASE + ep, {
      method, headers: h,
      body: body ? JSON.stringify(body) : null
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'API error ' + r.status);
    return d;
  } catch(e) { console.warn('API', ep, e); throw e; }
}

// ─── TOAST ───────────────────────────────────────────────────────────
function toast(msg, type = 'info') {
  const c = document.getElementById('toastContainer');
  if (!c) return;
  const t = document.createElement('div');
  const icons = {success:'fa-circle-check', error:'fa-circle-xmark', info:'fa-circle-info'};
  t.className = 'toast toast-' + type;
  t.innerHTML = '<i class="fa-solid ' + (icons[type]||'fa-circle-info') + '"></i>' + esc(msg);
  c.appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0';
    t.style.transform = 'translateX(20px)';
    t.style.transition = 'all .3s';
    setTimeout(() => t.remove(), 300);
  }, 3500);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => (
    {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]
  ));
}

// ─── CLOCK ───────────────────────────────────────────────────────────
function startClock() {
  const tick = () => {
    const el = document.getElementById('hudClock');
    if (el) el.textContent = new Date().toLocaleTimeString('en-IN', {hour12:false});
  };
  tick();
  setInterval(tick, 1000);
}

// ─── SPLASH ──────────────────────────────────────────────────────────
const DEPARTMENT_INTRO_SEGMENTS=[
  'Welcome to the Department of Artificial Intelligence and Machine Learning at Basaveshwar Engineering College, Bagalkote. Established in 2020, our department is committed to responsible, innovative professionals.',
  'Explore our four-year B.E. programme, its learning outcomes, and the published NEP curriculum.',
  'Meet our faculty and discover their expertise in machine learning, computer vision, data, and more.',
  'Explore our laboratories, department facilities, and hands-on learning environment.',
  'Discover research grants, student publications, and startup innovation from the department.',
  'Browse official student and faculty achievements, department milestones, and supporting reports.',
  'View placement intelligence and career outcomes, with private student records protected.',
  'Explore AIML association activities and academic governance across the digital twin.',
];
let splashFinished=false;
let splashStepTimer=null;
let splashVoiceStartTimer=null;
let splashFallbackTimer=null;
let splashVoiceUtterance=null;

function speakDepartmentSegment(index,voice){
  if(splashFinished)return;
  if(index>=DEPARTMENT_INTRO_SEGMENTS.length){finishSplash();return;}
  document.querySelectorAll('[data-intro-component]').forEach((component,componentIndex)=>{
    component.classList.toggle('active',componentIndex===index);
  });
  const utterance=new SpeechSynthesisUtterance(DEPARTMENT_INTRO_SEGMENTS[index]);
  utterance.rate=1.18;
  utterance.pitch=0.9;
  utterance.volume=1;
  if(voice){utterance.voice=voice;utterance.lang=voice.lang;}
  else utterance.lang='en-IN';
  splashVoiceUtterance=utterance;
  utterance.onstart=()=>{
    if(splashFinished||splashVoiceUtterance!==utterance)return;
    clearTimeout(splashVoiceStartTimer);
    clearTimeout(splashFallbackTimer);
    const status=document.getElementById('splashStatus');
    const component=document.querySelector(`[data-intro-component="${index}"] .splash-component-title`);
    if(status)status.textContent=`INTRO ${index+1}/${DEPARTMENT_INTRO_SEGMENTS.length} · ${component?.textContent||'BEC AIML'}`;
    const button=document.getElementById('splashVoiceButton');
    if(button)button.innerHTML='<i class="fa-solid fa-volume-high"></i> REPLAY MALE VOICEOVER';
  };
  utterance.onend=()=>{
    if(splashFinished||splashVoiceUtterance!==utterance)return;
    if(index+1<DEPARTMENT_INTRO_SEGMENTS.length){
      setTimeout(()=>speakDepartmentSegment(index+1,voice),120);
    }else finishSplash();
  };
  utterance.onerror=event=>{
    if(splashFinished||splashVoiceUtterance!==utterance||event.error==='canceled')return;
    clearTimeout(splashVoiceStartTimer);
    const status=document.getElementById('splashStatus');
    if(status)status.textContent='AUDIO WAS BLOCKED — PRESS PLAY MALE VOICEOVER OR SKIP INTRO.';
    splashFallbackTimer=setTimeout(finishSplash,20000);
  };
  window.speechSynthesis.speak(utterance);
  return utterance;
}

function finishSplash(){
  if(splashFinished)return;
  splashFinished=true;
  clearTimeout(splashStepTimer);
  clearTimeout(splashVoiceStartTimer);
  clearTimeout(splashFallbackTimer);
  if(window.speechSynthesis)window.speechSynthesis.cancel();
  const splash=document.getElementById('splashScreen');
  if(!splash){init3D();return;}
  splash.classList.add('fade-out');
  setTimeout(()=>{
    splash.remove();
    init3D();
  },1000);
}

function playDepartmentNarration(){
  if(splashFinished)return;
  clearTimeout(splashStepTimer);
  clearTimeout(splashVoiceStartTimer);
  clearTimeout(splashFallbackTimer);
  const bar=document.getElementById('splashBarFill');
  if(bar)bar.style.width='100%';
  const status=document.getElementById('splashStatus');
  const button=document.getElementById('splashVoiceButton');
  if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){
    if(status)status.textContent='VOICEOVER IS NOT SUPPORTED IN THIS BROWSER — CONTINUING WITHOUT AUDIO.';
    if(button){button.disabled=true;button.textContent='VOICEOVER UNAVAILABLE';}
    splashFallbackTimer=setTimeout(finishSplash,3500);
    return;
  }

  splashVoiceUtterance=null;
  window.speechSynthesis.cancel();
  const voices=window.speechSynthesis.getVoices();
  const englishVoices=voices.filter(voice=>/^en([-_]|$)/i.test(voice.lang));
  const maleVoice=englishVoices.find(voice=>/(male|david|mark|guy|daniel|alex|fred|george|james|tom|aaron|andrew|oliver|ryan|liam|matthew|michael|hemant|prabhat|sanjay|ravi|rishi|arjun|amit)/i.test(voice.name));
  const voice=maleVoice||englishVoices.find(item=>/india/i.test(item.name))||englishVoices[0];
  if(status)status.textContent=maleVoice?'STARTING MALE VOICEOVER...':'STARTING AVAILABLE ENGLISH VOICE...';
  const utterance=speakDepartmentSegment(0,voice);
  splashVoiceStartTimer=setTimeout(()=>{
    if(splashFinished||splashVoiceUtterance!==utterance)return;
    if(status)status.textContent='CLICK PLAY MALE VOICEOVER TO HEAR THE INTRO, OR SKIP.';
    splashFallbackTimer=setTimeout(finishSplash,20000);
  },3000);
}

function startSplash() {
  const bar = document.getElementById('splashBarFill');
  const stat = document.getElementById('splashStatus');
  const steps = [
    [0,'INITIALIZING TWIN ENGINE...'],
    [25,'LOADING DEPARTMENT INTRO...'],
    [55,'CONNECTING TO DEPARTMENT DATA...'],
    [80,'PREPARING THE DIGITAL TWIN...'],
    [100,'INTRO READY — STARTING VOICEOVER...']
  ];
  let i = 0;
  function next() {
    if(splashFinished)return;
    if (i >= steps.length) {
      playDepartmentNarration();
      return;
    }
    const [pct, msg] = steps[i++];
    if (bar) bar.style.width = pct + '%';
    if (stat) stat.textContent = msg;
    splashStepTimer=setTimeout(next,420);
  }
  next();
}

// ─── AUTH ─────────────────────────────────────────────────────────────
let authMode = 'signin';
let authEmail = '';

function openLogin(mode = 'signin') {
  authMode = mode;
  document.getElementById('loginOverlay').classList.add('open');
  renderAuthForm();
}

function closeLogin() { document.getElementById('loginOverlay').classList.remove('open'); }

function renderAuthForm() {
  const content = document.getElementById('authContent');
  if (!content) return;

  const header = `
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
      <div>
        <div class="login-title">${authMode === 'signin' ? 'ACCOUNT LOGIN' : authMode === 'signup' ? 'CREATE ACCOUNT' : authMode === 'forgot' ? 'RESET PASSWORD' : 'SET NEW PASSWORD'}</div>
        <div class="login-sub">Department Digital Twin · Public pages are open to everyone</div>
      </div>
      <button type="button" aria-label="Close" onclick="closeLogin()" style="background:transparent;border:0;color:var(--text-dim);font-size:18px;cursor:pointer;">&times;</button>
    </div>`;

  if (authMode === 'signin') {
    content.innerHTML = `${header}
      <form onsubmit="submitLogin(event)">
        <label class="login-label" for="loginEmail">EMAIL ADDRESS</label>
        <input type="email" id="loginEmail" class="login-input" autocomplete="username" required value="${esc(authEmail)}" placeholder="you@example.com">
        <label class="login-label" for="loginPassword">PASSWORD</label>
        <input type="password" id="loginPassword" class="login-input" autocomplete="current-password" required placeholder="Enter your password">
        <button type="submit" class="login-btn">LOG IN</button>
      </form>
      <div style="display:flex;justify-content:space-between;gap:12px;margin-top:16px;font-size:10px;">
        <button type="button" onclick="openLogin('forgot')" style="background:none;border:0;color:var(--cyan);cursor:pointer;">Forgot password?</button>
        <button type="button" onclick="openLogin('signup')" style="background:none;border:0;color:var(--cyan);cursor:pointer;">Create an account</button>
      </div>`;
  } else if (authMode === 'signup') {
    content.innerHTML = `${header}
      <form onsubmit="submitRegistration(event)">
        <label class="login-label" for="regName">FULL NAME</label>
        <input type="text" id="regName" class="login-input" autocomplete="name" maxlength="120" required placeholder="Your full name">
        <label class="login-label" for="regEmail">EMAIL ADDRESS</label>
        <input type="email" id="regEmail" class="login-input" autocomplete="email" required value="${esc(authEmail)}" placeholder="you@example.com">
        <label class="login-label" for="regRole">YOUR ROLE</label>
        <select id="regRole" class="login-input" required>
          <option value="Student" selected>Student</option>
          <option value="Alumni">Alumni</option>
          <option value="Faculty" disabled>Faculty — administrator-provisioned</option>
          <option value="HOD" disabled>HOD — administrator-provisioned</option>
          <option value="AIML Association Coordinator" disabled>Association coordinator — administrator-provisioned</option>
        </select>
        <label class="login-label" for="regPassword">PASSWORD (MINIMUM 6 CHARACTERS)</label>
        <input type="password" id="regPassword" class="login-input" autocomplete="new-password" minlength="6" required placeholder="Create a password">
        <label class="login-label" for="regConfirmPassword">CONFIRM PASSWORD</label>
        <input type="password" id="regConfirmPassword" class="login-input" autocomplete="new-password" minlength="6" required placeholder="Re-enter your password">
        <div style="font-size:9px;color:var(--text-dim);line-height:1.5;margin:0 0 12px;">Faculty, HOD, and coordinator accounts are created by the department administrator; choosing a role cannot grant staff access.</div>
        <button type="submit" class="login-btn">CREATE ACCOUNT</button>
      </form>
      <div style="text-align:center;margin-top:14px;font-size:10px;color:var(--text-dim);">Already have an account?
        <button type="button" onclick="openLogin('signin')" style="background:none;border:0;color:var(--cyan);cursor:pointer;">Log in</button>
      </div>`;
  } else if (authMode === 'forgot') {
    content.innerHTML = `${header}
      <form onsubmit="requestPasswordReset(event)">
        <div style="font-size:10px;color:var(--text-dim);line-height:1.6;margin:0 0 18px;">Enter the email address on your account. We’ll send a one-time code to that inbox, which you can open on your phone.</div>
        <div id="authError" role="alert" style="display:none;background:rgba(120,20,30,.25);border:1px solid rgba(255,90,110,.45);border-radius:5px;padding:9px;margin:0 0 12px;color:#ff9aa8;font-size:10px;line-height:1.5;"></div>
        <label class="login-label" for="forgotEmail">REGISTERED EMAIL ADDRESS</label>
        <input type="email" id="forgotEmail" class="login-input" autocomplete="email" required value="${esc(authEmail)}" placeholder="you@example.com">
        <button type="submit" class="login-btn">SEND VERIFICATION CODE</button>
      </form>
      <button type="button" onclick="openLogin('signin')" style="background:none;border:0;color:var(--cyan);cursor:pointer;margin-top:14px;font-size:10px;">Back to log in</button>`;
  } else {
    content.innerHTML = `${header}
      <form onsubmit="submitPasswordReset(event)">
        <div style="font-size:10px;color:var(--text-dim);line-height:1.6;margin:0 0 16px;">Enter the six-digit code sent to <strong>${esc(authEmail)}</strong>, then choose a new password.</div>
        <label class="login-label" for="resetOtp">VERIFICATION CODE</label>
        <input type="text" id="resetOtp" class="login-input" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required placeholder="6-digit code">
        <label class="login-label" for="resetPassword">NEW PASSWORD (MINIMUM 6 CHARACTERS)</label>
        <input type="password" id="resetPassword" class="login-input" autocomplete="new-password" minlength="6" required placeholder="New password">
        <label class="login-label" for="resetPasswordConfirm">CONFIRM NEW PASSWORD</label>
        <input type="password" id="resetPasswordConfirm" class="login-input" autocomplete="new-password" minlength="6" required placeholder="Re-enter new password">
        <button type="submit" class="login-btn">VERIFY CODE & RESET PASSWORD</button>
      </form>
      <button type="button" onclick="openLogin('forgot')" style="background:none;border:0;color:var(--cyan);cursor:pointer;margin-top:14px;font-size:10px;">Request another code</button>`;
  }
}

async function submitLogin(event) {
  event.preventDefault();
  const email = (document.getElementById('loginEmail') || {}).value || '';
  const pass  = (document.getElementById('loginPassword') || {}).value || '';
  if (!email || !pass) { toast('Enter email and password','error'); return; }
  try {
    const r = await api('/auth/login','POST',{email, password:pass});
    if (r.success) { DT.token=r.token; DT.user=r.user; localStorage.setItem('aiml_token',r.token); closeLogin(); updateUserHUD(); toast('Welcome, '+r.user.full_name,'success'); refreshTwinData(); }
  } catch(e) { toast(e.message,'error'); }
}

async function submitRegistration(event) {
  event.preventDefault();
  const fullName = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirmPassword = document.getElementById('regConfirmPassword').value;
  if (password !== confirmPassword) { toast('Passwords do not match.','error'); return; }
  try {
    const r = await api('/auth/register', 'POST', {
      full_name: fullName,
      email,
      password,
      role: document.getElementById('regRole').value
    });
    DT.token = r.token;
    DT.user = r.user;
    localStorage.setItem('aiml_token', r.token);
    closeLogin();
    updateUserHUD();
    buildZoneNav();
    toast('Account created. Welcome, ' + r.user.full_name, 'success');
    refreshTwinData();
  } catch(e) { toast(e.message,'error'); }
}

async function requestPasswordReset(event) {
  event.preventDefault();
  authEmail = document.getElementById('forgotEmail').value.trim();
  try {
    const result = await api('/auth/forgot-password/request', 'POST', {email: authEmail});
    authMode = 'reset';
    renderAuthForm();
    toast(result.message, 'info');
  } catch(e) {
    const error = document.getElementById('authError');
    if (error) {
      error.textContent = e.message;
      error.style.display = 'block';
    } else {
      toast(e.message, 'error');
    }
  }
}

async function submitPasswordReset(event) {
  event.preventDefault();
  const otp = document.getElementById('resetOtp').value.trim();
  const password = document.getElementById('resetPassword').value;
  const confirmPassword = document.getElementById('resetPasswordConfirm').value;
  if (password !== confirmPassword) { toast('Passwords do not match.','error'); return; }
  try {
    const result = await api('/auth/forgot-password/reset', 'POST', {
      email: authEmail,
      otp,
      new_password: password
    });
    authMode = 'signin';
    renderAuthForm();
    const emailInput = document.getElementById('loginEmail');
    if (emailInput) emailInput.value = authEmail;
    toast(result.message, 'success');
  } catch(e) { toast(e.message,'error'); }
}

async function demoLogin(email) {
  try {
    const r = await api('/auth/login','POST',{email, password:'Password123'});
    if (r.success) { DT.token=r.token; DT.user=r.user; localStorage.setItem('aiml_token',r.token); closeLogin(); updateUserHUD(); toast('Logged in as '+r.user.full_name+' ('+r.user.role+')','success'); buildZoneNav(); refreshTwinData(); }
  } catch(e) { toast(e.message,'error'); }
}

function logoutUser() {
  DT.token=null; DT.user=null;
  localStorage.removeItem('aiml_token');
  updateUserHUD(); buildZoneNav();
  toast('Logged out','info');
}

function updateUserHUD() {
  const chip = document.getElementById('userHudChip');
  const btn  = document.getElementById('loginHudBtn');
  if (!DT.user) {
    if (chip) chip.style.display='none';
    if (btn)  btn.style.display='flex';
    document.getElementById('quickActions') && (document.getElementById('quickActions').style.display='none');
    return;
  }
  if (chip) {
    chip.style.display = 'flex';
    document.getElementById('userRoleBadge').textContent = DT.user.role.toUpperCase();
    document.getElementById('userRoleBadge').className = 'role-badge role-' + DT.user.role.replace(/ /g,'');
    document.getElementById('userNameHud').textContent = DT.user.full_name.split(' ').slice(0,2).join(' ');
  }
  if (btn) btn.style.display='none';
  buildQuickActions();
}

function buildQuickActions() {
  const qa = document.getElementById('quickActions');
  const qac = document.getElementById('quickActionsContent');
  if (!DT.user || !qa) return;
  qa.style.display = 'block';
  const all = [
    ['fa-chart-line','HOD Dashboard','command_center',['HOD','Faculty']],
    ['fa-shield-check','Verify Records','verification',['HOD','Faculty']],
    ['fa-wand-magic-sparkles','GenAI Reports','ai_reports',['HOD','Faculty']],
    ['fa-video','Online Classes','online_classes',['HOD','Faculty']],
    ['fa-user-pen','My Profile','my_profile',['Student']],
    ['fa-briefcase','Placement Hub','placements_hub',['Student']],
    ['fa-bell','Notifications','notifications',['HOD','Faculty','Student','Association Coordinator']],
  ];
  const actions = all.filter(([,,,roles]) => roles.some(r=>r===DT.user.role));
  if (qac) qac.innerHTML = actions.map(([icon,label,zone])=>`
    <button onclick="openZoneModal('${zone}')" style="width:100%;display:flex;align-items:center;gap:8px;padding:7px 10px;margin-bottom:4px;background:var(--bg-glass);border:1px solid var(--border);border-radius:5px;cursor:pointer;color:var(--text-primary);font-size:9px;font-family:var(--font-body);transition:border-color .2s;" onmouseover="this.style.borderColor='var(--cyan-dim)'" onmouseout="this.style.borderColor='var(--border)'">
      <i class="fa-solid ${icon}" style="color:var(--cyan);font-size:9px;width:12px;text-align:center;"></i> ${label}
    </button>
  `).join('');
}

// ─── TWIN DATA FETCH ─────────────────────────────────────────────────
async function refreshTwinData() {
  try {
    const r = await api('/public/digital-twin-summary');
    if (r && r.success) {
      DT.twinData = r;
      renderKPICards(r.metrics || {});
      renderBottomBar(r.metrics || {});
      renderActivityStream(r.activity_timeline || []);
      if (r.analytics) renderRightPanelCharts(r.analytics);
      if (r.synchronization) {
        const el = document.getElementById('syncTimeLabel');
        if (el) el.textContent = 'LAST SYNC: ' + new Date(r.synchronization.last_synchronized_at).toLocaleTimeString();
      }
    }
  } catch(e) { console.warn('Twin fetch:', e); }
}

function renderKPICards(m) {
  const el = document.getElementById('kpiCards');
  if (!el) return;
  const cards = [
    ['TOTAL STUDENTS', m.total_students ?? '—', 'fa-graduation-cap', 'cyan',   'academics'],
    ['FACULTY',        m.total_faculty  ?? '—', 'fa-users-gear',     'purple',  'faculty'],
    ['AVG CGPA',       m.avg_cgpa       ?? '—', 'fa-star',           'green',   'academics'],
    ['AVG ATTENDANCE', (m.average_attendance_pct != null ? m.average_attendance_pct+'%' : '—'), 'fa-calendar-check', 'amber', 'academics'],
    ['PLACEMENTS',     (m.placement_pct != null ? m.placement_pct+'%' : '—'), 'fa-briefcase', 'green', 'placements'],
    ['TOP PACKAGE',    (m.highest_package_lpa != null ? '₹'+m.highest_package_lpa+' LPA' : '—'), 'fa-indian-rupee-sign', 'amber', 'placements'],
    ['PUBLICATIONS',   m.faculty_publications ?? '—', 'fa-microscope', 'purple', 'research'],
    ['EVENTS',         m.total_events   ?? '—', 'fa-people-group',   'cyan',    'association'],
  ];
  el.innerHTML = cards.map(([lbl,val,icon,clr,zone])=>`
    <div class="kpi-card ${clr}" onclick="openZoneModal('${zone}')" title="Explore ${lbl}">
      <div class="kpi-label"><i class="fa-solid ${icon}" style="margin-right:4px;"></i>${lbl}</div>
      <div class="kpi-value">${val}</div>
    </div>
  `).join('');
}

function renderBottomBar(m) {
  const s=document.getElementById('bottomStudentCount');
  const f=document.getElementById('bottomFacultyCount');
  const p=document.getElementById('bottomPlacementPct');
  if(s) s.textContent='STUDENTS: '+(m.total_students??'—');
  if(f) f.textContent='FACULTY: '+(m.total_faculty??'—');
  if(p) p.textContent='PLACEMENT: '+(m.placement_pct!=null?m.placement_pct+'%':'—');
}

function renderActivityStream(activities) {
  const el=document.getElementById('activityStream');
  if(!el) return;
  if(!activities||!activities.length){
    el.innerHTML='<div class="activity-item"><div style="font-size:9px;color:var(--text-muted);">No recent activity.</div></div>';
    return;
  }
  el.innerHTML=activities.slice(0,8).map(a=>`
    <div class="activity-item">
      <div class="activity-dot" style="background:${a.type==='event'?'var(--cyan)':'var(--purple)'};box-shadow:0 0 6px ${a.type==='event'?'var(--cyan)':'var(--purple)'};"></div>
      <div>
        <div class="activity-title">${esc(a.title)}</div>
        <div class="activity-meta">${esc(a.category||'')} · ${esc(a.date||'')}</div>
      </div>
    </div>
  `).join('');
}

// ─── RIGHT PANEL CHARTS ──────────────────────────────────────────────
function renderRightPanelCharts(analytics) {
  if(!analytics) return;
  const chartDefs = [
    {id:'rightSemChart', type:'bar',      data:analytics.semester_distribution, xKey:'semester', yKey:'count',        label:'Students', bColor:'rgba(100,80,255,0.75)', lColor:'#7c4dff'},
    {id:'rightSgpaChart',type:'line',     data:analytics.semester_performance,   xKey:'semester', yKey:'average_sgpa', label:'Avg SGPA', bColor:'rgba(0,212,255,0.12)', lColor:'#00d4ff'},
    {id:'rightAttChart', type:'doughnut', data:analytics.attendance_distribution,xKey:'range',    yKey:'count',        label:'Students', bColor:null,                   lColor:null},
  ];
  chartDefs.forEach(def=>{
    const canvas=document.getElementById(def.id);
    if(!canvas||!def.data||!def.data.length) return;
    if(DT.charts[def.id]) DT.charts[def.id].destroy();
    const ctx=canvas.getContext('2d');
    const labels=def.data.map(d=>def.id.includes('Sgpa')?'S'+d[def.xKey]:d[def.xKey]);
    const values=def.data.map(d=>d[def.yKey]);
    const isDoughnut=def.type==='doughnut';
    DT.charts[def.id]=new Chart(ctx,{
      type:def.type,
      data:{
        labels,
        datasets:[{
          label:def.label, data:values,
          borderColor:def.lColor,
          backgroundColor:isDoughnut?['rgba(100,80,255,.8)','rgba(0,212,255,.8)','rgba(0,230,118,.8)','rgba(255,100,120,.8)']:def.bColor,
          borderWidth:1.5, fill:def.type==='line', tension:0.4,
          pointRadius:2, cutout:isDoughnut?'65%':undefined
        }]
      },
      options:{
        responsive:true, maintainAspectRatio:false,
        plugins:{legend:{display:false}, tooltip:{backgroundColor:'rgba(2,10,30,.95)',borderColor:'rgba(0,212,255,.3)',borderWidth:1,titleColor:'#00d4ff',bodyColor:'#b0d8e8',titleFont:{size:9},bodyFont:{size:9}}},
        scales: isDoughnut?{}:{
          x:{ticks:{color:'#4a7a94',font:{size:8}},grid:{color:'rgba(0,0,80,.2)'}},
          y:{ticks:{color:'#4a7a94',font:{size:8}},grid:{color:'rgba(0,0,80,.2)'},beginAtZero:true}
        }
      }
    });
  });
}

// ─── ZONE NAV ─────────────────────────────────────────────────────────
const ZONES = [
  {id:'overview',     label:'Department Overview',    icon:'fa-building-columns'},
  {id:'faculty',      label:'Faculty Directory',      icon:'fa-users-gear'},
  {id:'academics',    label:'Academics & Programs',   icon:'fa-book-open'},
  {id:'labs',         label:'Labs & Infrastructure',  icon:'fa-flask-vial'},
  {id:'placements',   label:'Placement Intelligence', icon:'fa-briefcase'},
  {id:'research',     label:'Research & Grants',      icon:'fa-microscope'},
  {id:'association',  label:'AIML Association',       icon:'fa-people-group'},
  {id:'governance',   label:'BoS & Governance',       icon:'fa-scale-balanced'},
  {id:'gallery',      label:'Photo Gallery',          icon:'fa-images'},
  {id:'command_center',label:'HOD Command Center',   icon:'fa-chart-line', authOnly:true},
  {id:'ai_reports',   label:'GenAI Report Studio',   icon:'fa-wand-magic-sparkles', authOnly:true},
  {id:'my_profile',   label:'My Profile Portal',     icon:'fa-user-pen',  authOnly:true},
  {id:'placements_hub',label:'Placement Hub',        icon:'fa-chart-bar', authOnly:true},
  {id:'notifications',label:'Notifications',         icon:'fa-bullhorn',  authOnly:true},
  {id:'online_classes',label:'Online Classes',       icon:'fa-video',     authOnly:true},
];

function buildZoneNav() {
  const nav=document.getElementById('zoneNav');
  if(!nav) return;
  nav.innerHTML=ZONES.filter(z=>!z.authOnly||DT.user).map(z=>`
    <button class="zone-btn" id="znav-${z.id}" onclick="openZoneModal('${z.id}')">
      <i class="fa-solid ${z.icon}"></i>
      <span>${z.label}</span>
      ${z.authOnly?'<span class="z-badge">AUTH</span>':''}
    </button>
  `).join('');
}

// ─── 3D SCENE ─────────────────────────────────────────────────────────
function init3D() {
  const canvas=document.getElementById('threeCanvas');
  if(!canvas||typeof THREE==='undefined') { draw2DFallback(canvas); return; }

  DT.scene=new THREE.Scene();
  DT.scene.fog=new THREE.FogExp2(0x010610,0.012);
  DT.scene.background=new THREE.Color(0x010818);

  const w=canvas.clientWidth, h=canvas.clientHeight;
  DT.camera=new THREE.PerspectiveCamera(45,w/h,0.1,500);
  DT.camera.position.set(0,28,50);
  DT.camera.lookAt(0,0,0);

  DT.renderer=new THREE.WebGLRenderer({canvas,antialias:true});
  DT.renderer.setSize(w,h);
  DT.renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  DT.renderer.shadowMap.enabled=true;
  DT.renderer.toneMapping=THREE.ACESFilmicToneMapping;
  DT.renderer.toneMappingExposure=1.3;

  DT.raycaster=new THREE.Raycaster();
  DT.mouse=new THREE.Vector2();

  // Lighting
  DT.scene.add(new THREE.AmbientLight(0x112050,2.5));
  const sun=new THREE.DirectionalLight(0x3366ff,4);
  sun.position.set(12,20,12); sun.castShadow=true; DT.scene.add(sun);
  const purp=new THREE.PointLight(0x7c3dff,5,50); purp.position.set(-18,10,-12); DT.scene.add(purp);
  const cyan=new THREE.PointLight(0x00d4ff,4,40); cyan.position.set(18,6,6); DT.scene.add(cyan);
  const oran=new THREE.PointLight(0x0040ff,3,35); oran.position.set(0,2,15); DT.scene.add(oran);

  // Grid
  const grid=new THREE.GridHelper(100,50,0x0a1a40,0x06112a);
  DT.scene.add(grid);

  // Ground
  const gnd=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.MeshLambertMaterial({color:0x010b1c}));
  gnd.rotation.x=-Math.PI/2; gnd.receiveShadow=true; DT.scene.add(gnd);

  buildDepartmentModel();
  addParticleField();
  setupOrbitControls(canvas);

  canvas.addEventListener('mousemove',onMouseMove3D);
  canvas.addEventListener('click',onSceneClick);
  window.addEventListener('resize',onResize3D);
  animate3D();
}

// ─── BUILDING DEFINITIONS ─────────────────────────────────────────────
const BUILDING_DEFS = [
  {x:-8,  z:-4,  w:11, h:9,  d:8,  color:0x0d2a6e, edge:0x3366ff, name:'Main AIML Block',   zone:'academics',       label:'CLASSROOMS'},
  {x: 9,  z:-3,  w:9,  h:6,  d:8,  color:0x1a0a4a, edge:0x7c4dff, name:'AI/ML Laboratories',zone:'labs',            label:'AI/ML LABS'},
  {x: 0,  z:11,  w:10, h:5,  d:7,  color:0x0a1a3a, edge:0x00d4ff, name:'Research Studio',   zone:'research',        label:'RESEARCH'},
  {x:-13, z: 6,  w:6,  h:5,  d:6,  color:0x2a0a60, edge:0xaa44ff, name:'HOD Office',         zone:'command_center',  label:'HOD OFFICE'},
  {x:13,  z: 6,  w:8,  h:3.5,d:7,  color:0x062a2a, edge:0x00ffcc, name:'Seminar Hall',       zone:'association',     label:'SEMINAR HALL'},
  {x: 0,  z:-12, w:8,  h:4,  d:6,  color:0x062200, edge:0x00e676, name:'Placement Cell',    zone:'placements',      label:'PLACEMENT CELL'},
];

function buildDepartmentModel() {
  BUILDING_DEFS.forEach((b,idx)=>{
    const geo=new THREE.BoxGeometry(b.w,b.h,b.d);
    const mat=new THREE.MeshPhongMaterial({color:b.color,transparent:true,opacity:0.82,shininess:90,specular:new THREE.Color(b.edge)});
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.set(b.x,b.h/2,b.z);
    mesh.castShadow=true; mesh.receiveShadow=true;
    mesh.userData={zone:b.zone,name:b.name,label:b.label,origY:b.h/2,idx};

    // Edge glow
    const edgeGeo=new THREE.EdgesGeometry(geo);
    const edgeMat=new THREE.LineBasicMaterial({color:b.edge,transparent:true,opacity:0.65});
    mesh.add(new THREE.LineSegments(edgeGeo,edgeMat));

    // Roof glow
    const roofMesh=new THREE.Mesh(new THREE.PlaneGeometry(b.w,b.d),new THREE.MeshBasicMaterial({color:b.edge,transparent:true,opacity:0.12,side:THREE.DoubleSide}));
    roofMesh.rotation.x=-Math.PI/2; roofMesh.position.y=b.h/2;
    mesh.add(roofMesh);

    DT.scene.add(mesh);
    DT.buildings.push(mesh);

    addBuildingLabel(b.label,b.x,b.h+2,b.z,b.edge);
  });
  addConnectionLines();
  addDataStream();
}

function addBuildingLabel(text,x,y,z,hexColor) {
  const cv=document.createElement('canvas'); cv.width=256; cv.height=56;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='rgba(0,8,24,0.85)'; ctx.fillRect(0,0,256,56);
  const col='#'+hexColor.toString(16).padStart(6,'0');
  ctx.strokeStyle=col; ctx.lineWidth=1.2; ctx.strokeRect(1,1,254,54);
  ctx.fillStyle=col; ctx.font='bold 18px Orbitron,monospace';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(text,128,28);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),transparent:true}));
  sp.position.set(x,y,z); sp.scale.set(7,1.6,1);
  DT.scene.add(sp);
}

function addConnectionLines() {
  const lines=[
    [new THREE.Vector3(-8,4.5,-4),new THREE.Vector3(9,3,-3)],
    [new THREE.Vector3(-8,4.5,-4),new THREE.Vector3(-13,2.5,6)],
    [new THREE.Vector3(9,3,-3),new THREE.Vector3(13,1.75,6)],
    [new THREE.Vector3(0,2.5,11),new THREE.Vector3(-8,4.5,-4)],
    [new THREE.Vector3(0,2,-12),new THREE.Vector3(0,0,0)],
  ];
  lines.forEach(([p1,p2])=>{
    const geo=new THREE.BufferGeometry().setFromPoints([p1,p2]);
    DT.scene.add(new THREE.Line(geo,new THREE.LineBasicMaterial({color:0x1a3a7a,transparent:true,opacity:0.35})));
  });
}

function addDataStream() {
  const count=400;
  const geo=new THREE.BufferGeometry();
  const pos=new Float32Array(count*3);
  for(let i=0;i<count*3;i++) pos[i]=(Math.random()-.5)*70;
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({color:0x004488,size:0.14,transparent:true,opacity:0.45}));
  pts.userData.isData=true;
  DT.scene.add(pts);
}

function addParticleField() {
  const count=600;
  const geo=new THREE.BufferGeometry();
  const pos=new Float32Array(count*3);
  const col=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    pos[i*3]=(Math.random()-.5)*130; pos[i*3+1]=Math.random()*55; pos[i*3+2]=(Math.random()-.5)*130;
    const r=Math.random();
    if(r<0.4){col[i*3]=0.1;col[i*3+1]=0.3;col[i*3+2]=1;}
    else if(r<0.7){col[i*3]=0.5;col[i*3+1]=0.15;col[i*3+2]=1;}
    else{col[i*3]=0;col[i*3+1]=0.7;col[i*3+2]=0.9;}
  }
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({size:0.09,vertexColors:true,transparent:true,opacity:0.55}));
  pts.userData.isParticles=true;
  DT.scene.add(pts);
}

// ─── ORBIT CONTROLS ───────────────────────────────────────────────────
function setupOrbitControls(canvas) {
  let dragging=false, prevX=0, prevY=0;
  let theta=0.3, phi=0.55, radius=55;

  function updateCamera(){
    DT.camera.position.x=radius*Math.sin(theta)*Math.sin(phi);
    DT.camera.position.y=radius*Math.cos(phi);
    DT.camera.position.z=radius*Math.cos(theta)*Math.sin(phi);
    DT.camera.lookAt(0,2,0);
  }

  canvas.addEventListener('mousedown',e=>{dragging=true;prevX=e.clientX;prevY=e.clientY;});
  window.addEventListener('mouseup',()=>dragging=false);
  window.addEventListener('mousemove',e=>{
    if(!dragging) return;
    theta-=(e.clientX-prevX)*0.007;
    phi-=(e.clientY-prevY)*0.004;
    phi=Math.max(0.08,Math.min(1.45,phi));
    prevX=e.clientX; prevY=e.clientY;
    updateCamera();
  });
  canvas.addEventListener('wheel',e=>{
    radius=Math.max(18,Math.min(100,radius+e.deltaY*0.06));
    updateCamera();
  });
}

// ─── ANIMATE ──────────────────────────────────────────────────────────
let animT=0;
function animate3D(){
  DT.animFrame=requestAnimationFrame(animate3D);
  animT+=0.008;

  DT.scene.children.forEach(obj=>{
    if(obj.userData.isParticles){
      obj.rotation.y+=0.0003;
      const p=obj.geometry.attributes.position.array;
      for(let i=1;i<p.length;i+=3){ p[i]-=0.018; if(p[i]<0) p[i]=55; }
      obj.geometry.attributes.position.needsUpdate=true;
    }
    if(obj.userData.isData){
      const p=obj.geometry.attributes.position.array;
      for(let i=0;i<p.length;i+=3){ p[i+1]+=0.025; if(p[i+1]>14) p[i+1]=-1; }
      obj.geometry.attributes.position.needsUpdate=true;
    }
  });

  DT.buildings.forEach((b,i)=>{
    const ph=i*0.6+animT;
    b.material.opacity=0.76+Math.sin(ph)*0.07;
    b.position.y=b.userData.origY+Math.sin(ph)*0.07;
    if(b===DT.hoveredBuilding){
      b.material.emissive=new THREE.Color(0x002244);
      b.material.emissiveIntensity=0.45+Math.sin(animT*5)*0.25;
    } else {
      b.material.emissive=new THREE.Color(0x000000);
      b.material.emissiveIntensity=0;
    }
  });

  if(DT.renderer && DT.scene && DT.camera) DT.renderer.render(DT.scene,DT.camera);
}

// ─── MOUSE EVENTS ─────────────────────────────────────────────────────
function onMouseMove3D(e){
  const canvas=document.getElementById('threeCanvas');
  if(!canvas||!DT.raycaster) return;
  const rect=canvas.getBoundingClientRect();
  DT.mouse.x=((e.clientX-rect.left)/rect.width)*2-1;
  DT.mouse.y=-((e.clientY-rect.top)/rect.height)*2+1;
  DT.raycaster.setFromCamera(DT.mouse,DT.camera);
  const hits=DT.raycaster.intersectObjects(DT.buildings);
  const popup=document.getElementById('zonePopup');
  if(hits.length>0){
    const b=hits[0].object;
    DT.hoveredBuilding=b;
    canvas.style.cursor='pointer';
    if(popup){
      popup.style.display='block';
      popup.style.left=(e.clientX-rect.left+14)+'px';
      popup.style.top=(e.clientY-rect.top-24)+'px';
      const data=getZonePopupData(b.userData.zone);
      popup.innerHTML=`
        <div class="zp-title"><i class="fa-solid ${data.icon}" style="margin-right:5px;"></i>${esc(b.userData.name)}</div>
        ${data.stats.map(([l,v])=>`<div class="zp-row"><span class="l">${l}</span><span class="v">${v}</span></div>`).join('')}
        <div class="zp-hint">CLICK TO ENTER →</div>
      `;
    }
  } else {
    DT.hoveredBuilding=null;
    canvas.style.cursor='default';
    if(popup) popup.style.display='none';
  }
}

function onSceneClick(){
  if(!DT.hoveredBuilding) return;
  const zone=DT.hoveredBuilding.userData.zone;
  if(['command_center','ai_reports','my_profile','placements_hub','notifications','online_classes'].includes(zone)&&!DT.user){
    openLogin(); return;
  }
  openZoneModal(zone);
}

function onResize3D(){
  const c=document.getElementById('threeCanvas');
  if(!c||!DT.renderer||!DT.camera) return;
  DT.camera.aspect=c.clientWidth/c.clientHeight;
  DT.camera.updateProjectionMatrix();
  DT.renderer.setSize(c.clientWidth,c.clientHeight);
}

function getZonePopupData(zone){
  const m=DT.twinData?DT.twinData.metrics:{};
  const map={
    academics:      {icon:'fa-book-open',    stats:[['Students',m.total_students??'—'],['Avg CGPA',m.avg_cgpa??'—'],['Attendance',(m.average_attendance_pct??'—')+'%']]},
    labs:           {icon:'fa-flask-vial',   stats:[['Labs','3'],['GPU Workstations','30+'],['Software','TF·PyTorch·CUDA']]},
    research:       {icon:'fa-microscope',   stats:[['Publications',m.faculty_publications??'—'],['Grant','₹20L CSR'],['Springer','1 Paper']]},
    command_center: {icon:'fa-chart-line',   stats:[['Access','HOD/Faculty only'],['AI Reports','On-demand'],['Status','LIVE']]},
    association:    {icon:'fa-people-group', stats:[['Events',m.total_events??'—'],['Type','Workshops/Hackathons'],['Members','All Students']]},
    placements:     {icon:'fa-briefcase',    stats:[['Placed',m.placed_final_year_students??'—'],['Rate',(m.placement_pct??'—')+'%'],['Top Pkg','₹'+(m.highest_package_lpa??'—')+' LPA']]},
    overview:       {icon:'fa-building-columns',stats:[['Estd.','2020'],['Intake','60'],['Faculty',m.total_faculty??'—']]},
    faculty:        {icon:'fa-users-gear',   stats:[['Faculty',m.total_faculty??'—'],['PhDs','2'],['Spec.','AI/ML/CV/NLP']]},
  };
  return map[zone]||{icon:'fa-cubes',stats:[['Zone',zone]]};
}

// ─── 2D FALLBACK ──────────────────────────────────────────────────────
function draw2DFallback(canvas){
  if(!canvas) return;
  const ctx=canvas.getContext('2d');
  canvas.width=canvas.offsetWidth; canvas.height=canvas.offsetHeight;
  const grad=ctx.createLinearGradient(0,0,canvas.width,canvas.height);
  grad.addColorStop(0,'#010818'); grad.addColorStop(1,'#040820');
  ctx.fillStyle=grad; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.font='bold 20px Orbitron,monospace'; ctx.fillStyle='#00d4ff';
  ctx.textAlign='center';
  ctx.fillText('AIML DEPARTMENT DIGITAL TWIN',canvas.width/2,canvas.height/2-20);
  ctx.font='11px Inter'; ctx.fillStyle='#3a6a84';
  ctx.fillText('Use left panel to explore department zones',canvas.width/2,canvas.height/2+10);
}

// ─── BACKGROUND PARTICLES ─────────────────────────────────────────────
function initBgParticles(){
  const c=document.getElementById('bgCanvas');
  if(!c) return;
  const ctx=c.getContext('2d');
  c.width=window.innerWidth; c.height=window.innerHeight;
  window.addEventListener('resize',()=>{c.width=window.innerWidth;c.height=window.innerHeight;});
  const particles=Array.from({length:150},()=>({
    x:Math.random()*c.width, y:Math.random()*c.height,
    vx:(Math.random()-.5)*.35, vy:(Math.random()-.5)*.35,
    r:Math.random()*1.5+0.4,
    hue:Math.random()<0.5?240:270,
    alpha:Math.random()*0.4+0.05
  }));
  function drawBg(){
    ctx.clearRect(0,0,c.width,c.height);
    particles.forEach(p=>{
      p.x+=p.vx; p.y+=p.vy;
      if(p.x<0)p.x=c.width; if(p.x>c.width)p.x=0;
      if(p.y<0)p.y=c.height; if(p.y>c.height)p.y=0;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle=`hsla(${p.hue},80%,65%,${p.alpha})`; ctx.fill();
    });
    for(let i=0;i<particles.length;i++){
      for(let j=i+1;j<particles.length;j++){
        const dx=particles[i].x-particles[j].x, dy=particles[i].y-particles[j].y;
        const dist=Math.sqrt(dx*dx+dy*dy);
        if(dist<110){
          ctx.beginPath(); ctx.moveTo(particles[i].x,particles[i].y); ctx.lineTo(particles[j].x,particles[j].y);
          ctx.strokeStyle=`rgba(80,80,255,${(1-dist/110)*.06})`; ctx.lineWidth=0.5; ctx.stroke();
        }
      }
    }
    requestAnimationFrame(drawBg);
  }
  drawBg();
}

// ─── MODAL SYSTEM ─────────────────────────────────────────────────────
function openZoneModal(zone){
  const authZones=['command_center','ai_reports','my_profile','placements_hub','notifications','online_classes','verification'];
  if(authZones.includes(zone)&&!DT.user){ openLogin(); return; }

  DT.activeModal=zone;
  document.querySelectorAll('.zone-btn').forEach(b=>b.classList.remove('active'));
  const nb=document.getElementById('znav-'+zone);
  if(nb) nb.classList.add('active');

  const modal=document.getElementById('detailModal');
  if(!modal) return;
  modal.classList.add('open');

  const configs={
    overview:       {title:'DEPARTMENT OVERVIEW',            icon:'fa-building-columns', sub:'Est. 2020 · B.E. AIML · BEC Bagalkot'},
    faculty:        {title:'FACULTY DIRECTORY',              icon:'fa-users-gear',        sub:'8 Full-Time Faculty · BEC Bagalkot'},
    academics:      {title:'ACADEMICS & PROGRAMS',           icon:'fa-book-open',         sub:'B.E. AIML · NEP 2020 · VTU Autonomous'},
    labs:           {title:'LABS & INFRASTRUCTURE',          icon:'fa-flask-vial',         sub:'AI/ML High-Compute Labs · GPU Workstations'},
    placements:     {title:'PLACEMENT INTELLIGENCE',         icon:'fa-briefcase',          sub:'Batch Trends · Reported Outcomes · BEC AIML'},
    research:       {title:'RESEARCH & GRANTS',              icon:'fa-microscope',         sub:'₹20L CSR Grant · Springer Publications'},
    association:    {title:'AIML STUDENT ASSOCIATION',       icon:'fa-people-group',       sub:'Workshops · Hackathons · Tech Symposiums'},
    governance:     {title:'BOARD OF STUDIES & GOVERNANCE',  icon:'fa-scale-balanced',     sub:'8th BoS · 30.06.2026 · NEP 160 Credits'},
    gallery:        {title:'OFFICIAL PHOTO GALLERY',         icon:'fa-images',             sub:'Labs · Events · Faculty · Activities'},
    command_center: {title:'HOD COMMAND CENTER',             icon:'fa-chart-line',         sub:'Live Analytics · AI Reports · Verification'},
    ai_reports:     {title:'GENAI REPORT STUDIO',            icon:'fa-wand-magic-sparkles',sub:'AI-Generated Dept. Reports · PDF Export'},
    my_profile:     {title:'MY PROFILE PORTAL',              icon:'fa-user-pen',           sub:'Skills · Projects · Certifications'},
    placements_hub: {title:'PLACEMENT HUB',                  icon:'fa-chart-bar',          sub:'Career Portal · Applications · Resume'},
    notifications:  {title:'NOTIFICATION CENTER',            icon:'fa-bullhorn',           sub:'Department Broadcasts · Alerts'},
    online_classes: {title:'1-CLICK ONLINE CLASSES',         icon:'fa-video',              sub:'WebRTC · Jitsi · Live Attendance'},
  };
  const cfg=configs[zone]||{title:zone.toUpperCase(),icon:'fa-cubes',sub:'AIML Department Digital Twin'};
  document.getElementById('modalTitle').textContent=cfg.title;
  document.getElementById('modalSub').textContent=cfg.sub;
  document.getElementById('modalIcon').innerHTML='<i class="fa-solid '+cfg.icon+'"></i>';

  const tabsEl=document.getElementById('modalTabs');
  const bodyEl=document.getElementById('modalBody');
  bodyEl.innerHTML='<div style="text-align:center;padding:50px;color:var(--text-dim);"><i class="fa-solid fa-spinner fa-spin" style="font-size:28px;color:var(--cyan);"></i><div style="margin-top:12px;font-size:11px;font-family:var(--font-hud);letter-spacing:1px;">LOADING DATA...</div></div>';
  tabsEl.innerHTML='';

  setTimeout(()=>{
    const content=getZoneContent(zone);
    tabsEl.innerHTML=content.tabs.map((t,i)=>`<button class="modal-tab ${i===0?'active':''}" id="mtab-${zone}-${i}" onclick="switchModalTab('${zone}',${i},${content.tabs.length})">${t.label}</button>`).join('');
    bodyEl.innerHTML=content.tabs[0].content;
    if(typeof content.tabs[0].onRender==='function') setTimeout(content.tabs[0].onRender,80);
  },350);
}

function closeModal(){
  const m=document.getElementById('detailModal');
  if(m) m.classList.remove('open');
  DT.activeModal=null;
}

function switchModalTab(zone,idx,total){
  for(let i=0;i<total;i++){
    const t=document.getElementById('mtab-'+zone+'-'+i);
    if(t) t.classList.toggle('active',i===idx);
  }
  const content=getZoneContent(zone);
  const body=document.getElementById('modalBody');
  if(body){
    body.innerHTML=content.tabs[idx].content;
    if(typeof content.tabs[idx].onRender==='function') setTimeout(content.tabs[idx].onRender,80);
  }
}

// ─── ZONE CONTENT ─────────────────────────────────────────────────────
function getZoneContent(zone){
  const m=(DT.twinData||{}).metrics||{};
  const a=(DT.twinData||{}).analytics||{};
  const contentMap={
    overview:overviewContent,faculty:facultyContent,academics:()=>academicsContent(m,a),
    labs:labsContent,placements:()=>placementsContent(m,a),research:researchContent,
    association:associationContent,governance:governanceContent,gallery:galleryContent,
    command_center:()=>commandCenterContent(m,a),ai_reports:aiReportsContent,
    my_profile:myProfileContent,placements_hub:()=>placementsContent(m,a),
    notifications:notificationsContent,online_classes:onlineClassesContent,
  };
  return (contentMap[zone]||overviewContent)();
}

// --- OVERVIEW ---
const OFFICIAL_AIML_URL='https://becbgk.edu/departments/ug/ai-and-ml';
const OFFICIAL_AIML_FACULTY_URL=`${OFFICIAL_AIML_URL}/faculty`;
const OFFICIAL_AIML_ACHIEVEMENTS_URL=`${OFFICIAL_AIML_URL}/achievements`;
const OFFICIAL_STUDENT_ACHIEVEMENTS_PDF='https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/docs/aiml-student-achievements-2025-26.pdf';
const OFFICIAL_FACULTY_ACHIEVEMENTS_PDF='https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/docs/aiml-faculty-achievements-2025-26.pdf';

function overviewContent(){
  const m=(DT.twinData||{}).metrics||{};
  return {tabs:[
    {label:'ABOUT',content:`
      <div class="g4" style="margin-bottom:12px;">
        <div class="stat-mini"><div class="sm-val">${m.total_students??'—'}</div><div class="sm-label">STUDENTS</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--purple);">${m.total_faculty??'—'}</div><div class="sm-label">FACULTY</div></div>
        <div class="stat-mini"><div class="sm-val" style="font-size:14px;">2020</div><div class="sm-label">ESTD.</div></div>
        <div class="stat-mini"><div class="sm-val" style="font-size:14px;">60</div><div class="sm-label">INTAKE</div></div>
      </div>
      <div class="chart-box">
        <div class="cb-title">ABOUT THE DEPARTMENT</div>
        <p style="font-size:10px;line-height:1.75;color:var(--text-dim);">Established in 2020 with an initial intake of 60 students, the Department of Artificial Intelligence and Machine Learning was founded to offer quality education in one of the fastest-growing areas of technology. The department provides a strong academic foundation in AI, Machine Learning, Data Science, and related fields through a curriculum that blends theoretical knowledge with practical learning.</p>
        <p style="font-size:10px;line-height:1.75;color:var(--text-dim);margin-top:8px;">Faculty members are actively involved in research and guide doctoral scholars, fostering a vibrant culture of learning and knowledge creation. Students are encouraged to participate in research projects, internships, hackathons, and technical events.</p>
      </div>
      <div class="g2">
        <div class="chart-box">
          <div class="cb-title" style="color:var(--cyan);">VISION</div>
          <p style="font-size:9px;line-height:1.6;color:var(--text-dim);">To develop competent, social and ethically responsible professionals in Artificial Intelligence and Machine Learning through excellence in education, research and innovation.</p>
        </div>
        <div class="chart-box">
          <div class="cb-title" style="color:var(--purple);">MISSION</div>
          <ul style="font-size:9px;color:var(--text-dim);line-height:1.8;padding-left:14px;">
            <li>Develop globally competent AIML professionals.</li>
            <li>Imbibe moral and socio-ethical values.</li>
            <li>Foster collaboration and lifelong learning.</li>
            <li>Encourage research, innovation, entrepreneurship.</li>
          </ul>
        </div>
      </div>
      <div class="chart-box">
        <div class="cb-title">KEY MILESTONES 2025–26</div>
        <p style="font-size:9px;line-height:1.6;color:var(--text-dim);margin:8px 0;">Explore the department's published placement, research, and startup milestones with official source links.</p>
        <button onclick="switchModalTab('overview',2,3)" style="padding:7px 12px;background:var(--bg-glass);border:1px solid var(--border);border-radius:5px;color:var(--cyan);font-size:9px;cursor:pointer;">VIEW ACHIEVEMENTS TIMELINE</button>
      </div>
    `},
    {label:'QUICK FACTS',content:`
      <table class="holo-table">
        <thead><tr><th>PARAMETER</th><th>DETAILS</th></tr></thead>
        <tbody>
          <tr><td>Course</td><td><span class="badge badge-cyan">B.E. — Artificial Intelligence & Machine Learning</span></td></tr>
          <tr><td>Duration</td><td>4 Years (8 Semesters)</td></tr>
          <tr><td>Annual Intake</td><td><strong>60</strong></td></tr>
          <tr><td>Established</td><td>2020</td></tr>
          <tr><td>University</td><td>VTU Belagavi (Autonomous)</td></tr>
          <tr><td>Programme Scheme</td><td>160 credits for first-year admissions from 2025–26</td></tr>
          <tr><td>Lateral Entry Scheme</td><td>160 credits for second-year lateral-entry students from 2026–27</td></tr>
          <tr><td>NAAC</td><td><span class="badge badge-green">A Grade · 3.34/4.0</span></td></tr>
          <tr><td>NBA</td><td><span class="badge badge-green">100% UG Programs</span></td></tr>
          <tr><td>NIRF</td><td>150–250 Band</td></tr>
          <tr><td>AICTE-CII</td><td><span class="badge badge-cyan">Gold Category</span></td></tr>
          <tr><td>HoD</td><td>Dr. Bharati M. Reshmi (Ph.D., CSE)</td></tr>
          <tr><td>Faculty Count</td><td>08 (2 Ph.D. Awarded, 2 Ph.D. Pursuing)</td></tr>
          <tr><td>Technical Staff</td><td>03</td></tr>
        </tbody>
      </table>
      <p style="font-size:8px;color:var(--text-muted);margin-top:9px;">Department and programme details checked against the official AIML page on 28 Nov 2026. Accreditation entries are retained from existing project content and should be confirmed against current college publications. <a href="${OFFICIAL_AIML_URL}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);">view AIML source</a></p>
    `},
    {label:'ACHIEVEMENTS',content:`
      <div class="chart-box">
        <div class="cb-title">OFFICIAL DEPARTMENT MILESTONES · 2025–26</div>
        <p style="font-size:9px;line-height:1.6;color:var(--text-dim);">Highlights below are reported on the official BEC AIML website. Open the source links for the department page and supporting achievement documents.</p>
      </div>
      <div class="chart-box">
        <div class="cb-title" style="color:var(--green);">PLACEMENT · ₹37 LPA</div>
        <p style="font-size:10px;line-height:1.65;color:var(--text-primary);">Mr. Suryaditya secured a Software Engineer position at Palo Alto Networks, reported as one of the department's highest placement packages.</p>
        <a href="${OFFICIAL_AIML_URL}" target="_blank" rel="noopener noreferrer" style="font-size:8px;color:var(--cyan);">Official department milestone ↗</a>
      </div>
      <div class="chart-box">
        <div class="cb-title" style="color:var(--cyan);">INTERNATIONAL RESEARCH · ICDTE-2025</div>
        <p style="font-size:10px;line-height:1.65;color:var(--text-primary);">Chinnu Kumbar, Rakshitha Chimmalagi, and Aliza Pathan presented research on explainable-AI glaucoma detection using retinal fundus photography; the proceedings were published by Springer.</p>
        <a href="${OFFICIAL_STUDENT_ACHIEVEMENTS_PDF}" target="_blank" rel="noopener noreferrer" style="font-size:8px;color:var(--cyan);">Student achievements PDF ↗</a>
      </div>
      <div class="chart-box">
        <div class="cb-title" style="color:var(--purple);">STARTUP FUNDING · NAIN 2.0</div>
        <p style="font-size:10px;line-height:1.65;color:var(--text-primary);">Student startups EEPD and SafePrint each received ₹5 lakh under the Government of Karnataka's NAIN 2.0 initiative.</p>
        <a href="${OFFICIAL_STUDENT_ACHIEVEMENTS_PDF}" target="_blank" rel="noopener noreferrer" style="font-size:8px;color:var(--cyan);">Student achievements PDF ↗</a>
      </div>
      <div class="chart-box">
        <div class="cb-title" style="color:var(--amber);">RESEARCH GRANT · ₹20 LAKH</div>
        <p style="font-size:10px;line-height:1.65;color:var(--text-primary);">City Union Bank Ltd. awarded a CSR grant for heterogeneous-cluster parallel algorithms for video analytics in IoT, led by Dr. Vishwanath C. Kagawade.</p>
        <a href="${OFFICIAL_FACULTY_ACHIEVEMENTS_PDF}" target="_blank" rel="noopener noreferrer" style="font-size:8px;color:var(--cyan);">Faculty achievements PDF ↗</a>
      </div>
      <div style="font-size:8px;color:var(--text-muted);padding:4px 2px;">Sources: <a href="${OFFICIAL_AIML_URL}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);">Official AIML overview</a> · <a href="${OFFICIAL_AIML_ACHIEVEMENTS_URL}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);">Achievements page</a></div>
    `}
  ]};
}

// --- FACULTY ---
const FACULTY_LIST=[
  {name:'Dr. Bharati M. Reshmi',       desig:'Associate Professor & Head', qual:'Ph.D. CSE',              spec:'Machine Learning, Deep Learning, Image Processing & Pattern Recognition', email:'hod.aiml@becbgk.edu',          isHOD:true,  photo:'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/bharati-m-reshmi.webp'},
  {name:'Dr. Vishwanath C. Kagawade',  desig:'Associate Professor',        qual:'Ph.D.',                  spec:'Computer Vision, Video Analytics, IoT Frameworks',                      email:'vishwanath.aiml@becbgk.edu',               photo:'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/research/officers/dr-vishwanath-kagwade.webp', project:'Principal Investigator for the ₹20 lakh City Union Bank CSR project on accelerated video analytics in IoT.'},
  {name:'Prof. Jayasheela D. Kallaganiger',desig:'Assistant Professor',    qual:'M.Tech (Ph.D. Pursuing)',spec:'Deep Learning, Data Analytics',                                          email:'jayasheela.aiml@becbgk.edu',               photo:'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/jayasheela-d-kallaganiger.webp'},
  {name:'Prof. Lakshmi P. Kolur',      desig:'Assistant Professor',        qual:'M.Tech',                 spec:'Natural Language Processing & Speech Processing',                        email:'lakshmi.aiml@becbgk.edu',                  photo:'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/lakshmi-p-kolur.webp'},
  {name:'Prof. Anita G. Kori',         desig:'Assistant Professor',        qual:'M.Tech',                 spec:'Machine Learning, Cloud Infrastructure',                                 email:'anita.aiml@becbgk.edu',                    photo:'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/anita-g-kori.webp'},
  {name:'Prof. Laxmi M. Muttappanavar',desig:'Assistant Professor',        qual:'M.Tech',                 spec:'Web Technologies, Data Engineering',                                     email:'laxmi.aiml@becbgk.edu',                    photo:'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/laxmi-muttappanavar.webp'},
  {name:'Prof. Ashok S. Patil',        desig:'Assistant Professor',        qual:'M.Tech',                 spec:'Neural Networks, Cyber Security in AI',                                  email:'ashok.aiml@becbgk.edu',                    photo:'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/ashok-s-patil.webp'},
  {name:'Prof. Brahmanand Reddy',      desig:'Assistant Professor',        qual:'M.Tech',                 spec:'Big Data Analytics, Embedded AI',                                       email:'brahmanand.aiml@becbgk.edu',               photo:'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/brahmanand-reddy.webp'},
];

function facultyContent(){
  const grid=FACULTY_LIST.map(f=>`
    <div data-faculty-search="${esc(`${f.name} ${f.desig} ${f.qual} ${f.spec} ${f.project||''}`.toLowerCase())}" style="background:rgba(0,8,24,.75);border:1px solid var(--border);border-radius:8px;overflow:hidden;" onmouseover="this.style.borderColor='var(--cyan-dim)';this.style.boxShadow='0 0 20px rgba(0,212,255,.12)'" onmouseout="this.style.borderColor='var(--border)';this.style.boxShadow='none'">
      <div style="height:130px;position:relative;overflow:hidden;background:linear-gradient(135deg,#0d1a40,#1a0a4a);">
        <img src="${f.photo}" alt="${esc(f.name)}" style="width:100%;height:100%;object-fit:cover;object-position:top center;" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
        <div style="display:none;position:absolute;inset:0;align-items:center;justify-content:center;background:linear-gradient(135deg,#0d2060,#1a0a4a);">
          <div style="width:55px;height:55px;border-radius:50%;background:var(--cyan-glow);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:18px;color:var(--cyan);font-family:var(--font-hud);">${f.name.replace(/^(Dr\.|Prof\.)\s*/,'').substring(0,2).toUpperCase()}</div>
        </div>
        ${f.isHOD?'<div style="position:absolute;top:5px;left:5px;background:rgba(255,179,0,.95);color:#000;font-size:7px;font-weight:800;padding:2px 6px;border-radius:3px;">👑 HoD</div>':''}
      </div>
      <div style="padding:9px;">
        <div style="font-size:10px;font-weight:700;color:var(--text-primary);">${esc(f.name)}</div>
        <div style="font-size:8px;color:var(--cyan);margin-top:2px;">${esc(f.desig)}</div>
        <div style="font-size:7px;color:var(--text-muted);margin-top:1px;">${esc(f.qual)}</div>
        <div style="font-size:8px;color:var(--text-dim);margin-top:5px;line-height:1.5;">${esc(f.spec)}</div>
        ${f.project?`<div style="font-size:8px;color:var(--text-dim);margin-top:6px;padding-top:5px;border-top:1px solid var(--border);">${esc(f.project)}</div>`:''}
        <div style="margin-top:6px;padding-top:5px;border-top:1px solid var(--border);">
          <a href="mailto:${f.email}" style="font-size:7px;color:var(--text-muted);text-decoration:none;"><i class="fa-solid fa-envelope" style="color:var(--cyan);margin-right:3px;"></i>${f.email}</a>
        </div>
      </div>
    </div>
  `).join('');
  return {tabs:[
    {label:'DIRECTORY',content:`
      <div class="chart-box" style="margin-bottom:10px;">
        <input type="search" aria-label="Search faculty by name or expertise" placeholder="Search faculty, qualification, or expertise…" oninput="filterFacultyDirectory(this.value)" style="width:100%;padding:8px 10px;background:#061426;color:var(--text-primary);border:1px solid var(--border);border-radius:5px;font-size:9px;">
      </div>
      <div id="facultyDirectoryGrid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">${grid}</div>
      <div id="facultySearchEmpty" style="display:none;text-align:center;padding:18px;color:var(--text-muted);font-size:9px;">No faculty match that search.</div>
      <div style="text-align:center;margin-top:12px;">
        <a href="${OFFICIAL_AIML_FACULTY_URL}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;padding:7px 14px;background:var(--bg-glass);border:1px solid var(--border);border-radius:5px;font-size:9px;color:var(--cyan);text-decoration:none;margin-right:6px;">
          <i class="fa-solid fa-building-columns"></i> Official AIML Faculty Page
        </a>
        <a href="https://becbgk.irins.org/" target="_blank" style="display:inline-flex;align-items:center;gap:6px;padding:7px 14px;background:var(--bg-glass);border:1px solid var(--border);border-radius:5px;font-size:9px;color:var(--cyan);text-decoration:none;" onmouseover="this.style.borderColor='var(--cyan)'" onmouseout="this.style.borderColor='var(--border)'">
          <i class="fa-solid fa-id-card"></i> IRINS Faculty Portal
        </a>
      </div>
    `},
    {label:'WORKLOAD TABLE',content:`
      <table class="holo-table">
        <thead><tr><th>NAME</th><th>DESIGNATION</th><th>QUALIFICATION</th><th>SPECIALIZATION</th><th>STATUS</th></tr></thead>
        <tbody>
          ${FACULTY_LIST.map(f=>`<tr><td style="font-weight:600;font-size:10px;">${esc(f.name)}</td><td style="font-size:9px;">${esc(f.desig)}</td><td style="font-size:9px;">${esc(f.qual)}</td><td style="font-size:8px;color:var(--text-dim);">${esc(f.spec)}</td><td><span class="badge badge-green">ACTIVE</span></td></tr>`).join('')}
        </tbody>
      </table>
    `}
  ]};
}

function filterFacultyDirectory(query){
  const search=String(query||'').trim().toLowerCase();
  const cards=document.querySelectorAll('#facultyDirectoryGrid [data-faculty-search]');
  let visible=0;
  cards.forEach(card=>{
    const matches=card.dataset.facultySearch.includes(search);
    card.style.display=matches?'':'none';
    if(matches)visible++;
  });
  const empty=document.getElementById('facultySearchEmpty');
  if(empty)empty.style.display=visible?'none':'block';
}

// --- ACADEMICS ---
const OUTCOME_EXPLORER_ITEMS=[
  {type:'PEO',code:'PEO1',text:'Develop high-quality AI and machine-learning solutions for real application domains while accounting for engineering constraints.'},
  {type:'PEO',code:'PEO2',text:'Continue professional growth through advanced study, certifications, and lifelong learning.'},
  {type:'PEO',code:'PEO3',text:'Contribute to sustainable research and innovation through teamwork, ethical conduct, and clear communication.'},
  {type:'PSO',code:'PSO1',text:'Apply mathematics, science, and engineering fundamentals to analyze and develop AI-based systems.'},
  {type:'PSO',code:'PSO2',text:'Use AI and machine-learning methods to address real-world problems across society.'},
  {type:'PSO',code:'PSO3',text:'Build innovative career paths, collaborate effectively, and continue learning with strong moral values.'},
  {type:'PO',code:'PO1',text:'Apply mathematics, science, computing, and engineering knowledge to complex engineering problems.'},
  {type:'PO',code:'PO2',text:'Identify and analyze complex problems using relevant literature and evidence-based conclusions.'},
  {type:'PO',code:'PO3',text:'Design solutions for identified needs while considering safety, cost, society, and the environment.'},
  {type:'PO',code:'PO4',text:'Investigate complex problems through experiments, modelling, analysis, and interpretation of data.'},
  {type:'PO',code:'PO5',text:'Select and use appropriate engineering and IT tools, recognizing their capabilities and limitations.'},
  {type:'PO',code:'PO6',text:'Assess engineering impacts on society, sustainability, economy, health, safety, law, and culture.'},
  {type:'PO',code:'PO7',text:'Practice professional ethics, human values, inclusion, and applicable laws.'},
  {type:'PO',code:'PO8',text:'Work effectively as an individual and as a contributor or leader in diverse teams.'},
  {type:'PO',code:'PO9',text:'Communicate technical ideas inclusively through reports, documentation, and presentations.'},
  {type:'PO',code:'PO10',text:'Apply project-management and financial decision-making principles in individual and team work.'},
  {type:'PO',code:'PO11',text:'Pursue independent lifelong learning and adapt to emerging technologies.'},
];

function filterOutcomeExplorer(query){
  const search=String(query||'').trim().toLowerCase();
  document.querySelectorAll('#outcomeExplorerList [data-outcome-search]').forEach(item=>{
    item.style.display=item.dataset.outcomeSearch.includes(search)?'':'none';
  });
}

function academicsContent(m,a){
  const semD=(a.semester_distribution||[]);
  const dist=semD.map(s=>`
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:7px;">
      <div style="font-size:9px;color:var(--text-dim);width:50px;">Sem ${s.semester}</div>
      <div style="flex:1;"><div class="holo-bar"><div class="holo-bar-fill ${s.semester%2===0?'purple':'cyan'}" style="width:${m.total_students?Math.round(s.count/m.total_students*100):50}%;"></div></div></div>
      <div style="font-size:9px;color:var(--text-primary);width:20px;text-align:right;">${s.count}</div>
    </div>
  `).join('');
  return {tabs:[
    {label:'ANALYTICS',content:`
      <div class="g4" style="margin-bottom:12px;">
        <div class="stat-mini"><div class="sm-val">${m.total_students??'—'}</div><div class="sm-label">STUDENTS</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--green);">${m.avg_cgpa??'—'}</div><div class="sm-label">AVG CGPA</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--amber);">${m.average_attendance_pct??'—'}%</div><div class="sm-label">AVG ATT.</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--red-alert);">${m.low_attendance_students??'—'}</div><div class="sm-label">LOW ATT.</div></div>
      </div>
      <div class="chart-box">
        <div class="cb-title">SEMESTER DISTRIBUTION</div>
        ${dist||'<div style="font-size:9px;color:var(--text-muted);">Loading...</div>'}
      </div>
      <div class="g2">
        <div class="chart-box">
          <div class="cb-title">SGPA TRAJECTORY</div>
          <div class="chart-wrap"><canvas id="acadSgpaChart"></canvas></div>
        </div>
        <div class="chart-box">
          <div class="cb-title">ATTENDANCE PROFILE</div>
          <div class="chart-wrap"><canvas id="acadAttChart"></canvas></div>
        </div>
      </div>
    `,onRender:()=>{
      ['acadSgpaChart','acadAttChart'].forEach(id=>{if(DT.charts[id]){DT.charts[id].destroy();}});
      const c1=document.getElementById('acadSgpaChart');
      if(c1&&a.semester_performance&&a.semester_performance.length){
        DT.charts['acadSgpaChart']=new Chart(c1.getContext('2d'),{type:'line',data:{labels:a.semester_performance.map(s=>'S'+s.semester),datasets:[{label:'Avg SGPA',data:a.semester_performance.map(s=>s.average_sgpa),borderColor:'#7c4dff',backgroundColor:'rgba(124,77,255,.12)',borderWidth:2,fill:true,tension:0.4,pointRadius:3,pointBackgroundColor:'#9c6dff'}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:'#4a7a94',font:{size:9}},grid:{color:'rgba(0,0,80,.15)'}},y:{ticks:{color:'#4a7a94',font:{size:9}},grid:{color:'rgba(0,0,80,.15)'},min:0,max:10}}}});
      }
      const c2=document.getElementById('acadAttChart');
      if(c2&&a.attendance_distribution&&a.attendance_distribution.length){
        DT.charts['acadAttChart']=new Chart(c2.getContext('2d'),{type:'doughnut',data:{labels:a.attendance_distribution.map(x=>x.range),datasets:[{data:a.attendance_distribution.map(x=>x.count),backgroundColor:['rgba(0,230,118,.8)','rgba(0,212,255,.8)','rgba(255,179,0,.8)','rgba(255,51,102,.8)'],borderWidth:1}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'right',labels:{color:'#6ea8c8',font:{size:9}}}},cutout:'60%'}});
      }
    }},
    {label:'PROGRAM & OUTCOMES',content:`
      <div class="chart-box">
        <div class="cb-title">PROGRAM OFFERED</div>
        <div style="font-size:11px;color:var(--text-primary);padding:4px 0;">B.E. — Artificial Intelligence & Machine Learning</div>
        <div style="font-size:9px;color:var(--text-dim);">4 Years · 8 Semesters · VTU Belagavi (Autonomous)</div>
        <div style="font-size:9px;color:var(--text-dim);margin-top:6px;">The 160-credit NEP scheme applies to first-year admissions from 2025–26 and lateral-entry students from 2026–27, for the revised 3rd–8th semester scheme approved at the 8th Board of Studies meeting on 30 June 2026.</div>
      </div>
      <div class="chart-box">
        <div class="cb-title">PROGRAMME EDUCATIONAL OBJECTIVES</div>
        ${['PEO1: Graduates will develop high-quality AI and ML solutions under realistic constraints applying professional engineering skills.','PEO2: Demonstrate importance of life-long learning through advanced degrees, certifications, and professional activities.','PEO3: Engage in sustainable research and innovation through team work, ethical behavior, and effective communication.'].map(p=>`
          <div style="background:rgba(0,212,255,.04);border:1px solid var(--border);border-radius:5px;padding:8px;font-size:9px;color:var(--text-dim);margin-bottom:6px;line-height:1.6;"><span style="color:var(--cyan);font-weight:700;">${p.split(':')[0]}:</span>${p.split(':').slice(1).join(':')}</div>
        `).join('')}
      </div>
      <div class="chart-box">
        <div class="cb-title">PROGRAMME SPECIFIC OUTCOMES</div>
        ${['PSO1: Apply fundamentals of mathematics and engineering to analyze AI-based complex systems.','PSO2: Exhibit proficiency in AI and ML for real-world problem solving across society.','PSO3: Demonstrate ability to lead and work in creating innovative careers with moral values.'].map(p=>`
          <div style="background:rgba(124,77,255,.04);border:1px solid rgba(124,77,255,.2);border-radius:5px;padding:8px;font-size:9px;color:var(--text-dim);margin-bottom:6px;line-height:1.6;"><span style="color:var(--purple);font-weight:700;">${p.split(':')[0]}:</span>${p.split(':').slice(1).join(':')}</div>
        `).join('')}
      </div>
      <p style="font-size:8px;color:var(--text-muted);margin-top:8px;">Official department source: <a href="${OFFICIAL_AIML_URL}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);">programme details ↗</a></p>
    `},
    {label:'OUTCOME EXPLORER',content:`
      <div class="chart-box">
        <div class="cb-title">SEARCH PEO · PSO · PO</div>
        <input type="search" aria-label="Search programme outcomes" placeholder="Search outcomes by code or topic…" oninput="filterOutcomeExplorer(this.value)" style="width:100%;padding:8px 10px;background:#061426;color:var(--text-primary);border:1px solid var(--border);border-radius:5px;font-size:9px;">
      </div>
      <div id="outcomeExplorerList" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;">
        ${OUTCOME_EXPLORER_ITEMS.map(item=>`
          <article data-outcome-search="${esc(`${item.type} ${item.code} ${item.text}`.toLowerCase())}" style="background:rgba(0,8,24,.72);border:1px solid var(--border);border-radius:6px;padding:9px;">
            <div style="font-size:8px;color:var(--cyan);font-weight:700;margin-bottom:4px;">${item.type} · ${item.code}</div>
            <div style="font-size:9px;line-height:1.55;color:var(--text-dim);">${item.text}</div>
          </article>
        `).join('')}
      </div>
      <div class="chart-box" style="margin-top:9px;">
        <div class="cb-title">COURSE ALIGNMENT</div>
        <p style="font-size:9px;line-height:1.6;color:var(--text-dim);">The official department overview publishes programme outcomes, but not a course-by-course CO–PO mapping. No course alignment has been inferred here; use the official scheme documents for course-level details.</p>
        <a href="${OFFICIAL_AIML_URL}" target="_blank" rel="noopener noreferrer" style="font-size:8px;color:var(--cyan);">Open official AIML programme page ↗</a>
      </div>
    `},
    {label:'MENTORING',content:`
      <div class="g3">
        <div class="stat-mini" style="border-color:rgba(0,230,118,.3);"><div class="sm-val" style="color:var(--green);">${m.normal_students??'—'}</div><div class="sm-label">🟢 NORMAL</div></div>
        <div class="stat-mini" style="border-color:rgba(255,179,0,.3);"><div class="sm-val" style="color:var(--amber);">${m.attention_students??'—'}</div><div class="sm-label">🟡 ATTENTION</div></div>
        <div class="stat-mini" style="border-color:rgba(255,51,102,.3);"><div class="sm-val" style="color:var(--red-alert);">${m.mentoring_students??'—'}</div><div class="sm-label">🔴 MENTORING</div></div>
      </div>
      <div class="chart-box">
        <div class="cb-title">EARLY STUDENT SUPPORT — RISK CRITERIA</div>
        <div class="detail-row"><span class="dr-label">🟢 Normal (CGPA ≥ 7.5 & Att. ≥ 80%)</span><span class="dr-val good">Satisfactory</span></div>
        <div class="detail-row"><span class="dr-label">🟡 Needs Attention (CGPA 6.5–7.5)</span><span class="dr-val warn">Monitor</span></div>
        <div class="detail-row"><span class="dr-label">🔴 Requires Mentoring (CGPA &lt; 6.5 or Att. &lt; 75%)</span><span class="dr-val alert">Assign Mentor</span></div>
        <div class="detail-row"><span class="dr-label">Low Attendance Count</span><span class="dr-val alert">${m.low_attendance_students??'—'} students</span></div>
        <p style="font-size:9px;color:var(--text-muted);margin-top:8px;">Mentoring is assigned by Dr. Bharati M. Reshmi & faculty mentors for direct academic guidance.</p>
      </div>
    `}
  ]};
}

// --- LABS ---
function labsContent(){
  return {tabs:[
    {label:'FACILITIES',content:`
      <div style="display:grid;gap:12px;">
        ${[{name:'AI & ML High-Compute Lab',icon:'fa-microchip',desc:'High-performance workstations configured with NVIDIA GPUs, PyTorch, TensorFlow, and CUDA development suites for deep learning research.',specs:'30+ GPU Workstations · CUDA · PyTorch · TensorFlow',col:'var(--cyan)'},
           {name:'Data Analytics & Video Processing Lab',icon:'fa-video',desc:'Dedicated space for computer vision, IoT video analytics, and big data processing algorithms.',specs:'4K Cameras · OpenCV · Hadoop Cluster · Python Stack',col:'var(--purple)'},
           {name:'Digital Seminar Hall & Smart Rooms',icon:'fa-chalkboard-user',desc:'Acoustically treated seminar hall with WebRTC streaming tools for guest lectures and workshops.',specs:'100 Seats · LCD Projectors · WebRTC · Jitsi',col:'var(--teal)'}
          ].map(l=>`
          <div style="background:rgba(0,8,24,.75);border:1px solid var(--border);border-radius:8px;padding:14px;display:flex;gap:12px;">
            <div style="width:38px;height:38px;border-radius:8px;background:rgba(0,0,0,.3);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;color:${l.col};flex-shrink:0;">
              <i class="fa-solid ${l.icon}"></i>
            </div>
            <div>
              <div style="font-size:11px;font-weight:700;color:var(--text-primary);margin-bottom:4px;">${l.name}</div>
              <div style="font-size:9px;color:var(--text-dim);line-height:1.6;margin-bottom:6px;">${l.desc}</div>
              <div style="font-size:8px;color:${l.col};background:rgba(0,0,0,.2);padding:3px 8px;border-radius:3px;display:inline-block;"><i class="fa-solid fa-circle-info" style="margin-right:4px;"></i>${l.specs}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `},
    {label:'GALLERY',content:`
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
        ${['cine1278','cine1280','cine1285','cine1290','cine1295','cine1300'].map((id,i)=>`
          <div style="aspect-ratio:4/3;overflow:hidden;border-radius:6px;border:1px solid var(--border);background:#010a1a;">
            <img src="https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/${id}.webp" alt="Lab ${i+1}" style="width:100%;height:100%;object-fit:cover;transition:.3s;" loading="lazy" onerror="this.parentElement.style.display='none'" onmouseover="this.style.transform='scale(1.06)'" onmouseout="this.style.transform='scale(1)'">
          </div>
        `).join('')}
      </div>
    `}
  ]};
}

// --- PLACEMENTS ---
function placementsContent(m,a){
  const summary=DT.twinData?.placement_summary||null;
  const pkg=summary?.package_distribution||a.package_distribution||[];
  const average=summary?.average_package_lpa ?? m.average_package_lpa;
  const highest=summary?.highest_package_lpa ?? m.highest_package_lpa;
  const totalRecords=summary?.total_records ?? 0;
  const officialRateRows=OFFICIAL_PLACEMENT_RATES.map(item=>`
    <div class="official-placement-rate">
      <div class="official-placement-rate-heading"><strong>${item.year}</strong><span>${item.rate.toFixed(2)}%</span></div>
      <div class="official-placement-track" role="img" aria-label="${item.year} placement rate ${item.rate.toFixed(2)} percent">
        <span style="width:${item.rate}%;"></span>
      </div>
    </div>`).join('');
  const officialPhotoCards=OFFICIAL_PLACEMENT_PHOTOS.map((image,index)=>`
    <a class="official-placement-photo" href="${image}" target="_blank" rel="noopener noreferrer">
      <img src="${image}" alt="Official AIML department placement highlight ${index+1}" loading="lazy">
      <span>View official placement photo ${index+1} <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></span>
    </a>`).join('');
  const filterStyle='width:100%;padding:7px;background:#061426;color:#d9f6ff;border:1px solid var(--border);border-radius:4px;font-size:9px;';
  const batchRows=(summary?.batch_analytics||[]).map(batch=>`
    <div class="detail-row">
    <span class="dr-label">${batch.batch} Batch · ${batch.total_records} records · ${batch.confirmed_package_records} with listed LPA</span>
      <span class="dr-val good">${batch.average_package_lpa==null?'—':'₹'+batch.average_package_lpa+' LPA avg.'}</span>
    </div>`).join('');
  const canManagePlacements=DT.user&&['HOD','Faculty'].includes(DT.user.role);
  const outcomeContent=canManagePlacements?`
    <div class="chart-box">
      <div class="cb-title">PRIVATE PLACEMENT & INTERNSHIP RECORDS</div>
      <div class="g2" style="margin-bottom:8px;">
        <select id="placementBatchFilter" onchange="loadPlacementAnalytics()" style="${filterStyle}">
          <option value="">All batches</option><option>2024</option><option>2025</option><option>2026</option><option>2027</option>
        </select>
        <input id="placementSearchFilter" oninput="searchPlacementAnalytics()" style="${filterStyle}" placeholder="Search candidate or company">
        <select id="placementStatusFilter" onchange="loadPlacementAnalytics()" style="${filterStyle}">
          <option value="">All statuses</option>
          <option>Reported</option><option>In Progress</option><option>Internship</option><option>Offer Received</option>
          <option>PPO / Full-time</option><option>Accepted</option><option>Declined</option><option>Not Proceeding</option>
        </select>
        <select id="placementVerificationFilter" onchange="loadPlacementAnalytics()" style="${filterStyle}">
          <option value="">All verification states</option>
          <option>Unverified</option><option>Verified</option><option>Needs Evidence</option><option>Rejected</option>
        </select>
        <select id="placementTypeFilter" onchange="loadPlacementAnalytics()" style="${filterStyle}">
          <option value="">All outcome types</option>
          <option>Full-time offer</option><option>Internship</option><option>PPO / upgrade</option><option>Internship + full-time</option>
        </select>
      </div>
      <div style="display:flex;gap:6px;margin:8px 0;">
        <button onclick="downloadPlacementExport('csv')" style="padding:6px 10px;background:rgba(0,212,255,.1);border:1px solid var(--cyan-dim);border-radius:4px;color:var(--cyan);cursor:pointer;font-size:9px;">Export CSV</button>
        <button onclick="downloadPlacementExport('pdf')" style="padding:6px 10px;background:rgba(0,212,255,.1);border:1px solid var(--cyan-dim);border-radius:4px;color:var(--cyan);cursor:pointer;font-size:9px;">Export PDF</button>
      </div>
      <div id="placementAnalyticsResult" style="font-size:9px;color:var(--text-dim);">Loading placement records…</div>
    </div>
  `:`<div class="chart-box">
    <div class="cb-title">AUTHORIZED ACCESS</div>
    <p style="font-size:10px;color:var(--text-dim);line-height:1.6;">Candidate names and individual offer details are available to HOD and Faculty accounts only. Public placement summaries show aggregate data.</p>
    <button onclick="openLogin()" style="margin-top:8px;padding:7px 12px;background:rgba(0,212,255,.1);border:1px solid var(--cyan-dim);border-radius:5px;color:var(--cyan);cursor:pointer;font-size:9px;">Sign in as HOD or Faculty</button>
  </div>`;
  return {tabs:[
    {label:'OVERVIEW',content:`
      <div class="g4">
        <div class="stat-mini"><div class="sm-val">${summary?.batch_counts?.['2024']??'—'}</div><div class="sm-label">2024 RECORDS</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--green);">${summary?.batch_counts?.['2025']??'—'}</div><div class="sm-label">2025 RECORDS</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--amber);">${summary?.batch_counts?.['2026']??'—'}</div><div class="sm-label">2026 RECORDS</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--cyan);">${summary?.batch_counts?.['2027']??'—'}</div><div class="sm-label">2027 RECORDS</div></div>
      </div>
      <div class="g2">
        <div class="stat-mini"><div class="sm-val" style="font-size:16px;">₹${average??'—'} LPA</div><div class="sm-label">AVERAGE LISTED PACKAGE</div></div>
        <div class="stat-mini"><div class="sm-val" style="font-size:16px;">${totalRecords||'—'}</div><div class="sm-label">CONSOLIDATED RECORDS</div></div>
      </div>
      <div class="detail-section" style="margin-top:8px;">
        <div class="detail-title">AVERAGE PACKAGE</div>
        <div class="detail-row"><span class="dr-label">Average listed package</span><span class="dr-val good">₹${average??'—'} LPA</span></div>
        <div class="detail-row"><span class="dr-label">Highest listed package</span><span class="dr-val good">₹${highest??'—'} LPA</span></div>
        <div class="detail-row"><span class="dr-label">Records with listed LPA</span><span class="dr-val">${summary?.confirmed_package_records??'—'}</span></div>
        <div class="detail-row"><span class="dr-label">Calculation</span><span class="dr-val">${summary?.calculation_basis??'Confirmed LPA offers only'}</span></div>
      </div>
      <div class="detail-section" style="margin-top:8px;">
        <div class="detail-title">BATCH PACKAGE TRENDS</div>${batchRows}
      </div>
      <div class="chart-box">
        <div class="cb-title">PACKAGE DISTRIBUTION</div>
        <div class="chart-wrap"><canvas id="plcPkgChart"></canvas></div>
      </div>
      <div class="chart-box">
        <div class="cb-title">AVERAGE LISTED PACKAGE BY BATCH</div>
        <div class="chart-wrap"><canvas id="plcBatchTrendChart"></canvas></div>
        <div style="font-size:8px;color:var(--text-muted);">Reported batch averages, not independently verified offer data.</div>
      </div>
      <div class="detail-section">
        <div class="detail-title">ACCREDITATION & RANKING</div>
        <div class="detail-row"><span class="dr-label">NIRF Ranking Band</span><span class="dr-val">150–250</span></div>
        <div class="detail-row"><span class="dr-label">NBA Accreditation</span><span class="dr-val good">100% UG Programs</span></div>
        <div class="detail-row"><span class="dr-label">NAAC Grade</span><span class="dr-val good">'A' Grade — 3.34/4.0</span></div>
        <div class="detail-row"><span class="dr-label">AICTE-CII Survey</span><span class="dr-val good">Gold Category</span></div>
      </div>
    `,onRender:()=>{
      if(DT.charts['plcPkg']) DT.charts['plcPkg'].destroy();
      if(DT.charts['plcBatchTrend']) DT.charts['plcBatchTrend'].destroy();
      const c=document.getElementById('plcPkgChart');
      if(c&&pkg.length) DT.charts['plcPkg']=new Chart(c.getContext('2d'),{type:'bar',data:{labels:pkg.map(x=>x.range),datasets:[{label:'Listed packages',data:pkg.map(x=>x.count),backgroundColor:'rgba(0,230,118,.7)',borderColor:'#00e676',borderWidth:1,borderRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:'#4a7a94',font:{size:9}}},y:{ticks:{color:'#4a7a94',font:{size:9}},beginAtZero:true}}}});
      const trend=document.getElementById('plcBatchTrendChart');
      const batches=summary?.batch_analytics||[];
      if(trend&&batches.length) DT.charts['plcBatchTrend']=new Chart(trend.getContext('2d'),{type:'line',data:{labels:batches.map(x=>x.batch),datasets:[{label:'Average listed package (LPA)',data:batches.map(x=>x.average_package_lpa),spanGaps:true,borderColor:'#00d4ff',backgroundColor:'rgba(0,212,255,.15)',tension:.25}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:'#4a7a94',font:{size:9}}},y:{ticks:{color:'#4a7a94',font:{size:9}},beginAtZero:true}}}});
    }},
    {label:'BATCH OUTCOMES',content:outcomeContent,onRender:()=>{if(canManagePlacements)loadPlacementAnalytics();}},
    {label:'YEAR-WISE RATES',content:`
      <div class="chart-box official-placement-section">
        <div class="cb-title">PUBLISHED AIML PLACEMENT RATES</div>
        <p class="official-placement-intro">Historical rates published by the department. These figures are separate from live Digital Twin placement records and retain the source's year labels.</p>
        <div class="official-placement-rates">${officialRateRows}</div>
        <a class="official-placement-source" href="${OFFICIAL_PLACEMENT_PAGE}" target="_blank" rel="noopener noreferrer">
          <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> View official department placements page
        </a>
      </div>
    `},
    {label:'TOP PLACEMENTS',content:`
      <div class="chart-box official-placement-section">
        <div class="cb-title">DEPARTMENT-PUBLISHED HIGHLIGHTS</div>
        <p class="official-placement-intro">Photos are served from the official department media host and link to their original source. No PDF links were listed on the placements page when checked.</p>
        <div class="official-placement-photos">${officialPhotoCards}</div>
        <a class="official-placement-source" href="${OFFICIAL_PLACEMENT_PAGE}" target="_blank" rel="noopener noreferrer">
          <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> Open original page and available resources
        </a>
      </div>
    `},
    {label:'PLACEMENT CELL',content:`
      <div class="chart-box">
        <div class="cb-title">ABOUT TRAINING & PLACEMENT CELL</div>
        <p style="font-size:10px;line-height:1.75;color:var(--text-dim);">Basaveshwar Engineering College, Bagalkote is a premier technical institution of north Karnataka since 1963. The campus is located on a 91-acre elevated stretch adjoining New Bagalkote town.</p>
        <p style="font-size:10px;line-height:1.75;color:var(--text-dim);margin-top:6px;">The college offers degree programs in eleven disciplines. Eight departments are recognized as Research Centers by VTU. Autonomous status granted by VTU and UGC in 2007.</p>
      </div>
      <div class="g2" style="margin-top:8px;">
        ${['Placement Policy','Why Recruit Us','Facilities','Preparation Guide','Placement Brochure','Contact Cell'].map(t=>`
          <div style="background:var(--bg-glass);border:1px solid var(--border);border-radius:6px;padding:10px;">
            <div style="font-size:10px;font-weight:600;color:var(--text-primary);">${t}</div>
            <div style="font-size:8px;color:var(--text-muted);margin-top:3px;">Contact placement cell for details</div>
          </div>
        `).join('')}
      </div>
    `}
  ]};
}

async function loadPlacementAnalytics(){
  const result=document.getElementById('placementAnalyticsResult');
  if(!result||!DT.user||!['HOD','Faculty'].includes(DT.user.role)) return;
  const params=new URLSearchParams();
  const batch=document.getElementById('placementBatchFilter')?.value||'';
  const query=document.getElementById('placementSearchFilter')?.value||'';
  const status=document.getElementById('placementStatusFilter')?.value||'';
  const verificationStatus=document.getElementById('placementVerificationFilter')?.value||'';
  const type=document.getElementById('placementTypeFilter')?.value||'';
  if(batch)params.set('batch',batch);
  if(query)params.set('q',query);
  if(status)params.set('status',status);
  if(verificationStatus)params.set('verification_status',verificationStatus);
  if(type)params.set('outcome_type',type);
  result.textContent='Loading placement records…';
  try{
    const data=await api('/hod/placement-analytics'+(params.toString()?'?'+params.toString():''));
    const summary=data.summary;
    result.innerHTML=`
      <div class="g4">
        <div class="stat-mini"><div class="sm-val">${summary.total_records}</div><div class="sm-label">MATCHING RECORDS</div></div>
        <div class="stat-mini"><div class="sm-val">₹${summary.average_package_lpa??'—'} LPA</div><div class="sm-label">AVERAGE LISTED PACKAGE</div></div>
        <div class="stat-mini"><div class="sm-val">${summary.confirmed_package_records}</div><div class="sm-label">OFFERS WITH LISTED LPA</div></div>
        <div class="stat-mini"><div class="sm-val">${summary.verified_records}</div><div class="sm-label">VERIFIED OFFERS</div></div>
      </div>
      <div class="chart-wrap" style="height:150px;margin:8px 0;"><canvas id="placementAnalyticsChart"></canvas></div>
      <div style="overflow:auto;max-height:420px;">
        <table style="width:100%;font-size:9px;border-collapse:collapse;">
          <thead><tr style="color:var(--cyan);text-align:left;"><th style="padding:6px;border-bottom:1px solid var(--border);">Batch</th><th style="padding:6px;border-bottom:1px solid var(--border);">Candidate</th><th style="padding:6px;border-bottom:1px solid var(--border);">Company / Package</th><th style="padding:6px;border-bottom:1px solid var(--border);">Outcome</th><th style="padding:6px;border-bottom:1px solid var(--border);">Tracking status</th><th style="padding:6px;border-bottom:1px solid var(--border);">Offer verification</th></tr></thead>
          <tbody>${data.records.map(item=>`
            <tr>
              <td style="padding:6px;border-bottom:1px solid var(--border);">${esc(item.batch)}</td><td style="padding:6px;border-bottom:1px solid var(--border);">${esc(item.candidate)}</td>
              <td style="padding:6px;border-bottom:1px solid var(--border);">${esc(item.company)}<br>${esc(item.package_display)}</td>
              <td style="padding:6px;border-bottom:1px solid var(--border);">${esc(item.outcome_type)}${item.details?'<br>'+esc(item.details):''}</td>
              <td><select onchange="updatePlacementStatus('${esc(item.outcome_id)}',this.value)" style="max-width:130px;background:#061426;color:#d9f6ff;border:1px solid var(--border);border-radius:4px;padding:4px;">${data.statuses.map(option=>`<option value="${esc(option)}" ${item.status===option?'selected':''}>${esc(option)}</option>`).join('')}</select></td>
              <td><select onchange="updatePlacementVerification('${esc(item.outcome_id)}',this.value)" style="max-width:130px;background:#061426;color:#d9f6ff;border:1px solid var(--border);border-radius:4px;padding:4px;">${data.verification_statuses.map(option=>`<option value="${esc(option)}" ${item.verification_status===option?'selected':''}>${esc(option)}</option>`).join('')}</select></td>
            </tr>`).join('')||'<tr><td colspan="6">No placement records match these filters.</td></tr>'}</tbody>
        </table>
      </div>
      <p style="font-size:8px;color:var(--text-muted);margin-top:6px;">“Reported” and “Unverified” are defaults for supplied list entries. Mark an offer verified only after checking its supporting evidence.</p>`;
    const canvas=document.getElementById('placementAnalyticsChart');
    if(canvas&&window.Chart){
      if(DT.charts.placementAnalytics)DT.charts.placementAnalytics.destroy();
      DT.charts.placementAnalytics=new Chart(canvas.getContext('2d'),{
        type:'bar',
        data:{labels:summary.package_distribution.map(item=>item.range),datasets:[{label:'Offers',data:summary.package_distribution.map(item=>item.count),backgroundColor:'rgba(0,230,118,.7)',borderColor:'#00e676',borderWidth:1}]},
        options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:'#9ab'}},y:{beginAtZero:true,ticks:{color:'#9ab',precision:0}}}}
      });
    }
  }catch(error){result.innerHTML=`<div style="color:var(--red-alert);">${esc(error.message)}</div>`;}
}

let placementSearchTimer;
function searchPlacementAnalytics(){
  clearTimeout(placementSearchTimer);
  placementSearchTimer=setTimeout(loadPlacementAnalytics,250);
}

async function updatePlacementStatus(outcomeId,status){
  try{
    await api(`/hod/placement-outcomes/${encodeURIComponent(outcomeId)}/status`,'PATCH',{status});
    toast('Placement status updated','success');
  }catch(error){toast(error.message,'error');loadPlacementAnalytics();}
}

async function updatePlacementVerification(outcomeId,verificationStatus){
  try{
    await api(`/hod/placement-outcomes/${encodeURIComponent(outcomeId)}/verification`,'PATCH',{verification_status:verificationStatus});
    toast('Offer verification status updated','success');
    loadPlacementAnalytics();
  }catch(error){toast(error.message,'error');loadPlacementAnalytics();}
}

async function downloadPlacementExport(format){
  if(!DT.user||!['HOD','Faculty'].includes(DT.user.role)){toast('HOD or Faculty access is required','error');return;}
  const params=new URLSearchParams();
  const batch=document.getElementById('placementBatchFilter')?.value||'';
  const query=document.getElementById('placementSearchFilter')?.value||'';
  const status=document.getElementById('placementStatusFilter')?.value||'';
  const verificationStatus=document.getElementById('placementVerificationFilter')?.value||'';
  const type=document.getElementById('placementTypeFilter')?.value||'';
  if(batch)params.set('batch',batch);
  if(query)params.set('q',query);
  if(status)params.set('status',status);
  if(verificationStatus)params.set('verification_status',verificationStatus);
  if(type)params.set('outcome_type',type);
  try{
    const response=await fetch(`${API_BASE}/hod/placement-analytics.${format}${params.toString()?'?'+params.toString():''}`,{headers:{Authorization:'Bearer '+DT.token}});
    if(!response.ok){const error=await response.json();throw new Error(error.error||'Export failed');}
    const blob=await response.blob();
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;link.download=`BEC_AIML_Placement_Analytics.${format}`;link.click();
    URL.revokeObjectURL(url);
  }catch(error){toast(error.message,'error');}
}

// --- RESEARCH ---
function researchContent(){
  return {tabs:[{label:'GRANTS & PUBLICATIONS',content:`
    <div class="g3">
      <div class="stat-mini"><div class="sm-val" style="color:var(--amber);">₹20L</div><div class="sm-label">CSR GRANT</div></div>
      <div class="stat-mini"><div class="sm-val" style="color:var(--cyan);">1</div><div class="sm-label">SPRINGER PAPER</div></div>
      <div class="stat-mini"><div class="sm-val" style="color:var(--green);">2</div><div class="sm-label">STARTUPS FUNDED</div></div>
    </div>
    <div class="chart-box">
      <div class="cb-title" style="color:var(--amber);">₹20 LAKH CSR RESEARCH GRANT</div>
      <div style="font-size:11px;font-weight:600;color:var(--text-primary);margin-bottom:8px;">Development of Heterogeneous Cluster-Based Parallel and Accelerated Algorithms for Video Analytics in IoT Framework</div>
      <div class="detail-row"><span class="dr-label">Sponsor</span><span class="dr-val">City Union Bank Ltd.</span></div>
      <div class="detail-row"><span class="dr-label">Principal Investigator</span><span class="dr-val">Dr. Vishwanath C. Kagawade</span></div>
      <div class="detail-row"><span class="dr-label">Recognition</span><span class="dr-val">Reported in 2025–26 milestones</span></div>
      <div class="detail-row"><span class="dr-label">Domain</span><span class="dr-val">Computer Vision · IoT · Parallel Computing</span></div>
    </div>
    <div class="chart-box">
      <div class="cb-title" style="color:var(--cyan);">SPRINGER ICDTE-2025 PUBLICATION</div>
      <div style="font-size:11px;font-weight:600;color:var(--text-primary);margin-bottom:8px;">XAI-Driven Glaucoma Detection on Android Devices Using Retinal Fundus Photography</div>
      <div class="detail-row"><span class="dr-label">Venue</span><span class="dr-val">ICDTE-2025 · RVITM Bengaluru</span></div>
      <div class="detail-row"><span class="dr-label">Publisher</span><span class="dr-val">Springer</span></div>
      <div class="detail-row"><span class="dr-label">Research Type</span><span class="dr-val">Student-Faculty Collaboration</span></div>
    </div>
    <div class="chart-box">
      <div class="cb-title" style="color:var(--purple);">NAIN 2.0 STUDENT STARTUPS</div>
      <div class="detail-row"><span class="dr-label">Startup 1 — EEPD</span><span class="dr-val good">₹5 Lakh funded</span></div>
      <div class="detail-row"><span class="dr-label">Startup 2 — SafePrint</span><span class="dr-val good">₹5 Lakh funded</span></div>
      <div class="detail-row"><span class="dr-label">Government Scheme</span><span class="dr-val">Karnataka NAIN 2.0</span></div>
      <div class="detail-row"><span class="dr-label">Faculty Mentor</span><span class="dr-val">AIML Department Faculty</span></div>
    </div>
    <div style="font-size:8px;color:var(--text-muted);padding:4px 2px;">Sources: <a href="${OFFICIAL_AIML_URL}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);">Official AIML overview</a> · <a href="${OFFICIAL_AIML_ACHIEVEMENTS_URL}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);">Achievements page</a></div>
  `},
  {label:'OFFICIAL DOCUMENTS',content:`
    <div class="chart-box">
      <div class="cb-title">ACHIEVEMENTS · 2025–26</div>
      <p style="font-size:9px;line-height:1.6;color:var(--text-dim);margin-bottom:10px;">Open the official department reports for the full faculty and student achievement listings.</p>
      <a href="${OFFICIAL_FACULTY_ACHIEVEMENTS_PDF}" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;gap:9px;padding:10px;margin-bottom:7px;background:rgba(0,8,24,.75);border:1px solid var(--border);border-radius:6px;color:var(--text-primary);text-decoration:none;">
        <i class="fa-solid fa-file-pdf" style="color:var(--amber);font-size:16px;"></i>
        <span><strong style="display:block;font-size:9px;">Faculty Achievements 2025–26</strong><small style="font-size:8px;color:var(--text-muted);">Official PDF · BEC AIML</small></span>
        <i class="fa-solid fa-arrow-up-right-from-square" style="margin-left:auto;color:var(--cyan);font-size:9px;"></i>
      </a>
      <a href="${OFFICIAL_STUDENT_ACHIEVEMENTS_PDF}" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;gap:9px;padding:10px;background:rgba(0,8,24,.75);border:1px solid var(--border);border-radius:6px;color:var(--text-primary);text-decoration:none;">
        <i class="fa-solid fa-file-pdf" style="color:var(--cyan);font-size:16px;"></i>
        <span><strong style="display:block;font-size:9px;">Student Achievements 2025–26</strong><small style="font-size:8px;color:var(--text-muted);">Official PDF · BEC AIML</small></span>
        <i class="fa-solid fa-arrow-up-right-from-square" style="margin-left:auto;color:var(--cyan);font-size:9px;"></i>
      </a>
    </div>
    <div class="chart-box">
      <div class="cb-title">OFFICIAL DEPARTMENT PAGES</div>
      <div class="detail-row"><span class="dr-label">AIML Department Overview</span><a class="dr-val" href="${OFFICIAL_AIML_URL}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);">Open ↗</a></div>
      <div class="detail-row"><span class="dr-label">Faculty Directory</span><a class="dr-val" href="${OFFICIAL_AIML_FACULTY_URL}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);">Open ↗</a></div>
      <div class="detail-row"><span class="dr-label">Achievements</span><a class="dr-val" href="${OFFICIAL_AIML_ACHIEVEMENTS_URL}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);">Open ↗</a></div>
    </div>
  `}]};
}

// --- ASSOCIATION ---
function associationContent(){
  return {tabs:[{label:'AIML ASSOCIATION',content:`
    <div class="chart-box">
      <div class="cb-title">AIML STUDENT ASSOCIATION</div>
      <p style="font-size:10px;line-height:1.75;color:var(--text-dim);">The AIML Student Association organizes national workshops, hackathons, technical symposiums, guest lectures, and industrial visits. It bridges the gap between academic learning and industry practice.</p>
    </div>
    <div class="detail-section">
      <div class="detail-title">RECENT DEPARTMENT ACTIVITY</div>
      <div id="assocStream" style="font-size:9px;color:var(--text-muted);">Loading events...</div>
    </div>
  `,onRender:async()=>{
    const el=document.getElementById('assocStream'); if(!el) return;
    try{
      const r=await api('/public/digital-twin-summary');
      const ev=(r.activity_timeline||[]).slice(0,8);
      el.innerHTML=ev.length?ev.map(e=>`<div style="padding:7px 0;border-bottom:1px solid rgba(0,212,255,.05);display:flex;gap:8px;"><div style="width:6px;height:6px;border-radius:50%;background:var(--cyan);margin-top:3px;flex-shrink:0;"></div><div><div style="font-size:9px;color:var(--text-primary);">${esc(e.title)}</div><div style="font-size:8px;color:var(--text-muted);">${esc(e.category||'')} · ${esc(e.date||'')}</div></div></div>`).join(''):'<div style="color:var(--text-muted);">No events recorded yet.</div>';
    }catch(err){el.innerHTML='<div style="color:var(--text-muted);">Could not load events.</div>';}
  }}]};
}

// --- GOVERNANCE ---
function governanceContent(){
  return {tabs:[{label:'BoS GOVERNANCE',content:`
    <div class="chart-box">
      <div class="cb-title">BOARD OF STUDIES — AIML DEPARTMENT</div>
      <p style="font-size:10px;line-height:1.75;color:var(--text-dim);">The Board of Studies meets regularly to update and align the autonomous curriculum with VTU guidelines and industry demands. The 8th BoS meeting approved the NEP 160-credit scheme for 3rd to 8th semesters on 30.06.2026.</p>
    </div>
    <div class="detail-section">
      <div class="detail-title">BoS DETAILS</div>
      <div class="detail-row"><span class="dr-label">Chairperson</span><span class="dr-val">Dr. Bharati M. Reshmi</span></div>
      <div class="detail-row"><span class="dr-label">Last Meeting</span><span class="dr-val">8th BoS — 30.06.2026</span></div>
      <div class="detail-row"><span class="dr-label">Scheme Approved</span><span class="dr-val">NEP 160-Credit Scheme (Sem 3–8)</span></div>
      <div class="detail-row"><span class="dr-label">University Affiliation</span><span class="dr-val">VTU Belagavi (Autonomous)</span></div>
      <div class="detail-row"><span class="dr-label">Lateral Entry</span><span class="dr-val">From 2026-27 onwards</span></div>
      <div class="detail-row"><span class="dr-label">Autonomous Status</span><span class="dr-val good">Since 2007 (UGC+VTU)</span></div>
    </div>
  `}]};
}

// --- GALLERY ---
function galleryContent(){
  const imgs=[
    ...['cine1278','cine1280','cine1285','cine1290','cine1295','cine1300'].map(id=>({url:`https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/${id}.webp`,lbl:'Labs'})),
    ...[1,2,3,4].map(i=>({url:`https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/industry/expert-talk-0${i}.webp`,lbl:'Expert Talk'})),
    ...[1,2,3,4].map(i=>({url:`https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/industry/visit-0${i}.webp`,lbl:'Industrial Visit'})),
    ...[1,2,3,4,5,6,7,8,9,10,11,12].map(i=>({url:`https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/gallery/g${String(i).padStart(3,'0')}.webp`,lbl:'Dept Event'})),
  ];
  return {tabs:[{label:'OFFICIAL GALLERY',content:`
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">
      ${imgs.map(img=>`
        <div style="aspect-ratio:4/3;overflow:hidden;border-radius:5px;border:1px solid var(--border);background:#010a1a;position:relative;" onmouseover="this.style.borderColor='var(--cyan-dim)'" onmouseout="this.style.borderColor='var(--border)'">
          <img src="${img.url}" alt="${img.lbl}" style="width:100%;height:100%;object-fit:cover;transition:.3s;" loading="lazy" onerror="this.parentElement.style.display='none'" onmouseover="this.style.transform='scale(1.08)'" onmouseout="this.style.transform='scale(1)'">
          <div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(0,rgba(0,0,0,.7),transparent);padding:4px 6px;">
            <div style="font-size:7px;color:var(--text-dim);">${img.lbl}</div>
          </div>
        </div>
      `).join('')}
    </div>
  `}]};
}

// --- HOD COMMAND CENTER ---
function commandCenterContent(m,a){
  return {tabs:[
    {label:'LIVE DASHBOARD',content:`
      <div class="g4" style="margin-bottom:12px;">
        <div class="stat-mini"><div class="sm-val">${m.total_students??'—'}</div><div class="sm-label">STUDENTS</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--purple);">${m.total_faculty??'—'}</div><div class="sm-label">FACULTY</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--green);">${m.avg_cgpa??'—'}</div><div class="sm-label">AVG CGPA</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--amber);">${m.average_attendance_pct??'—'}%</div><div class="sm-label">ATT.</div></div>
      </div>
      <div class="g4" style="margin-bottom:12px;">
        <div class="stat-mini"><div class="sm-val" style="color:var(--green);">${m.placed_final_year_students??'—'}</div><div class="sm-label">PLACED</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--amber);">₹${m.highest_package_lpa??'—'}</div><div class="sm-label">TOP PKG</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--cyan);">${m.total_projects??'—'}</div><div class="sm-label">PROJECTS</div></div>
        <div class="stat-mini"><div class="sm-val" style="color:var(--red-alert);">${m.low_attendance_students??'—'}</div><div class="sm-label">LOW ATT.</div></div>
      </div>
      <div class="g2">
        <div class="chart-box"><div class="cb-title">SEMESTER DISTRIBUTION</div><div class="chart-wrap"><canvas id="cmdSemC"></canvas></div></div>
        <div class="chart-box"><div class="cb-title">PLACEMENT PACKAGES</div><div class="chart-wrap"><canvas id="cmdPkgC"></canvas></div></div>
      </div>
    `,onRender:()=>{
      ['cmdSemC','cmdPkgC'].forEach(id=>{if(DT.charts[id]){DT.charts[id].destroy();delete DT.charts[id];}});
      const c1=document.getElementById('cmdSemC');
      if(c1&&a.semester_distribution&&a.semester_distribution.length) DT.charts['cmdSemC']=new Chart(c1.getContext('2d'),{type:'bar',data:{labels:a.semester_distribution.map(s=>'S'+s.semester),datasets:[{label:'Students',data:a.semester_distribution.map(s=>s.count),backgroundColor:'rgba(80,60,255,.7)',borderColor:'#5040ff',borderWidth:1,borderRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:'#4a7a94',font:{size:9}}},y:{ticks:{color:'#4a7a94',font:{size:9}},beginAtZero:true}}}});
      const c2=document.getElementById('cmdPkgC');
      if(c2&&a.package_distribution&&a.package_distribution.length) DT.charts['cmdPkgC']=new Chart(c2.getContext('2d'),{type:'bar',data:{labels:a.package_distribution.map(x=>x.range),datasets:[{label:'Placements',data:a.package_distribution.map(x=>x.count),backgroundColor:'rgba(0,230,118,.7)',borderColor:'#00e676',borderWidth:1,borderRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:'#4a7a94',font:{size:9}}},y:{ticks:{color:'#4a7a94',font:{size:9}},beginAtZero:true}}}});
    }},
    {label:'EARLY SUPPORT',content:`
      <div class="g3">
        <div class="stat-mini" style="border-color:rgba(0,230,118,.3);"><div class="sm-val" style="color:var(--green);">${m.normal_students??'—'}</div><div class="sm-label">🟢 NORMAL</div></div>
        <div class="stat-mini" style="border-color:rgba(255,179,0,.3);"><div class="sm-val" style="color:var(--amber);">${m.attention_students??'—'}</div><div class="sm-label">🟡 ATTENTION</div></div>
        <div class="stat-mini" style="border-color:rgba(255,51,102,.3);"><div class="sm-val" style="color:var(--red-alert);">${m.mentoring_students??'—'}</div><div class="sm-label">🔴 MENTORING</div></div>
      </div>
      <div class="chart-box">
        <div class="detail-row"><span class="dr-label">Low Attendance Students</span><span class="dr-val alert">${m.low_attendance_students??'—'}</span></div>
        <div class="detail-row"><span class="dr-label">Total Students</span><span class="dr-val">${m.total_students??'—'}</span></div>
        <p style="font-size:9px;color:var(--text-muted);margin-top:8px;">Mentoring is assigned by HoD & faculty for students below threshold CGPA or attendance.</p>
      </div>
    `}
  ]};
}

// --- AI REPORTS ---
function aiReportsContent(){
  return {tabs:[
    {label:'REPORT STUDIO',content:`
      <div class="chart-box">
        <div class="cb-title">GENAI REPORT GENERATION</div>
        <p style="font-size:9px;color:var(--text-dim);margin-bottom:12px;">Statistics are computed from the live database before being analyzed by the AI engine. Reports are factual and grounded.</p>
        <button onclick="runDeptAIReport()" style="display:flex;align-items:center;gap:8px;padding:9px 16px;background:linear-gradient(135deg,rgba(0,50,80,.8),rgba(0,30,60,.8));border:1px solid var(--cyan-dim);border-radius:6px;color:var(--cyan);font-size:9px;font-family:var(--font-hud);letter-spacing:1px;cursor:pointer;width:100%;margin-bottom:8px;justify-content:center;">
          <i class="fa-solid fa-wand-magic-sparkles"></i> GENERATE DEPARTMENT EXECUTIVE REPORT
        </button>
        <button onclick="downloadReportPDF()" style="display:flex;align-items:center;gap:8px;padding:9px 16px;background:linear-gradient(135deg,rgba(80,0,20,.8),rgba(60,0,10,.8));border:1px solid rgba(255,51,102,.4);border-radius:6px;color:var(--red-alert);font-size:9px;font-family:var(--font-hud);letter-spacing:1px;cursor:pointer;width:100%;justify-content:center;">
          <i class="fa-solid fa-file-pdf"></i> DOWNLOAD PDF REPORT
        </button>
      </div>
      <div id="aiReportOut"></div>
    `},
    {label:'AI ASSISTANT',content:`
      <div class="chart-box">
        <div class="cb-title">DEPARTMENT AI ASSISTANT</div>
        <p style="font-size:9px;color:var(--text-muted);margin-bottom:10px;">Ask about department records. AI retrieves live database data before answering.</p>
        <div id="assistantMsgs" style="min-height:100px;max-height:220px;overflow-y:auto;border:1px solid var(--border);border-radius:6px;padding:10px;margin-bottom:10px;">
          <div style="font-size:9px;color:var(--text-muted);">Try: "What is the placement percentage?" or "How many faculty hold PhDs?"</div>
        </div>
        <form onsubmit="sendAssistantMsg(event)" style="display:flex;gap:6px;">
          <input id="assistantInput" type="text" placeholder="Ask about department records..." style="flex:1;background:rgba(0,212,255,.04);border:1px solid var(--border);border-radius:5px;padding:7px 10px;color:var(--text-primary);font-size:10px;outline:none;" onfocus="this.style.borderColor='var(--cyan)'" onblur="this.style.borderColor='var(--border)'">
          <button type="submit" style="padding:7px 14px;background:var(--bg-glass);border:1px solid var(--border);border-radius:5px;color:var(--cyan);font-size:10px;cursor:pointer;"><i class="fa-solid fa-paper-plane"></i></button>
        </form>
      </div>
    `}
  ]};
}

async function runDeptAIReport(){
  const out=document.getElementById('aiReportOut'); if(!out) return;
  out.innerHTML='<div style="text-align:center;padding:24px;color:var(--cyan);"><i class="fa-solid fa-spinner fa-spin" style="font-size:22px;"></i><div style="margin-top:8px;font-size:9px;font-family:var(--font-hud);">GENERATING FROM LIVE DATA...</div></div>';
  try{
    const r=await api('/ai/department-report','POST');
    if(r.success){
      const rp=r.report;
      const stats=rp.actual_statistics||rp.department_overview||{};
      out.innerHTML=`
        <div class="chart-box">
          <div class="cb-title" style="color:var(--green);">✓ REPORT GENERATED</div>
          <div class="g4" style="margin-bottom:10px;">
            <div class="stat-mini"><div class="sm-val" style="font-size:14px;">${stats.total_students??'—'}</div><div class="sm-label">STUDENTS</div></div>
            <div class="stat-mini"><div class="sm-val" style="font-size:14px;">${stats.total_faculty??'—'}</div><div class="sm-label">FACULTY</div></div>
            <div class="stat-mini"><div class="sm-val" style="font-size:14px;">${stats.verified_placements??'—'}</div><div class="sm-label">PLACEMENTS</div></div>
            <div class="stat-mini"><div class="sm-val" style="font-size:14px;">${stats.total_events??'—'}</div><div class="sm-label">EVENTS</div></div>
          </div>
          <div style="font-size:9px;color:var(--cyan);margin-bottom:5px;">KEY INSIGHTS</div>
          ${(rp.key_strengths||rp.observations||[]).slice(0,5).map(s=>`<div style="font-size:9px;color:var(--text-dim);padding:3px 0;border-bottom:1px solid rgba(0,212,255,.05);">• ${esc(s)}</div>`).join('')}
          <button onclick="downloadReportPDF()" style="margin-top:10px;width:100%;padding:7px;background:rgba(255,51,102,.1);border:1px solid rgba(255,51,102,.3);border-radius:5px;color:var(--red-alert);font-size:9px;cursor:pointer;">
            <i class="fa-solid fa-file-pdf" style="margin-right:5px;"></i>Download PDF
          </button>
        </div>
      `;
    }
  }catch(e){if(out) out.innerHTML=`<div style="color:var(--red-alert);font-size:9px;padding:10px;">Error: ${esc(e.message)}</div>`;}
}

async function downloadReportPDF(){
  if(!DT.token){toast('Sign in with HOD/Faculty to download PDF','error');return;}
  toast('Preparing PDF...','info');
  try{
    const r=await fetch(API_BASE+'/pdf/department-report',{headers:{Authorization:'Bearer '+DT.token}});
    if(!r.ok){const d=await r.json();throw new Error(d.error||'PDF error');}
    const blob=await r.blob();
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download='BEC_AIML_Dept_Report.pdf';document.body.appendChild(a);a.click();a.remove();
    URL.revokeObjectURL(url);toast('PDF downloaded!','success');
  }catch(e){toast(e.message,'error');}
}

async function sendAssistantMsg(e){
  e.preventDefault();
  const inp=document.getElementById('assistantInput');
  const msgs=document.getElementById('assistantMsgs');
  if(!inp||!msgs||!inp.value.trim()) return;
  const q=inp.value.trim();inp.value='';inp.disabled=true;
  msgs.innerHTML+=`<div style="padding:5px 8px;margin-bottom:5px;background:rgba(0,212,255,.05);border-radius:5px;font-size:9px;color:var(--text-primary);"><strong style="color:var(--cyan);">You:</strong> ${esc(q)}</div>`;
  msgs.innerHTML+=`<div id="assistPend" style="padding:5px 8px;font-size:9px;color:var(--text-dim);"><i class="fa-solid fa-spinner fa-spin"></i> Checking records...</div>`;
  msgs.scrollTop=msgs.scrollHeight;
  try{
    const r=await api('/ai/assistant','POST',{question:q});
    const pend=document.getElementById('assistPend');
    if(pend) pend.outerHTML=`<div style="padding:5px 8px;margin-bottom:5px;background:rgba(124,77,255,.08);border-radius:5px;font-size:9px;"><strong style="color:var(--purple);">Assistant:</strong> ${esc(r.answer)}<div style="font-size:7px;color:var(--text-muted);margin-top:2px;">Source: ${esc(r.source||'DB')}</div></div>`;
  }catch(err){
    const pend=document.getElementById('assistPend');
    if(pend) pend.outerHTML=`<div style="padding:5px 8px;font-size:9px;color:var(--red-alert);">Error: ${esc(err.message)}</div>`;
  }finally{inp.disabled=false;inp.focus();if(msgs) msgs.scrollTop=msgs.scrollHeight;}
}

// --- MY PROFILE ---
function myProfileContent(){
  if(!DT.user) return {tabs:[{label:'SIGN IN REQUIRED',content:'<div style="text-align:center;padding:40px;color:var(--text-dim);"><i class="fa-solid fa-lock" style="font-size:28px;color:var(--amber);"></i><div style="margin-top:12px;">Sign in to view your profile.</div></div>'}]};
  return {tabs:[{label:'MY PROFILE',content:`
    <div class="chart-box">
      <div class="cb-title">PROFILE</div>
      <div class="detail-row"><span class="dr-label">Full Name</span><span class="dr-val">${esc(DT.user.full_name)}</span></div>
      <div class="detail-row"><span class="dr-label">Role</span><span class="dr-val"><span class="badge badge-cyan">${esc(DT.user.role)}</span></span></div>
      <div class="detail-row"><span class="dr-label">Email</span><span class="dr-val">${esc(DT.user.email)}</span></div>
    </div>
    <div class="chart-box" style="margin-top:10px;">
      <p style="font-size:9px;color:var(--text-dim);">Full profile editing (projects, certifications, internships) is available in the Operations Portal.</p>
      <button onclick="toast('Full profile portal — opening in next module','info')" style="margin-top:8px;width:100%;padding:8px;background:var(--bg-glass);border:1px solid var(--border);border-radius:5px;color:var(--cyan);font-size:9px;cursor:pointer;"><i class="fa-solid fa-user-pen" style="margin-right:5px;"></i>Edit My Profile</button>
    </div>
  `}]};
}

// --- NOTIFICATIONS ---
function notificationsContent(){
  return {tabs:[{label:'NOTIFICATIONS',content:`
    <div id="notifList" style="font-size:9px;color:var(--text-muted);text-align:center;padding:24px;"><i class="fa-solid fa-spinner fa-spin"></i> Loading...</div>
  `,onRender:async()=>{
    const el=document.getElementById('notifList'); if(!el) return;
    try{
      const r=await api('/notifications');
      const notifs=r.data||[];
      if(!notifs.length){el.innerHTML='<div>No notifications.</div>';return;}
      el.innerHTML=notifs.map(n=>`
        <div style="padding:8px;border-bottom:1px solid var(--border);margin-bottom:4px;">
          <div style="font-size:10px;font-weight:600;color:var(--text-primary);">${esc(n.title)}</div>
          <div style="font-size:9px;color:var(--text-dim);margin-top:2px;">${esc((n.message||'').substring(0,120))}</div>
          <div style="font-size:8px;color:var(--text-muted);margin-top:3px;">${esc(n.sender_name||'')} · ${esc(n.category||'')}</div>
        </div>
      `).join('');
    }catch(e){el.innerHTML=`<div style="color:var(--red-alert);">Could not load notifications: ${esc(e.message)}</div>`;}
  }}]};
}

// --- ONLINE CLASSES ---
function onlineClassesContent(){
  return {tabs:[{label:'ONLINE CLASSES',content:`
    <div class="chart-box">
      <div class="cb-title">1-CLICK ONLINE CLASS SYSTEM</div>
      <p style="font-size:10px;color:var(--text-dim);margin-bottom:12px;">Instant WebRTC video classrooms powered by Jitsi Meet — no installation required. Faculty can launch sessions; students join with a single click.</p>
      <a href="https://meet.jit.si/BEC-AIML-Sem7A-ML-Lecture1" target="_blank" style="display:flex;align-items:center;gap:8px;padding:10px 16px;background:rgba(0,100,60,.2);border:1px solid rgba(0,230,118,.4);border-radius:6px;color:var(--green);font-size:10px;font-weight:600;text-decoration:none;margin-bottom:8px;" onmouseover="this.style.borderColor='var(--green)'" onmouseout="this.style.borderColor='rgba(0,230,118,.4)'">
        <i class="fa-solid fa-video"></i> Launch Sample Online Class Session
      </a>
      <div style="font-size:9px;color:var(--text-muted);">Faculty can create new sessions from the full Operations Panel. Students receive instant notification alerts.</div>
    </div>
  `}]};
}

// ─── KEYBOARD SHORTCUTS ───────────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeModal();
    closeTopicReportBuilder();
    document.querySelector('.panel-left')?.classList.remove('mobile-open');
  }
});

function toggleMobileMenu() {
  const panel = document.querySelector('.panel-left');
  if (!panel) return;
  panel.classList.toggle('mobile-open');
  panel.setAttribute('aria-hidden', panel.classList.contains('mobile-open') ? 'false' : 'true');
}

function applyTheme(theme) {
  const selectedTheme = theme === 'light' ? 'light' : 'dark';
  document.body.dataset.theme = selectedTheme;
  const button = document.getElementById('themeToggleButton');
  if (button) {
    const nextTheme = selectedTheme === 'dark' ? 'light' : 'dark';
    const label = nextTheme === 'light' ? 'Light' : 'Dark';
    button.setAttribute('aria-label', `Switch to ${nextTheme} theme`);
    button.title = `Switch to ${nextTheme} theme`;
    button.innerHTML = `<i class="fa-solid ${nextTheme === 'light' ? 'fa-sun' : 'fa-moon'}" aria-hidden="true"></i><span>${label}</span>`;
  }
}

function toggleTheme() {
  const nextTheme = document.body.dataset.theme === 'light' ? 'dark' : 'light';
  localStorage.setItem('aiml_theme', nextTheme);
  applyTheme(nextTheme);
}

function openTopicReportBuilder() {
  const modal = document.getElementById('topicReportModal');
  if (!modal) return;
  updateTopicReportOptions();
  modal.hidden = false;
  document.getElementById('topicReportStatus').textContent = '';
  document.getElementById('topicReportSelect').focus();
}

function updateTopicReportOptions() {
  const select = document.getElementById('topicReportSelect');
  const option = document.getElementById('placementDetailsOption');
  const checkbox = document.getElementById('includePlacementDetails');
  if (!select || !option || !checkbox) return;
  const canViewPlacementDetails = DT.user && ['HOD', 'Faculty'].includes(DT.user.role);
  option.hidden = select.value !== 'placements' || !canViewPlacementDetails;
  checkbox.checked = select.value === 'placements' && Boolean(canViewPlacementDetails);
}

function closeTopicReportBuilder() {
  const modal = document.getElementById('topicReportModal');
  if (modal) modal.hidden = true;
}

async function downloadTopicReport(event) {
  event.preventDefault();
  const select = document.getElementById('topicReportSelect');
  const submit = document.getElementById('topicReportSubmit');
  const status = document.getElementById('topicReportStatus');
  if (!select || !submit || !status) return;
  const topic = select.value;
  const includePlacementDetails = topic === 'placements'
    && document.getElementById('includePlacementDetails')?.checked;
  if (includePlacementDetails && (!DT.token || !DT.user || !['HOD', 'Faculty'].includes(DT.user.role))) {
    status.textContent = 'Sign in with an HOD or Faculty account to download candidate-level placement details.';
    return;
  }
  submit.disabled = true;
  status.textContent = includePlacementDetails
    ? 'Building the authorized detailed placement PDF…'
    : 'Building your PDF with the latest available information…';
  try {
    const url = includePlacementDetails
      ? `${API_BASE}/pdf/placement-detail-report`
      : `${API_BASE}/pdf/topic-report?topic=${encodeURIComponent(topic)}`;
    const headers = includePlacementDetails
      ? { Authorization: `Bearer ${DT.token}` }
      : {};
    const response = await fetch(url, { headers });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Could not generate the report.');
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = includePlacementDetails
      ? 'BEC_AIML_Detailed_Placement_Report.pdf'
      : `BEC_AIML_${topic}_report.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    status.textContent = 'Your PDF download has started.';
  } catch (error) {
    status.textContent = error.message || 'Could not generate the report.';
  } finally {
    submit.disabled = false;
  }
}

// ─── MAIN INIT ────────────────────────────────────────────────────────
async function mainInit() {
  applyTheme(localStorage.getItem('aiml_theme') || 'dark');
  startClock();
  initBgParticles();

  // Restore session
  if (DT.token) {
    try {
      const r = await api('/auth/me');
      if (r && r.success) { DT.user = r.data; }
      else { DT.token=null; localStorage.removeItem('aiml_token'); }
    } catch(e) { DT.token=null; localStorage.removeItem('aiml_token'); }
  }

  updateUserHUD();
  buildZoneNav();

  // Fetch twin data first (so KPIs show during splash)
  await refreshTwinData();
  setInterval(refreshTwinData, 45000);

  startSplash();
}

mainInit();
