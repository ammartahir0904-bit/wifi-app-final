/* ============================================================
   nav.js — 20k Edition
   - Scroll-aware navbar (shrink + shadow)
   - Active page link highlight
   - Smooth mobile drawer
   - Footer with social icons
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);

    /* ---- Navbar HTML ---- */
    const navbarHTML = `
    <nav class="navbar" id="mainNav">
        <a href="index.html" class="logo">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--accent); filter: drop-shadow(0 0 6px var(--accent-glow)); transition: transform 0.3s var(--transition-smooth);" class="logo-icon-svg">
                <path d="M5 12.55a11 11 0 0 1 14.08 0"></path>
                <path d="M1.42 9a16 16 0 0 1 21.16 0"></path>
                <path d="M8.58 16.14a6 6 0 0 1 6.84 0"></path>
                <line x1="12" y1="20" x2="12.01" y2="20"></line>
            </svg>
            WiFiPro
        </a>
        <div class="nav-links" id="navLinks">
            <a href="index.html">Home</a>
            <a href="about.html">About</a>
            <a href="services.html">Services</a>
            <a href="contact.html">Contact</a>
            <a href="track.html">Track</a>
            <a href="client-login.html" class="btn-nav">Client Login</a>
            <a href="admin-login.html" class="btn-nav" style="background:rgba(255,255,255,0.06);box-shadow:none;border:1px solid var(--border-subtle);">Admin</a>
            <button id="themeToggle" class="theme-toggle-btn" aria-label="Toggle theme"><span id="themeIcon"></span></button>
        </div>
        <div class="mobile-menu" id="mobileMenuBtn" aria-label="Menu">☰</div>
    </nav>`;
    document.body.insertAdjacentHTML('afterbegin', navbarHTML);

    /* ---- Active page ---- */
    const currentPage = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.navbar .nav-links a').forEach(link => {
        const href = link.getAttribute('href');
        if (href && href !== '#' && !link.classList.contains('btn-nav')) {
            if (href === currentPage || (currentPage === '' && href === 'index.html')) {
                link.classList.add('nav-active');
            }
        }
    });

    /* ---- Scroll-aware navbar ---- */
    const nav = document.getElementById('mainNav');
    const onScroll = () => {
        if (window.scrollY > 40) nav.classList.add('scrolled');
        else nav.classList.remove('scrolled');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* ---- Mobile drawer ---- */
    const mobileBtn = document.getElementById('mobileMenuBtn');
    const navLinks  = document.getElementById('navLinks');
    let drawerOpen  = false;

    mobileBtn.addEventListener('click', () => {
        drawerOpen = !drawerOpen;
        mobileBtn.textContent = drawerOpen ? '✕' : '☰';
        if (drawerOpen) {
            Object.assign(navLinks.style, {
                display: 'flex', flexDirection: 'column',
                position: 'absolute', top: nav.offsetHeight + 'px', left: '0',
                width: '100%', background: 'rgba(6,10,20,0.97)',
                backdropFilter: 'blur(24px)', padding: '1.2rem 1.5rem 2rem',
                borderBottom: '1px solid rgba(245,158,11,0.1)',
                gap: '0.4rem', zIndex: '999',
                animation: 'slideDown 0.3s ease-out forwards',
            });
        } else {
            navLinks.style.display = 'none';
        }
    });
    // Close drawer on outside click
    document.addEventListener('click', e => {
        if (drawerOpen && !nav.contains(e.target)) {
            drawerOpen = false;
            navLinks.style.display = 'none';
            mobileBtn.textContent = '☰';
        }
    });

    /* ---- Theme toggle ---- */
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon   = document.getElementById('themeIcon');
    themeIcon.textContent = savedTheme === 'light' ? '☀️' : '🌙';
    themeToggle.addEventListener('click', () => {
        const newTheme = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        themeIcon.textContent = newTheme === 'light' ? '☀️' : '🌙';
    });

    /* ---- Footer (public pages only) ---- */
    if (!window.location.pathname.includes('dashboard')) {
        document.body.insertAdjacentHTML('beforeend', `
        <footer class="site-footer">
            <div class="footer-grid">
                <div class="footer-col">
                    <h4>WiFiPro</h4>
                    <p>Premium Wi‑Fi support with ultra‑fast response times. Certified engineers, real results.</p>
                    <div class="footer-social">
                        <a href="#" title="Twitter" style="display:flex;align-items:center;justify-content:center;"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"></path></svg></a>
                        <a href="#" title="LinkedIn" style="display:flex;align-items:center;justify-content:center;"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path><rect x="2" y="9" width="4" height="12"></rect><circle cx="4" cy="4" r="2"></circle></svg></a>
                        <a href="#" title="Facebook" style="display:flex;align-items:center;justify-content:center;"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg></a>
                        <a href="#" title="Instagram" style="display:flex;align-items:center;justify-content:center;"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg></a>
                    </div>
                </div>
                <div class="footer-col">
                    <h4>Pages</h4>
                    <a href="index.html">Home</a>
                    <a href="about.html">About Us</a>
                    <a href="services.html">Services</a>
                    <a href="contact.html">Contact</a>
                </div>
                <div class="footer-col">
                    <h4>Support</h4>
                    <a href="client-login.html">Client Login</a>
                    <a href="track.html">Track Request</a>
                    <a href="contact.html">Submit Request</a>
                    <a href="admin-login.html">Admin Portal</a>
                </div>
                <div class="footer-col">
                    <h4>Contact</h4>
                    <p style="display:flex;align-items:center;gap:0.4rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg> +1 (555) 123-4567</p>
                    <p style="display:flex;align-items:center;gap:0.4rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg> support@wifipro.com</p>
                    <p style="display:flex;align-items:center;gap:0.4rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> Mon–Fri, 9am–6pm</p>
                    <p style="display:flex;align-items:center;gap:0.4rem;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg> wifipro.com</p>
                </div>
            </div>
            <div class="footer-bottom">
                <p>© ${new Date().getFullYear()} WiFiPro. All rights reserved. &nbsp;·&nbsp; <a href="#" style="color:var(--text-muted);text-decoration:none;">Privacy</a> &nbsp;·&nbsp; <a href="#" style="color:var(--text-muted);text-decoration:none;">Terms</a></p>
            </div>
        </footer>`);
    }

    /* ---- Inject slideDown keyframe for mobile nav ---- */
    if (!document.getElementById('nav-anim-style')) {
        const s = document.createElement('style');
        s.id = 'nav-anim-style';
        s.textContent = `@keyframes slideDown { from { opacity:0; transform:translateY(-12px); } to { opacity:1; transform:translateY(0); } }`;
        document.head.appendChild(s);
    }
});