// Role-aware campus workflows that extend the Digital Twin zone system.
const CAMPUS_ZONE_CONFIG = {
  campus_hub: {
    title: 'PROJECT SHOWCASE & OPPORTUNITIES',
    icon: 'fa-briefcase',
    sub: 'Opt-in student work · Events · Approved opportunities',
  },
  mentorship: {
    title: 'ALUMNI MENTORSHIP',
    icon: 'fa-user-group',
    sub: 'Approved opt-in alumni mentors · Private requests',
  },
  course_outcomes: {
    title: 'COURSE OUTCOME TRACKING',
    icon: 'fa-chart-simple',
    sub: 'Course outcomes · PO mappings · Reviewed attainment',
  },
  lab_booking: {
    title: 'LAB BOOKING',
    icon: 'fa-calendar-check',
    sub: 'Department-managed lab resources · Approval workflow',
  },
  student_support: {
    title: 'PRIVATE STUDENT SUPPORT',
    icon: 'fa-life-ring',
    sub: 'Confidential student requests · Staff follow-up',
  },
};

ZONES.push(
  {id: 'campus_hub', label: 'Projects & Opportunities', icon: 'fa-briefcase'},
  {id: 'mentorship', label: 'Alumni Mentorship', icon: 'fa-user-group'},
  {id: 'course_outcomes', label: 'Course Outcomes', icon: 'fa-chart-simple'},
  {id: 'lab_booking', label: 'Lab Booking', icon: 'fa-calendar-check'},
  {id: 'student_support', label: 'Student Support', icon: 'fa-life-ring', authOnly: true},
);
buildZoneNav();

const originalGetZoneContent = getZoneContent;
getZoneContent = function(zone) {
  const content = {
    campus_hub: campusHubContent,
    mentorship: mentorshipContent,
    course_outcomes: courseOutcomesContent,
    lab_booking: labBookingContent,
    student_support: studentSupportContent,
  }[zone];
  return content ? content() : originalGetZoneContent(zone);
};

const originalOpenZoneModal = openZoneModal;
openZoneModal = function(zone) {
  if (zone === 'student_support' && !DT.user) {
    openLogin();
    return;
  }
  originalOpenZoneModal(zone);
  const config = CAMPUS_ZONE_CONFIG[zone];
  if (config) {
    const title = document.getElementById('modalTitle');
    const subtitle = document.getElementById('modalSub');
    const icon = document.getElementById('modalIcon');
    if (title) title.textContent = config.title;
    if (subtitle) subtitle.textContent = config.sub;
    if (icon) icon.innerHTML = `<i class="fa-solid ${config.icon}"></i>`;
  }
};

function featureCard(title, body, footer = '') {
  return `<div class="chart-box"><div class="cb-title">${esc(title)}</div>${body}${footer}</div>`;
}

function featureInput(id, label, type = 'text', placeholder = '') {
  return `<label style="display:block;font-size:9px;color:var(--text-dim);margin:7px 0 4px;">${esc(label)}
    <input id="${id}" type="${type}" placeholder="${esc(placeholder)}" style="box-sizing:border-box;width:100%;margin-top:4px;padding:8px;background:rgba(0,212,255,.04);border:1px solid var(--border);border-radius:5px;color:var(--text-primary);">
  </label>`;
}

function featureTextarea(id, label, placeholder = '') {
  return `<label style="display:block;font-size:9px;color:var(--text-dim);margin:7px 0 4px;">${esc(label)}
    <textarea id="${id}" rows="3" placeholder="${esc(placeholder)}" style="box-sizing:border-box;width:100%;margin-top:4px;padding:8px;background:rgba(0,212,255,.04);border:1px solid var(--border);border-radius:5px;color:var(--text-primary);resize:vertical;"></textarea>
  </label>`;
}

function featureSelect(id, label, options) {
  return `<label style="display:block;font-size:9px;color:var(--text-dim);margin:7px 0 4px;">${esc(label)}
    <select id="${id}" style="box-sizing:border-box;width:100%;margin-top:4px;padding:8px;background:#061426;border:1px solid var(--border);border-radius:5px;color:var(--text-primary);">
      ${options.map(option => `<option value="${esc(option)}">${esc(option)}</option>`).join('')}
    </select>
  </label>`;
}

function featureButton(label, action, color = 'var(--cyan)') {
  return `<button type="button" onclick="${action}" style="margin-top:8px;padding:8px 12px;background:rgba(0,212,255,.07);border:1px solid var(--border);border-radius:5px;color:${color};font-size:9px;cursor:pointer;">${esc(label)}</button>`;
}

function signInMessage() {
  return `<div class="chart-box" style="text-align:center;padding:24px;color:var(--text-dim);">
    Sign in to use this private workflow.
    <button onclick="openLogin()" style="display:block;margin:12px auto 0;padding:8px 16px;background:var(--bg-glass);border:1px solid var(--border);border-radius:5px;color:var(--cyan);cursor:pointer;">SIGN IN</button>
  </div>`;
}

function campusHubContent() {
  return {tabs: [
    {label: 'PROJECT SHOWCASE', content: `
      <div class="chart-box"><div class="cb-title">VERIFIED STUDENT PROJECTS</div>
        <p style="font-size:9px;color:var(--text-dim);">A project appears here only after its owner opts in and staff approve it. Author names are hidden unless the student separately consents.</p>
        <div id="showcasePublic" style="margin-top:10px;">Loading showcase…</div>
      </div>
      ${DT.user && DT.user.role === 'Student' ? '<div id="showcaseMine"></div>' : ''}
      ${DT.user && ['HOD', 'Faculty'].includes(DT.user.role) ? '<div id="showcaseReview"></div>' : ''}
    `, onRender: loadShowcase},
    {label: 'EVENTS & OPPORTUNITIES', content: `
      ${DT.user && DT.user.role === 'Student' ? '<div id="campusReminders"></div>' : ''}
      <div class="g2">
        <div class="chart-box"><div class="cb-title">APPROVED DEPARTMENT EVENTS</div><div id="campusEvents">Loading events…</div></div>
        <div class="chart-box"><div class="cb-title">OPEN OPPORTUNITIES</div><div id="campusOpportunities">Loading opportunities…</div></div>
      </div>
      ${DT.user && ['HOD', 'Faculty', 'AIML Association Coordinator'].includes(DT.user.role) ? `
        <div class="chart-box"><div class="cb-title">POST AN OPPORTUNITY</div>
          <form onsubmit="submitOpportunity(event)">
            ${featureInput('oppTitle', 'Title')}
            ${featureInput('oppOrganization', 'Organization')}
            ${featureSelect('oppCategory', 'Category', ['Internship', 'Job', 'Scholarship', 'Competition', 'Workshop', 'Other'])}
            ${featureTextarea('oppDescription', 'Description')}
            ${featureInput('oppEligibility', 'Eligibility')}
            ${featureInput('oppDeadline', 'Deadline', 'date')}
            ${featureInput('oppUrl', 'Application URL', 'url', 'https://')}
            <button type="submit" class="modal-tab" style="margin-top:8px;">SUBMIT OPPORTUNITY</button>
          </form>
        </div>
        ${['HOD', 'Faculty'].includes(DT.user.role) ? '<div id="opportunityReview"></div>' : ''}
      ` : ''}
    `, onRender: loadCampusEvents},
  ]};
}

async function loadShowcase() {
  const publicEl = document.getElementById('showcasePublic');
  if (!publicEl) return;
  try {
    const result = await api('/campus/showcase');
    publicEl.innerHTML = result.data.length ? result.data.map(project => `
      <article style="padding:10px 0;border-bottom:1px solid var(--border);">
        <strong style="color:var(--text-primary);">${esc(project.title)}</strong>
        <div style="font-size:8px;color:var(--text-muted);">${esc(project.technologies)}</div>
        <p style="font-size:9px;color:var(--text-dim);">${esc(project.description)}</p>
        <div style="font-size:8px;color:var(--cyan);">${project.author ? `By ${esc(project.author)}` : 'Student project team'}</div>
        ${safeFeatureLink(project.github_url, 'GitHub')}${safeFeatureLink(project.live_demo_url, 'Live demo')}
      </article>
    `).join('') : '<div style="font-size:9px;color:var(--text-muted);">No projects have been approved for public showcase yet.</div>';
  } catch (error) {
    publicEl.innerHTML = featureError(error);
  }

  if (DT.user && DT.user.role === 'Student') await loadMyShowcase();
  if (DT.user && ['HOD', 'Faculty'].includes(DT.user.role)) await loadShowcaseReview();
}

function safeFeatureLink(url, label) {
  if (!url) return '';
  try {
    const parsed = new URL(url, window.location.origin);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    return `<a href="${esc(parsed.href)}" target="_blank" rel="noopener noreferrer" style="margin-right:10px;font-size:8px;color:var(--cyan);">${esc(label)}</a>`;
  } catch (error) {
    return '';
  }
}

async function loadMyShowcase() {
  const el = document.getElementById('showcaseMine');
  if (!el) return;
  try {
    const [mine, profile] = await Promise.all([
      api('/campus/showcase/mine'),
      api('/student/profile'),
    ]);
    el.innerHTML = `<div class="chart-box"><div class="cb-title">YOUR VERIFIED PROJECTS</div>
      ${mine.data.map(item => `<div style="font-size:9px;padding:5px 0;border-bottom:1px solid var(--border);">${esc(item.title)} · project: ${esc(item.project_status)} · showcase: ${esc(item.showcase_status || 'Not requested')}</div>`).join('')}
      ${profile.projects.filter(project => project.verification_status === 'Approved').map(project => `
        <form onsubmit="submitShowcaseRequest(event,${project.id})" style="padding:8px 0;border-bottom:1px solid var(--border);">
          <strong style="font-size:9px;">${esc(project.title)}</strong>
          <label style="display:block;font-size:8px;color:var(--text-dim);margin-top:5px;"><input type="checkbox" name="showAuthor"> I consent to display my name with this project</label>
          ${featureButton('REQUEST PUBLIC SHOWCASE', "this.closest('form').requestSubmit()")}
        </form>
      `).join('')}
      ${profile.projects.some(project => project.verification_status === 'Approved') ? '' : '<p style="font-size:8px;color:var(--text-muted);">Your approved projects will appear here when available.</p>'}
    </div>`;
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function submitShowcaseRequest(event, projectId) {
  event.preventDefault();
  const consent = event.currentTarget.querySelector('[name="showAuthor"]').checked;
  try {
    await api('/campus/showcase', 'POST', {project_id: projectId, show_author: consent});
    toast('Showcase request submitted for review.', 'success');
    await loadShowcase();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadShowcaseReview() {
  const el = document.getElementById('showcaseReview');
  if (!el) return;
  try {
    const result = await api('/campus/showcase/requests');
    el.innerHTML = `<div class="chart-box"><div class="cb-title">PROJECT SHOWCASE REVIEW</div>
      ${result.data.map(item => `<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:9px;">
        ${esc(item.project_title)} · ${esc(item.student_name)} · author consent: ${item.show_author ? 'yes' : 'no'} · ${esc(item.status)}
        ${item.status === 'Submitted' ? `<div>${featureButton('APPROVE', `reviewShowcase(${item.id},'Approved')`, 'var(--green)')}${featureButton('REJECT', `reviewShowcase(${item.id},'Rejected')`, 'var(--red-alert)')}</div>` : ''}
      </div>`).join('') || '<p style="font-size:9px;color:var(--text-muted);">No showcase requests.</p>'}
    </div>`;
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function reviewShowcase(id, status) {
  try {
    await api(`/campus/showcase/requests/${id}`, 'PATCH', {status});
    toast(`Showcase request ${status.toLowerCase()}.`, 'success');
    await loadShowcase();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadCampusEvents() {
  const eventsEl = document.getElementById('campusEvents');
  const opportunitiesEl = document.getElementById('campusOpportunities');
  if (!eventsEl || !opportunitiesEl) return;
  try {
    const [events, opportunities] = await Promise.all([
      api('/campus/events'),
      api('/campus/opportunities'),
    ]);
    eventsEl.innerHTML = events.data.map(item => `
      <div style="padding:8px 0;border-bottom:1px solid var(--border);">
        <strong style="font-size:9px;">${esc(item.title)}</strong>
        <div style="font-size:8px;color:var(--cyan);">${esc(item.event_date)} · ${esc(item.time_str)} · ${esc(item.venue)}</div>
        <p style="font-size:8px;color:var(--text-dim);">${esc(item.description)}</p>
        ${DT.user && DT.user.role === 'Student' ? featureButton('REGISTER', `registerCampusEvent(${item.id})`) : ''}
      </div>`).join('') || '<p style="font-size:9px;color:var(--text-muted);">No approved events are listed.</p>';
    opportunitiesEl.innerHTML = opportunities.data.map(item => `
      <div style="padding:8px 0;border-bottom:1px solid var(--border);">
        <strong style="font-size:9px;">${esc(item.title)}</strong>
        <div style="font-size:8px;color:var(--cyan);">${esc(item.organization)} · ${esc(item.category)}${item.deadline ? ` · closes ${esc(item.deadline)}` : ''}</div>
        <p style="font-size:8px;color:var(--text-dim);">${esc(item.description)}</p>
        ${safeFeatureLink(item.application_url, 'Apply externally')}
        ${DT.user && DT.user.role === 'Student' ? featureButton('SAVE / APPLY', `applyForOpportunity(${item.id})`) : ''}
      </div>`).join('') || '<p style="font-size:9px;color:var(--text-muted);">No open opportunities are listed.</p>';
    if (DT.user && DT.user.role === 'Student') await loadCampusReminders();
    if (DT.user && ['HOD', 'Faculty'].includes(DT.user.role)) await loadOpportunityReview();
  } catch (error) {
    eventsEl.innerHTML = featureError(error);
    opportunitiesEl.innerHTML = featureError(error);
  }
}

async function loadCampusReminders() {
  const el = document.getElementById('campusReminders');
  if (!el) return;
  try {
    const result = await api('/campus/events/reminders');
    el.innerHTML = `<div class="chart-box"><div class="cb-title">YOUR NEXT 7 DAYS</div>
      ${result.data.map(item => `<div style="font-size:9px;padding:4px 0;">${esc(item.title)} · ${esc(item.event_date)}</div>`).join('') || '<div style="font-size:8px;color:var(--text-muted);">No registered events or deadlines in the next 7 days.</div>'}
    </div>`;
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function registerCampusEvent(id) {
  try {
    const result = await api(`/campus/events/${id}/register`, 'POST', {});
    toast(result.message, 'success');
    await loadCampusReminders();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function applyForOpportunity(id) {
  try {
    const result = await api(`/campus/opportunities/${id}/apply`, 'POST', {});
    toast(result.message, 'success');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function submitOpportunity(event) {
  event.preventDefault();
  const value = id => document.getElementById(id).value.trim();
  const payload = {
    title: value('oppTitle'),
    organization: value('oppOrganization'),
    category: value('oppCategory'),
    description: value('oppDescription'),
    eligibility: value('oppEligibility'),
    deadline: value('oppDeadline') || null,
    application_url: value('oppUrl') || null,
  };
  try {
    const result = await api('/campus/opportunities', 'POST', payload);
    toast(`Opportunity submitted (${result.status}).`, 'success');
    event.currentTarget.reset();
    await loadCampusEvents();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadOpportunityReview() {
  const el = document.getElementById('opportunityReview');
  if (!el) return;
  try {
    const result = await api('/campus/opportunities/manage');
    el.innerHTML = `<div class="chart-box"><div class="cb-title">OPPORTUNITY REVIEW</div>
      ${result.data.map(item => `<div style="font-size:9px;padding:5px 0;">${esc(item.title)} · ${esc(item.status)}
        ${item.status === 'Submitted' ? `${featureButton('APPROVE', `reviewOpportunity(${item.id},'Approved')`, 'var(--green)')}${featureButton('REJECT', `reviewOpportunity(${item.id},'Rejected')`, 'var(--red-alert)')}` : ''}
      </div>`).join('') || '<p style="font-size:8px;color:var(--text-muted);">No opportunities to review.</p>'}
    </div>`;
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function reviewOpportunity(id, status) {
  try {
    await api(`/campus/opportunities/${id}/review`, 'PATCH', {status});
    toast(`Opportunity ${status.toLowerCase()}.`, 'success');
    await loadCampusEvents();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function mentorshipContent() {
  if (!DT.user) return {tabs: [{label: 'SIGN IN', content: signInMessage()}]};
  let content = '';
  if (DT.user.role === 'Student') {
    content = '<div id="mentorDirectory">Loading approved mentors…</div><div id="myMentorshipRequests"></div>';
  } else if (DT.user.role === 'Alumni') {
    content = `<div class="chart-box"><div class="cb-title">OFFER ALUMNI MENTORSHIP</div>
      <p style="font-size:8px;color:var(--text-dim);">Your profile is public to students only after staff approval. Email, USN, and proof documents are never shown.</p>
      <form onsubmit="submitMentorProfile(event)">
        ${featureTextarea('mentorBio', 'Mentor bio')}
        ${featureInput('mentorExpertise', 'Expertise (comma-separated)')}
        ${featureInput('mentorCapacity', 'Maximum active requests', 'number')}
        <label style="display:block;font-size:8px;margin-top:8px;"><input id="mentorOptIn" type="checkbox" checked> I consent to show my profile to students</label>
        <label style="display:block;font-size:8px;margin-top:6px;"><input id="mentorAccepting" type="checkbox" checked> Accepting new requests</label>
        <button type="submit" class="modal-tab" style="margin-top:8px;">SAVE CONSENT / SUBMIT FOR REVIEW</button>
      </form>
    </div><div id="myMentorshipRequests"></div>`;
  } else if (['HOD', 'Faculty'].includes(DT.user.role)) {
    content = '<div id="mentorReview">Loading alumni profiles…</div>';
  } else {
    content = '<div class="chart-box">Mentorship workflows are available to students, verified alumni, and staff reviewers.</div>';
  }
  return {tabs: [{label: 'MENTOR NETWORK', content, onRender: loadMentorship}]};
}

async function loadMentorship() {
  if (!DT.user) return;
  if (DT.user.role === 'Student') {
    const directory = document.getElementById('mentorDirectory');
    if (!directory) return;
    try {
      const [mentors, requests] = await Promise.all([
        api('/campus/mentorship/mentors'),
        api('/campus/mentorship/requests'),
      ]);
      directory.innerHTML = `<div class="g2">${mentors.data.map(mentor => `
        <div class="chart-box"><div class="cb-title">${esc(mentor.name)}</div>
          <div style="font-size:8px;color:var(--cyan);">${esc(mentor.job_role || '')}${mentor.company ? ` · ${esc(mentor.company)}` : ''}</div>
          <div style="font-size:8px;color:var(--text-muted);">AIML alumni · ${esc(mentor.graduation_year)}</div>
          <p style="font-size:8px;color:var(--text-dim);">${esc(mentor.bio)}</p>
          <div style="font-size:8px;color:var(--purple);">${esc(mentor.expertise)}</div>
          <form onsubmit="submitMentorshipRequest(event,${mentor.id})">
            ${featureInput(`mentorTopic${mentor.id}`, 'Request topic')}
            ${featureTextarea(`mentorMessage${mentor.id}`, 'Message')}
            <button type="submit" class="modal-tab">REQUEST MENTORSHIP</button>
          </form>
        </div>`).join('')}</div>${mentors.data.length ? '' : '<div class="chart-box">No approved mentors are currently accepting requests.</div>'}`;
      const requestEl = document.getElementById('myMentorshipRequests');
      if (requestEl) requestEl.innerHTML = `<div class="chart-box"><div class="cb-title">YOUR REQUESTS</div>${requests.data.map(item => `<div style="font-size:8px;padding:4px 0;">${esc(item.mentor_name)} · ${esc(item.topic)} · ${esc(item.status)}${item.response ? ` — ${esc(item.response)}` : ''}</div>`).join('') || '<div style="font-size:8px;color:var(--text-muted);">No requests yet.</div>'}</div>`;
    } catch (error) {
      directory.innerHTML = featureError(error);
    }
  } else if (DT.user.role === 'Alumni') {
    await loadMyMentorshipRequests();
  } else {
    await loadMentorReview();
  }
}

async function loadMyMentorshipRequests() {
  const el = document.getElementById('myMentorshipRequests');
  if (!el) return;
  try {
    const result = await api('/campus/mentorship/requests');
    el.innerHTML = `<div class="chart-box"><div class="cb-title">INCOMING REQUESTS</div>
      ${result.data.map(item => `<div style="font-size:9px;padding:8px 0;border-bottom:1px solid var(--border);">${esc(item.student_name)} · ${esc(item.topic)}<p>${esc(item.message)}</p>
        ${item.status === 'Pending' ? `${featureInput(`mentorResponse${item.id}`, 'Optional response')}${featureButton('ACCEPT', `respondMentorship(${item.id},'Accepted')`, 'var(--green)')}${featureButton('DECLINE', `respondMentorship(${item.id},'Declined')`, 'var(--red-alert)')}` : esc(item.status)}
      </div>`).join('') || '<div style="font-size:8px;color:var(--text-muted);">No incoming requests.</div>'}
    </div>`;
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function submitMentorProfile(event) {
  event.preventDefault();
  const payload = {
    bio: document.getElementById('mentorBio').value.trim(),
    expertise: document.getElementById('mentorExpertise').value.trim(),
    capacity: Number(document.getElementById('mentorCapacity').value || 3),
    opted_in: document.getElementById('mentorOptIn').checked,
    is_accepting_requests: document.getElementById('mentorAccepting').checked,
  };
  try {
    const result = await api('/campus/mentorship/profile', 'POST', payload);
    toast(`Mentor profile submitted (${result.status}).`, 'success');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function submitMentorshipRequest(event, mentorId) {
  event.preventDefault();
  const payload = {
    mentor_id: mentorId,
    topic: document.getElementById(`mentorTopic${mentorId}`).value.trim(),
    message: document.getElementById(`mentorMessage${mentorId}`).value.trim(),
  };
  try {
    await api('/campus/mentorship/requests', 'POST', payload);
    toast('Mentorship request sent privately.', 'success');
    await loadMentorship();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function respondMentorship(id, status) {
  const response = document.getElementById(`mentorResponse${id}`)?.value || '';
  try {
    await api(`/campus/mentorship/requests/${id}`, 'PATCH', {status, response});
    toast('Mentorship request updated.', 'success');
    await loadMyMentorshipRequests();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadMentorReview() {
  const el = document.getElementById('mentorReview');
  if (!el) return;
  try {
    const result = await api('/campus/mentorship/profiles');
    el.innerHTML = `<div class="chart-box"><div class="cb-title">ALUMNI MENTOR APPROVAL</div>
      ${result.data.map(item => `<div style="font-size:9px;padding:5px 0;">${esc(item.name)} · ${esc(item.expertise)} · ${esc(item.status)}
        ${item.status === 'Submitted' ? `${featureButton('APPROVE', `reviewMentor(${item.id},'Approved')`, 'var(--green)')}${featureButton('REJECT', `reviewMentor(${item.id},'Rejected')`, 'var(--red-alert)')}` : ''}
      </div>`).join('') || '<p style="font-size:8px;color:var(--text-muted);">No profiles submitted.</p>'}
    </div>`;
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function reviewMentor(id, status) {
  try {
    await api(`/campus/mentorship/profiles/${id}/review`, 'PATCH', {status});
    toast(`Mentor profile ${status.toLowerCase()}.`, 'success');
    await loadMentorReview();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function courseOutcomesContent() {
  const staff = DT.user && ['HOD', 'Faculty'].includes(DT.user.role);
  return {tabs: [{
    label: 'OUTCOMES & ATTAINMENT',
    content: `
      <p style="font-size:8px;color:var(--text-muted);">Attainment figures appear only after HOD review. Course and PO mappings are entered by department staff.</p>
      <div id="outcomeSummary">Loading outcomes…</div>
      ${staff ? `<div class="chart-box"><div class="cb-title">ADD COURSE & COURSE OUTCOME</div>
        <form onsubmit="submitCourseOutcome(event)">
          ${featureInput('courseCode', 'Course code')}
          ${featureInput('courseTitle', 'Course title')}
          ${featureInput('courseSemester', 'Semester (1-8)', 'number')}
          ${featureInput('courseOutcomeCode', 'Outcome code (e.g. CO1)')}
          ${featureTextarea('courseOutcomeDescription', 'Outcome description')}
          ${featureInput('courseOutcomePOs', 'Mapped program outcomes (comma-separated)', 'text', 'PO1, PO2')}
          <button type="submit" class="modal-tab" style="margin-top:8px;">SAVE MAPPING</button>
        </form>
      </div>
      <div id="attainmentPending"></div>` : ''}
    `,
    onRender: loadCourseOutcomes,
  }]};
}

async function loadCourseOutcomes() {
  const el = document.getElementById('outcomeSummary');
  if (!el) return;
  try {
    const result = await api('/campus/outcomes');
    el.innerHTML = `<div class="g2">${result.program_outcomes.map(item => `
      <div class="stat-mini"><div class="sm-val" style="color:var(--cyan);">${esc(item.average_attainment_percent)}%</div><div class="sm-label">${esc(item.po_code)} · ${esc(item.approved_records)} APPROVED RECORDS</div></div>
    `).join('')}</div>${result.courses.map(course => `
      <div class="chart-box"><div class="cb-title">${esc(course.code)} · ${esc(course.title)} · SEM ${esc(course.semester)}</div>
        ${course.outcomes.map(outcome => `<div style="padding:6px 0;border-bottom:1px solid var(--border);font-size:8px;">
          <strong>${esc(outcome.code)}</strong> — ${esc(outcome.description)}
          <div style="color:var(--text-muted);">Mapped to ${esc(outcome.program_outcomes.join(', '))}</div>
          ${outcome.attainments.map(item => `<div style="color:var(--green);">${esc(item.academic_term)} · ${esc(item.attainment_percent)}%</div>`).join('')}
          ${DT.user && ['HOD', 'Faculty'].includes(DT.user.role) ? `<div>${featureInput(`attainmentTerm${outcome.id}`, 'Academic term')}${featureInput(`attainmentValue${outcome.id}`, 'Attainment %', 'number')}${featureButton('SUBMIT FOR HOD REVIEW', `submitAttainment(${outcome.id})`)}</div>` : ''}
        </div>`).join('')}
      </div>`).join('') || '<div class="chart-box">No course outcomes entered yet.</div>'}`;
    if (DT.user && DT.user.role === 'HOD') await loadPendingAttainments();
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function submitCourseOutcome(event) {
  event.preventDefault();
  const values = id => document.getElementById(id).value.trim();
  const payload = {
    code: values('courseCode'),
    title: values('courseTitle'),
    semester: Number(values('courseSemester')),
    outcomes: [{
      code: values('courseOutcomeCode'),
      description: values('courseOutcomeDescription'),
      program_outcomes: values('courseOutcomePOs').split(',').map(value => value.trim()).filter(Boolean),
    }],
  };
  try {
    await api('/campus/outcomes/courses', 'POST', payload);
    toast('Course outcome mapping saved.', 'success');
    await loadCourseOutcomes();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function submitAttainment(outcomeId) {
  const term = document.getElementById(`attainmentTerm${outcomeId}`).value.trim();
  const percent = Number(document.getElementById(`attainmentValue${outcomeId}`).value);
  try {
    await api('/campus/outcomes/attainment', 'POST', {
      course_outcome_id: outcomeId,
      academic_term: term,
      attainment_percent: percent,
    });
    toast('Attainment submitted for HOD review.', 'success');
    await loadCourseOutcomes();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadPendingAttainments() {
  const el = document.getElementById('attainmentPending');
  if (!el) return;
  try {
    const result = await api('/campus/outcomes/attainment/pending');
    el.innerHTML = `<div class="chart-box"><div class="cb-title">ATTAINMENT REVIEW QUEUE</div>
      ${result.data.map(item => `<div style="font-size:9px;padding:6px 0;">${esc(item.course_code)} · ${esc(item.outcome_code)} · ${esc(item.academic_term)} · ${esc(item.attainment_percent)}% · ${esc(item.submitted_by)}
        ${featureButton('APPROVE', `reviewAttainment(${item.id},'Approved')`, 'var(--green)')}${featureButton('REJECT', `reviewAttainment(${item.id},'Rejected')`, 'var(--red-alert)')}
      </div>`).join('') || '<div style="font-size:8px;color:var(--text-muted);">No pending submissions.</div>'}
    </div>`;
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function reviewAttainment(id, status) {
  try {
    await api(`/campus/outcomes/attainment/${id}/review`, 'PATCH', {status});
    toast(`Attainment ${status.toLowerCase()}.`, 'success');
    await loadCourseOutcomes();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function labBookingContent() {
  const staff = DT.user && ['HOD', 'Faculty'].includes(DT.user.role);
  const member = DT.user && ['Student', 'HOD', 'Faculty'].includes(DT.user.role);
  return {tabs: [{
    label: 'LAB RESOURCES & BOOKINGS',
    content: `
      <div id="labResources">Loading department-managed lab resources…</div>
      ${staff ? `<div class="chart-box"><div class="cb-title">ADD A LAB RESOURCE</div>
        <form onsubmit="submitLabResource(event)">
          ${featureInput('labName', 'Lab / resource name')}
          ${featureInput('labLocation', 'Location')}
          ${featureInput('labCapacity', 'Capacity', 'number')}
          ${featureTextarea('labDescription', 'Description')}
          <button type="submit" class="modal-tab" style="margin-top:8px;">ADD RESOURCE</button>
        </form>
      </div>` : ''}
      ${member ? `<div class="chart-box"><div class="cb-title">REQUEST A BOOKING</div>
        <form onsubmit="submitLabBooking(event)">
          ${featureSelect('labResource', 'Lab resource', ['Loading…'])}
          ${featureInput('labStart', 'Start time', 'datetime-local')}
          ${featureInput('labEnd', 'End time', 'datetime-local')}
          ${featureTextarea('labPurpose', 'Purpose')}
          <button type="submit" class="modal-tab" style="margin-top:8px;">REQUEST BOOKING</button>
        </form>
      </div><div id="labBookings"></div>` : signInMessage()}
    `,
    onRender: loadLabBooking,
  }]};
}

async function loadLabBooking() {
  const resourceEl = document.getElementById('labResources');
  if (!resourceEl) return;
  try {
    const result = await api('/campus/labs/resources');
    resourceEl.innerHTML = `<div class="g2">${result.data.map(item => `
      <div class="chart-box"><div class="cb-title">${esc(item.name)}</div><div style="font-size:8px;color:var(--cyan);">${esc(item.location)} · capacity ${esc(item.capacity)}</div><p style="font-size:8px;color:var(--text-dim);">${esc(item.description || '')}</p></div>
    `).join('') || '<div class="chart-box">No lab resources have been entered by department staff.</div>'}</div>`;
    const select = document.getElementById('labResource');
    if (select) select.innerHTML = result.data.map(item => `<option value="${item.id}">${esc(item.name)} — ${esc(item.location)}</option>`).join('') || '<option value="">No resources available</option>';
  } catch (error) {
    resourceEl.innerHTML = featureError(error);
  }
  if (DT.user && ['Student', 'HOD', 'Faculty'].includes(DT.user.role)) await loadLabBookings();
}

async function submitLabResource(event) {
  event.preventDefault();
  const value = id => document.getElementById(id).value.trim();
  try {
    await api('/campus/labs/resources', 'POST', {
      name: value('labName'),
      location: value('labLocation'),
      capacity: Number(value('labCapacity')),
      description: value('labDescription'),
    });
    toast('Lab resource added.', 'success');
    event.currentTarget.reset();
    await loadLabBooking();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function submitLabBooking(event) {
  event.preventDefault();
  const start = document.getElementById('labStart').value;
  const end = document.getElementById('labEnd').value;
  try {
    await api('/campus/labs/bookings', 'POST', {
      resource_id: Number(document.getElementById('labResource').value),
      starts_at: new Date(start).toISOString(),
      ends_at: new Date(end).toISOString(),
      purpose: document.getElementById('labPurpose').value.trim(),
    });
    toast('Booking request submitted.', 'success');
    event.currentTarget.reset();
    await loadLabBookings();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadLabBookings() {
  const el = document.getElementById('labBookings');
  if (!el) return;
  try {
    const result = await api('/campus/labs/bookings');
    el.innerHTML = `<div class="chart-box"><div class="cb-title">BOOKING REQUESTS</div>
      ${result.data.map(item => `<div style="font-size:8px;padding:6px 0;border-bottom:1px solid var(--border);">
        ${esc(item.resource_name)} · ${esc(new Date(item.starts_at).toLocaleString())}–${esc(new Date(item.ends_at).toLocaleTimeString())} · ${esc(item.status)} · ${esc(item.purpose)}
        ${['HOD', 'Faculty'].includes(DT.user.role) && item.status === 'Pending' ? `${featureButton('APPROVE', `updateLabBooking(${item.id},'Approved')`, 'var(--green)')}${featureButton('REJECT', `updateLabBooking(${item.id},'Rejected')`, 'var(--red-alert)')}` : ''}
        ${DT.user.role === 'Student' && item.status === 'Pending' ? featureButton('CANCEL', `updateLabBooking(${item.id},'Cancelled')`, 'var(--amber)') : ''}
      </div>`).join('') || '<div style="font-size:8px;color:var(--text-muted);">No bookings found.</div>'}
    </div>`;
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function updateLabBooking(id, status) {
  try {
    await api(`/campus/labs/bookings/${id}`, 'PATCH', {status});
    toast(`Booking ${status.toLowerCase()}.`, 'success');
    await loadLabBookings();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function studentSupportContent() {
  if (!DT.user) return {tabs: [{label: 'SIGN IN', content: signInMessage()}]};
  const staff = ['HOD', 'Faculty'].includes(DT.user.role);
  const content = staff ? '<div id="supportTickets">Loading private queue…</div>' : `
    <div class="chart-box"><div class="cb-title">SEND A PRIVATE REQUEST</div>
      <p style="font-size:8px;color:var(--text-dim);">Only you and authorized HOD/Faculty can read your request.</p>
      <form onsubmit="submitSupportTicket(event)">
        ${featureSelect('supportCategory', 'Category', ['Academic', 'Placement', 'Technical', 'Wellbeing', 'Other'])}
        ${featureInput('supportSubject', 'Subject')}
        ${featureTextarea('supportDescription', 'How can the department help?')}
        <button type="submit" class="modal-tab" style="margin-top:8px;">SUBMIT PRIVATE REQUEST</button>
      </form>
    </div><div id="supportTickets">Loading your requests…</div>`;
  return {tabs: [{label: staff ? 'STAFF TICKET QUEUE' : 'PRIVATE SUPPORT', content, onRender: loadSupportTickets}]};
}

async function loadSupportTickets() {
  const el = document.getElementById('supportTickets');
  if (!el) return;
  try {
    const result = await api('/campus/support/tickets');
    el.innerHTML = `<div class="chart-box"><div class="cb-title">${['HOD', 'Faculty'].includes(DT.user.role) ? 'PRIVATE SUPPORT QUEUE' : 'YOUR REQUESTS'}</div>
      ${result.data.map(item => `<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:8px;">
        <strong>${esc(item.subject)}</strong> · ${esc(item.category)} · ${esc(item.status)}${['HOD', 'Faculty'].includes(DT.user.role) ? ` · ${esc(item.requester_name)}` : ''}
        <p style="color:var(--text-dim);">${esc(item.description)}</p>${item.resolution ? `<p style="color:var(--green);">Staff: ${esc(item.resolution)}</p>` : ''}
        ${['HOD', 'Faculty'].includes(DT.user.role) && !['Resolved', 'Closed'].includes(item.status) ? `
          ${featureInput(`ticketResolution${item.id}`, 'Staff response / resolution')}
          ${featureButton('MARK IN PROGRESS', `updateSupportTicket(${item.id},'In Progress')`)}
          ${featureButton('RESOLVE', `updateSupportTicket(${item.id},'Resolved')`, 'var(--green)')}
        ` : ''}
      </div>`).join('') || '<div style="font-size:8px;color:var(--text-muted);">No support requests.</div>'}
    </div>`;
  } catch (error) {
    el.innerHTML = featureError(error);
  }
}

async function submitSupportTicket(event) {
  event.preventDefault();
  const payload = {
    category: document.getElementById('supportCategory').value,
    subject: document.getElementById('supportSubject').value.trim(),
    description: document.getElementById('supportDescription').value.trim(),
  };
  try {
    await api('/campus/support/tickets', 'POST', payload);
    toast('Private support request submitted.', 'success');
    event.currentTarget.reset();
    await loadSupportTickets();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function updateSupportTicket(id, status) {
  const resolution = document.getElementById(`ticketResolution${id}`).value.trim();
  try {
    await api(`/campus/support/tickets/${id}`, 'PATCH', {status, resolution});
    toast('Support request updated.', 'success');
    await loadSupportTickets();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function featureError(error) {
  return `<div style="font-size:9px;color:var(--red-alert);padding:8px;">Unable to load this section: ${esc(error.message)}</div>`;
}
