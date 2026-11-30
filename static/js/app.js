// AIML Department Digital Twin & Official Department Portal Application Engine
// Basaveshwar Engineering College, Bagalkote

const API_BASE = '/api';

const state = {
    experienceMode: 'welcome',
    user: null,
    token: localStorage.getItem('aiml_token') || null,
    activeTab: 'public_website',
    publicSubTab: 'digital_twin',
    publicTwin: null,
    publicTwinLoading: false,
    publicTwinError: null,
    publicTwinCharts: [],
    dashboardCharts: [],
    publicTwinRefreshTimer: null,
    publicTwinSelection: 'All connected systems',
    galleryFilter: 'all',
    activeLightboxIndex: null,
    unreadNotifications: 0,
    metrics: null,
    pendingItems: [],
    notifications: [],
    onlineClasses: [],
    documents: [],
    searchQuery: '',
    searchResults: null,
    jitsiMeeting: null
};

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
    if (state.token) {
        await fetchCurrentUser();
    }
    renderApp();
});

// API Helper
async function apiCall(endpoint, method = 'GET', body = null, isFormData = false) {
    const headers = {};
    if (state.token) {
        headers['Authorization'] = `Bearer ${state.token}`;
    }
    if (!isFormData && body) {
        headers['Content-Type'] = 'application/json';
    }

    const options = {
        method,
        headers,
        body: isFormData ? body : (body ? JSON.stringify(body) : null)
    };

    try {
        const response = await fetch(`${API_BASE}${endpoint}`, options);
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'API Request failed');
        }
        return data;
    } catch (err) {
        console.error(`API Error (${endpoint}):`, err);
        throw err;
    }
}

async function fetchCurrentUser() {
    try {
        const res = await apiCall('/auth/me');
        if (res.success) {
            state.user = res.data;
            if (state.user.role === 'Student' || state.user.role === 'Alumni') {
                state.activeTab = 'my_profile';
            } else if (state.user.role === 'HOD' || state.user.role === 'Faculty') {
                state.activeTab = 'command_center';
            } else if (state.user.role === 'AIML Association Coordinator') {
                state.activeTab = 'association';
            }
            await fetchNotifications();
        }
    } catch (err) {
        logout();
    }
}

async function fetchNotifications() {
    if (!state.user) return;
    try {
        const res = await apiCall('/notifications');
        if (res.success) {
            state.notifications = res.data;
            state.unreadNotifications = res.unread_count;
        }
    } catch (err) {}
}

function login(token, user) {
    state.token = token;
    state.user = user;
    state.experienceMode = 'twin';
    localStorage.setItem('aiml_token', token);
    if (user.role === 'Student' || user.role === 'Alumni') {
        state.activeTab = 'my_profile';
    } else {
        state.activeTab = 'command_center';
    }
    renderApp();
}

function logout() {
    state.token = null;
    state.user = null;
    state.experienceMode = 'welcome';
    localStorage.removeItem('aiml_token');
    state.activeTab = 'public_website';
    state.publicSubTab = 'digital_twin';
    renderApp();
}

// Quick Demo Account Helper
async function loginDemoAccount(email) {
    try {
        const res = await apiCall('/auth/login', 'POST', { email, password: 'Password123' });
        if (res.success) {
            login(res.token, res.user);
            showToast(`Logged in as ${res.user.full_name} (${res.user.role})`, 'success');
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    const bg = type === 'success' ? 'bg-emerald-600' : (type === 'error' ? 'bg-rose-600' : 'bg-bec-orange');
    toast.className = `fixed bottom-5 right-5 text-white px-5 py-3 rounded-xl shadow-2xl text-xs font-semibold z-50 transition-all transform translate-y-0 opacity-100 ${bg}`;
    toast.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-circle-check' : 'fa-circle-info'} mr-2"></i> ${message}`;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Main Render Function
function renderApp() {
    const app = document.getElementById('app');
    if (!app) return;

    state.publicTwinCharts.forEach(chart => chart.destroy());
    state.publicTwinCharts = [];
    state.dashboardCharts.forEach(chart => chart.destroy());
    state.dashboardCharts = [];

    if (state.experienceMode === 'welcome') {
        app.innerHTML = renderTwinWelcomeScreen();
        return;
    }

    if (state.activeTab === 'public_website') {
        if (!state.publicTwin && !state.publicTwinLoading) fetchPublicTwinSnapshot(false);
        app.innerHTML = `
            ${renderOfficialTopHeader()}
            <main class="flex-1 bg-stone-50">
                ${renderPublicWebsiteView()}
            </main>
            ${renderTwinFooter()}
        `;
        if (state.publicSubTab === 'digital_twin') {
            setTimeout(initPublicTwinCharts, 50);
            if (!state.publicTwinRefreshTimer) {
                state.publicTwinRefreshTimer = setInterval(() => {
                    if (state.activeTab === 'public_website' && state.publicSubTab === 'digital_twin') {
                        fetchPublicTwinSnapshot(false);
                    }
                }, 45000);
            }
        } else if (state.publicTwinRefreshTimer) {
            clearInterval(state.publicTwinRefreshTimer);
            state.publicTwinRefreshTimer = null;
        }
        return;
    }

    if (!state.user) {
        app.innerHTML = `
            ${renderOfficialTopHeader()}
            <main class="flex-1 bg-stone-50 py-10">
                ${renderLoginPage()}
            </main>
            ${renderTwinFooter()}
        `;
        return;
    }

    app.innerHTML = `
        <div class="twin-operational-shell flex min-h-screen flex-col">
            ${renderHeader()}
            <div class="flex flex-1 overflow-hidden">
                ${renderSidebar()}
                <main class="flex-1 overflow-y-auto bg-stone-50 p-6 custom-scrollbar">
                    ${renderMainContent()}
                </main>
            </div>
        </div>
    `;

    if (state.activeTab === 'command_center' && state.user) {
        setTimeout(initDashboardCharts, 100);
    }
}

function enterDigitalTwin() {
    state.experienceMode = 'twin';
    state.activeTab = 'public_website';
    state.publicSubTab = 'digital_twin';
    renderApp();
}

function openTwinSystem(target, nodeName = '') {
    if (nodeName) selectTwinNode(nodeName);
    state.experienceMode = 'twin';
    state.activeTab = 'public_website';
    state.publicSubTab = target;
    renderApp();
}

function openTwinOperations() {
    if (!state.user) {
        state.activeTab = 'public_website';
        state.publicSubTab = 'login_portal';
    } else if (['HOD', 'Faculty'].includes(state.user.role)) {
        state.activeTab = 'command_center';
    } else {
        state.activeTab = state.user.role === 'Student' || state.user.role === 'Alumni'
            ? 'my_profile'
            : 'association';
    }
    state.experienceMode = 'twin';
    renderApp();
}

function renderTwinWelcomeScreen() {
    return `
        <main class="twin-welcome-screen">
            <img class="twin-welcome-media" src="/static/media/digital-twin-entry.gif"
                 alt="Blue neon digital chamber introducing the AIML Department Digital Twin"
                 fetchpriority="high">
            <div class="twin-welcome-overlay"></div>
            <div class="twin-welcome-content">
                <div class="twin-welcome-brand">
                    <span class="twin-welcome-mark"><i class="fa-solid fa-cubes-stacked"></i></span>
                    <span><strong>BEC BAGALKOTE</strong><small>ARTIFICIAL INTELLIGENCE &amp; MACHINE LEARNING</small></span>
                </div>
                <section class="twin-welcome-message">
                    <div class="twin-eyebrow"><span class="twin-dot"></span> DEPARTMENT DIGITAL TWIN · SYSTEM ONLINE</div>
                    <h1>One department.<br><span>One living digital twin.</span></h1>
                    <p>Enter the connected AIML environment to explore academic systems, faculty, research, placements, department activity, and authorized operations.</p>
                    <button class="twin-enter-button" onclick="enterDigitalTwin()">
                        <i class="fa-solid fa-arrow-right-to-bracket"></i>
                        <span>Enter the Digital Twin</span>
                        <i class="fa-solid fa-arrow-right"></i>
                    </button>
                    <div class="twin-welcome-systems">
                        <span><i class="fa-solid fa-graduation-cap"></i> Academics</span>
                        <span><i class="fa-solid fa-flask"></i> Research &amp; Labs</span>
                        <span><i class="fa-solid fa-chart-line"></i> Live department data</span>
                    </div>
                </section>
                <div class="twin-welcome-footer">
                    <span>Basaveshwar Engineering College · Bagalkote</span>
                    <span><span class="twin-dot"></span> Animated system interface</span>
                </div>
            </div>
        </main>
    `;
}

function renderTwinFooter() {
    return `
        <footer class="twin-app-footer">
            <span>Artificial Intelligence &amp; Machine Learning · Basaveshwar Engineering College, Bagalkote</span>
            <span><i class="fa-solid fa-cubes-stacked"></i> Connected department systems</span>
        </footer>
    `;
}

// Unified Digital Twin Header
function renderOfficialTopHeader() {
    return `
        <header class="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-md twin-global-header">
            <!-- Top Official Gradient Accent Line -->
            <div class="official-gradient-bar h-2"></div>
            
            <!-- Main College Header Section -->
            <div class="bg-gradient-to-r from-slate-950 via-bec-navy to-slate-950 text-white py-3 px-4 border-b border-slate-800">
                <div class="container mx-auto flex flex-col md:flex-row items-center justify-between gap-3 max-w-6xl">
                    <div class="flex items-center gap-4">
                        <div class="w-13 h-13 rounded-2xl bg-gradient-to-br from-amber-500 to-bec-orange text-white flex items-center justify-center font-black text-2xl shadow-lg border border-amber-400/40">
                            <i class="fa-solid fa-graduation-cap"></i>
                        </div>
                        <div>
                            <span class="text-[11px] font-bold uppercase tracking-widest text-amber-400 block">B.V.V. Sangha's</span>
                            <h1 class="text-base sm:text-xl font-extrabold text-white leading-tight font-heading flex items-center gap-2">
                                Basaveshwar Engineering College, Bagalkote
                                <span class="text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full uppercase">ESTD: 1963</span>
                            </h1>
                            <p class="text-[10px] text-slate-300 font-medium hidden md:block mt-0.5">
                                [A Government Aided Autonomous College, Recognized by AICTE, Affiliated to VTU Belagavi &amp; NAAC 'A' Grade Accredited (2024–2029)]
                            </p>
                        </div>
                    </div>

                    <!-- CET / COMEDK codes and integrated operations access -->
                    <div class="flex items-center gap-2 text-[11px]">
                        <div class="bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-1.5 font-semibold text-slate-200 shadow-inner hidden sm:flex gap-3">
                            <div><span class="text-amber-400 font-bold">CET:</span> E031 / E049</div>
                            <div class="w-px h-4 bg-slate-700 self-center"></div>
                            <div><span class="text-amber-400 font-bold">COMEDK:</span> E024</div>
                            <div class="w-px h-4 bg-slate-700 self-center"></div>
                            <div><span class="text-amber-400 font-bold">M.Tech:</span> T810</div>
                        </div>
                        <button onclick="openTwinOperations();"
                                class="bg-gradient-to-r from-amber-600 to-bec-orange hover:from-amber-500 hover:to-orange-600 text-white text-xs font-bold px-4 py-2 rounded-xl transition shadow-lg flex items-center gap-1.5 border border-amber-400/30">
                            <i class="fa-solid ${state.user ? 'fa-chart-line' : 'fa-lock'} text-xs"></i> ${state.user ? 'Twin Operations' : 'Access Operations'}
                        </button>
                    </div>
                </div>
            </div>

            <div class="twin-global-nav">
                <div><i class="fa-solid fa-cubes-stacked"></i><span>DIGITAL TWIN CONTROL ROOM</span></div>
                <button onclick="enterDigitalTwin()">
                    <i class="fa-solid fa-house"></i> Twin Home
                </button>
            </div>
        </header>
    `;
}

// Logged-in Top Header
function renderHeader() {
    return `
        <header class="bg-bec-navy text-white shadow-md border-b border-slate-800 z-30 sticky top-0">
            <div class="px-6 py-3 flex items-center justify-between">
                <div class="flex items-center space-x-3">
                    <button onclick="enterDigitalTwin()" class="w-10 h-10 rounded-lg bg-bec-orange text-white flex items-center justify-center font-bold text-xl shadow-lg border border-orange-400/30">
                        <i class="fa-solid fa-brain"></i>
                    </button>
                    <div>
                        <h1 class="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                            AIML DEPARTMENT DIGITAL TWIN
                            <span class="text-xs font-normal bg-slate-800 text-gold-400 px-2.5 py-0.5 rounded-full border border-gold-500/30">BEC Bagalkote</span>
                        </h1>
                        <p class="text-xs text-slate-400">Basaveshwar Engineering College • Connected role-based department systems</p>
                    </div>
                </div>

                <div class="flex items-center space-x-4">
                    <button onclick="enterDigitalTwin();" class="text-xs text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 px-3.5 py-1.5 rounded-lg border border-slate-700 transition flex items-center gap-1.5">
                        <i class="fa-solid fa-cubes-stacked text-bec-orange"></i> Twin Control Room
                    </button>

                    ${state.user && ['HOD', 'Faculty'].includes(state.user.role) ? `
                        <div class="relative hidden sm:block">
                            <input type="text" id="globalSearchInput" placeholder="Search students, faculty, projects..." 
                                   value="${state.searchQuery}"
                                   onkeyup="handleSearchKey(event)"
                                   class="bg-slate-800 text-white text-xs px-3 py-1.5 pl-8 rounded-lg border border-slate-700 focus:outline-none focus:border-bec-orange w-48 lg:w-64">
                            <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-2.5 top-2"></i>
                        </div>

                        <div class="relative inline-block text-left">
                            <select onchange="loginDemoAccount(this.value)" class="bg-slate-800 text-gold-400 border border-gold-500/40 text-xs font-medium px-2.5 py-1.5 rounded-lg focus:outline-none cursor-pointer">
                                <option value="">⚡ Switch Demo Role...</option>
                                <option value="hod.aiml@becbgk.edu">👑 HOD (Dr. Bharati M. Reshmi)</option>
                                <option value="vishwanath.aiml@becbgk.edu">👨‍🏫 Faculty PI (Dr. Vishwanath C. K.)</option>
                                <option value="2ba22ai055@becbgk.edu">🎓 Student demo (placement profile)</option>
                                <option value="2ba22ai042@becbgk.edu">🎓 Student High Performer (Rahul)</option>
                                <option value="2ba23ai018@becbgk.edu">⚠️ Student Mentoring Needed (Vijay)</option>
                                <option value="aditya.alumni@becbgk.edu">💼 Alumni (Aditya - Google)</option>
                                <option value="association.aiml@becbgk.edu">🏛️ AIML Association Lead</option>
                            </select>
                        </div>

                        <button onclick="state.activeTab = 'notifications'; renderApp();" class="relative text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition">
                            <i class="fa-solid fa-bell text-lg"></i>
                            ${state.unreadNotifications > 0 ? `
                                <span class="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center animate-pulse">
                                    ${state.unreadNotifications}
                                </span>
                            ` : ''}
                        </button>

                        <div class="flex items-center space-x-2 pl-2 border-l border-slate-800">
                            <div class="w-8 h-8 rounded-full bg-bec-orange text-white flex items-center justify-center text-xs font-bold shadow">
                                ${state.user.full_name.substring(0, 2).toUpperCase()}
                            </div>
                            <div class="hidden lg:block text-left">
                                <div class="text-xs font-bold text-slate-100">${state.user.full_name}</div>
                                <div class="text-[10px] text-gold-400 font-medium">${state.user.role}</div>
                            </div>
                            <button onclick="logout()" title="Logout" class="text-slate-400 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-800 transition ml-1">
                                <i class="fa-solid fa-right-from-bracket text-sm"></i>
                            </button>
                        </div>
                    ` : `
                        <button onclick="openTwinOperations()" class="text-xs font-semibold text-white bg-bec-orange hover:bg-bec-orangeHover px-4 py-2 rounded-lg transition">
                            Sign In / Operations
                        </button>
                    `}
                </div>
            </div>
        </header>
    `;
}

// Sidebar Component
function renderSidebar() {
    if (!state.user) return '';

    const role = state.user.role;
    const isHOD = role === 'HOD';
    const isFaculty = role === 'Faculty' || isHOD;

    const navItems = [
        { id: 'command_center', label: 'Operations Dashboard', icon: 'fa-chart-line', show: isFaculty },
        { id: 'verification', label: 'Verification Queue', icon: 'fa-shield-check', show: isFaculty, badge: state.pendingItems ? state.pendingItems.length : 0 },
        { id: 'my_profile', label: 'My Self-Service Profile', icon: 'fa-user-pen', show: true },
        { id: 'placements', label: 'Placement & Internship Hub', icon: 'fa-briefcase', show: true },
        { id: 'association', label: 'AIML Association Portal', icon: 'fa-people-group', show: true },
        { id: 'online_classes', label: '1-Click Online Classes', icon: 'fa-video', show: true, badge: 'Live' },
        { id: 'notifications', label: 'Department Notifications', icon: 'fa-bullhorn', show: true, badge: state.unreadNotifications },
        { id: 'documents', label: 'Digital Document Center', icon: 'fa-file-lines', show: true },
        { id: 'ai_reports', label: 'GenAI Report Studio', icon: 'fa-wand-magic-sparkles', show: isFaculty },
        { id: 'early_support', label: 'Early Student Support', icon: 'fa-user-nurse', show: isFaculty },
        { id: 'audit_logs', label: 'System Audit Logs', icon: 'fa-list-check', show: isHOD },
        { id: 'public_website', label: 'Digital Twin Control Room', icon: 'fa-cubes-stacked', show: true }
    ];

    return `
        <aside class="w-64 bg-bec-navy text-slate-300 flex flex-col shadow-xl z-20 border-r border-slate-800">
            <div class="p-4 border-b border-slate-800/80">
                <div class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Twin Systems</div>
            </div>
            
            <nav class="flex-1 py-3 px-3 space-y-1 overflow-y-auto custom-scrollbar">
                ${navItems.filter(i => i.show).map(item => `
                    <button onclick="openTwinSidebarItem('${item.id}');"
                            class="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${state.activeTab === item.id ? 'bg-bec-orange text-white font-semibold shadow-md' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">
                        <div class="flex items-center space-x-3">
                            <i class="fa-solid ${item.icon} w-4 text-center ${state.activeTab === item.id ? 'text-white' : 'text-slate-400'}"></i>
                            <span>${item.label}</span>
                        </div>
                        ${item.badge ? `
                            <span class="px-2 py-0.5 text-[10px] font-bold rounded-full ${item.badge === 'Live' ? 'bg-emerald-500 text-white animate-pulse' : 'bg-rose-500 text-white'}">
                                ${item.badge}
                            </span>
                        ` : ''}
                    </button>
                `).join('')}
            </nav>

            <div class="p-4 border-t border-slate-800 bg-slate-950/60">
                <div class="flex items-center space-x-3 text-xs text-slate-400">
                    <i class="fa-solid fa-shield-halved text-gold-400"></i>
                    <div>
                        <div class="font-semibold text-slate-200 text-[11px]">BEC AIML Digital Twin</div>
                        <div class="text-[10px]">Basaveshwar Engg. College</div>
                    </div>
                </div>
            </div>
        </aside>
    `;
}

function openTwinSidebarItem(target) {
    if (target === 'public_website') {
        enterDigitalTwin();
        return;
    }
    state.experienceMode = 'twin';
    state.activeTab = target;
    renderApp();
}

function escapeTwinText(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
}

function renderDigitalTwinDashboard() {
    const snapshot = state.publicTwin;
    const metrics = snapshot ? snapshot.metrics : {};
    const syncTime = snapshot && snapshot.synchronization
        ? new Date(snapshot.synchronization.last_synchronized_at).toLocaleTimeString()
        : 'Connecting';
    const metric = (value, suffix = '') => value == null ? '—' : `${value}${suffix}`;
    const activities = snapshot && snapshot.activity_timeline ? snapshot.activity_timeline : [];
    const navTargets = [
        ['overview', 'Institutional profile', 'fa-building-columns'],
        ['faculty', 'Faculty', 'fa-users'],
        ['academics', 'Academics', 'fa-book-open'],
        ['infrastructure', 'Labs & spaces', 'fa-flask'],
        ['placements', 'Placements', 'fa-briefcase'],
        ['research', 'Research', 'fa-microscope'],
        ['association', 'Events', 'fa-people-group'],
        ['governance', 'Governance', 'fa-scale-balanced'],
        ['gallery', 'Gallery', 'fa-images'],
    ];

    return `
        <main class="twin-shell">
            <div class="twin-content space-y-5">
                <section class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <div class="twin-eyebrow"><span class="twin-dot"></span> BEC AIML • LIVE DIGITAL TWIN</div>
                        <h1 class="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl font-heading">
                            AIML Department Digital Twin
                        </h1>
                        <p class="mt-1 text-xs text-slate-400 sm:text-sm">A live, aggregate view of academic and department records</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-[10px] font-bold text-emerald-300">
                            <span class="twin-dot"></span> DATABASE SYNC · ${escapeTwinText(syncTime)}
                        </span>
                        <button class="twin-control-button rounded-lg px-3 py-2 text-[10px] font-bold" onclick="fetchPublicTwinSnapshot()">
                            <i class="fa-solid fa-rotate-right mr-1"></i> Sync now
                        </button>
                        <button class="twin-control-button rounded-lg px-3 py-2 text-[10px] font-bold" onclick="openTwinOperations()">
                            <i class="fa-solid ${state.user ? 'fa-chart-line' : 'fa-lock'} mr-1"></i> ${state.user ? 'Operations' : 'Unlock operations'}
                        </button>
                    </div>
                </section>

                ${state.publicTwinError ? `
                    <div class="rounded-xl border border-rose-400/30 bg-rose-950/50 p-4 text-xs text-rose-100" role="alert">
                        <i class="fa-solid fa-triangle-exclamation mr-2"></i>${escapeTwinText(state.publicTwinError)}
                        <button onclick="fetchPublicTwinSnapshot()" class="ml-3 font-bold underline">Retry</button>
                    </div>` : ''}

                <section class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Live department metrics">
                    <button onclick="openTwinSystem('academics')" class="twin-metric w-full text-left"><div class="twin-eyebrow">Students</div><div class="twin-metric-value">${metric(metrics.total_students)}</div><div class="mt-1 text-[10px] twin-muted">Across active semesters · open academics</div></button>
                    <button onclick="openTwinSystem('faculty')" class="twin-metric w-full text-left"><div class="twin-eyebrow">Faculty</div><div class="twin-metric-value">${metric(metrics.total_faculty)}</div><div class="mt-1 text-[10px] twin-muted">Profiles in the database · open directory</div></button>
                    <button onclick="openTwinSystem('academics')" class="twin-metric w-full text-left"><div class="twin-eyebrow">Average CGPA</div><div class="twin-metric-value">${metric(metrics.avg_cgpa)}</div><div class="mt-1 text-[10px] twin-muted">Recorded profiles · view charts</div></button>
                    <button onclick="openTwinSystem('academics')" class="twin-metric w-full text-left"><div class="twin-eyebrow">Attendance</div><div class="twin-metric-value">${metric(metrics.average_attendance_pct, '%')}</div><div class="mt-1 text-[10px] twin-muted">Recorded average · view charts</div></button>
                    <button onclick="openTwinSystem('placements')" class="twin-metric w-full text-left"><div class="twin-eyebrow">Final-year placed</div><div class="twin-metric-value">${metric(metrics.placement_pct, '%')}</div><div class="mt-1 text-[10px] twin-muted">${metric(metrics.placed_final_year_students)} / ${metric(metrics.final_year_students)} verified · open placements</div></button>
                    <button onclick="openTwinSystem('research')" class="twin-metric w-full text-left"><div class="twin-eyebrow">Research + Events</div><div class="twin-metric-value">${metric(metrics.faculty_publications)}<span class="text-sm text-slate-400"> / ${metric(metrics.total_events)}</span></div><div class="mt-1 text-[10px] twin-muted">Publications / events · open research</div></button>
                </section>

                <section class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
                    <div class="twin-panel overflow-hidden">
                        <div class="twin-panel-heading">
                            <span><i class="fa-solid fa-cubes-stacked mr-2 text-cyan-300"></i> Department Twin · Spatial Systems View</span>
                            <span class="text-[9px] font-semibold text-emerald-300"><span class="twin-dot"></span> OPERATIONAL</span>
                        </div>
                        <div class="grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_205px]">
                            <div class="twin-campus" aria-label="Interactive schematic of AIML department spaces">
                                <div class="twin-campus-grid"></div>
                                <svg viewBox="0 0 900 410" role="img" aria-labelledby="twinMapTitle">
                                    <title id="twinMapTitle">Interactive digital twin schematic of the AIML department</title>
                                    <defs>
                                        <linearGradient id="twinFloor" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#104c70"/><stop offset="1" stop-color="#09263e"/></linearGradient>
                                        <filter id="twinGlow"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
                                    </defs>
                                    <path d="M92 310 L421 105 L818 302 L489 389 Z" fill="url(#twinFloor)" stroke="#2478a8" stroke-opacity=".6"/>
                                    <path d="M144 312 L447 137 L752 300 M217 344 L514 167 L686 269 M299 366 L597 190" class="twin-link"/>
                                    <path d="M193 253 L412 124 L637 244 L414 374 Z" fill="none" stroke="#52caff" stroke-opacity=".24" stroke-dasharray="3 7"/>
                                    <g class="twin-building" role="button" tabindex="0" aria-label="Open AIML laboratory systems" onclick="openTwinSystem('infrastructure', 'AIML Laboratories')" onkeydown="activateTwinNode(event, 'infrastructure', 'AIML Laboratories')">
                                        <polygon points="180,225 277,169 379,222 280,281" class="building-top"/>
                                        <polygon points="180,225 280,281 280,337 180,281" class="building-side"/>
                                        <polygon points="280,281 379,222 379,278 280,337"/>
                                        <path d="M198 234v41m18-30v41m18-51v41m18-51v41m18-51v41m18-51v41m18-51v41m18-50v41" stroke="#54ddff" stroke-opacity=".72"/>
                                        <text x="280" y="214" text-anchor="middle" fill="#d9f7ff" font-size="12" font-weight="700">AI / ML LABS</text>
                                    </g>
                                    <g class="twin-building" role="button" tabindex="0" aria-label="Open academic systems" onclick="openTwinSystem('academics', 'Academic classrooms')" onkeydown="activateTwinNode(event, 'academics', 'Academic classrooms')">
                                        <polygon points="393,187 487,132 578,180 484,236" class="building-top"/>
                                        <polygon points="393,187 484,236 484,294 393,244" class="building-side"/>
                                        <polygon points="484,236 578,180 578,237 484,294"/>
                                        <path d="M410 196v40m18-51v40m18-50v40m18-51v40m18-50v40m18-51v40m18-50v40" stroke="#54ddff" stroke-opacity=".7"/>
                                        <text x="485" y="178" text-anchor="middle" fill="#d9f7ff" font-size="12" font-weight="700">CLASSROOMS</text>
                                    </g>
                                    <g class="twin-building" role="button" tabindex="0" aria-label="Open research systems" onclick="openTwinSystem('research', 'Research & project studio')" onkeydown="activateTwinNode(event, 'research', 'Research & project studio')">
                                        <polygon points="531,263 625,208 711,253 616,310" class="building-top"/>
                                        <polygon points="531,263 616,310 616,349 531,301" class="building-side"/>
                                        <polygon points="616,310 711,253 711,293 616,349"/>
                                        <path d="M548 270v31m18-42v40m18-51v41m18-51v41m18-51v40m18-50v40m18-50v40" stroke="#54ddff" stroke-opacity=".72"/>
                                        <text x="620" y="251" text-anchor="middle" fill="#d9f7ff" font-size="11" font-weight="700">RESEARCH STUDIO</text>
                                    </g>
                                    <g class="twin-building" role="button" tabindex="0" aria-label="Open department community systems" onclick="openTwinSystem('association', 'Department community')" onkeydown="activateTwinNode(event, 'association', 'Department community')">
                                        <polygon points="339,304 401,267 461,299 399,337" class="building-top"/>
                                        <polygon points="339,304 399,337 399,365 339,331" class="building-side"/>
                                        <polygon points="399,337 461,299 461,326 399,365"/>
                                        <text x="400" y="300" text-anchor="middle" fill="#d9f7ff" font-size="10" font-weight="700">AIML HUB</text>
                                    </g>
                                    <path d="M280 274 L430 205 L484 235 L616 308" class="twin-link"/>
                                    <circle cx="280" cy="274" r="7" class="twin-node"/><circle cx="280" cy="274" r="15" class="twin-sensor"/>
                                    <circle cx="484" cy="235" r="7" class="twin-node"/><circle cx="484" cy="235" r="15" class="twin-sensor"/>
                                    <circle cx="616" cy="308" r="7" class="twin-node"/><circle cx="616" cy="308" r="15" class="twin-sensor"/>
                                    <g fill="#72d9ff" font-size="10" font-family="Inter, sans-serif">
                                        <text x="70" y="44">BEC BAGALKOTE / AIML DEPARTMENT</text>
                                        <text x="70" y="62" fill="#7faac3">SPATIAL SCHEMATIC · INTERACTIVE NODES</text>
                                    </g>
                                    <g transform="translate(720 36)" fill="#70e6c6" font-size="9">
                                        <circle r="4"/><text x="10" y="3" fill="#a5c1d3">SYNCED DATA SYSTEMS</text>
                                    </g>
                                </svg>
                            </div>
                            <div class="space-y-3">
                                <div class="rounded-xl border border-cyan-300/15 bg-slate-950/35 p-3">
                                    <div class="twin-eyebrow">Selected system</div>
                                    <div id="twinNodeTitle" class="mt-2 text-sm font-bold text-white">${escapeTwinText(state.publicTwinSelection)}</div>
                                    <div id="twinNodeDescription" class="mt-1 text-[10px] leading-relaxed twin-muted">Select a glowing zone in the twin map to inspect the department system it represents.</div>
                                </div>
                                <div class="rounded-xl border border-cyan-300/15 bg-slate-950/35 p-3">
                                    <div class="flex items-center justify-between"><span class="text-[10px] twin-muted">Verified projects</span><strong class="text-sm text-cyan-200">${metric(metrics.total_projects)}</strong></div>
                                    <div class="mt-3 flex items-center justify-between"><span class="text-[10px] twin-muted">Department events</span><strong class="text-sm text-cyan-200">${metric(metrics.total_events)}</strong></div>
                                    <div class="mt-3 flex items-center justify-between"><span class="text-[10px] twin-muted">Academic support</span><strong class="text-sm text-amber-200">${snapshot ? snapshot.early_support.mentoring : '—'}</strong></div>
                                </div>
                                <div class="flex flex-wrap gap-2">
                                    <button class="twin-control-button rounded-lg px-2.5 py-2 text-[9px] font-bold" onclick="openTwinSystem('infrastructure', 'AIML Laboratories')">Labs</button>
                                    <button class="twin-control-button rounded-lg px-2.5 py-2 text-[9px] font-bold" onclick="openTwinSystem('academics', 'Academic classrooms')">Academics</button>
                                    <button class="twin-control-button rounded-lg px-2.5 py-2 text-[9px] font-bold" onclick="openTwinSystem('research', 'Research & project studio')">Research</button>
                                </div>
                            </div>
                        </div>
                        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-cyan-200/10 px-4 py-3 text-[9px] twin-muted">
                            <span><i class="fa-solid fa-wave-square mr-1 text-cyan-300"></i> Animated system links indicate connected department data domains</span>
                            <span>Aggregate public view · no student names or individual records</span>
                        </div>
                    </div>

                    <aside class="twin-panel overflow-hidden">
                        <div class="twin-panel-heading"><span>Twin data systems</span><i class="fa-solid fa-signal text-emerald-300"></i></div>
                        <div class="divide-y divide-cyan-100/10">
                            ${navTargets.map(([target, label, icon]) => `
                                <button onclick="openTwinSystem('${target}')" class="twin-nav-button flex w-full items-center gap-3 px-4 py-3 text-left text-xs">
                                    <i class="fa-solid ${icon} w-4 text-center text-cyan-300"></i><span>${label}</span><i class="fa-solid fa-arrow-up-right-from-square ml-auto text-[9px] opacity-40"></i>
                                </button>`).join('')}
                        </div>
                        <div class="border-t border-cyan-100/10 p-4">
                            <div class="twin-eyebrow">Operational systems</div>
                            <button onclick="openTwinOperations()" class="twin-nav-button mt-2 flex w-full items-center gap-3 rounded-lg border border-cyan-300/15 bg-slate-950/30 px-3 py-3 text-left text-xs">
                                <i class="fa-solid ${state.user ? 'fa-chart-line' : 'fa-lock'} w-4 text-center text-cyan-300"></i>
                                <span>${state.user ? 'Open role workspace' : 'Sign in to unlock workflows'}</span>
                                <i class="fa-solid fa-arrow-right ml-auto text-[9px]"></i>
                            </button>
                        </div>
                        <div class="border-t border-cyan-100/10 p-4">
                            <div class="twin-eyebrow">Sync frequency</div>
                            <div class="mt-2 flex items-center justify-between text-[10px]"><span class="twin-muted">Auto refresh</span><strong class="text-emerald-300">45 seconds</strong></div>
                            <div class="mt-1 flex items-center justify-between text-[10px]"><span class="twin-muted">Data source</span><strong class="text-cyan-200">Live database</strong></div>
                        </div>
                    </aside>
                </section>

                <section class="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Live department analytics">
                    <button onclick="openTwinSystem('academics')" class="twin-panel w-full text-left"><div class="twin-panel-heading">Student distribution <span class="text-cyan-300">BY SEMESTER</span></div><div class="twin-mini-chart"><canvas id="publicSemesterChart" aria-label="Students by semester"></canvas></div><span class="twin-chart-open">Open academic system <i class="fa-solid fa-arrow-right"></i></span></button>
                    <button onclick="openTwinSystem('academics')" class="twin-panel w-full text-left"><div class="twin-panel-heading">SGPA trajectory <span class="text-cyan-300">RECORDED</span></div><div class="twin-mini-chart"><canvas id="publicPerformanceChart" aria-label="Average SGPA by semester"></canvas></div><span class="twin-chart-open">Explore academic records <i class="fa-solid fa-arrow-right"></i></span></button>
                    <button onclick="openTwinSystem('academics')" class="twin-panel w-full text-left"><div class="twin-panel-heading">Attendance profile <span class="text-cyan-300">STUDENTS</span></div><div class="twin-mini-chart"><canvas id="publicAttendanceChart" aria-label="Attendance distribution"></canvas></div><span class="twin-chart-open">Open attendance system <i class="fa-solid fa-arrow-right"></i></span></button>
                    <button onclick="openTwinSystem('placements')" class="twin-panel w-full text-left"><div class="twin-panel-heading">Placement packages <span class="text-cyan-300">LPA</span></div><div class="twin-mini-chart"><canvas id="publicPlacementChart" aria-label="Verified placement packages"></canvas></div><span class="twin-chart-open">Open placement system <i class="fa-solid fa-arrow-right"></i></span></button>
                </section>

                <section class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <div class="twin-panel overflow-hidden">
                        <div class="twin-panel-heading"><span>Department activity stream</span><span class="text-[9px] normal-case text-slate-400">Approved records</span></div>
                        ${activities.length ? activities.slice(0, 6).map(item => `
                            <div class="twin-activity-row">
                                <span class="mt-1 h-2 w-2 shrink-0 rounded-full ${item.type === 'event' ? 'bg-cyan-300' : 'bg-emerald-300'} shadow-[0_0_8px_currentColor]"></span>
                                <div class="min-w-0 flex-1">
                                    <div class="truncate text-xs font-semibold text-slate-100">${escapeTwinText(item.title)}</div>
                                    <div class="mt-1 text-[9px] twin-muted">${escapeTwinText(item.category)} · ${escapeTwinText(item.date || 'Date not recorded')}</div>
                                </div>
                                <span class="text-[8px] uppercase tracking-wider text-cyan-300">${escapeTwinText(item.type)}</span>
                            </div>`).join('') : `<div class="p-5 text-xs twin-muted">${state.publicTwinLoading ? 'Loading approved department activity…' : 'No approved activities recorded yet.'}</div>`}
                    </div>
                    <div class="twin-panel p-5">
                        <div class="twin-eyebrow">Institutional identity</div>
                        <h2 class="twin-section-title mt-2">A department, represented as a living system.</h2>
                        <p class="mt-2 text-xs leading-relaxed twin-muted">The twin connects verified academic outcomes, attendance, faculty scholarship, student projects, placements, and department activity into one synchronized operational view.</p>
                        <div class="mt-4 flex flex-wrap gap-2">
                            <button onclick="openTwinSystem('overview')" class="twin-control-button rounded-lg px-3 py-2 text-[10px] font-bold">Explore department data</button>
                            <button onclick="openTwinSystem('faculty')" class="twin-control-button rounded-lg px-3 py-2 text-[10px] font-bold">Open faculty system</button>
                            <button onclick="openTwinSystem('placements')" class="twin-control-button rounded-lg px-3 py-2 text-[10px] font-bold">Explore outcomes</button>
                        </div>
                    </div>
                </section>
                <footer class="flex flex-wrap justify-between gap-2 border-t border-cyan-100/10 pt-4 text-[9px] twin-muted">
                    <span>Artificial Intelligence &amp; Machine Learning · Basaveshwar Engineering College, Bagalkote</span>
                    <span>Snapshot timestamp: ${escapeTwinText(snapshot && snapshot.synchronization ? snapshot.synchronization.last_synchronized_at : 'Waiting for first database sync')}</span>
                </footer>
            </div>
        </main>
    `;
}

async function fetchPublicTwinSnapshot(showError = true) {
    if (state.publicTwinLoading) return;
    state.publicTwinLoading = true;
    try {
        const response = await apiCall('/public/digital-twin-summary');
        if (!response.success) throw new Error('Department twin snapshot was not returned.');
        state.publicTwin = response;
        state.publicTwinError = null;
    } catch (error) {
        if (showError) state.publicTwinError = error.message || 'Unable to synchronize department data.';
        console.error('Digital twin synchronization failed:', error);
    } finally {
        state.publicTwinLoading = false;
        if (state.activeTab === 'public_website' && state.publicSubTab === 'digital_twin') renderApp();
    }
}

function selectTwinNode(name) {
    const descriptions = {
        'AIML Laboratories': 'AI/ML laboratory spaces connect practical learning and verified student project records.',
        'Academic classrooms': 'Academic systems represent semester distribution, recorded SGPA, and attendance aggregates.',
        'Research & project studio': 'Research and project systems reflect verified projects, faculty publications, and outcomes.',
        'Department community': 'The department hub brings approved events, achievements, faculty, and placement activity together.'
    };
    state.publicTwinSelection = name;
    const title = document.getElementById('twinNodeTitle');
    const description = document.getElementById('twinNodeDescription');
    if (title) title.textContent = name;
    if (description) description.textContent = descriptions[name] || 'Department information node selected.';
}

function activateTwinNode(event, target, name) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    openTwinSystem(target, name);
}

function initPublicTwinCharts() {
    const snapshot = state.publicTwin;
    if (typeof Chart === 'undefined') return;
    state.publicTwinCharts.forEach(chart => chart.destroy());
    state.publicTwinCharts = [];
    if (!snapshot) return;

    const common = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { labels: { color: '#a9c5d8', boxWidth: 9, font: { size: 9 } } },
            tooltip: { backgroundColor: '#071a2b', borderColor: '#2b779d', borderWidth: 1 }
        },
        scales: {
            x: { ticks: { color: '#91afc3', font: { size: 8 } }, grid: { color: 'rgba(125,170,195,.1)' } },
            y: { ticks: { color: '#91afc3', font: { size: 8 } }, grid: { color: 'rgba(125,170,195,.1)' }, beginAtZero: true }
        }
    };
    const createChart = (id, type, labels, values, label, color, options = {}) => {
        const canvas = document.getElementById(id);
        if (!canvas) return;
        const chart = new Chart(canvas, {
            type,
            data: {
                labels,
                datasets: [{
                    label,
                    data: values,
                    borderColor: color,
                    backgroundColor: type === 'line' ? 'rgba(58,195,244,.14)' : color,
                    borderWidth: 2,
                    fill: type === 'line',
                    tension: .35,
                    pointRadius: 2,
                    ...(type === 'doughnut' ? { backgroundColor: ['#38c8f4', '#61e4b7', '#f4c55c', '#f07b8a'], borderWidth: 0 } : {})
                }]
            },
            options: { ...common, ...options }
        });
        state.publicTwinCharts.push(chart);
    };
    const sems = snapshot.analytics.semester_distribution || [];
    createChart('publicSemesterChart', 'bar', sems.map(item => item.semester), sems.map(item => item.count), 'Students', '#36bff0');

    const performance = snapshot.analytics.semester_performance || [];
    createChart(
        'publicPerformanceChart',
        'line',
        performance.map(item => `Sem ${item.semester}`),
        performance.map(item => item.average_sgpa),
        'Average SGPA',
        '#58e6b6',
        { scales: { ...common.scales, y: { ...common.scales.y, max: 10, min: 0 } } }
    );
    const attendance = snapshot.analytics.attendance_distribution || [];
    createChart('publicAttendanceChart', 'doughnut', attendance.map(item => item.range), attendance.map(item => item.count), 'Students', '#38c8f4', {
        cutout: '68%',
        scales: undefined
    });
    const packages = snapshot.analytics.package_distribution || [];
    createChart('publicPlacementChart', 'bar', packages.map(item => item.range), packages.map(item => item.count), 'Verified placements', '#58e6b6');
}

// Official Department Public Website View
function renderPublicWebsiteView() {
    const sub = state.publicSubTab || 'overview';
    if (sub === 'digital_twin') return renderDigitalTwinDashboard();
    const sectionNames = {
        overview: 'Department profile & history',
        faculty: 'Faculty digital directory',
        academics: 'Academic programs & outcomes',
        infrastructure: 'Labs & infrastructure',
        placements: 'Placement intelligence',
        research: 'Research & grants',
        governance: 'Board of Studies & governance',
        association: 'AIML Association activity',
        gallery: 'Department gallery',
        login_portal: 'Digital Twin sign-in',
    };

    return `
        <section class="twin-shell twin-public-page">
            <div class="twin-content space-y-5">
                <header class="twin-panel flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div class="twin-eyebrow"><span class="twin-dot"></span> BEC AIML · DEPARTMENT DIGITAL TWIN</div>
                        <h1 class="mt-2 text-2xl font-extrabold text-white font-heading">${sectionNames[sub] || 'Department systems'}</h1>
                        <p class="mt-1 text-xs twin-muted">Basaveshwar Engineering College, Bagalkote · Live connected department platform</p>
                    </div>
                    <button onclick="enterDigitalTwin();" class="twin-control-button rounded-lg px-4 py-2 text-xs font-bold">
                        <i class="fa-solid fa-cubes-stacked mr-1"></i> Back to Twin Control Room
                    </button>
                </header>
                <div class="twin-public-content">
                    ${sub === 'overview' ? renderPublicOverviewTab() : ''}
                    ${sub === 'faculty' ? renderPublicFacultyTab() : ''}
                    ${sub === 'academics' ? renderPublicAcademicsTab() : ''}
                    ${sub === 'infrastructure' ? renderPublicInfrastructureTab() : ''}
                    ${sub === 'placements' ? renderPublicPlacementsTab() : ''}
                    ${sub === 'research' ? renderPublicResearchTab() : ''}
                    ${sub === 'governance' ? renderPublicGovernanceTab() : ''}
                    ${sub === 'association' ? renderPublicAssociationTab() : ''}
                    ${sub === 'gallery' ? renderPublicGalleryTab() : ''}
                    ${sub === 'login_portal' ? renderLoginPage() : ''}
                </div>
            </div>
        </section>
    `;
}

// 1. Overview Tab Content (Exact text fetched from official site)
function renderPublicOverviewTab() {
    return `
        <div class="space-y-10">
            <!-- About Department -->
            <div class="bg-white p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-orange-100 text-bec-orange flex items-center justify-center text-xl font-bold">
                        <i class="fa-solid fa-book-open"></i>
                    </div>
                    <h2 class="text-2xl font-bold text-slate-900">Overview</h2>
                </div>
                <div class="text-sm text-slate-700 leading-relaxed space-y-4">
                    <p class="text-justify">
                        Established in 2020 with an initial intake of 60 students, the Department of Artificial Intelligence and Machine Learning was founded to offer quality education in one of the fastest-growing areas of technology. The department provides a strong academic foundation in AI, Machine Learning, Data Science, and related fields through a curriculum that blends theoretical knowledge with practical learning.
                    </p>
                    <p class="text-justify">
                        The department emphasizes innovation, critical thinking, and hands-on experience through modern laboratories, research activities, and industry-oriented initiatives. Faculty members are actively involved in research and guide doctoral scholars, fostering a vibrant culture of learning and knowledge creation.
                    </p>
                    <p class="text-justify">
                        Students are encouraged to participate in research projects, internships, hackathons, and technical events that enhance their professional skills and problem-solving abilities. Through academic excellence, ethical values, and experiential learning, the department strives to nurture competent, innovative, and socially responsible professionals ready to contribute to the evolving technological landscape.
                    </p>
                </div>
            </div>

            <!-- Vision & Mission -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                <!-- Vision Card -->
                <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-3">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-xl bg-orange-100 text-bec-orange flex items-center justify-center text-xl font-bold">
                            <i class="fa-solid fa-eye"></i>
                        </div>
                        <h3 class="text-xl font-bold text-slate-900">Vision</h3>
                    </div>
                    <p class="text-sm text-slate-700 leading-relaxed pt-2">
                        To develop competent, social and ethically responsible professionals in Artificial Intelligence and Machine Learning through excellence in education, research and innovation.
                    </p>
                </div>

                <!-- Mission Card -->
                <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-3">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-xl bg-orange-100 text-bec-orange flex items-center justify-center text-xl font-bold">
                            <i class="fa-solid fa-bullseye"></i>
                        </div>
                        <h3 class="text-xl font-bold text-slate-900">Mission</h3>
                    </div>
                    <ul class="space-y-2.5 text-xs text-slate-700 pt-1">
                        <li class="flex items-start gap-2.5 p-2.5 bg-stone-50 rounded-lg border border-stone-200/60">
                            <i class="fa-solid fa-circle-check text-bec-orange mt-0.5"></i>
                            <span>Develop globally competent AIML professionals to address real-world problems.</span>
                        </li>
                        <li class="flex items-start gap-2.5 p-2.5 bg-stone-50 rounded-lg border border-stone-200/60">
                            <i class="fa-solid fa-circle-check text-bec-orange mt-0.5"></i>
                            <span>Imbibe moral and socio-ethical values.</span>
                        </li>
                        <li class="flex items-start gap-2.5 p-2.5 bg-stone-50 rounded-lg border border-stone-200/60">
                            <i class="fa-solid fa-circle-check text-bec-orange mt-0.5"></i>
                            <span>Cultivate a multidisciplinary environment that encourages collaboration and lifelong learning.</span>
                        </li>
                        <li class="flex items-start gap-2.5 p-2.5 bg-stone-50 rounded-lg border border-stone-200/60">
                            <i class="fa-solid fa-circle-check text-bec-orange mt-0.5"></i>
                            <span>Foster a culture of research, innovation and entrepreneurship.</span>
                        </li>
                    </ul>
                </div>
            </div>

            <!-- Quick Facts Table Card -->
            <div class="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
                <div class="flex items-baseline justify-between bg-bec-navy px-6 py-4 text-white">
                    <h2 class="text-lg font-bold tracking-tight">Quick Facts</h2>
                    <span class="text-xs uppercase tracking-widest text-white/70">At a glance</span>
                </div>
                <div class="p-6 bg-white grid grid-cols-2 md:grid-cols-3 gap-6 text-xs">
                    <div class="border-b border-dashed border-stone-200 pb-3">
                        <span class="font-medium text-slate-500 block uppercase text-[11px]">Course and Duration</span>
                        <span class="text-xl font-bold text-bec-orange mt-1 block">B.E. 4 Years</span>
                    </div>
                    <div class="border-b border-dashed border-stone-200 pb-3">
                        <span class="font-medium text-slate-500 block uppercase text-[11px]">Intake</span>
                        <span class="text-xl font-bold text-bec-orange mt-1 block">60</span>
                    </div>
                    <div class="border-b border-dashed border-stone-200 pb-3">
                        <span class="font-medium text-slate-500 block uppercase text-[11px]">Doctorates</span>
                        <span class="text-xl font-bold text-bec-orange mt-1 block">02</span>
                    </div>
                    <div class="border-b border-dashed border-stone-200 pb-3">
                        <span class="font-medium text-slate-500 block uppercase text-[11px]">Ph.D Pursuing</span>
                        <span class="text-xl font-bold text-bec-orange mt-1 block">02</span>
                    </div>
                    <div class="border-b border-dashed border-stone-200 pb-3">
                        <span class="font-medium text-slate-500 block uppercase text-[11px]">No. of Faculty</span>
                        <span class="text-xl font-bold text-bec-orange mt-1 block">08</span>
                    </div>
                    <div class="border-b border-dashed border-stone-200 pb-3">
                        <span class="font-medium text-slate-500 block uppercase text-[11px]">Technical Staff</span>
                        <span class="text-xl font-bold text-bec-orange mt-1 block">03</span>
                    </div>
                </div>
            </div>

            <!-- Milestones (2025-26) -->
            <div class="bg-white p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-orange-100 text-bec-orange flex items-center justify-center text-xl font-bold">
                        <i class="fa-solid fa-trophy"></i>
                    </div>
                    <h2 class="text-2xl font-bold text-slate-900">Milestones (2025-26)</h2>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div class="p-4 bg-orange-50/50 rounded-xl border border-orange-200/80 space-y-1">
                        <div class="font-bold text-bec-orange text-sm">🔥 Outstanding placement achievement (2025-26)</div>
                        <p class="text-slate-700">Department placement records are tracked in the Digital Twin and summarized publicly without exposing individual student identities.</p>
                    </div>
                    <div class="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-1">
                        <div class="font-bold text-slate-900 text-sm">📄 International research recognition</div>
                        <p class="text-slate-700">A student research team presented an explainable-AI glaucoma screening project at ICDTE-2025; the proceedings were published by Springer.</p>
                    </div>
                    <div class="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-1">
                        <div class="font-bold text-slate-900 text-sm">🚀 NAIN 2.0 startup success</div>
                        <p class="text-slate-700">Two student startups — EEPD and SafePrint — received ₹5 lakh funding each under the Government of Karnataka's NAIN 2.0 initiative, mentored by department faculty.</p>
                    </div>
                    <div class="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-1">
                        <div class="font-bold text-slate-900 text-sm">💰 Prestigious CSR research grant</div>
                        <p class="text-slate-700">₹20 lakh from City Union Bank Ltd. for the project "Development of Heterogeneous Cluster-Based Parallel and Accelerated Algorithms for Video Analytics in IoT Framework", led by Dr. Vishwanath C. Kagawade (Principal Investigator).</p>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// 2. Official Faculty Tab Content
function renderPublicFacultyTab() {
    const facultyList = [
        { 
            name: 'Dr. Bharati M. Reshmi', 
            desig: 'Associate Professor & Head', 
            qual: 'Ph.D. in Computer Science & Engg.', 
            spec: 'Machine Learning, Deep Learning, Image Processing & Pattern Recognition', 
            email: 'hod.aiml@becbgk.edu',
            photo: 'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/bharati-m-reshmi.webp',
            isHOD: true
        },
        { 
            name: 'Dr. Vishwanath C. Kagawade', 
            desig: 'Associate Professor', 
            qual: 'Ph.D.', 
            spec: 'Computer Vision, Video Analytics, IoT Frameworks', 
            email: 'vishwanath.aiml@becbgk.edu',
            photo: 'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/research/officers/dr-vishwanath-kagwade.webp'
        },
        { 
            name: 'Prof. Jayasheela D. Kallaganiger', 
            desig: 'Assistant Professor', 
            qual: 'M.Tech (Ph.D. Pursuing)', 
            spec: 'Deep Learning, Data Analytics', 
            email: 'jayasheela.aiml@becbgk.edu',
            photo: 'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/jayasheela-d-kallaganiger.webp'
        },
        { 
            name: 'Prof. Lakshmi P. Kolur', 
            desig: 'Assistant Professor', 
            qual: 'M.Tech', 
            spec: 'Natural Language Processing & Speech Processing', 
            email: 'lakshmi.aiml@becbgk.edu',
            photo: 'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/lakshmi-p-kolur.webp'
        },
        { 
            name: 'Prof. Anita G. Kori', 
            desig: 'Assistant Professor', 
            qual: 'M.Tech', 
            spec: 'Machine Learning, Cloud Infrastructure', 
            email: 'anita.aiml@becbgk.edu',
            photo: 'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/anita-g-kori.webp'
        },
        { 
            name: 'Prof. Laxmi M. Muttappanavar', 
            desig: 'Assistant Professor', 
            qual: 'M.Tech', 
            spec: 'Web Technologies, Data Engineering', 
            email: 'laxmi.aiml@becbgk.edu',
            photo: 'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/laxmi-muttappanavar.webp'
        },
        { 
            name: 'Prof. Ashok S. Patil', 
            desig: 'Assistant Professor', 
            qual: 'M.Tech', 
            spec: 'Neural Networks, Cyber Security in AI', 
            email: 'ashok.aiml@becbgk.edu',
            photo: 'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/ashok-s-patil.webp'
        },
        { 
            name: 'Prof. Brahmanand Reddy', 
            desig: 'Assistant Professor', 
            qual: 'M.Tech', 
            spec: 'Big Data Analytics, Embedded AI', 
            email: 'brahmanand.aiml@becbgk.edu',
            photo: 'https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/faculty/brahmanand-reddy.webp'
        }
    ];

    return `
        <div class="space-y-8">
            <!-- Faculty Header Card -->
            <div class="bg-white p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-xl bg-orange-100 text-bec-orange flex items-center justify-center text-2xl font-bold">
                            <i class="fa-solid fa-users-gear"></i>
                        </div>
                        <div>
                            <h2 class="text-2xl font-extrabold text-slate-900">Department Faculty Members</h2>
                            <p class="text-xs text-slate-500 font-medium">Department of Artificial Intelligence & Machine Learning • Basaveshwar Engineering College, Bagalkote</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="px-3.5 py-1.5 bg-orange-100 text-bec-orange font-bold text-xs rounded-xl border border-orange-200">
                            <i class="fa-solid fa-graduation-cap mr-1"></i> 08 Full-Time Faculty Profiles
                        </span>
                        <a href="https://becbgk.irins.org/" target="_blank" class="px-3.5 py-1.5 bg-bec-navy hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5">
                            <i class="fa-solid fa-id-card text-gold-400"></i> IRINS Faculty Portal
                        </a>
                    </div>
                </div>
            </div>

            <!-- Faculty Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                ${facultyList.map(f => {
                    const initials = f.name.replace('Dr. ', '').replace('Prof. ', '').substring(0, 2).toUpperCase();
                    return `
                        <div class="group bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col transform hover:-translate-y-1">
                            <!-- Official Faculty Photo Container -->
                            <div class="relative aspect-4/5 overflow-hidden bg-gradient-to-br from-slate-900 via-bec-navy to-slate-950 flex items-center justify-center">
                                <img src="${f.photo}" 
                                     alt="${f.name}" 
                                     loading="lazy"
                                     onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.style.display='flex';"
                                     class="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out">
                                
                                <!-- Fallback Card (if photo loading or offline) -->
                                <div class="hidden absolute inset-0 bg-gradient-to-br from-bec-orange via-orange-600 to-slate-900 text-white flex flex-col items-center justify-center p-4 text-center">
                                    <div class="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-xl font-black shadow-lg mb-2">
                                        ${initials}
                                    </div>
                                    <div class="text-xs font-bold text-white">${f.name}</div>
                                    <div class="text-[10px] text-white/80">${f.desig}</div>
                                </div>

                                <!-- Overlay Badges -->
                                ${f.isHOD ? `
                                    <div class="absolute top-3 left-3 bg-bec-orange text-white text-[10px] font-extrabold px-2.5 py-1 rounded-lg shadow-md border border-orange-400/40 uppercase tracking-wider flex items-center gap-1">
                                        <i class="fa-solid fa-crown text-[9px]"></i> Head of Dept.
                                    </div>
                                ` : ''}

                                <div class="absolute bottom-3 right-3 bg-bec-navy/90 backdrop-blur-md text-gold-400 text-[10px] font-bold px-2.5 py-0.5 rounded-lg border border-gold-500/30">
                                    ${f.qual.includes('Ph.D.') ? 'Ph.D.' : 'M.Tech'}
                                </div>
                            </div>

                            <!-- Card Info Details -->
                            <div class="p-5 flex-1 flex flex-col justify-between space-y-3 bg-white">
                                <div class="space-y-1">
                                    <h3 class="font-bold text-slate-900 text-sm group-hover:text-bec-orange transition-colors">${f.name}</h3>
                                    <div class="text-xs font-semibold text-bec-orange">${f.desig}</div>
                                    <div class="text-[11px] text-slate-500 font-medium">${f.qual}</div>
                                </div>

                                <div class="text-[11px] text-slate-600 bg-stone-50 p-3 rounded-xl border border-stone-200/80 leading-relaxed">
                                    <strong class="text-slate-900 block mb-0.5">Area of Specialization:</strong>
                                    ${f.spec}
                                </div>

                                <div class="pt-2 border-t border-stone-100 flex items-center justify-between text-[11px]">
                                    <a href="mailto:${f.email}" class="text-slate-500 hover:text-bec-orange transition flex items-center gap-1.5 font-medium">
                                        <i class="fa-solid fa-envelope text-bec-orange"></i> ${f.email}
                                    </a>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;
}

// 3. Syllabus & Academics Tab Content (Complete PO1-PO11 & WK1-WK9)
function renderPublicAcademicsTab() {
    const pos = [
        { id: 'PO1', title: 'Engineering Knowledge', desc: 'Apply knowledge of mathematics, natural science, computing, engineering fundamentals and an engineering specialization as specified in WK1 to WK4 respectively to develop to the solution of complex engineering problems.' },
        { id: 'PO2', title: 'Problem Analysis', desc: 'Identify, formulate, review research literature and analyze complex engineering problems reaching substantiated conclusions with consideration for sustainable development. (WK1 to WK4)' },
        { id: 'PO3', title: 'Design/Development of Solutions', desc: 'Design creative solutions for complex engineering problems and design/develop systems/components/processes to meet identified needs with consideration for the public health and safety, whole-life cost, net zero carbon, culture, society and environment as required. (WK5)' },
        { id: 'PO4', title: 'Conduct Investigations of Complex Problems', desc: 'Conduct investigations of complex engineering problems using research-based knowledge including design of experiments, modelling, analysis & interpretation of data to provide valid conclusions. (WK8)' },
        { id: 'PO5', title: 'Engineering Tool Usage', desc: 'Create, select and apply appropriate techniques, resources and modern engineering & IT tools, including prediction and modelling recognizing their limitations to solve complex engineering problems. (WK2 and WK6)' },
        { id: 'PO6', title: 'The Engineer and the World', desc: 'Analyze and evaluate societal and environmental aspects while solving complex engineering problems for its impact on sustainability with reference to economy, health, safety, legal framework, culture and environment. (WK1, WK5, and WK7)' },
        { id: 'PO7', title: 'Ethics', desc: 'Apply ethical principles and commit to professional ethics, human values, diversity and inclusion; adhere to national & international laws. (WK9)' },
        { id: 'PO8', title: 'Individual and Collaborative Team work', desc: 'Function effectively as an individual, and as a member or leader in diverse/multi-disciplinary teams.' },
        { id: 'PO9', title: 'Communication', desc: 'Communicate effectively and inclusively within the engineering community and society at large, such as being able to comprehend and write effective reports and design documentation, make effective presentations considering cultural, language, and learning differences.' },
        { id: 'PO10', title: 'Project Management and Finance', desc: 'Apply knowledge and understanding of engineering management principles and economic decision-making and apply these to one\'s own work, as a member and leader in a team, and to manage projects and in multidisciplinary environments.' },
        { id: 'PO11', title: 'Life-Long Learning', desc: 'Recognize the need for, and have the preparation and ability for i) independent and life-long learning ii) adaptability to new and emerging technologies and iii) critical thinking in the broadest context of technological change. (WK8)' }
    ];

    const wks = [
        { id: 'WK1', desc: 'A systematic, theory-based understanding of the natural sciences applicable to the discipline and awareness of relevant social sciences.' },
        { id: 'WK2', desc: 'Conceptually-based mathematics, numerical analysis, data analysis, statistics and formal aspects of computer and information science to support detailed analysis and modelling applicable to the discipline.' },
        { id: 'WK3', desc: 'A systematic, theory-based formulation of engineering fundamentals required in the engineering discipline.' },
        { id: 'WK4', desc: 'Engineering specialist knowledge that provides theoretical frameworks and bodies of knowledge for the accepted practice areas in the engineering discipline; much is at the forefront of the discipline.' },
        { id: 'WK5', desc: 'Knowledge, including efficient resource use, environmental impacts, whole-life cost, reuse of resources, net zero carbon, and similar concepts, that supports engineering design and operations in a practice area.' },
        { id: 'WK6', desc: 'Knowledge of engineering practice (technology) in the practice areas in the engineering discipline.' },
        { id: 'WK7', desc: 'Knowledge of the role of engineering in society and identified issues in engineering practice in the discipline, such as the professional responsibility of an engineer to public safety and sustainable development.' },
        { id: 'WK8', desc: 'Engagement with selected knowledge in the current research literature of the discipline, awareness of the power of critical thinking and creative approaches to evaluate emerging issues.' },
        { id: 'WK9', desc: 'Ethics, inclusive behavior and conduct. Knowledge of professional ethics, responsibilities, and norms of engineering practice. Awareness of the need for diversity by reason of ethnicity, gender, age, physical ability etc. with mutual understanding and respect, and of inclusive attitudes.' }
    ];

    return `
        <div class="space-y-8 text-xs">
            <!-- Programs Offered & Scheme -->
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <h2 class="text-xl font-bold text-slate-900">Academics</h2>
                
                <div class="space-y-2">
                    <h3 class="text-sm font-bold text-bec-orange">Programs Offered</h3>
                    <div class="p-3 bg-stone-50 rounded-xl border border-stone-200 font-semibold text-slate-800">
                        B.E. — Artificial Intelligence & Machine Learning
                    </div>
                </div>

                <div class="space-y-2 pt-2">
                    <h3 class="text-sm font-bold text-bec-orange">Programme Structure</h3>
                    <p class="text-slate-700 leading-relaxed bg-stone-50 p-3 rounded-xl border border-stone-200">
                        4-year B.E. programme under VTU — revised 3rd to 8th semester scheme (NEP) approved in the 8th Board of Studies meeting (30.06.2026): 160 credits for students admitted to 1st year from 2025-26, and for lateral-entry students joining 2nd year from 2026-27.
                    </p>
                </div>
            </div>

            <!-- PEOs & PSOs -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-3">
                    <h3 class="font-bold text-sm text-slate-900 uppercase tracking-wider text-bec-orange">Programme Educational Objectives (PEOs)</h3>
                    <ul class="space-y-2 text-slate-700">
                        <li class="p-2.5 bg-stone-50 rounded-lg border"><strong>PEO1:</strong> Graduates will be able to develop high-quality AI and ML solutions for various application domains under realistic constraints applying professional engineering skills.</li>
                        <li class="p-2.5 bg-stone-50 rounded-lg border"><strong>PEO2:</strong> Demonstrate the importance of life-long learning through advanced degrees, professional development, specialized certifications and other professional activities related globally to engineering and society.</li>
                        <li class="p-2.5 bg-stone-50 rounded-lg border"><strong>PEO3:</strong> Engage in sustainable research and innovation through team work, ethical behavior, proactive involvement, and effective communication.</li>
                    </ul>
                </div>

                <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-3">
                    <h3 class="font-bold text-sm text-slate-900 uppercase tracking-wider text-bec-orange">Programme Specific Outcomes (PSOs)</h3>
                    <ul class="space-y-2 text-slate-700">
                        <li class="p-2.5 bg-stone-50 rounded-lg border"><strong>PSO1:</strong> Apply the fundamentals of mathematics, science and engineering knowledge to understand, analyze and develop AI-based complex systems.</li>
                        <li class="p-2.5 bg-stone-50 rounded-lg border"><strong>PSO2:</strong> Exhibit proficiency in artificial intelligence and machine learning for providing solutions to real world problems across the society.</li>
                        <li class="p-2.5 bg-stone-50 rounded-lg border"><strong>PSO3:</strong> Demonstrate the ability to lead and work for creating an innovative career path & engage in lifelong learning with moral values.</li>
                    </ul>
                </div>
            </div>

            <!-- POs Section -->
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <h3 class="font-bold text-sm text-slate-900 uppercase tracking-wider text-bec-orange">Programme Outcomes (POs)</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    ${pos.map(p => `
                        <div class="p-3 bg-stone-50 rounded-xl border border-stone-200/80 space-y-1">
                            <span class="font-bold text-bec-orange">${p.id}: ${p.title}</span>
                            <p class="text-slate-700 leading-relaxed text-[11px]">${p.desc}</p>
                        </div>
                    `).join('')}
                </div>
            </div>

            <!-- WK Section -->
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <h3 class="font-bold text-sm text-slate-900 uppercase tracking-wider text-bec-orange">Knowledge and Attitude Profile (WK)</h3>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                    ${wks.map(w => `
                        <div class="p-3 bg-stone-50 rounded-xl border border-stone-200/80 space-y-1">
                            <span class="font-bold text-slate-900">${w.id}</span>
                            <p class="text-slate-700 leading-relaxed text-[11px]">${w.desc}</p>
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <h3 class="text-lg font-extrabold text-slate-900 font-heading">Cohort analytics</h3>
                <p class="text-xs text-slate-600">Cohort counts and performance bands are available in the live Department Digital Twin. Individual eligibility, CGPA, backlog, and USN records are restricted to authorized users.</p>
                <button onclick="state.publicSubTab = 'digital_twin'; renderApp();" class="bg-bec-navy hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-xs font-bold">
                    <i class="fa-solid fa-chart-line mr-1"></i> Open live cohort analytics
                </button>
            </div>
        </div>
    `;
}

// 4. Infrastructure Tab Content
function renderPublicInfrastructureTab() {
    return `
        <div class="space-y-6 text-xs">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-2">
                <h2 class="text-2xl font-bold text-slate-900">Infrastructure</h2>
                <p class="text-slate-600">Modern computing laboratories, research facilities, and smart classrooms.</p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div class="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs space-y-2">
                    <i class="fa-solid fa-desktop text-2xl text-bec-orange"></i>
                    <h3 class="font-bold text-sm text-slate-900">AI & Machine Learning High-Compute Lab</h3>
                    <p class="text-slate-600">High-performance workstations configured with NVIDIA GPUs, PyTorch, TensorFlow, and CUDA development suites for deep learning research.</p>
                </div>
                <div class="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs space-y-2">
                    <i class="fa-solid fa-network-wired text-2xl text-bec-orange"></i>
                    <h3 class="font-bold text-sm text-slate-900">Data Analytics & Video Processing Lab</h3>
                    <p class="text-slate-600">Dedicated space for computer vision, IoT video analytics, and big data processing algorithms.</p>
                </div>
                <div class="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs space-y-2">
                    <i class="fa-solid fa-chalkboard-user text-2xl text-bec-orange"></i>
                    <h3 class="font-bold text-sm text-slate-900">Digital Seminar Hall & Smart Rooms</h3>
                    <p class="text-slate-600">Acoustically treated digital seminar hall with WebRTC streaming tools for hosting guest lectures and workshops.</p>
                </div>
            </div>
        </div>
    `;
}

// 5. Aggregate public placement view; individual student outcomes are private.
function renderPublicPlacementsTab() {
    const metrics = state.publicTwin ? state.publicTwin.metrics : {};
    const placementSummary = state.publicTwin ? state.publicTwin.placement_summary : null;
    const confirmedAverage = placementSummary && placementSummary.average_package_lpa != null
        ? placementSummary.average_package_lpa
        : metrics.average_package_lpa;
    const batchAnalytics = placementSummary ? placementSummary.batch_analytics || [] : [];
    const batchTableRows = batchAnalytics.map(batch => `
        <tr>
            <td class="p-3 font-bold text-slate-900">${batch.batch} Batch</td>
            <td class="p-3">${batch.total_records}</td>
            <td class="p-3">${batch.confirmed_package_records}</td>
            <td class="p-3 font-bold text-emerald-700">${batch.average_package_lpa == null ? '—' : `₹${batch.average_package_lpa} LPA`}</td>
            <td class="p-3 font-bold text-bec-orange">${batch.highest_package_lpa == null ? '—' : `₹${batch.highest_package_lpa} LPA`}</td>
        </tr>
    `).join('');
    const deptData = [
        {
            dept: 'AIML',
            eligible: metrics.final_year_students || 0,
            placed: metrics.placed_final_year_students || 0,
            offers: metrics.verified_placements || 0,
            highlight: true
        }
    ];

    const exploreCards = [
        { title: 'Placement Policy', desc: 'Slot-wise recruitment process, CTC bands and general rules.', link: 'policy' },
        { title: 'Why Recruit Us', desc: 'What makes BEC students industry-ready hires.', link: 'why-recruit' },
        { title: 'Facilities', desc: 'Seminar halls, computer centres and interview rooms for drives.', link: 'facilities' },
        { title: 'Placement preparation', desc: 'Placement preparation resources and eligibility guidance for students.', link: 'preparation' },
        { title: 'Placement Brochure', desc: 'Download the complete recruiter brochure.', link: 'brochure' },
        { title: 'Contact the Cell', desc: 'Register your interest and reach the placement officers.', link: 'contact' }
    ];

    return `
        \u003cdiv class=\"space-y-8 text-xs\"\u003e
            \u003c!-- Header Title --\u003e
            \u003cdiv class=\"bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4\"\u003e
                \u003cdiv\u003e
                    \u003ch2 class=\"text-2xl font-bold text-slate-900\"\u003ePlacement Intelligence\u003c/h2\u003e
                    \u003cp class=\"text-slate-600 mt-1\"\u003eAggregate placement metrics and reported outcomes from the AIML placement list.\u003c/p\u003e
                \u003c/div\u003e
                \u003cdiv class=\"flex gap-2\"\u003e
                    \u003cspan class=\"px-3 py-1 bg-orange-100 text-bec-orange font-extrabold text-xs rounded-full\"\u003eTop listed package: ${placementSummary && placementSummary.highest_package_lpa != null ? `₹${placementSummary.highest_package_lpa} LPA` : (metrics.highest_package_lpa == null ? 'Not recorded' : `₹${metrics.highest_package_lpa} LPA`)}\u003c/span\u003e
                    \u003cspan class=\"px-3 py-1 bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-full\"\u003eFinal-year rate: ${metrics.placement_pct == null ? 'Not recorded' : `${metrics.placement_pct}%`}\u003c/span\u003e
                \u003c/div\u003e
            \u003c/div\u003e

            \u003c!-- Top Overall Stat Cards --\u003e
            \u003cdiv class=\"grid grid-cols-2 sm:grid-cols-4 gap-4 text-center\"\u003e
                \u003cdiv class=\"bg-white p-4 rounded-xl border border-stone-200 shadow-2xs\"\u003e
                    \u003cdiv class=\"text-[10px] font-bold text-slate-500 uppercase\"\u003eFinal-year students\u003c/div\u003e
                    \u003cdiv class=\"text-2xl font-black text-slate-900 mt-1\"\u003e${metrics.final_year_students == null ? '—' : metrics.final_year_students}\u003c/div\u003e
                \u003c/div\u003e
                \u003cdiv class=\"bg-white p-4 rounded-xl border border-stone-200 shadow-2xs\"\u003e
                    \u003cdiv class=\"text-[10px] font-bold text-slate-500 uppercase\"\u003eFinal-year students placed\u003c/div\u003e
                    \u003cdiv class=\"text-2xl font-black text-emerald-600 mt-1\"\u003e${metrics.placed_final_year_students == null ? '—' : metrics.placed_final_year_students}\u003c/div\u003e
                \u003c/div\u003e
                \u003cdiv class=\"bg-white p-4 rounded-xl border border-stone-200 shadow-2xs\"\u003e
                    \u003cdiv class=\"text-[10px] font-bold text-slate-500 uppercase\"\u003eVerified placement records\u003c/div\u003e
                    \u003cdiv class=\"text-2xl font-black text-bec-orange mt-1\"\u003e${metrics.verified_placements == null ? '—' : metrics.verified_placements}\u003c/div\u003e
                \u003c/div\u003e
                \u003cdiv class=\"bg-white p-4 rounded-xl border border-stone-200 shadow-2xs\"\u003e
                    \u003cdiv class=\"text-[10px] font-bold text-slate-500 uppercase\"\u003eAverage package\u003c/div\u003e
                    \u003cdiv class=\"text-2xl font-black text-slate-900 mt-1\"\u003e${confirmedAverage == null ? '—' : `₹${confirmedAverage} LPA`}\u003c/div\u003e
                \u003c/div\u003e
            \u003c/div\u003e

            \u003cdiv class=\"bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4\"\u003e
                \u003cdiv class=\"flex flex-col md:flex-row md:items-end justify-between gap-3 border-b pb-3\"\u003e
                    \u003cdiv\u003e
                        \u003ch3 class=\"text-base font-bold text-slate-900\"\u003eAIML placement trends by batch\u003c/h3\u003e
                        \u003cp class=\"text-[11px] text-slate-600 mt-1\"\u003eAggregate batch summaries from the supplied placement list; the records are not independently verified.\u003c/p\u003e
                    \u003c/div\u003e
                    \u003cdiv class=\"text-right\"\u003e
                        \u003cdiv class=\"text-[10px] font-bold text-slate-500 uppercase\"\u003eAverage listed package\u003c/div\u003e
                        \u003cdiv class=\"text-2xl font-black text-emerald-700\"\u003e${confirmedAverage == null ? '—' : `₹${confirmedAverage} LPA`}\u003c/div\u003e
                    \u003c/div\u003e
                \u003c/div\u003e
                <p class="text-[10px] text-slate-500">${placementSummary ? placementSummary.calculation_basis : 'Monthly stipends and package-not-listed offers are excluded.'} Individual names and offer details are restricted to authorized staff.</p>
                \u003cdiv class=\"overflow-x-auto\"\u003e
                    \u003ctable class=\"w-full text-left text-[11px]\"\u003e
                        \u003cthead class=\"bg-stone-50 border-b text-slate-800\"\u003e
                            \u003ctr\u003e\u003cth class=\"p-3\"\u003eBatch\u003c/th\u003e\u003cth class=\"p-3\"\u003eRecords\u003c/th\u003e\u003cth class=\"p-3\"\u003eRecords with listed LPA\u003c/th\u003e\u003cth class=\"p-3\"\u003eAverage package\u003c/th\u003e\u003cth class=\"p-3\"\u003eHighest package\u003c/th\u003e\u003c/tr\u003e
                        \u003c/thead\u003e
                        \u003ctbody class=\"divide-y text-slate-700\"\u003e${batchTableRows}\u003c/tbody\u003e
                    \u003c/table\u003e
                \u003c/div\u003e
                \u003cp class=\"text-[10px] text-slate-500\"\u003eCandidate names and individual offers are restricted to authorized HOD and Faculty accounts.\u003c/p\u003e
            \u003c/div\u003e

            \u003c!-- 2026 Batch — Department Breakdown Card --\u003e
            \u003cdiv class=\"bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4\"\u003e
                \u003cdiv class=\"flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3\"\u003e
                    \u003ch3 class=\"text-base font-bold text-slate-900\"\u003eCurrent AIML cohort placement summary\u003c/h3\u003e
                    \u003cdiv class=\"flex items-center gap-4 text-[11px] font-semibold\"\u003e
                        \u003cspan class=\"flex items-center gap-1.5\"\u003e\u003cspan class=\"w-3 h-3 rounded bg-slate-300\"\u003e\u003c/span\u003e Eligible Students\u003c/span\u003e
                        \u003cspan class=\"flex items-center gap-1.5\"\u003e\u003cspan class=\"w-3 h-3 rounded bg-emerald-500\"\u003e\u003c/span\u003e Students Placed\u003c/span\u003e
                        \u003cspan class=\"flex items-center gap-1.5\"\u003e\u003cspan class=\"w-3 h-3 rounded bg-bec-orange\"\u003e\u003c/span\u003e Verified placement records\u003c/span\u003e
                    \u003c/div\u003e
                \u003c/div\u003e
                \u003cp class=\"text-slate-600 text-[11px]\"\u003eOnly aggregate metrics from approved placement records are shown. Individual student identities are available only to authorized users.\u003c/p\u003e

                \u003c!-- Department Table \u0026 Bar Highlights --\u003e
                \u003cdiv class=\"overflow-x-auto\"\u003e
                    \u003ctable class=\"w-full text-left\"\u003e
                        \u003cthead class=\"bg-stone-50 font-bold border-b text-slate-800\"\u003e
                            \u003ctr\u003e
                                \u003cth class=\"p-3\"\u003eDepartment\u003c/th\u003e
                                \u003cth class=\"p-3\"\u003eEligible Students\u003c/th\u003e
                                \u003cth class=\"p-3\"\u003eStudents Placed\u003c/th\u003e
                                \u003cth class=\"p-3\"\u003ePlacement Offers\u003c/th\u003e
                                \u003cth class=\"p-3\"\u003ePlacement %\u003c/th\u003e
                            \u003c/tr\u003e
                        \u003c/thead\u003e
                        \u003ctbody class=\"divide-y text-slate-700\"\u003e
                            ${deptData.map(d => `
                                \u003ctr class=\"${d.highlight ? 'bg-orange-50 font-bold border-l-4 border-bec-orange' : ''}\"\u003e
                                    \u003ctd class=\"p-3 font-bold ${d.highlight ? 'text-bec-orange text-sm' : ''}\"\u003e${d.dept} ${d.highlight ? '(Artificial Intelligence \u0026 ML)' : ''}\u003c/td\u003e
                                    \u003ctd class=\"p-3 font-mono\"\u003e${d.eligible}\u003c/td\u003e
                                    \u003ctd class=\"p-3 font-mono text-emerald-700 font-bold\"\u003e${d.placed}\u003c/td\u003e
                                    \u003ctd class=\"p-3 font-mono text-bec-orange font-bold\"\u003e${d.offers}\u003c/td\u003e
                                    \u003ctd class=\"p-3 font-bold\"\u003e${round((d.placed/d.eligible)*100, 1)}%\u003c/td\u003e
                                \u003c/tr\u003e
                            `).join('')}
                        \u003c/tbody\u003e
                    \u003c/table\u003e
                \u003c/div\u003e
            \u003c/div\u003e

            \u003cdiv class=\"bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-3\"\u003e
                \u003ch3 class=\"text-sm font-bold text-slate-900 uppercase tracking-wider text-bec-orange\"\u003ePlacement outcome distribution\u003c/h3\u003e
                \u003cp class=\"text-xs text-slate-600\"\u003ePackage bands and placement counts are available in the department Digital Twin analytics. Individual names, USNs, companies, and offers are restricted to authenticated department roles.\u003c/p\u003e
                \u003cbutton onclick=\"state.publicSubTab = 'digital_twin'; renderApp();\" class=\"bg-bec-navy hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-xs font-bold\"\u003e
                    \u003ci class=\"fa-solid fa-chart-column mr-1\"\u003e\u003c/i\u003e View aggregate placement chart
                \u003c/button\u003e
            \u003c/div\u003e

            \u003c!-- About Training \u0026 Placement Cell \u0026 Accreditation \u0026 Rankings --\u003e
            \u003cdiv class=\"grid grid-cols-1 md:grid-cols-3 gap-6\"\u003e
                \u003c!-- About Cell --\u003e
                \u003cdiv class=\"md:col-span-2 bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-3\"\u003e
                    \u003ch3 class=\"text-base font-bold text-slate-900\"\u003eAbout the Training \u0026 Placement Cell\u003c/h3\u003e
                    \u003cp class=\"text-slate-700 leading-relaxed text-justify\"\u003e
                        Basaveshwar Engineering College, Bagalkote is a premier technical institution of north Karnataka, catering to the needs of technical education since its inception in 1963.
                    \u003c/p\u003e
                    \u003cp class=\"text-slate-700 leading-relaxed text-justify\"\u003e
                        At present, it offers degree programs in eleven disciplines and eight post graduate programs including MBA. Eight departments of the college have been recognized as Research Centers by VTU.
                    \u003c/p\u003e
                    \u003cp class=\"text-slate-700 leading-relaxed text-justify\"\u003e
                        The college was granted autonomous status by VTU and UGC in the year 2007. Since then, the college has introduced academic reforms by restructuring the curriculum keeping in view the technological developments and needs of the industry.
                    \u003c/p\u003e
                    \u003cp class=\"text-slate-700 leading-relaxed text-justify\"\u003e
                        College campus is located on a beautifully elevated stretch of land over 91 acres on the outskirts of the city, and is adjoining to New Bagalkote town.
                    \u003c/p\u003e
                \u003c/div\u003e

                \u003c!-- Accreditation \u0026 Rankings Card --\u003e
                \u003cdiv class=\"bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4\"\u003e
                    \u003ch3 class=\"text-base font-bold text-slate-900\"\u003eAccreditation \u0026 Rankings\u003c/h3\u003e
                    \u003cdiv class=\"space-y-3 text-xs\"\u003e
                        \u003cdiv class=\"p-3 bg-stone-50 rounded-xl border border-stone-200\"\u003e
                            \u003cdiv class=\"font-bold text-bec-orange\"\u003eNIRF\u003c/div\u003e
                            \u003cdiv class=\"text-slate-800 font-semibold text-sm\"\u003e150–250 band\u003c/div\u003e
                            \u003cdiv class=\"text-[10px] text-slate-500\"\u003eRank band (data up to 2023 only)\u003c/div\u003e
                        \u003c/div\u003e
                        \u003cdiv class=\"p-3 bg-stone-50 rounded-xl border border-stone-200\"\u003e
                            \u003cdiv class=\"font-bold text-bec-orange\"\u003eNBA\u003c/div\u003e
                            \u003cdiv class=\"text-slate-800 font-semibold text-sm\"\u003e100% UG \u0026 50% PG\u003c/div\u003e
                            \u003cdiv class=\"text-[10px] text-slate-500\"\u003ePrograms accredited\u003c/div\u003e
                        \u003c/div\u003e
                        \u003cdiv class=\"p-3 bg-stone-50 rounded-xl border border-stone-200\"\u003e
                            \u003cdiv class=\"font-bold text-bec-orange\"\u003eNAAC\u003c/div\u003e
                            \u003cdiv class=\"text-slate-800 font-semibold text-sm\"\u003e'A' Grade\u003c/div\u003e
                            \u003cdiv class=\"text-[10px] text-slate-500\"\u003e3.34 on a 4-point scale\u003c/div\u003e
                        \u003c/div\u003e
                        \u003cdiv class=\"p-3 bg-stone-50 rounded-xl border border-stone-200\"\u003e
                            \u003cdiv class=\"font-bold text-bec-orange\"\u003eAICTE–CII\u003c/div\u003e
                            \u003cdiv class=\"text-slate-800 font-semibold text-sm\"\u003eGold Category\u003c/div\u003e
                            \u003cdiv class=\"text-[10px] text-slate-500\"\u003eIndustry-linked survey category\u003c/div\u003e
                        \u003c/div\u003e
                    \u003c/div\u003e
                \u003c/div\u003e
            \u003c/div\u003e

            \u003c!-- Placement Explore Grid Cards --\u003e
            \u003cdiv class=\"space-y-3\"\u003e
                \u003ch3 class=\"text-base font-bold text-slate-900\"\u003eExplore Placement Cell Resources\u003c/h3\u003e
                \u003cdiv class=\"grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4\"\u003e
                    ${exploreCards.map(c => `
                        \u003cdiv class=\"p-4 bg-white rounded-xl border border-stone-200 shadow-2xs space-y-2 hover:border-bec-orange transition\"\u003e
                            \u003ch4 class=\"font-bold text-slate-900 text-sm\"\u003e${c.title}\u003c/h4\u003e
                            \u003cp class=\"text-slate-600 text-[11px] leading-relaxed\"\u003e${c.desc}\u003c/p\u003e
                            \u003cspan class=\"inline-block text-bec-orange font-bold text-[11px] pt-1\"\u003eView Details \u003ci class=\"fa-solid fa-arrow-right text-[10px] ml-1\"\u003e\u003c/i\u003e\u003c/span\u003e
                        \u003c/div\u003e
                    `).join('')}
                \u003c/div\u003e
            \u003c/div\u003e
        \u003c/div\u003e
    `;
}


// 6. Research & Grants Tab Content
function renderPublicResearchTab() {
    return `
        <div class="space-y-6 text-xs">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-2">
                <h2 class="text-2xl font-bold text-slate-900">Research Grants & Publications</h2>
                <p class="text-slate-600">Active research projects funded by industry CSR and international conference proceedings.</p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-3">
                    <div class="text-xs font-bold text-bec-orange uppercase">₹20 Lakh CSR Research Grant</div>
                    <h3 class="font-bold text-sm text-slate-900">Development of Heterogeneous Cluster-Based Parallel and Accelerated Algorithms for Video Analytics in IoT Framework</h3>
                    <p class="text-slate-600">Sponsored by City Union Bank Ltd. Principal Investigator: Dr. Vishwanath C. Kagawade.</p>
                </div>
                <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-3">
                    <div class="text-xs font-bold text-bec-orange uppercase">Springer ICDTE-2025 Paper</div>
                    <h3 class="font-bold text-sm text-slate-900">XAI-Driven Glaucoma Detection on Android Devices Using Retinal Fundus Photography</h3>
                    <p class="text-slate-600">A department student research team presented this work at RVITM Bengaluru; the proceedings were published by Springer.</p>
                </div>
            </div>
        </div>
    `;
}

// 7. Board of Studies (BoS) Tab Content
function renderPublicGovernanceTab() {
    return `
        <div class="bg-white p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4 text-xs">
            <h2 class="text-2xl font-bold text-slate-900">Board of Studies (BoS) Governance</h2>
            <p class="text-slate-700 leading-relaxed">
                The Board of Studies (BoS) for the Department of Artificial Intelligence & Machine Learning meets regularly to update and align the autonomous curriculum with VTU guidelines and industry demands. The 8th BoS meeting approved the NEP 160-credit scheme for 3rd to 8th semesters on 30.06.2026.
            </p>
            <div class="p-4 bg-stone-50 rounded-xl border border-stone-200 text-xs">
                <strong>Chairperson BoS:</strong> Dr. Bharati M. Reshmi (Associate Professor & Head)
            </div>
        </div>
    `;
}

// 8. Dept. Association Tab Content
function renderPublicAssociationTab() {
    return `
        <div class="space-y-6 text-xs">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
                <h2 class="text-2xl font-bold text-slate-900">AIML Student Association</h2>
                <p class="text-slate-600 mt-1">Organizing national workshops, hackathons, and technical symposiums.</p>
            </div>
        </div>
    `;
}

// 9. Official Photo Gallery Tab Content (All Official Photos from becbgk.edu)
function getOfficialGalleryImages() {
    const images = [];

    // 1. Facilities & High-Performance Computing Labs (cine1278 - cine1328)
    const cineIds = ['cine1278', 'cine1280', 'cine1285', 'cine1290', 'cine1295', 'cine1300', 'cine1310', 'cine1320', 'cine1328'];
    cineIds.forEach((id, index) => {
        images.push({
            id: `infra-${index}`,
            category: 'infrastructure',
            categoryLabel: 'Labs & Infrastructure',
            url: `https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/${id}.webp`,
            title: `AIML Department High-Performance Computing Lab ${index + 1}`,
            subtitle: `Basaveshwar Engineering College • Lab Facility (${id.toUpperCase()})`
        });
    });

    // 2. Expert Talks & Guest Lectures (expert-talk-01 to 04)
    for (let i = 1; i <= 4; i++) {
        const num = i < 10 ? `0${i}` : `${i}`;
        images.push({
            id: `expert-${i}`,
            category: 'expert_talks',
            categoryLabel: 'Expert Talks',
            url: `https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/industry/expert-talk-${num}.webp`,
            title: `Industry Expert Talk & Technical Webinar Session ${i}`,
            subtitle: `Department of AIML • Guest Lecture Series`
        });
    }

    // 3. Industrial Visits (visit-01 to 04)
    for (let i = 1; i <= 4; i++) {
        const num = i < 10 ? `0${i}` : `${i}`;
        images.push({
            id: `visit-${i}`,
            category: 'industrial_visits',
            categoryLabel: 'Industrial Visits',
            url: `https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/industry/visit-${num}.webp`,
            title: `AIML Student & Faculty Industrial Exposure Visit ${i}`,
            subtitle: `Department of AIML • Industry Immersion Programme`
        });
    }

    // 4. Department Activities, Workshops & Hackathons (g001 to g068)
    for (let i = 1; i <= 68; i++) {
        const num = i < 10 ? `00${i}` : (i < 100 ? `0${i}` : `${i}`);
        images.push({
            id: `event-${i}`,
            category: 'events',
            categoryLabel: 'Events & Activities',
            url: `https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/departments/aiml/gallery/g${num}.webp`,
            title: `Department Technical Event & Workshop Photo ${i}`,
            subtitle: `AIML Department Official Photo Archive (G${num})`
        });
    }

    return images;
}

function openGalleryLightbox(index) {
    state.activeLightboxIndex = index;
    renderApp();
}

function closeGalleryLightbox() {
    state.activeLightboxIndex = null;
    renderApp();
}

function navigateGalleryLightbox(direction, total) {
    if (state.activeLightboxIndex === null || state.activeLightboxIndex === undefined) return;
    let nextIndex = state.activeLightboxIndex + direction;
    if (nextIndex < 0) nextIndex = total - 1;
    if (nextIndex >= total) nextIndex = 0;
    state.activeLightboxIndex = nextIndex;
    renderApp();
}

function renderPublicGalleryTab() {
    const allImages = getOfficialGalleryImages();
    const filter = state.galleryFilter || 'all';

    const filteredImages = filter === 'all' 
        ? allImages 
        : allImages.filter(img => img.category === filter);

    const counts = {
        all: allImages.length,
        infrastructure: allImages.filter(i => i.category === 'infrastructure').length,
        expert_talks: allImages.filter(i => i.category === 'expert_talks').length,
        industrial_visits: allImages.filter(i => i.category === 'industrial_visits').length,
        events: allImages.filter(i => i.category === 'events').length
    };

    return `
        <div class="space-y-8">
            <!-- Header Banner -->
            <div class="bg-white p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-xl bg-orange-100 text-bec-orange flex items-center justify-center text-2xl font-bold">
                            <i class="fa-solid fa-images"></i>
                        </div>
                        <div>
                            <h2 class="text-2xl font-extrabold text-slate-900">Official Photo Gallery</h2>
                            <p class="text-xs text-slate-500 font-medium">Department of Artificial Intelligence & Machine Learning • BEC Bagalkote</p>
                        </div>
                    </div>
                    <div class="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border border-orange-200 text-bec-orange text-xs font-bold rounded-xl">
                        <i class="fa-solid fa-camera"></i> ${allImages.length} Official Photos Archive
                    </div>
                </div>

                <!-- Category Filters -->
                <div class="flex flex-wrap items-center gap-2 pt-4 border-t border-stone-100">
                    <button onclick="state.galleryFilter = 'all'; renderApp();" 
                            class="px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${filter === 'all' ? 'bg-bec-orange text-white shadow-sm' : 'bg-stone-100 text-slate-700 hover:bg-stone-200'}">
                        <i class="fa-solid fa-grid-2"></i> All Photos
                        <span class="px-2 py-0.5 rounded-full text-[10px] ${filter === 'all' ? 'bg-white/20 text-white' : 'bg-stone-200 text-slate-700'}">${counts.all}</span>
                    </button>
                    <button onclick="state.galleryFilter = 'infrastructure'; renderApp();" 
                            class="px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${filter === 'infrastructure' ? 'bg-bec-orange text-white shadow-sm' : 'bg-stone-100 text-slate-700 hover:bg-stone-200'}">
                        <i class="fa-solid fa-building-columns"></i> Labs & Infrastructure
                        <span class="px-2 py-0.5 rounded-full text-[10px] ${filter === 'infrastructure' ? 'bg-white/20 text-white' : 'bg-stone-200 text-slate-700'}">${counts.infrastructure}</span>
                    </button>
                    <button onclick="state.galleryFilter = 'expert_talks'; renderApp();" 
                            class="px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${filter === 'expert_talks' ? 'bg-bec-orange text-white shadow-sm' : 'bg-stone-100 text-slate-700 hover:bg-stone-200'}">
                        <i class="fa-solid fa-chalkboard-user"></i> Expert Talks
                        <span class="px-2 py-0.5 rounded-full text-[10px] ${filter === 'expert_talks' ? 'bg-white/20 text-white' : 'bg-stone-200 text-slate-700'}">${counts.expert_talks}</span>
                    </button>
                    <button onclick="state.galleryFilter = 'industrial_visits'; renderApp();" 
                            class="px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${filter === 'industrial_visits' ? 'bg-bec-orange text-white shadow-sm' : 'bg-stone-100 text-slate-700 hover:bg-stone-200'}">
                        <i class="fa-solid fa-industry"></i> Industrial Visits
                        <span class="px-2 py-0.5 rounded-full text-[10px] ${filter === 'industrial_visits' ? 'bg-white/20 text-white' : 'bg-stone-200 text-slate-700'}">${counts.industrial_visits}</span>
                    </button>
                    <button onclick="state.galleryFilter = 'events'; renderApp();" 
                            class="px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${filter === 'events' ? 'bg-bec-orange text-white shadow-sm' : 'bg-stone-100 text-slate-700 hover:bg-stone-200'}">
                        <i class="fa-solid fa-trophy"></i> Events & Activities
                        <span class="px-2 py-0.5 rounded-full text-[10px] ${filter === 'events' ? 'bg-white/20 text-white' : 'bg-stone-200 text-slate-700'}">${counts.events}</span>
                    </button>
                </div>
            </div>

            <!-- Photos Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                ${filteredImages.map((img, idx) => `
                    <div onclick="openGalleryLightbox(${idx})" 
                         class="group bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col transform hover:-translate-y-1">
                        <div class="relative aspect-4/3 overflow-hidden bg-slate-900">
                            <img src="${img.url}" 
                                 alt="${img.title}" 
                                 loading="lazy"
                                 onerror="this.onerror=null; this.src='https://placehold.co/600x400/ea580c/white?text=BEC+AIML+Gallery+Photo';"
                                 class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out">
                            <div class="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent opacity-60 group-hover:opacity-90 transition-opacity"></div>
                            
                            <!-- Category Badge -->
                            <div class="absolute top-3 left-3 bg-bec-navy/90 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-lg border border-white/20">
                                ${img.categoryLabel}
                            </div>

                            <!-- Expand Icon -->
                            <div class="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                <div class="w-12 h-12 rounded-full bg-bec-orange text-white flex items-center justify-center text-lg shadow-lg transform scale-75 group-hover:scale-100 transition-transform">
                                    <i class="fa-solid fa-expand"></i>
                                </div>
                            </div>
                        </div>

                        <div class="p-4 flex-1 flex flex-col justify-between bg-white border-t border-stone-100">
                            <div>
                                <h3 class="font-bold text-slate-900 text-xs line-clamp-1 group-hover:text-bec-orange transition-colors">${img.title}</h3>
                                <p class="text-[11px] text-slate-500 mt-1">${img.subtitle}</p>
                            </div>
                            <div class="mt-3 flex items-center justify-between text-[10px] text-slate-400 font-semibold border-t border-stone-100 pt-2.5">
                                <span><i class="fa-solid fa-eye text-bec-orange mr-1"></i> View full image</span>
                                <span class="text-slate-500">BEC AIML</span>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>

            <!-- Lightbox Modal -->
            ${renderGalleryLightboxModal(filteredImages)}
        </div>
    `;
}

function renderGalleryLightboxModal(filteredImages) {
    if (state.activeLightboxIndex === null || state.activeLightboxIndex === undefined) return '';
    const img = filteredImages[state.activeLightboxIndex];
    if (!img) return '';

    return `
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 backdrop-blur-md p-4 sm:p-8 animate-fadeIn">
            <!-- Close Button -->
            <button onclick="closeGalleryLightbox()" class="absolute top-5 right-5 text-slate-300 hover:text-white bg-white/10 hover:bg-white/20 w-10 h-10 rounded-full flex items-center justify-center text-xl transition z-50">
                <i class="fa-solid fa-xmark"></i>
            </button>

            <!-- Previous Button -->
            <button onclick="navigateGalleryLightbox(-1, ${filteredImages.length})" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-200 hover:text-white bg-white/10 hover:bg-white/20 w-12 h-12 rounded-full flex items-center justify-center text-xl transition z-50">
                <i class="fa-solid fa-chevron-left"></i>
            </button>

            <!-- Next Button -->
            <button onclick="navigateGalleryLightbox(1, ${filteredImages.length})" class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-200 hover:text-white bg-white/10 hover:bg-white/20 w-12 h-12 rounded-full flex items-center justify-center text-xl transition z-50">
                <i class="fa-solid fa-chevron-right"></i>
            </button>

            <!-- Main Image & Caption Container -->
            <div class="max-w-5xl w-full max-h-[90vh] flex flex-col items-center justify-center space-y-4 text-center">
                <div class="relative max-h-[75vh] overflow-hidden rounded-2xl border border-white/20 shadow-2xl bg-black flex items-center justify-center">
                    <img src="${img.url}" 
                         alt="${img.title}" 
                         class="max-h-[75vh] max-w-full object-contain">
                </div>

                <div class="text-white space-y-1 max-w-2xl px-4">
                    <div class="inline-block px-3 py-1 bg-bec-orange text-white text-[10px] font-bold rounded-full uppercase tracking-wider mb-1">
                        ${img.categoryLabel} (${state.activeLightboxIndex + 1} / ${filteredImages.length})
                    </div>
                    <h3 class="text-base sm:text-lg font-bold">${img.title}</h3>
                    <p class="text-xs text-slate-300">${img.subtitle}</p>
                </div>
            </div>
        </div>
    `;
}

// Helper Math Function
function round(val, decimals) {
    return Number(Math.round(val + 'e' + decimals) + 'e-' + decimals);
}

// Official Footer (Contains complete Quick Links, Resources, Documents, Contact & Portals)
function renderOfficialFooter() {
    return `
        <footer class="bg-bec-navy text-slate-300 py-12 border-t border-slate-800 mt-auto">
            <div class="container mx-auto px-4 max-w-6xl grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-8 text-xs">
                <div>
                    <h4 class="font-bold text-sm text-white mb-3">Basaveshwar Engineering College</h4>
                    <p class="text-slate-400 leading-relaxed">
                        A premier technical institution established in 1963, dedicated to excellence in education, research, and innovation. Accredited by NBA and NAAC.
                    </p>
                </div>
                <div>
                    <h4 class="font-bold text-sm text-white mb-3">Quick Links</h4>
                    <ul class="space-y-2 text-slate-400">
                        <li><a href="#" onclick="state.activeTab = 'public_website'; state.publicSubTab = 'overview'; renderApp();" class="hover:text-gold-400">About Us</a></li>
                        <li><a href="#" onclick="state.activeTab = 'public_website'; state.publicSubTab = 'academics'; renderApp();" class="hover:text-gold-400">Programmes</a></li>
                        <li><a href="#" onclick="state.activeTab = 'public_website'; state.publicSubTab = 'governance'; renderApp();" class="hover:text-gold-400">Administration</a></li>
                        <li><a href="#" onclick="state.activeTab = 'public_website'; state.publicSubTab = 'placements'; renderApp();" class="hover:text-gold-400">Accreditation & Quality</a></li>
                        <li><a href="#" onclick="state.activeTab = 'public_website'; state.publicSubTab = 'overview'; renderApp();" class="hover:text-gold-400">Student Life</a></li>
                        <li><a href="#" onclick="state.activeTab = 'public_website'; state.publicSubTab = 'overview'; renderApp();" class="hover:text-gold-400">Alumni</a></li>
                    </ul>
                </div>
                <div>
                    <h4 class="font-bold text-sm text-white mb-3">Resources</h4>
                    <ul class="space-y-2 text-slate-400">
                        <li><a href="#" onclick="state.activeTab = 'public_website'; state.publicSubTab = 'overview'; renderApp();" class="hover:text-gold-400">Departments</a></li>
                        <li><a href="#" class="hover:text-gold-400">Library</a></li>
                        <li><a href="#" class="hover:text-gold-400">Scholarships</a></li>
                        <li><a href="#" class="hover:text-gold-400">Examinations</a></li>
                        <li><a href="#" class="hover:text-gold-400">Contact Us</a></li>
                        <li><a href="#" class="hover:text-gold-400">RTI</a></li>
                        <li><a href="#" class="hover:text-gold-400">NIRF</a></li>
                    </ul>
                </div>
                <div>
                    <h4 class="font-bold text-sm text-white mb-3">Documents</h4>
                    <ul class="space-y-2 text-slate-400">
                        <li><a href="https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/documents/aicte/eoa-report-2025-26.pdf" target="_blank" class="hover:text-gold-400">AICTE EoA Report</a></li>
                        <li><a href="https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/documents/strategic-plan/institutional-strategic-plan.pdf" target="_blank" class="hover:text-gold-400">Strategic Plan</a></li>
                        <li><a href="https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/documents/nptel/local-chapter.pdf" target="_blank" class="hover:text-gold-400">NPTEL Local Chapter</a></li>
                        <li><a href="https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/documents/spoken-tutorial/courses-offered-2023.pdf" target="_blank" class="hover:text-gold-400">Spoken Tutorial</a></li>
                        <li><a href="https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/documents/cicc/cicc-policy-2026.pdf" target="_blank" class="hover:text-gold-400">Internal Complaints (CICC)</a></li>
                        <li><a href="https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/documents/sc-st-bcm/sc-st-bcm-2025-26.pdf" target="_blank" class="hover:text-gold-400">SC/ST/BCM Cell</a></li>
                        <li><a href="https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/documents/red-cross/activities.pdf" target="_blank" class="hover:text-gold-400">Youth Red Cross</a></li>
                    </ul>
                </div>
                <div>
                    <h4 class="font-bold text-sm text-white mb-3">Contact Us</h4>
                    <p class="text-slate-400">S. Nijalingappa Vidyanagar, Bagalkote - 587102, Karnataka, India</p>
                    <p class="text-slate-400 mt-2">+91 76187 81963</p>
                    <p class="text-slate-400 mt-1">becprincipal@yahoo.com</p>
                    <div class="mt-3 space-y-1 font-semibold text-[11px]">
                        <div><a href="http://119.161.97.238:8080/Autonomous/" target="_blank" class="hover:text-gold-400 text-bec-orange">Results Portal</a></div>
                        <div><a href="http://119.161.97.228:8080/AdmissionInquiry/" target="_blank" class="hover:text-gold-400 text-bec-orange">Admissions 2025-26</a></div>
                        <div><a href="http://119.161.97.228:8080/GrievancyPortal" target="_blank" class="hover:text-gold-400 text-bec-orange">Grievance Portal</a></div>
                        <div><a href="https://becbgk.irins.org/" target="_blank" class="hover:text-gold-400 text-bec-orange">Faculty Profiles (IRINS)</a></div>
                    </div>
                </div>
            </div>
            <div class="container mx-auto px-4 max-w-6xl mt-8 pt-6 border-t border-slate-800 text-center text-[11px] text-slate-500">
                © 2026 Basaveshwar Engineering College , Bagalkote. All rights reserved.
            </div>
        </footer>
    `;
}

// Login & Signup Page with Email Validation, Forgot Password OTP, and Quick Credentials
function renderLoginPage() {
    const mode = state.authSubMode || 'signin';

    return `
        <div class="max-w-xl mx-auto bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-xl space-y-6">
            <div class="text-center">
                <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-bec-orange text-white mx-auto flex items-center justify-center text-2xl font-black shadow-lg mb-3">
                    <i class="fa-solid fa-graduation-cap"></i>
                </div>
                <h2 class="text-xl font-bold text-slate-900 font-heading">Digital Twin Operations</h2>
                <p class="text-xs text-slate-500 mt-1">Basaveshwar Engineering College, Bagalkote</p>
            </div>

            <!-- Portal Sub-Mode Tabs -->
            <div class="flex border-b border-stone-200 text-xs font-bold">
                <button onclick="state.authSubMode = 'signin'; renderApp();" 
                        class="flex-1 py-2.5 border-b-2 text-center transition ${mode === 'signin' ? 'border-bec-orange text-bec-orange font-extrabold' : 'border-transparent text-slate-500 hover:text-slate-800'}">
                    <i class="fa-solid fa-right-to-bracket mr-1"></i> Sign In
                </button>
                <button onclick="state.authSubMode = 'signup'; renderApp();" 
                        class="flex-1 py-2.5 border-b-2 text-center transition ${mode === 'signup' ? 'border-bec-orange text-bec-orange font-extrabold' : 'border-transparent text-slate-500 hover:text-slate-800'}">
                    <i class="fa-solid fa-user-plus mr-1"></i> Sign Up
                </button>
                <button onclick="state.authSubMode = 'forgot_request'; renderApp();" 
                        class="flex-1 py-2.5 border-b-2 text-center transition ${mode.startsWith('forgot') ? 'border-bec-orange text-bec-orange font-extrabold' : 'border-transparent text-slate-500 hover:text-slate-800'}">
                    <i class="fa-solid fa-key mr-1"></i> Forgot Password?
                </button>
            </div>

            ${mode === 'signin' ? renderSignInForm() : ''}
            ${mode === 'signup' ? renderSignUpForm() : ''}
            ${mode === 'forgot_request' ? renderForgotRequestForm() : ''}
            ${mode === 'forgot_reset' ? renderForgotResetForm() : ''}

            <!-- Official Demo Login Credentials Box -->
            <div class="pt-5 border-t border-stone-200">
                <div class="flex items-center justify-between mb-2.5">
                    <span class="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                        <i class="fa-solid fa-key text-amber-500"></i> Official Pre-Seeded Credentials
                    </span>
                    <span class="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">Password: Password123</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <button onclick="fillAndLogin('hod.aiml@becbgk.edu', 'Password123')" class="p-2.5 bg-slate-50 hover:bg-orange-50 border border-slate-200 hover:border-orange-300 rounded-xl text-left transition group">
                        <div class="font-bold text-slate-900 group-hover:text-bec-orange flex items-center justify-between">
                            <span>👑 HOD</span>
                            <i class="fa-solid fa-bolt text-[10px] text-amber-500"></i>
                        </div>
                        <div class="text-[10px] text-slate-500 font-mono mt-0.5 truncate">hod.aiml@becbgk.edu</div>
                    </button>
                    <button onclick="fillAndLogin('vishwanath.aiml@becbgk.edu', 'Password123')" class="p-2.5 bg-slate-50 hover:bg-orange-50 border border-slate-200 hover:border-orange-300 rounded-xl text-left transition group">
                        <div class="font-bold text-slate-900 group-hover:text-bec-orange flex items-center justify-between">
                            <span>👨‍🏫 Faculty</span>
                            <i class="fa-solid fa-bolt text-[10px] text-amber-500"></i>
                        </div>
                        <div class="text-[10px] text-slate-500 font-mono mt-0.5 truncate">vishwanath.aiml@...</div>
                    </button>
                    <button onclick="fillAndLogin('2ba22ai055@becbgk.edu', 'Password123')" class="p-2.5 bg-slate-50 hover:bg-orange-50 border border-slate-200 hover:border-orange-300 rounded-xl text-left transition group">
                        <div class="font-bold text-emerald-700 group-hover:text-bec-orange flex items-center justify-between">
                            <span>🎓 Student</span>
                            <i class="fa-solid fa-bolt text-[10px] text-amber-500"></i>
                        </div>
                        <div class="text-[10px] text-slate-500 font-mono mt-0.5 truncate">2ba22ai055@becbgk...</div>
                    </button>
                </div>
            </div>
        </div>
    `;
}

function renderSignInForm() {
    return `
        <form onsubmit="handleLoginSubmit(event)" class="space-y-4 text-xs">
            <div class="bg-amber-50 p-3 rounded-xl border border-amber-200 text-amber-900 text-[11px] flex items-center justify-between">
                <div>
                    <i class="fa-solid fa-user-plus text-amber-600 mr-1.5 font-bold"></i>
                    <strong>New User?</strong> If you don't have an account yet, please sign up first.
                </div>
                <button type="button" onclick="state.authSubMode = 'signup'; renderApp();" class="text-xs bg-amber-600 hover:bg-amber-700 text-white font-bold px-3 py-1 rounded-lg transition shadow-xs whitespace-nowrap">
                    Sign Up First
                </button>
            </div>

            <div>
                <label class="font-semibold text-slate-700">Department / Personal Email</label>
                <input type="email" id="loginEmail" required placeholder="deepamuttagi2005@gmail.com or usn@becbgk.edu"
                       class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange">
            </div>
            <div>
                <div class="flex justify-between items-center">
                    <label class="font-semibold text-slate-700">Password</label>
                    <button type="button" onclick="state.authSubMode = 'forgot_request'; renderApp();" class="text-bec-orange font-bold hover:underline text-[11px]">
                        Forgot Password?
                    </button>
                </div>
                <input type="password" id="loginPassword" required placeholder="••••••••"
                       class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange">
            </div>
            <button type="submit" class="w-full py-3 bg-gradient-to-r from-amber-600 to-bec-orange hover:from-amber-500 hover:to-orange-600 text-white font-bold rounded-xl shadow-md transition">
                <i class="fa-solid fa-right-to-bracket mr-1.5"></i> Sign In to Account
            </button>
        </form>
    `;
}

function renderSignUpForm() {
    return `
        <form onsubmit="handleSignUpSubmit(event)" class="space-y-4 text-xs">
            <div class="bg-amber-50 p-3 rounded-xl border border-amber-200 text-amber-900 text-[11px] leading-relaxed">
                <i class="fa-solid fa-circle-check text-amber-600 mr-1"></i>
                <strong>Direct 100% Verification:</strong> New student, faculty, and HOD accounts are automatically authenticated and 100% profile verified upon registration.
            </div>

            <div>
                <label class="font-semibold text-slate-700">Full Name *</label>
                <input type="text" id="regFullName" required placeholder="e.g., Anusha Patil"
                       class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange">
            </div>

            <div>
                <label class="font-semibold text-slate-700">Valid Email Address *</label>
                <input type="email" id="regEmail" required placeholder="e.g., anusha@becbgk.edu or 2BA24AI099@becbgk.edu"
                       class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange">
                <p class="text-[10px] text-slate-500 mt-0.5">Must be a valid email syntax format.</p>
            </div>

            <div>
                <label class="font-semibold text-slate-700">Select Account Role *</label>
                <select id="regRole" onchange="toggleSignUpRoleFields(this.value)" class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange font-semibold">
                    <option value="Student" selected>🎓 Student (B.E. AIML)</option>
                    <option value="Faculty">👨‍🏫 Faculty Member</option>
                    <option value="HOD">👑 HOD (Head of Department)</option>
                    <option value="Alumni">💼 Alumni</option>
                </select>
            </div>

            <div id="studentRoleFields" class="grid grid-cols-2 gap-2">
                <div>
                    <label class="font-semibold text-slate-700">USN</label>
                    <input type="text" id="regUsn" placeholder="2BA24AI099" class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 uppercase">
                </div>
                <div>
                    <label class="font-semibold text-slate-700">Semester</label>
                    <select id="regSem" class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg">
                        <option value="7" selected>7th Semester</option>
                        <option value="5">5th Semester</option>
                        <option value="3">3rd Semester</option>
                    </select>
                </div>
            </div>

            <div id="facultyRoleFields" class="hidden">
                <label class="font-semibold text-slate-700">Employee / Staff ID</label>
                <input type="text" id="regEmpId" placeholder="BEC-AIML-F09" class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900">
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                    <label class="font-semibold text-slate-700">Password (Min 6 chars) *</label>
                    <input type="password" id="regPassword" required minlength="6" placeholder="••••••••"
                           class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange">
                </div>
                <div>
                    <label class="font-semibold text-slate-700">Confirm Password *</label>
                    <input type="password" id="regConfirmPassword" required minlength="6" placeholder="••••••••"
                           class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange">
                </div>
            </div>

            <button type="submit" class="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl shadow-md transition">
                <i class="fa-solid fa-user-check mr-1.5"></i> Register Account &amp; Access Digital Twin
            </button>
        </form>
    `;
}

function renderForgotRequestForm() {
    return `
        <form onsubmit="handleForgotRequestSubmit(event)" class="space-y-4 text-xs">
            <div class="bg-stone-50 p-3 rounded-xl border border-stone-200 text-slate-700 text-[11px]">
                <i class="fa-solid fa-envelope-open-text text-bec-orange mr-1"></i>
                Enter your registered email address below to receive a 6-digit verification OTP code to reset your password.
            </div>

            <div>
                <label class="font-semibold text-slate-700">Registered Email Address</label>
                <input type="email" id="forgotReqEmail" required value="${state.forgotEmail || ''}" placeholder="hod.aiml@becbgk.edu or 2BA23AI015@becbgk.edu"
                       class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange">
            </div>

            <button type="submit" class="w-full py-3 bg-bec-orange hover:bg-bec-orangeHover text-white font-bold rounded-xl shadow-md transition">
                <i class="fa-solid fa-paper-plane mr-1.5"></i> Send Verification OTP Code
            </button>
        </form>
    `;
}

function renderForgotResetForm() {
    return `
        <form onsubmit="handleForgotResetSubmit(event)" class="space-y-4 text-xs">
            <div class="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-emerald-900 text-[11px] leading-relaxed">
                <i class="fa-solid fa-circle-info text-emerald-600 mr-1"></i>
                Verification OTP code sent to <strong>${state.forgotEmail}</strong>.
            </div>

            <div>
                <label class="font-semibold text-slate-700">Verification OTP Code (6 Digits)</label>
                <input type="text" id="forgotResetOtp" required maxlength="6" value="${state.forgotOtp || ''}" placeholder="e.g. 849201"
                       class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 text-center font-mono font-bold tracking-widest text-base focus:outline-none focus:border-bec-orange">
            </div>

            <div>
                <label class="font-semibold text-slate-700">New Password (Min 6 chars)</label>
                <input type="password" id="forgotResetNewPassword" required minlength="6" placeholder="••••••••"
                       class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange">
            </div>

            <div>
                <label class="font-semibold text-slate-700">Confirm New Password</label>
                <input type="password" id="forgotResetConfirmPassword" required minlength="6" placeholder="••••••••"
                       class="w-full mt-1 p-2.5 bg-stone-50 border border-stone-300 rounded-lg text-slate-900 focus:outline-none focus:border-bec-orange">
            </div>

            <button type="submit" class="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-md transition">
                <i class="fa-solid fa-shield-check mr-1.5"></i> Verify Code &amp; Reset Password
            </button>
        </form>
    `;
}

async function fillAndLogin(email, password) {
    state.authSubMode = 'signin';
    renderApp();
    const emailEl = document.getElementById('loginEmail');
    const pwdEl = document.getElementById('loginPassword');
    if (emailEl && pwdEl) {
        emailEl.value = email;
        pwdEl.value = password;
    }
    await loginDemoAccount(email);
}

function toggleSignUpRoleFields(role) {
    const studentFields = document.getElementById('studentRoleFields');
    const facultyFields = document.getElementById('facultyRoleFields');
    if (studentFields) studentFields.classList.toggle('hidden', role !== 'Student' && role !== 'Alumni');
    if (facultyFields) facultyFields.classList.toggle('hidden', role !== 'Faculty' && role !== 'HOD');
}

async function handleLoginSubmit(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    try {
        const res = await apiCall('/auth/login', 'POST', { email, password });
        if (res.success) {
            login(res.token, res.user);
            showToast(`Logged in successfully! Welcome ${res.user.full_name}`, 'success');
        }
    } catch (err) {
        showToast(err.message, 'error');
        // If user tries to sign in before signing up, alert them & switch to Sign Up tab automatically
        if (err.message.includes('not found') || err.message.includes('sign up first')) {
            setTimeout(() => {
                state.authSubMode = 'signup';
                renderApp();
                setTimeout(() => {
                    const regEmail = document.getElementById('regEmail');
                    if (regEmail) regEmail.value = email;
                }, 100);
            }, 1200);
        }
    }
}

async function handleSignUpSubmit(e) {
    e.preventDefault();
    const fullName = document.getElementById('regFullName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const role = document.getElementById('regRole').value;
    const pwd = document.getElementById('regPassword').value;
    const confirmPwd = document.getElementById('regConfirmPassword').value;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showToast('Please enter a valid email address (e.g., name@domain.com)', 'error');
        return;
    }

    if (pwd !== confirmPwd) {
        showToast('Passwords do not match. Please verify.', 'error');
        return;
    }

    const usnEl = document.getElementById('regUsn');
    const semEl = document.getElementById('regSem');
    const empIdEl = document.getElementById('regEmpId');

    const payload = {
        full_name: fullName,
        email: email,
        password: pwd,
        role: role,
        usn: usnEl ? usnEl.value : undefined,
        semester: semEl ? semEl.value : 7,
        employee_id: empIdEl ? empIdEl.value : undefined
    };

    try {
        const res = await apiCall('/auth/register', 'POST', payload);
        if (res.success) {
            login(res.token, res.user);
            showToast(`Account created & 100% verified! Welcome ${res.user.full_name}`, 'success');
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleForgotRequestSubmit(e) {
    e.preventDefault();
    const email = document.getElementById('forgotReqEmail').value.trim();
    if (!email) {
        showToast('Please enter your registered email address', 'error');
        return;
    }

    try {
        const res = await apiCall('/auth/forgot-password/request', 'POST', { email });
        if (res.success) {
            state.forgotEmail = email;
            state.forgotOtp = res.otp;
            state.authSubMode = 'forgot_reset';
            showToast(`Verification OTP Code: ${res.otp}`, 'success');
            renderApp();
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleForgotResetSubmit(e) {
    e.preventDefault();
    const otp = document.getElementById('forgotResetOtp').value.trim();
    const newPwd = document.getElementById('forgotResetNewPassword').value;
    const confirmPwd = document.getElementById('forgotResetConfirmPassword').value;

    if (newPwd !== confirmPwd) {
        showToast('New passwords do not match.', 'error');
        return;
    }

    try {
        const res = await apiCall('/auth/forgot-password/reset', 'POST', {
            email: state.forgotEmail,
            otp: otp,
            new_password: newPwd
        });
        if (res.success) {
            state.authSubMode = 'signin';
            showToast(res.message, 'success');
            renderApp();
            const emailEl = document.getElementById('loginEmail');
            if (emailEl) emailEl.value = state.forgotEmail;
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function completeProfile100Percent() {
    try {
        const res = await apiCall('/auth/complete-profile-100', 'POST');
        if (res.success) {
            state.user = res.user;
            showToast('Profile details 100% completed and verified!', 'success');
            renderApp();
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// 2. HOD COMMAND CENTER DASHBOARD VIEW
function renderHODCommandCenter() {
    if (!state.metrics) {
        fetchHODMetrics();
        return `<div class="p-12 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin text-3xl text-bec-orange"></i><div class="mt-3 font-semibold text-xs">Loading Department Command Center...</div></div>`;
    }

    const m = state.metrics.metrics;
    const pc = state.metrics.profile_completions;
    const pb = state.metrics.pending_breakdown;
    const es = state.metrics.early_support;

    return `
        <div class="space-y-6">
            <div class="bg-gradient-to-r from-bec-navy via-slate-900 to-bec-navy rounded-2xl p-6 text-white shadow-xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 class="text-2xl font-extrabold tracking-tight flex items-center gap-2">
                        AIML DEPARTMENT DIGITAL TWIN
                        <span class="text-xs bg-gold-500 text-slate-950 font-bold px-2.5 py-0.5 rounded-full uppercase">${state.user.role} Access</span>
                    </h2>
                    <p class="text-xs text-slate-300 mt-1">Connected department records · live analytical snapshot · last sync ${state.metrics.synchronization ? new Date(state.metrics.synchronization.last_synchronized_at).toLocaleTimeString() : 'now'}</p>
                </div>
                <div class="flex items-center gap-2">
                    <button onclick="fetchHODMetrics(); showToast('Metrics updated', 'success');" class="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3.5 py-2 rounded-lg font-medium border border-slate-700 transition">
                        <i class="fa-solid fa-rotate-right mr-1.5"></i> Refresh Analytics
                    </button>
                    <button onclick="state.activeTab = 'ai_reports'; renderApp();" class="bg-bec-orange hover:bg-bec-orangeHover text-white text-xs px-4 py-2 rounded-lg font-bold transition shadow-lg flex items-center gap-1.5">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> Generate AI Dept Report
                    </button>
                </div>
            </div>

            <!-- Top Dashboard Cards -->
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 text-xs">
                <div class="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs">
                    <div class="font-bold text-slate-500 uppercase">Total Students</div>
                    <div class="text-2xl font-extrabold text-slate-900 mt-1">${m.total_students}</div>
                    <div class="text-[10px] text-emerald-600 font-semibold mt-1">Recorded student profiles</div>
                </div>
                <div class="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs">
                    <div class="font-bold text-slate-500 uppercase">Total Faculty</div>
                    <div class="text-2xl font-extrabold text-slate-900 mt-1">${m.total_faculty}</div>
                    <div class="text-[10px] text-bec-orange font-semibold mt-1">Full-time Staff</div>
                </div>
                <div class="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs">
                    <div class="font-bold text-slate-500 uppercase">Total Alumni</div>
                    <div class="text-2xl font-extrabold text-slate-900 mt-1">${m.total_alumni}</div>
                    <div class="text-[10px] text-slate-500 mt-1">Verified Network</div>
                </div>
                <div class="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs">
                    <div class="font-bold text-slate-500 uppercase">Placement %</div>
                    <div class="text-2xl font-extrabold text-emerald-600 mt-1">${m.placement_pct == null ? '—' : `${m.placement_pct}%`}</div>
                    <div class="text-[10px] text-slate-500 mt-1">Highest recorded: ${m.highest_package_lpa == null ? '—' : `${m.highest_package_lpa} LPA`}</div>
                </div>
                <div class="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs">
                    <div class="font-bold text-slate-500 uppercase">Average CGPA</div>
                    <div class="text-2xl font-extrabold text-gold-600 mt-1">${m.avg_cgpa}</div>
                    <div class="text-[10px] text-slate-500 mt-1">Department Academic Avg</div>
                </div>
                <div class="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs">
                    <div class="font-bold text-slate-500 uppercase">Pending Approvals</div>
                    <div class="text-2xl font-extrabold text-rose-600 mt-1">${m.total_pending_approvals}</div>
                    <div class="text-[10px] text-rose-600 font-semibold mt-1">Action Required</div>
                </div>
            </div>

            <!-- Profile Completion Progress Status Bars -->
            <div class="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs space-y-3">
                <h3 class="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <i class="fa-solid fa-list-check text-bec-orange"></i> Department Profile Completion Status
                </h3>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 text-xs">
                    <div>
                        <div class="flex justify-between font-semibold mb-1">
                            <span>Student Profiles Completion</span>
                            <span class="text-bec-orange">${pc.student}%</span>
                        </div>
                        <div class="w-full bg-stone-100 rounded-full h-2.5">
                            <div class="bg-bec-orange h-2.5 rounded-full" style="width: ${pc.student}%"></div>
                        </div>
                    </div>
                    <div>
                        <div class="flex justify-between font-semibold mb-1">
                            <span>Faculty Profiles Completion</span>
                            <span class="text-emerald-600">${pc.faculty}%</span>
                        </div>
                        <div class="w-full bg-stone-100 rounded-full h-2.5">
                            <div class="bg-emerald-600 h-2.5 rounded-full" style="width: ${pc.faculty}%"></div>
                        </div>
                    </div>
                    <div>
                        <div class="flex justify-between font-semibold mb-1">
                            <span>Alumni Profiles Completion</span>
                            <span class="text-gold-600">${pc.alumni}%</span>
                        </div>
                        <div class="w-full bg-stone-100 rounded-full h-2.5">
                            <div class="bg-gold-500 h-2.5 rounded-full" style="width: ${pc.alumni}%"></div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div class="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs">
                    <h3 class="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <i class="fa-solid fa-chart-pie text-bec-orange"></i> CGPA Academic Distribution
                    </h3>
                    <div class="h-64 relative">
                        <canvas id="cgpaChart"></canvas>
                    </div>
                </div>

                <div class="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs">
                    <h3 class="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <i class="fa-solid fa-chart-column text-emerald-600"></i> Placement Package Breakdown (LPA)
                    </h3>
                    <div class="h-64 relative">
                        <canvas id="packageChart"></canvas>
                    </div>
                </div>
            </div>
        </div>
    `;
}

async function fetchHODMetrics() {
    try {
        const res = await apiCall('/hod/command-center');
        if (res.success) {
            state.metrics = res;
            renderApp();
        }
    } catch (err) {}
}

function initDashboardCharts() {
    if (!state.metrics || typeof Chart === 'undefined') return;
    const cgpaData = state.metrics.analytics.cgpa_distribution;
    const pkgData = state.metrics.analytics.package_distribution;

    const ctx1 = document.getElementById('cgpaChart');
    if (ctx1) {
        const existingChart = Chart.getChart(ctx1);
        if (existingChart) existingChart.destroy();
        state.dashboardCharts.push(new Chart(ctx1, {
            type: 'doughnut',
            data: {
                labels: cgpaData.map(d => d.range),
                datasets: [{
                    data: cgpaData.map(d => d.count),
                    backgroundColor: ['#27b7e8', '#56dfb3', '#5b8dff', '#ed7f92']
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        }));
    }

    const ctx2 = document.getElementById('packageChart');
    if (ctx2) {
        const existingChart = Chart.getChart(ctx2);
        if (existingChart) existingChart.destroy();
        state.dashboardCharts.push(new Chart(ctx2, {
            type: 'bar',
            data: {
                labels: pkgData.map(d => d.range),
                datasets: [{
                    label: 'Students Placed',
                    data: pkgData.map(d => d.count),
                    backgroundColor: '#28bce8'
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        }));
    }
}

// 3. VERIFICATION CENTER VIEW
function renderVerificationCenter() {
    if (!state.pendingItems || state.pendingItems.length === 0) {
        fetchPendingItems();
    }

    return `
        <div class="space-y-6">
            <div class="flex items-center justify-between bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs">
                <div>
                    <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
                        <i class="fa-solid fa-shield-check text-bec-orange"></i> HOD Verification Queue
                    </h2>
                    <p class="text-xs text-slate-500 mt-1">Review student & faculty uploaded achievements, certifications, and placement proofs.</p>
                </div>
                <button onclick="fetchPendingItems(); showToast('Pending queue updated', 'success');" class="text-xs bg-stone-100 hover:bg-stone-200 text-slate-700 px-3 py-2 rounded-lg font-semibold transition">
                    <i class="fa-solid fa-rotate-right"></i> Refresh Queue
                </button>
            </div>

            <div class="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden">
                ${(!state.pendingItems || state.pendingItems.length === 0) ? `
                    <div class="p-12 text-center text-slate-500">
                        <i class="fa-solid fa-circle-check text-4xl text-emerald-500 mb-3"></i>
                        <div class="font-bold text-slate-800">All submissions are verified!</div>
                        <div class="text-xs text-slate-500 mt-1">No pending items requiring review at this time.</div>
                    </div>
                ` : `
                    <div class="divide-y divide-stone-200">
                        ${state.pendingItems.map(item => `
                            <div class="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50 transition">
                                <div class="space-y-1 text-xs">
                                    <div class="flex items-center gap-2">
                                        <span class="px-2 py-0.5 text-[10px] font-bold rounded bg-orange-100 text-bec-orange uppercase">${item.type}</span>
                                        <h4 class="text-sm font-bold text-slate-900">${item.title}</h4>
                                    </div>
                                    <div class="text-slate-500">
                                        Submitted by: <strong class="text-slate-700">${item.submitted_by}</strong> • Status: <span class="text-amber-600 font-semibold">${item.status}</span>
                                    </div>
                                </div>
                                <div class="flex items-center space-x-2 text-xs">
                                    <button onclick="handleVerificationAction('${item.type}', ${item.id}, 'Approved')" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg transition">
                                        <i class="fa-solid fa-check mr-1"></i> Approve
                                    </button>
                                    <button onclick="openCorrectionModal('${item.type}', ${item.id})" class="bg-amber-500 hover:bg-amber-400 text-white font-bold px-3 py-1.5 rounded-lg transition">
                                        <i class="fa-solid fa-pen-to-square mr-1"></i> Correction
                                    </button>
                                    <button onclick="handleVerificationAction('${item.type}', ${item.id}, 'Rejected')" class="bg-rose-600 hover:bg-rose-500 text-white font-bold px-3 py-1.5 rounded-lg transition">
                                        <i class="fa-solid fa-xmark mr-1"></i> Reject
                                    </button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `}
            </div>
        </div>
    `;
}

async function fetchPendingItems() {
    try {
        const res = await apiCall('/verification/pending');
        if (res.success) {
            state.pendingItems = res.data;
            renderApp();
        }
    } catch (err) {}
}

async function handleVerificationAction(type, id, action, reason = '') {
    try {
        const res = await apiCall('/verification/action', 'POST', { type, id, action, reason });
        if (res.success) {
            showToast(res.message, 'success');
            await fetchPendingItems();
            await fetchHODMetrics();
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openCorrectionModal(type, id) {
    const reason = prompt("Enter correction instructions for the student/faculty:");
    if (reason) {
        handleVerificationAction(type, id, 'Correction Required', reason);
    }
}

// 4. MY SELF-SERVICE PROFILE PORTAL VIEW
function renderProfilePortal() {
    const user = state.user;
    if (!user) return '';

    const profile = user.profile || {};
    const isStudent = user.role === 'Student';
    const isFaculty = user.role === 'Faculty' || user.role === 'HOD';

    const completion = profile.completion_pct || 100;
    const status = profile.verification_status || 'Approved';

    return `
        <div class="space-y-6 max-w-5xl mx-auto">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-6">
                <div class="flex items-center space-x-4">
                    <div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-bec-orange text-white flex items-center justify-center font-black text-2xl shadow">
                        ${user.full_name.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                        <h2 class="text-xl font-bold text-slate-900">${user.full_name}</h2>
                        <div class="text-xs text-slate-500 font-medium">${user.role} • ${profile.usn || profile.employee_id || user.email}</div>
                        <div class="mt-2 flex items-center gap-2">
                            <span class="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                                <i class="fa-solid fa-circle-check mr-1 text-emerald-600"></i> Account Status: 100% Verified & Approved
                            </span>
                        </div>
                    </div>
                </div>

                <div class="w-full sm:w-64 space-y-2 text-xs">
                    <div class="flex justify-between font-semibold">
                        <span>Profile Completion</span>
                        <span class="text-emerald-600 font-extrabold">${completion}%</span>
                    </div>
                    <div class="w-full bg-stone-100 rounded-full h-2.5">
                        <div class="bg-gradient-to-r from-emerald-500 to-teal-500 h-2.5 rounded-full transition-all" style="width: ${completion}%"></div>
                    </div>
                    ${completion < 100 ? `
                        <button onclick="completeProfile100Percent()" class="w-full mt-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold py-1.5 px-3 rounded-lg text-xs transition shadow flex items-center justify-center gap-1.5">
                            <i class="fa-solid fa-bolt text-amber-300"></i> Complete Profile to 100%
                        </button>
                    ` : `
                        <div class="text-[11px] font-bold text-emerald-700 text-right">
                            <i class="fa-solid fa-badge-check"></i> Profile Complete & Active
                        </div>
                    `}
                </div>
            </div>

            ${isStudent ? renderStudentSelfService(profile) : ''}
            ${isFaculty ? renderFacultySelfService(profile) : ''}
        </div>
    `;
}

function renderStudentSelfService(p) {
    return `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs space-y-4">
                <h3 class="text-xs font-bold text-slate-800 uppercase tracking-wider">My Academic & Personal Profile</h3>
                <form onsubmit="handleStudentProfileSubmit(event)" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                    <div>
                        <label class="font-semibold text-slate-700">USN</label>
                        <input type="text" id="profUsn" value="${p.usn || ''}" class="w-full mt-1 p-2 bg-stone-50 border rounded-lg">
                    </div>
                    <div>
                        <label class="font-semibold text-slate-700">Semester</label>
                        <select id="profSem" class="w-full mt-1 p-2 bg-stone-50 border rounded-lg">
                            ${[3,4,5,6,7,8].map(s => `<option value="${s}" ${p.semester == s ? 'selected' : ''}>${s}th Semester</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label class="font-semibold text-slate-700">Section</label>
                        <input type="text" id="profSec" value="${p.section || 'A'}" class="w-full mt-1 p-2 bg-stone-50 border rounded-lg">
                    </div>
                    <div>
                        <label class="font-semibold text-slate-700">CGPA</label>
                        <input type="number" step="0.01" id="profCgpa" value="${p.cgpa || 8.5}" class="w-full mt-1 p-2 bg-stone-50 border rounded-lg">
                    </div>
                    <div>
                        <label class="font-semibold text-slate-700">College Email</label>
                        <input type="email" id="profCollegeEmail" value="${p.college_email || ''}" class="w-full mt-1 p-2 bg-stone-50 border rounded-lg">
                    </div>
                    <div>
                        <label class="font-semibold text-slate-700">Phone</label>
                        <input type="text" id="profPhone" value="${p.phone || ''}" class="w-full mt-1 p-2 bg-stone-50 border rounded-lg">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="font-semibold text-slate-700">Bio & Research Interests</label>
                        <textarea id="profBio" rows="2" class="w-full mt-1 p-2 bg-stone-50 border rounded-lg">${p.bio || ''}</textarea>
                    </div>
                    <div class="sm:col-span-3 flex justify-end">
                        <button type="submit" class="bg-bec-orange hover:bg-bec-orangeHover text-white font-bold px-4 py-2 rounded-lg">
                            Save Profile Details
                        </button>
                    </div>
                </form>
            </div>
        </div>
    `;
}

async function handleStudentProfileSubmit(e) {
    e.preventDefault();
    const data = {
        usn: document.getElementById('profUsn').value,
        semester: document.getElementById('profSem').value,
        section: document.getElementById('profSec').value,
        cgpa: document.getElementById('profCgpa').value,
        college_email: document.getElementById('profCollegeEmail').value,
        phone: document.getElementById('profPhone').value,
        bio: document.getElementById('profBio').value
    };
    try {
        const res = await apiCall('/student/profile', 'POST', data);
        if (res.success) {
            showToast('Student profile updated and submitted for review', 'success');
            await fetchCurrentUser();
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderFacultySelfService(p) {
    return `<div class="bg-white p-6 rounded-2xl border border-stone-200 text-xs text-slate-700">Faculty self-service portal for Dr. Bharati M. Reshmi / Department Staff...</div>`;
}

// 5. PLACEMENTS HUB VIEW
function renderPlacementsHub() {
    const metrics = state.metrics ? state.metrics.metrics : (state.publicTwin ? state.publicTwin.metrics : {});
    return `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
                        <i class="fa-solid fa-briefcase text-bec-orange"></i> Department Placement Hub
                    </h2>
                    <p class="text-xs text-slate-500 mt-1">Verified placement highlights & recruitment records.</p>
                </div>
            </div>
            <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div class="bg-white p-5 rounded-2xl border border-stone-200"><div class="text-[10px] uppercase font-bold text-slate-500">Verified placements</div><div class="text-2xl font-extrabold mt-2">${metrics.verified_placements ?? '—'}</div></div>
                <div class="bg-white p-5 rounded-2xl border border-stone-200"><div class="text-[10px] uppercase font-bold text-slate-500">Final-year rate</div><div class="text-2xl font-extrabold mt-2">${metrics.placement_pct == null ? '—' : `${metrics.placement_pct}%`}</div></div>
                <div class="bg-white p-5 rounded-2xl border border-stone-200"><div class="text-[10px] uppercase font-bold text-slate-500">Average package</div><div class="text-2xl font-extrabold mt-2">${metrics.average_package_lpa == null ? '—' : `${metrics.average_package_lpa} LPA`}</div></div>
                <div class="bg-white p-5 rounded-2xl border border-stone-200"><div class="text-[10px] uppercase font-bold text-slate-500">Students preparing</div><div class="text-2xl font-extrabold mt-2">${metrics.final_year_students == null || metrics.placed_final_year_students == null ? '—' : Math.max(0, metrics.final_year_students - metrics.placed_final_year_students)}</div></div>
            </div>
            <div class="bg-white p-6 rounded-2xl border border-stone-200 text-xs text-slate-600">
                <i class="fa-solid fa-shield-halved text-cyan-600 mr-2"></i>
                Individual student names, USNs, company offers, and packages are visible only in authorized student and HOD/faculty workflows. This dashboard presents aggregate verified outcomes.
            </div>
        </div>
    `;
}

// 6. ASSOCIATION PORTAL VIEW
function renderAssociationPortal() {
    return `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs">
                <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <i class="fa-solid fa-people-group text-bec-orange"></i> AIML Association Portal
                </h2>
                <p class="text-xs text-slate-500 mt-1">Manage departmental workshops, hackathons, guest lectures, and student activities.</p>
            </div>
        </div>
    `;
}

// 7. 1-CLICK ONLINE CLASSES HUB
function renderOnlineClassesHub() {
    return `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs flex items-center justify-between">
                <div>
                    <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
                        <i class="fa-solid fa-video text-bec-orange"></i> 1-Click Online Classes System
                    </h2>
                    <p class="text-xs text-slate-500 mt-1">Instant WebRTC video classrooms for lectures & mentoring sessions.</p>
                </div>
                <a href="https://meet.jit.si/BEC-AIML-Sem7A-ML-Lecture1" target="_blank" class="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-lg shadow transition flex items-center gap-2">
                    <i class="fa-solid fa-video"></i> Launch Live Class Session
                </a>
            </div>
        </div>
    `;
}

// 8. NOTIFICATION CENTER
function renderNotificationCenter() {
    return `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs">
                <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <i class="fa-solid fa-bullhorn text-bec-orange"></i> Department Notification Center
                </h2>
                <p class="text-xs text-slate-500 mt-1">Targeted broadcasts to semesters, faculty, and alumni.</p>
            </div>
        </div>
    `;
}

// 9. DIGITAL DOCUMENT CENTER
function renderDocumentCenter() {
    return `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs">
                <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <i class="fa-solid fa-file-lines text-bec-orange"></i> Digital Document Repository
                </h2>
                <p class="text-xs text-slate-500 mt-1">Verified syllabus copies, BoS minutes, and academic notices.</p>
            </div>
        </div>
    `;
}

// 10. GENAI REPORT STUDIO
function renderAIReportStudio() {
    return `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs flex items-center justify-between">
                <div>
                    <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
                        <i class="fa-solid fa-wand-magic-sparkles text-bec-orange"></i> GenAI Report Studio
                    </h2>
                    <p class="text-xs text-slate-500 mt-1">Generate verified student readiness & executive department PDF reports.</p>
                </div>
                <div class="flex items-center gap-2 text-xs">
                    <button onclick="generateAIDeptReport()" class="bg-bec-orange hover:bg-bec-orangeHover text-white font-bold px-4 py-2 rounded-lg transition">
                        Generate Department Report
                    </button>
                </div>
            </div>
            <div id="aiReportOutput" class="bg-white p-6 rounded-2xl border border-stone-200 text-xs text-slate-500 text-center py-12">
                Select report generation above...
            </div>
            <section class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <div>
                    <h3 class="text-base font-bold text-slate-900"><i class="fa-solid fa-comments text-bec-orange mr-2"></i>AIML Department Digital Twin Assistant</h3>
                    <p class="text-xs text-slate-500 mt-1">Ask about department aggregates; answers are computed from current database records. HOD and Faculty only.</p>
                </div>
                <div id="aiAssistantMessages" class="min-h-20 max-h-72 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-3" aria-live="polite">
                    <div class="text-xs text-slate-500">Try: “What is the department placement percentage?” or “Show semester CGPA analysis.”</div>
                </div>
                <form onsubmit="askDigitalTwinAssistant(event)" class="flex flex-col gap-2 sm:flex-row">
                    <input id="aiAssistantQuestion" type="text" required maxlength="500" placeholder="Ask a question about department records…" class="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-bec-orange focus:outline-none">
                    <button class="bg-bec-navy hover:bg-slate-800 text-white rounded-lg px-4 py-2 text-xs font-bold" type="submit"><i class="fa-solid fa-paper-plane mr-1"></i> Ask assistant</button>
                </form>
            </section>
        </div>
    `;
}

async function askDigitalTwinAssistant(event) {
    event.preventDefault();
    const input = document.getElementById('aiAssistantQuestion');
    const messages = document.getElementById('aiAssistantMessages');
    if (!input || !messages || !input.value.trim()) return;

    const question = input.value.trim();
    input.disabled = true;
    messages.insertAdjacentHTML('beforeend', `
        <div class="rounded-lg bg-white p-3 text-xs text-slate-700"><strong>You:</strong> ${escapeTwinText(question)}</div>
        <div class="rounded-lg bg-slate-900 p-3 text-xs text-cyan-100" data-assistant-pending="true"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Checking current records…</div>
    `);
    messages.scrollTop = messages.scrollHeight;
    try {
        const result = await apiCall('/ai/assistant', 'POST', { question });
        const pending = messages.querySelector('[data-assistant-pending="true"]');
        if (pending) {
            pending.removeAttribute('data-assistant-pending');
            pending.textContent = `Digital Twin Assistant: ${result.answer}`;
            const source = document.createElement('div');
            source.className = 'mt-2 text-[10px] text-cyan-300';
            source.textContent = `Source: ${result.source} · synchronized ${new Date(result.synchronization.last_synchronized_at).toLocaleTimeString()}`;
            pending.appendChild(source);
        }
    } catch (error) {
        const pending = messages.querySelector('[data-assistant-pending="true"]');
        if (pending) pending.textContent = `Unable to answer: ${error.message}`;
    } finally {
        input.disabled = false;
        input.value = '';
        input.focus();
        messages.scrollTop = messages.scrollHeight;
    }
}

async function generateAIDeptReport() {
    const out = document.getElementById('aiReportOutput');
    if (out) out.innerHTML = `<div class="p-8 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin text-3xl text-bec-orange"></i><div class="mt-3 font-semibold text-xs">Generating Department Executive Report...</div></div>`;

    try {
        const res = await apiCall('/ai/department-report', 'POST');
        if (res.success && out) {
            const r = res.report;
            out.innerHTML = `
                <div class="space-y-4 text-left">
                    <div class="flex items-center justify-between border-b pb-3">
                        <div>
                            <h3 class="text-base font-bold text-slate-900">AIML Department Executive Summary Report</h3>
                            <div class="mt-1 text-[10px] text-slate-500">Generated ${escapeTwinText(new Date(r.generated_at).toLocaleString())} · database snapshot ${escapeTwinText(new Date(r.synchronization.last_synchronized_at).toLocaleString())}</div>
                        </div>
                        <button onclick="downloadDepartmentReport(this)" class="bg-rose-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow">
                            <i class="fa-solid fa-file-pdf mr-1"></i> Download Updated PDF
                        </button>
                    </div>
                    <div class="p-4 bg-stone-50 rounded-xl border text-xs text-slate-700">
                        <div class="font-bold mb-2">Verified database statistics</div>
                        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
                            <div><div class="text-slate-500">Students</div><strong>${r.actual_statistics.total_students}</strong></div>
                            <div><div class="text-slate-500">Faculty</div><strong>${r.actual_statistics.total_faculty}</strong></div>
                            <div><div class="text-slate-500">Average CGPA</div><strong>${r.actual_statistics.avg_cgpa ?? 'Not available'}</strong></div>
                            <div><div class="text-slate-500">Attendance</div><strong>${r.actual_statistics.average_attendance_pct == null ? 'Not available' : `${r.actual_statistics.average_attendance_pct}%`}</strong></div>
                            <div><div class="text-slate-500">Verified placements</div><strong>${r.actual_statistics.verified_placements}</strong></div>
                            <div><div class="text-slate-500">Final-year placement rate</div><strong>${r.actual_statistics.placement_pct == null ? 'Not available' : `${r.actual_statistics.placement_pct}%`}</strong></div>
                            <div><div class="text-slate-500">Verified events</div><strong>${r.actual_statistics.total_events}</strong></div>
                            <div><div class="text-slate-500">Faculty publications</div><strong>${r.actual_statistics.faculty_publications}</strong></div>
                        </div>
                        <div class="mt-4 font-bold">Observations</div>
                        <ul class="mt-1 list-disc pl-5">${r.observations.map(item => `<li>${escapeTwinText(item)}</li>`).join('')}</ul>
                        <div class="mt-3 font-bold">Recommendations</div>
                        <ul class="mt-1 list-disc pl-5">${r.recommendations.map(item => `<li>${escapeTwinText(item)}</li>`).join('')}</ul>
                        <div class="mt-3 text-[10px] text-slate-500">Narrative source: ${escapeTwinText(r.narrative_source)} · ${escapeTwinText(r.reporting_period)}</div>
                    </div>
                </div>
            `;
        }
    } catch (err) { showToast(err.message, 'error'); }
}

async function downloadDepartmentReport(button) {
    if (!state.token) {
        showToast('Sign in with an HOD or Faculty account to download the department report.', 'error');
        return;
    }

    const originalContent = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Preparing report…';
    try {
        const response = await fetch('/api/pdf/department-report', {
            headers: { Authorization: `Bearer ${state.token}` }
        });
        if (!response.ok) {
            const contentType = response.headers.get('content-type') || '';
            let message = `Unable to download department report (${response.status}).`;
            if (contentType.includes('application/json')) {
                const error = await response.json();
                message = error.error || message;
            }
            throw new Error(message);
        }

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('application/pdf')) {
            throw new Error('The report service returned an unexpected file type.');
        }

        const reportBlob = await response.blob();
        const downloadUrl = URL.createObjectURL(reportBlob);
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = 'BEC_AIML_Department_Executive_Report.pdf';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
        showToast('Updated department report downloaded.', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        button.disabled = false;
        button.innerHTML = originalContent;
    }
}

// 11. EARLY STUDENT SUPPORT SYSTEM VIEW
function renderEarlySupportSystem() {
    return `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs">
                <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <i class="fa-solid fa-user-nurse text-rose-500"></i> Early Student Support System
                </h2>
                <p class="text-xs text-slate-500 mt-1">Mentoring risk indicators calculated strictly from performance and attendance.</p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                <div class="bg-white p-5 rounded-2xl border border-emerald-200 shadow-2xs">
                    <div class="font-extrabold text-emerald-800 mb-2">🟢 Normal Status</div>
                    <p class="text-slate-600">Satisfactory academic performance (CGPA >= 7.5) and attendance (>= 80%).</p>
                </div>
                <div class="bg-white p-5 rounded-2xl border border-amber-200 shadow-2xs">
                    <div class="font-extrabold text-amber-800 mb-2">🟡 Needs Attention</div>
                    <p class="text-slate-600">CGPA 6.5 - 7.5 or moderate attendance.</p>
                </div>
                <div class="bg-white p-5 rounded-2xl border border-rose-200 shadow-2xs">
                    <div class="font-extrabold text-rose-800 mb-2">🔴 Requires Mentoring</div>
                    <p class="text-slate-600">Assigned directly to Dr. Bharati M. Reshmi & faculty mentors for academic guidance.</p>
                </div>
            </div>
        </div>
    `;
}

// 12. AUDIT LOGS VIEW
function renderAuditLogsView() {
    return `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs">
                <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <i class="fa-solid fa-list-check text-bec-orange"></i> Immutable System Audit Logs
                </h2>
                <p class="text-xs text-slate-500 mt-1">Security audit logging for logins, verification actions, and document mutations.</p>
            </div>
        </div>
    `;
}

// Main View Switcher
function renderMainContent() {
    if (state.searchResults) {
        return renderSearchResults();
    }

    switch (state.activeTab) {
        case 'command_center': return renderHODCommandCenter();
        case 'verification': return renderVerificationCenter();
        case 'my_profile': return renderProfilePortal();
        case 'placements': return renderPlacementsHub();
        case 'association': return renderAssociationPortal();
        case 'online_classes': return renderOnlineClassesHub();
        case 'notifications': return renderNotificationCenter();
        case 'documents': return renderDocumentCenter();
        case 'ai_reports': return renderAIReportStudio();
        case 'early_support': return renderEarlySupportSystem();
        case 'audit_logs': return renderAuditLogsView();
        default: return renderHODCommandCenter();
    }
}

function handleSearchKey(e) {
    if (e.key === 'Enter') {
        const q = e.target.value;
        if (q) performSearch(q);
    }
}

async function performSearch(query) {
    state.searchQuery = query;
    try {
        const res = await apiCall(`/hod/global-search?q=${encodeURIComponent(query)}`);
        if (res.success) {
            state.searchResults = res.results;
            renderApp();
        }
    } catch (err) {}
}

function renderSearchResults() {
    return `
        <div class="space-y-6">
            <div class="flex items-center justify-between">
                <h2 class="text-lg font-bold text-slate-900">Search Results for "${state.searchQuery}"</h2>
                <button onclick="state.searchResults = null; state.searchQuery = ''; renderApp();" class="text-xs text-bec-orange font-bold hover:underline">
                    Clear Search
                </button>
            </div>
            <div class="bg-white p-6 rounded-2xl border border-stone-200 text-xs text-slate-700">
                Found matching records across Students, Faculty, Projects, and Placements.
            </div>
        </div>
    `;
}
