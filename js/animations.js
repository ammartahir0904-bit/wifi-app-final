/**
 * animations.js – All 3D animation logic.
 * Features:
 *   - Floating icons (scroll parallax + mouse follow)
 *   - 3D card tilt
 *   - Particle network background on hero (desktop only)
 */

(function() {
    // ---------- FLOATING ICONS (scroll parallax + mouse follow) ----------
    const container = document.getElementById('floatIconsLayer');
    if (!container) return;

    const svgs = [
        `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"></path><path d="M1.42 9a16 16 0 0 1 21.16 0"></path><path d="M8.58 16.14a6 6 0 0 1 6.84 0"></path><line x1="12" y1="20" x2="12.01" y2="20"></line></svg>`,
        `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>`,
        `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`,
        `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`,
        `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`,
        `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20h.01"></path><path d="M7 20v-4"></path><path d="M12 20v-8"></path><path d="M17 20V8"></path><path d="M22 20V4"></path></svg>`
    ];
    const iconElements = [];
    const depthFactors = [];
    const baseTransforms = [];     // store initial translateZ offset

    // Create and place icons
    for (let i = 0; i < 12; i++) {
        const el = document.createElement('div');
        el.className = 'float-icon';
        el.innerHTML = svgs[i % svgs.length];
        el.style.left = Math.random() * 90 + '%';
        el.style.top = Math.random() * 80 + 10 + '%';
        el.style.color = 'var(--accent)';
        const depth = (Math.random() - 0.5) * 150;          // -75 .. 75 px
        el.style.transform = `translateZ(${depth}px)`;
        container.appendChild(el);
        iconElements.push(el);
        depthFactors.push(depth * 0.05);
        baseTransforms.push(`translateZ(${depth}px)`);
    }

    // Mouse position tracking (for mouse follow)
    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (!isTouchDevice) {
        window.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
        });
    }

    // Scroll parallax + mouse follow (combined in one rAF loop)
    let ticking = false;
    function updateIcons() {
        const scrollY = window.scrollY;
        iconElements.forEach((el, i) => {
            const speed = depthFactors[i];
            // Parallax scroll offset
            const scrollOffset = scrollY * speed * 0.2;
            // Mouse attraction (subtle, max 15px shift)
            let mouseShiftX = 0, mouseShiftY = 0;
            if (!isTouchDevice) {
                const rect = el.getBoundingClientRect();
                const centerX = rect.left + rect.width / 2;
                const centerY = rect.top + rect.height / 2;
                const dx = mouseX - centerX;
                const dy = mouseY - centerY;
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                const pull = Math.min(15, 200 / dist);   // max 15px pull
                mouseShiftX = (dx / dist) * pull;
                mouseShiftY = (dy / dist) * pull;
            }
            el.style.transform = `translate3d(${mouseShiftX}px, ${scrollOffset + mouseShiftY}px, ${speed * 20}px)`;
        });
        ticking = false;
    }

    window.addEventListener('scroll', () => {
        if (!ticking) {
            requestAnimationFrame(updateIcons);
            ticking = true;
        }
    });
    // Also update on mousemove (for mouse follow) using rAF
    if (!isTouchDevice) {
        window.addEventListener('mousemove', () => {
            if (!ticking) {
                requestAnimationFrame(updateIcons);
                ticking = true;
            }
        });
    }

    // Initial call
    updateIcons();

    // ---------- 3D CARD TILT (mouse move) ----------
    document.querySelectorAll('.card-3d').forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;
            const rotateX = (y / rect.height) * -10;
            const rotateY = (x / rect.width) * 10;
            card.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(30px)`;
        });
        card.addEventListener('mouseleave', () => {
            card.style.transform = 'rotateX(0) rotateY(0) translateZ(0)';
        });
    });

    // ---------- PARTICLE NETWORK (hero canvas) ----------
    if (window.innerWidth > 768 && !isTouchDevice) {
        const hero = document.querySelector('.hero');
        if (!hero) return;

        const canvas = document.createElement('canvas');
        canvas.style.position = 'absolute';
        canvas.style.top = '0';
        canvas.style.left = '0';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.zIndex = '0';
        canvas.style.pointerEvents = 'none';
        hero.insertBefore(canvas, hero.firstChild);

        const ctx = canvas.getContext('2d');
        let width, height;
        const particles = [];
        const maxParticles = 50;
        const connectionDist = 100;

        // Read accent colour from CSS variable (theme-aware)
        function getAccentRGBA(alpha) {
            const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
            // Convert hex to rgba
            let r, g, b;
            if (accent.startsWith('#')) {
                const hex = accent.replace('#', '');
                r = parseInt(hex.substring(0, 2), 16);
                g = parseInt(hex.substring(2, 4), 16);
                b = parseInt(hex.substring(4, 6), 16);
            } else {
                // fallback
                r = 255; g = 101; b = 0;
            }
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }

        const particleColor = getAccentRGBA(0.4);
        const lineColor = getAccentRGBA(0.12);

        function resize() {
            width = canvas.width = hero.offsetWidth;
            height = canvas.height = hero.offsetHeight;
        }
        window.addEventListener('resize', resize);
        resize();

        // Create particles
        for (let i = 0; i < maxParticles; i++) {
            particles.push({
                x: Math.random() * width,
                y: Math.random() * height,
                vx: (Math.random() - 0.5) * 0.5,
                vy: (Math.random() - 0.5) * 0.5,
                radius: 1.5 + Math.random() * 2
            });
        }

        function animateParticles() {
            ctx.clearRect(0, 0, width, height);

            // Update & draw particles
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < 0 || p.x > width) p.vx *= -1;
                if (p.y < 0 || p.y > height) p.vy *= -1;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                ctx.fillStyle = particleColor;
                ctx.fill();
            }

            // Draw connections
            for (let i = 0; i < particles.length; i++) {
                for (let j = i + 1; j < particles.length; j++) {
                    const dx = particles[i].x - particles[j].x;
                    const dy = particles[i].y - particles[j].y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < connectionDist) {
                        ctx.beginPath();
                        ctx.moveTo(particles[i].x, particles[i].y);
                        ctx.lineTo(particles[j].x, particles[j].y);
                        ctx.strokeStyle = lineColor;
                        ctx.lineWidth = 0.5;
                        ctx.stroke();
                    }
                }
            }

            requestAnimationFrame(animateParticles);
        }

        animateParticles();
    }
})();