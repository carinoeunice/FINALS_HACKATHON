// ConcernTrack Core Logic
// Data Models
const CONCERNS_KEY = 'concerntrack_concerns';
const AUDIT_KEY = 'concerntrack_audit';
const USERS_KEY = 'concerntrack_users';

let concerns = JSON.parse(localStorage.getItem(CONCERNS_KEY)) || [];
let auditLog = JSON.parse(localStorage.getItem(AUDIT_KEY)) || [];
let currentUser = { role: 'student', id: 'stu1' }; // Sim login

// Status workflow
const STATUS_FLOW = {
    Submitted: ['Routed'],
    Routed: ['Read'],
    Read: ['Screened'],
    Screened: ['Resolved', 'Escalated'],
    Resolved: [],
    Escalated: []
};

// Enhanced routing with program mapping
const ROUTING_MAP = {
    Academic: {
        general: 'Academic Dept',
        CS: 'Academic-CS Dept',
        BSIT: 'Academic-IT Dept',
        BSBA: 'Academic-Business Dept',
        BSED: 'Academic-Education Dept',
        BSN: 'Academic-Nursing Dept',
        BSA: 'Academic-Accountancy Dept'
    },
    Financial: 'Finance Dept',
    Welfare: 'Student Welfare Dept'
};

// Program options for each category (used to dynamically populate the Program dropdown)
const PROGRAM_OPTIONS = {
    Academic: ['CS', 'BSIT', 'BSBA', 'BSED', 'BSN', 'BSA', 'Other'],
    Financial: ['Cashier', 'Registrar'],
    Welfare: ['Clinic', 'OSA', 'Guidance']
};

function populateProgramOptions(category) {
    const programSelect = document.getElementById('program');
    if (!programSelect) return;

    const options = PROGRAM_OPTIONS[category] || [];

    // Only show program choices for Academic; hide for others (Financial/Welfare)
    if (category === 'Academic') {
        programSelect.style.display = '';
        programSelect.innerHTML = '<option value="">Select Program</option>' +
            options.map(p => `<option value="${p}">${p}</option>`).join('');
    } else {
        programSelect.style.display = 'none';
        programSelect.innerHTML = '<option value="">(Not required)</option>';
    }

    // Keep the previously selected value if still valid
    const existingValue = programSelect.value;
    if (existingValue && options.includes(existingValue)) {
        programSelect.value = existingValue;
    }
}

function getDepartment(category, program) {
    const map = ROUTING_MAP[category];
    if (typeof map === 'object') {
        return map[program] || map.general || 'Academic Dept';
    }
    return map;
}

// Init app
document.addEventListener('DOMContentLoaded', initApp);

function initApp() {
    loadData();
    setupSLATimer();

    const hasStudentView = !!document.getElementById('concernForm');
    const hasAdminView = !!document.getElementById('adminConcerns');

    if (hasStudentView) {
        setupEventListeners();
        populateProgramOptions(document.getElementById('category')?.value);
        renderStudentView();
    }

    if (hasAdminView) {
        renderAdminView();
        if (typeof updateMetrics === 'function') updateMetrics();
    }
}

// Event Listeners
function setupEventListeners() {
    const concernForm = document.getElementById('concernForm');
    if (concernForm) {
        concernForm.addEventListener('submit', handleSubmit);
    }

    const categorySelect = document.getElementById('category');
    if (categorySelect) {
        categorySelect.addEventListener('change', (e) => {
            populateProgramOptions(e.target.value);
        });
    }
}

function handleSubmit(e) {
    e.preventDefault();
    
    const formData = {
        id: Date.now().toString(),
        category: document.getElementById('category').value,
        program: document.getElementById('program').value,
        description: document.getElementById('description').value,
        attachment: document.getElementById('attachment').files[0]?.name || null,
        anonymous: document.getElementById('anonymous').checked,
        status: 'Submitted',
        department: getDepartment(document.getElementById('category').value, document.getElementById('program').value),
        timestamps: { submitted: Date.now() },
        studentId: currentUser.id,
        history: []
    };
    
    concerns.unshift(formData);
    saveData();
    
    logAudit('concern_submitted', formData.id, currentUser);
    showNotification('Concern submitted successfully!');
    
    // Auto-route
    setTimeout(() => {
        updateStatus(formData.id, 'Routed');
        logAudit('concern_routed', formData.id, { role: 'system' });
        showNotification('Concern routed to ' + formData.department);
    }, 2000);
    
    e.target.reset();
    if (document.getElementById('studentConcerns')) renderStudentView();
}

function updateStatus(concernId, newStatus, actor = currentUser) {
    const concern = concerns.find(c => c.id === concernId);
    if (!concern || !STATUS_FLOW[concern.status].includes(newStatus)) return;
    
    concern.status = newStatus;
    concern.timestamps[newStatus.toLowerCase()] = Date.now();
    concern.history.push({ status: newStatus, timestamp: Date.now(), actor });
    
    saveData();
    logAudit(`concern_${newStatus.toLowerCase()}`, concernId, actor);
    
    // Notification
    showNotification(`Concern #${concernId.slice(-4)}: ${newStatus}`);
    
    if (document.getElementById('studentConcerns')) renderStudentView();
    if (document.getElementById('adminConcerns')) {
        renderAdminView();
        if (typeof updateMetrics === 'function') updateMetrics();
    }
}

function renderStudentView() {
    const container = document.getElementById('studentConcerns');
    if (!container) return;

    const userConcerns = concerns.filter(c => c.studentId === currentUser.id);
    container.innerHTML = userConcerns.map(c => `
        <div class="concern-card">
            <div class="concern-header">
                <strong>#${c.id.slice(-4)} - ${c.category}</strong>
                <span class="status ${c.status}">${c.status}</span>
            </div>
            <p>${c.description.substring(0, 150)}...</p>
            ${c.attachment ? `<small>📎 ${c.attachment}</small>` : ''}
            ${c.anonymous ? '<small>👤 Anonymous</small>' : ''}
            <div class="concern-timestamps">
                Submitted: ${formatDate(c.timestamps.submitted)}
                ${c.history.map(h => `<br><small>${h.status} by ${h.actor.role || 'system'} - ${formatDate(h.timestamp)}</small>`).join('')}
            </div>
        </div>
    `).join('');
}

function renderAdminView() {
    const container = document.getElementById('adminConcerns');
    
    container.innerHTML = concerns.map(c => {
        const nextStatuses = STATUS_FLOW[c.status];
        return `
            <div class="concern-card">
                <div class="concern-header">
                    <strong>#${c.id.slice(-4)} ${c.category} → ${c.department}</strong>
                    <span class="status ${c.status}">${c.status}</span>
                </div>
                <p>${c.description}</p>
                ${c.attachment && `<small>📎 ${c.attachment}</small>`}
                <div class="status-buttons">
                    ${nextStatuses.map(s => 
                        `<button class="status-btn enabled" onclick="updateStatus('${c.id}', '${s}')">${s}</button>`
                    ).join('')}
                    <button class="delete-btn" onclick="deleteConcern('${c.id}')">Delete</button>
                </div>
                <small>${formatDate(c.timestamps.submitted)}</small>
            </div>
        `;
    }).join('');
}

function deleteConcern(concernId) {
    const index = concerns.findIndex(c => c.id === concernId);
    if (index === -1) return;

    concerns.splice(index, 1);
    saveData();
    showNotification(`Concern #${concernId.slice(-4)} deleted.`);

    if (document.getElementById('adminConcerns')) {
        renderAdminView();
        if (typeof updateMetrics === 'function') updateMetrics();
    }
}


function logAudit(action, resourceId, actor) {
    const log = {
        id: Date.now().toString(),
        timestamp: Date.now(),
        action,
        resourceId,
        actor: actor.role || actor
    };
    auditLog.unshift(log);
    localStorage.setItem(AUDIT_KEY, JSON.stringify(auditLog.slice(0, 1000))); // Limit size
}

function saveData() {
    localStorage.setItem(CONCERNS_KEY, JSON.stringify(concerns.slice(0, 1000)));
}

function loadData() {
    // Load 50+ demo data using data.js
    if (concerns.length === 0) {
        if (typeof generateDemoData === 'function') {
            concerns = generateDemoData();
        } else {
            // Fallback demo
            concerns = [
                { id: '123', category: 'Academic', program: 'CS', description: 'Need course extension', status: 'Resolved', department: getDepartment('Academic', 'CS'), timestamps: { submitted: Date.now() - 1000000, resolved: Date.now() }, studentId: 'stu1', anonymous: false, history: [{status: 'Resolved', timestamp: Date.now(), actor: {role: 'admin'}}] },
                { id: '456', category: 'Financial', program: 'BSIT', description: 'Scholarship delay', status: 'Escalated', department: getDepartment('Financial', 'BSIT'), timestamps: { submitted: Date.now() - 500000000 }, studentId: 'stu2', anonymous: true, history: [] }
            ];
        }
        saveData();
    }
}

function formatDate(timestamp) {
    return new Date(timestamp).toLocaleString();
}

function showNotification(message) {
    const notif = document.createElement('div');
    notif.className = 'notification';
    notif.textContent = message;
    document.getElementById('notifications').appendChild(notif);
    
    setTimeout(() => notif.remove(), 5000);
}

// SLA Enforcement
function setupSLATimer() {
    checkSLA();
    setInterval(checkSLA, 60000); // Check every minute
}

function checkSLA() {
    const now = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;
    
    concerns.forEach(c => {
        // SLA 1: Routed >2 days without Read → Escalate
        if (c.status === 'Routed' && c.timestamps.routed && (now - c.timestamps.routed) > 2 * DAY_MS && !c.timestamps.read) {
            updateStatus(c.id, 'Escalated', { role: 'SLA System' });
            showNotification(`SLA Breach: #${c.id.slice(-4)} escalated (no read after 2 days)`);
        }
        
        // SLA 2: Read >5 days without Screened → Escalate
        if (c.status === 'Read' && c.timestamps.read && (now - c.timestamps.read) > 5 * DAY_MS && !c.timestamps.screened) {
            updateStatus(c.id, 'Escalated', { role: 'SLA System' });
            showNotification(`SLA Breach: #${c.id.slice(-4)} escalated (no screening after 5 days)`);
        }
        
        // SLA 3: Screened >3 days without Resolve/Escalate → Auto-escalate
        if (c.status === 'Screened' && c.timestamps.screened && (now - c.timestamps.screened) > 3 * DAY_MS && !c.timestamps.resolved && !['Resolved', 'Escalated'].includes(c.status)) {
            updateStatus(c.id, 'Escalated', { role: 'SLA System' });
            showNotification(`SLA Breach: #${c.id.slice(-4)} auto-escalated (no resolution after 3 days)`);
        }
    });
}


