/**
 * utils.js – Common helper functions (updated with premium UI utilities)
 */

const API_BASE = 'api.php?action=';
let csrfToken = null;

/**
 * Store the CSRF token (called after login or session check).
 * @param {string} token
 */
function setCsrfToken(token) {
    csrfToken = token;
}

/**
 * Generic API call using fetch.
 */
async function apiCall(action, method = 'GET', body = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' },
    };
    if (body && method === 'POST') {
        const payload = { ...body };
        if (csrfToken) {
            payload.csrf_token = csrfToken;
        }
        options.body = JSON.stringify(payload);
    }

    const response = await fetch(API_BASE + action, options);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
}

/**
 * Escape HTML to prevent XSS.
 */
function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

/**
 * Copy text to clipboard with toast feedback.
 */
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Copied to clipboard!', 'success');
    }).catch(err => {
        console.error('Copy failed', err);
    });
}

/**
 * Show a premium toast notification.
 * @param {string} message - The message to display
 * @param {string} type - 'success' | 'error' | 'info'
 */
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) {
        // Create container on first use
        const c = document.createElement('div');
        c.id = 'toastContainer';
        c.className = 'toast-container';
        document.body.appendChild(c);
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ'}</span><span class="toast-msg">${escapeHtml(message)}</span>`;
    document.getElementById('toastContainer').appendChild(toast);
    // Trigger animation
    requestAnimationFrame(() => toast.classList.add('toast-visible'));
    // Auto remove after 3.5s
    setTimeout(() => {
        toast.classList.remove('toast-visible');
        toast.classList.add('toast-hiding');
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}

/**
 * Show a premium confirmation modal (replaces browser confirm()).
 * @param {string} title - Modal title
 * @param {string} message - Modal body text
 * @param {string} confirmText - Text for confirm button
 * @param {string} cancelText - Text for cancel button
 * @returns {Promise<boolean>} - resolves true if confirmed
 */
function showConfirmModal(title, message, confirmText = 'Confirm', cancelText = 'Cancel') {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-box">
                <div class="modal-header">
                    <h3>${escapeHtml(title)}</h3>
                    <button class="modal-close-btn" id="modalCloseBtn">&times;</button>
                </div>
                <div class="modal-body">
                    <p>${escapeHtml(message)}</p>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-outline modal-cancel-btn">${escapeHtml(cancelText)}</button>
                    <button class="btn btn-primary modal-confirm-btn">${escapeHtml(confirmText)}</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('modal-active'));

        const close = (result) => {
            overlay.classList.remove('modal-active');
            overlay.classList.add('modal-closing');
            setTimeout(() => overlay.remove(), 300);
            resolve(result);
        };

        overlay.querySelector('.modal-confirm-btn').addEventListener('click', () => close(true));
        overlay.querySelector('.modal-cancel-btn').addEventListener('click', () => close(false));
        overlay.querySelector('#modalCloseBtn').addEventListener('click', () => close(false));
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(false); });
    });
}

/**
 * Show a loading spinner overlay.
 * @param {string} message
 * @returns {function} - Call to dismiss spinner
 */
function showLoading(message = 'Loading...') {
    const overlay = document.createElement('div');
    overlay.className = 'loading-overlay';
    overlay.innerHTML = `
        <div class="loading-spinner">
            <div class="spinner-ring"></div>
            <p>${escapeHtml(message)}</p>
        </div>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('loading-active'));
    return () => {
        overlay.classList.remove('loading-active');
        setTimeout(() => overlay.remove(), 300);
    };
}

/**
 * Scroll-triggered fade-in animation.
 * Call after content is rendered.
 */
function initScrollAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('fade-in-visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));
}

/**
 * Format a date nicely.
 */
function formatDate(dateStr) {
    return new Date(dateStr).toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
}