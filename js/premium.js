/**
 * premium.js — 20k Website Micro-Interactions
 * ─────────────────────────────────────────────
 * 1. Custom cursor (dot + ring)
 * 2. Scroll-triggered animated count-up
 * 3. Typewriter effect
 * 4. Page transition overlay
 * 5. Password strength meter (register form)
 */
(function () {
    'use strict';

    /* ================================================================
       1. CUSTOM CURSOR
    ================================================================ */
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (!isTouchDevice && window.innerWidth > 768) {
        const dot  = document.createElement('div');
        const ring = document.createElement('div');
        dot.className  = 'cursor-dot';
        ring.className = 'cursor-ring';
        document.body.append(dot, ring);

        let mx = 0, my = 0, rx = 0, ry = 0;

        document.addEventListener('mousemove', e => {
            mx = e.clientX; my = e.clientY;
            dot.style.left  = mx + 'px';
            dot.style.top   = my + 'px';
        });

        // Ring lags behind dot for premium feel
        (function animateRing() {
            rx += (mx - rx) * 0.12;
            ry += (my - ry) * 0.12;
            ring.style.left = rx + 'px';
            ring.style.top  = ry + 'px';
            requestAnimationFrame(animateRing);
        })();

        // Expand ring on hoverable elements
        const hoverables = 'a, button, [role="button"], .btn, .menu-item, .action-btn, .toggle-btn, .theme-toggle-btn';
        document.addEventListener('mouseover', e => {
            if (e.target.closest(hoverables)) {
                dot.classList.add('hovering');
                ring.classList.add('hovering');
            }
        });
        document.addEventListener('mouseout', e => {
            if (e.target.closest(hoverables)) {
                dot.classList.remove('hovering');
                ring.classList.remove('hovering');
            }
        });

        // Hide cursor when leaving window
        document.addEventListener('mouseleave', () => { dot.style.opacity = '0'; ring.style.opacity = '0'; });
        document.addEventListener('mouseenter', () => { dot.style.opacity = '1'; ring.style.opacity = ''; });
    }

    /* ================================================================
       2. ANIMATED COUNT-UP (scroll-triggered)
    ================================================================ */
    function animateCount(el) {
        const raw    = el.textContent.trim();
        const suffix = raw.replace(/[\d,\.]/g, '');      // e.g. "+", "%", " min"
        const num    = parseFloat(raw.replace(/[^\d\.]/g, ''));
        if (isNaN(num)) return;

        const duration = 1800;
        const isFloat  = raw.includes('.');
        const start    = performance.now();

        function step(now) {
            const progress = Math.min((now - start) / duration, 1);
            // Ease-out cubic
            const ease = 1 - Math.pow(1 - progress, 3);
            const current = num * ease;
            el.textContent = (isFloat ? current.toFixed(1) : Math.floor(current).toLocaleString()) + suffix;
            if (progress < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }

    // Observe .stat-number, .counter-val, .milestone .num
    const countSelectors = '.stat-number, .counter-val, .milestone .num';
    const countObserver  = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                animateCount(entry.target);
                obs.unobserve(entry.target);
            }
        });
    }, { threshold: 0.4 });

    document.querySelectorAll(countSelectors).forEach(el => {
        el.dataset.original = el.textContent;
        countObserver.observe(el);
    });

    /* ================================================================
       3. TYPEWRITER EFFECT (hero h1 with class .typewriter)
    ================================================================ */
    const typeEl = document.querySelector('.hero h1.typewriter, h1.typewriter');
    if (typeEl) {
        const lines = typeEl.dataset.lines
            ? typeEl.dataset.lines.split('|')
            : [typeEl.textContent.trim()];
        let li = 0, ci = 0, deleting = false;

        function tick() {
            const line = lines[li % lines.length];
            if (!deleting) {
                typeEl.textContent = line.slice(0, ++ci);
                if (ci >= line.length) { deleting = true; setTimeout(tick, 2200); return; }
            } else {
                typeEl.textContent = line.slice(0, --ci);
                if (ci <= 0) { deleting = false; li++; setTimeout(tick, 400); return; }
            }
            setTimeout(tick, deleting ? 45 : 80);
        }
        typeEl.textContent = '';
        setTimeout(tick, 600);
    }

    /* ================================================================
       4. PAGE TRANSITION OVERLAY
    ================================================================ */
    const overlay = document.createElement('div');
    overlay.className = 'page-transition';
    document.body.appendChild(overlay);

    document.addEventListener('click', e => {
        const link = e.target.closest('a');
        if (!link) return;
        const href = link.getAttribute('href');
        // Only intercept internal HTML links
        if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto') || href.startsWith('javascript')) return;
        if (link.target === '_blank') return;
        e.preventDefault();
        overlay.classList.add('out');
        setTimeout(() => { window.location.href = href; }, 420);
    });

    /* ================================================================
       5. PASSWORD STRENGTH METER
    ================================================================ */
    const pwInput = document.getElementById('password');
    if (pwInput) {
        // Only active when register mode bar is in DOM
        function getStrength(pw) {
            let score = 0;
            if (pw.length >= 8) score++;
            if (/[A-Z]/.test(pw)) score++;
            if (/[0-9]/.test(pw)) score++;
            if (/[^A-Za-z0-9]/.test(pw)) score++;
            return score;
        }

        // Create bar if register form exists
        const registerMode = document.getElementById('nameGroup');
        if (registerMode) {
            const bar = document.createElement('div');
            bar.className = 'password-strength-bar';
            bar.innerHTML = '<div class="bar-fill"></div>';
            pwInput.parentElement.appendChild(bar);

            // Toggle visibility only in register mode
            const toggleFn = () => {
                const isReg = registerMode.style.display !== 'none';
                bar.style.display = isReg ? 'block' : 'none';
            };
            const toggleTrigger = document.getElementById('toggleMode');
            if (toggleTrigger) toggleTrigger.addEventListener('click', () => setTimeout(toggleFn, 10));
            toggleFn();

            pwInput.addEventListener('input', () => {
                const s = getStrength(pwInput.value);
                bar.className = 'password-strength-bar ' + (s <= 1 ? 'strength-weak' : s <= 3 ? 'strength-medium' : 'strength-strong');
            });
        }
    }

})();
