/**
 * dashboard.js – Admin dashboard logic (premium edition)
 */

let allRequests = [];
let isAvailable = true;
let refreshInterval;

(async function init() {
    const session = await checkAdminSession();
    if (!session.logged_in) {
        window.location.href = 'admin-login.html';
        return;
    }
    // CSRF token already stored by checkSession
    showSkeletonCards(6);
    await loadAvailability();
    await fetchRequests();
    refreshInterval = setInterval(fetchRequests, 10000);
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    document.getElementById('availabilityBtn').addEventListener('click', toggleAvailability);
    document.getElementById('searchInput').addEventListener('input', debounce(renderFilteredRequests, 300));
})();

function debounce(fn, delay) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

function showSkeletonCards(count) {
    const container = document.getElementById('requestsContainer');
    container.innerHTML = Array(count).fill(`
        <div class="skeleton-card">
            <div class="skeleton skeleton-line"></div>
            <div class="skeleton skeleton-line"></div>
            <div class="skeleton skeleton-line"></div>
            <div class="skeleton skeleton-line" style="width:40%"></div>
        </div>
    `).join('');
}

function updateLastUpdated() {
    const el = document.getElementById('lastUpdated');
    if (el) el.textContent = `Last updated: ${new Date().toLocaleTimeString()}`;
}

async function fetchRequests() {
    try {
        const data = await apiCall('get_requests', 'GET');
        if (data.success) {
            allRequests = data.requests;
            renderFilteredRequests();
            updateLastUpdated();
        }
    } catch (err) {
        showToast('Failed to fetch requests', 'error');
    }
}

async function loadAvailability() {
    try {
        const data = await apiCall('get_availability', 'GET');
        if (data.success) {
            isAvailable = data.available;
            updateAvailabilityUI();
        }
    } catch (err) {
        console.error('Failed to load availability', err);
    }
}

async function toggleAvailability() {
    try {
        const data = await apiCall('toggle_availability', 'POST');
        if (data.success) {
            isAvailable = data.available;
            updateAvailabilityUI();
            renderFilteredRequests();
            showToast(isAvailable ? 'Now available' : 'Marked as busy', 'info');
        }
    } catch (err) {
        showToast('Toggle failed', 'error');
    }
}

function updateAvailabilityUI() {
    const btn = document.getElementById('availabilityBtn');
    btn.textContent = isAvailable ? 'Available Now' : 'Busy / Schedule Later';
    btn.className = 'toggle-btn ' + (isAvailable ? 'available' : 'busy');
}

function renderFilteredRequests() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const filtered = allRequests.filter(req => {
        if (!searchTerm) return true;
        const name = req.client_name.toLowerCase();
        const status = req.status;
        return name.includes(searchTerm) || status.includes(searchTerm);
    });
    renderRequests(filtered);
}

function renderRequests(requests) {
    const container = document.getElementById('requestsContainer');
    const pending = allRequests.filter(r => r.status === 'pending').length;
    const scheduled = allRequests.filter(r => r.status === 'scheduled').length;
    const resolved = allRequests.filter(r => r.status === 'resolved').length;
    document.getElementById('countPending').textContent = pending;
    document.getElementById('countScheduled').textContent = scheduled;
    document.getElementById('countResolved').textContent = resolved;

    if (requests.length === 0) {
        container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:3rem;">
            <div style="margin-bottom:1rem;color:var(--text-muted);">
                <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 12h-6l-2 3h-4l-2-3H2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-7z"></path><path d="M5.45 5.11L2 12v0h20v0l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"></path></svg>
            </div>
            <p style="color:var(--text-dim)">No matching requests found.</p>
        </div>`;
        return;
    }

    container.innerHTML = requests.map(req => {
        const statusClass = `status-${req.status}`;
        const statusText = req.status.toUpperCase();
        let actionHTML = '';

        if (req.status === 'pending') {
            if (isAvailable) {
                actionHTML = `
                    <div class="action-area">
                        <input type="text" class="small-input meet-link" placeholder="Google Meet link" id="meet_${req.id}" aria-label="Meet link">
                        <button class="action-btn" onclick="scheduleWithMeet(${req.id})">Confirm & Send Meet</button>
                    </div>`;
            } else {
                actionHTML = `
                    <div class="action-area">
                        <input type="text" class="small-input manual-time" placeholder="Manual time (e.g. 14:00 tomorrow)" id="manual_${req.id}" aria-label="Manual schedule time">
                        <button class="action-btn" onclick="scheduleManually(${req.id})">Schedule Manually</button>
                    </div>`;
            }
        } else if (req.status === 'scheduled') {
            actionHTML = `<button class="action-btn resolved-btn" onclick="markResolved(${req.id})">Mark Resolved</button>`;
        }

        // Delete button with premium modal
        actionHTML += `<button class="action-btn delete-btn" onclick="confirmDelete(${req.id})" aria-label="Delete request" style="display:inline-flex;align-items:center;gap:0.3rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg> Delete</button>`;

        const shortDesc = req.issue_description.length > 80
            ? req.issue_description.substring(0, 80) + '…'
            : req.issue_description;
        const descHtml = `
            <span class="short-desc">${escapeHtml(shortDesc)}</span>
            ${req.issue_description.length > 80 ? `<span class="toggle-description" onclick="toggleDescription(this, 'desc_${req.id}')">Show more</span>` : ''}
            <div class="full-description" id="desc_${req.id}">${escapeHtml(req.issue_description)}</div>
        `;

        const pendingDot = req.status === 'pending'
            ? `<span class="status-dot pulse" style="background:#fbbf24;"></span> ` : '';

        return `
            <div class="request-card fade-in">
                <div class="request-card-header">
                    <h3 style="font-size:1rem;font-weight:700;">${escapeHtml(req.client_name)}</h3>
                    <span class="status-badge ${statusClass}">${pendingDot}${statusText}</span>
                </div>
                <div class="detail-row" style="display:flex;align-items:center;gap:0.4rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg> ${escapeHtml(req.client_phone)}</div>
                ${req.client_email ? `<div class="detail-row" style="display:flex;align-items:center;gap:0.4rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg> ${escapeHtml(req.client_email)}</div>` : ''}
                <div class="detail-row"><strong>Issue:</strong> ${descHtml}</div>
                <div class="detail-row" style="display:flex;align-items:center;gap:0.4rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> ${escapeHtml(req.preferred_time || 'Not specified')}</div>
                ${req.google_meet_link ? `<div class="detail-row" style="display:flex;align-items:center;gap:0.4rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg> <a href="${escapeHtml(req.google_meet_link)}" target="_blank" class="accent-link">Join Meeting →</a></div>` : ''}
                ${req.manual_schedule ? `<div class="detail-row" style="display:flex;align-items:center;gap:0.4rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg> ${escapeHtml(req.manual_schedule)}</div>` : ''}
                <div class="detail-row" style="margin-top:0.6rem;"><small style="color:var(--text-muted);">${new Date(req.created_at).toLocaleString()}</small></div>
                ${actionHTML}
            </div>`;
    }).join('');
    // Trigger scroll animations
    initScrollAnimations();
}

// -- Actions --
async function updateRequest(id, payload) {
    try {
        const data = await apiCall('update_request', 'POST', { id, ...payload });
        if (data.success) {
            fetchRequests();
            showToast('Request updated successfully', 'success');
        } else {
            showToast(data.message || 'Action failed', 'error');
        }
    } catch (err) {
        showToast('Network error', 'error');
    }
}

async function scheduleWithMeet(id) {
    const linkInput = document.getElementById(`meet_${id}`);
    const link = linkInput?.value.trim();
    if (!link) {
        showToast('Please paste a Google Meet link.', 'error');
        return;
    }
    await updateRequest(id, { status: 'scheduled', google_meet_link: link });
}

async function scheduleManually(id) {
    const manualInput = document.getElementById(`manual_${id}`);
    const manualTime = manualInput?.value.trim();
    if (!manualTime) {
        showToast('Please enter a manual meeting time.', 'error');
        return;
    }
    await updateRequest(id, { status: 'scheduled', manual_schedule: manualTime });
}

async function markResolved(id) {
    await updateRequest(id, { status: 'resolved' });
}

async function confirmDelete(id) {
    const confirmed = await showConfirmModal(
        'Delete Request',
        'Are you sure you want to permanently delete this request? This action cannot be undone.',
        'Delete',
        'Cancel'
    );
    if (confirmed) {
        deleteRequest(id);
    }
}

async function deleteRequest(id) {
    try {
        const data = await apiCall('delete_request', 'POST', { id });
        if (data.success) {
            fetchRequests();
            showToast('Request deleted', 'success');
        } else {
            showToast(data.message || 'Deletion failed', 'error');
        }
    } catch (err) {
        showToast('Network error', 'error');
    }
}

function toggleDescription(link, fullDescId) {
    const fullDiv = document.getElementById(fullDescId);
    if (fullDiv.style.display === 'block') {
        fullDiv.style.display = 'none';
        link.textContent = 'Show more';
    } else {
        fullDiv.style.display = 'block';
        link.textContent = 'Show less';
    }
}

async function handleLogout() {
    await logout();
    clearInterval(refreshInterval);
    window.location.href = 'admin-login.html';
}