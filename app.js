// Navbar scroll effect
const navbar = document.querySelector('.navbar');
if (navbar) {
    const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
}

// Mobile menu (accessible)
const menuBtn = document.getElementById('mobile-menu');
const navList = document.getElementById('primary-navigation') || document.querySelector('.nav-menu');
if (menuBtn && navList) {
    const setMenuOpen = (open) => {
        menuBtn.setAttribute('aria-expanded', open);
        menuBtn.classList.toggle('active', open);
        navList.classList.toggle('active', open);
        document.body.style.overflow = open ? 'hidden' : '';
    };
    menuBtn.addEventListener('click', () => setMenuOpen(menuBtn.getAttribute('aria-expanded') !== 'true'));
    document.querySelectorAll('.nav-link').forEach(link => link.addEventListener('click', () => setMenuOpen(false)));
}

// Reveal-on-scroll
const revealEls = document.querySelectorAll('.hidden');
if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => { if (entry.isIntersecting) entry.target.classList.add('show'); });
    }, { threshold: 0.15 });
    revealEls.forEach((el) => observer.observe(el));
} else {
    revealEls.forEach((el) => el.classList.add('show'));
}

// Smooth scroll for in-page anchors
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const id = this.getAttribute('href');
        if (id === '#') return;
        const target = document.querySelector(id);
        if (target) {
            e.preventDefault();
            target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }
    });
});

// Sticky call/WhatsApp bar (mobile): show once the hero has scrolled out of view
const stickyCta = document.getElementById('sticky-cta');
const heroEl = document.getElementById('home');
if (stickyCta && heroEl && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
        stickyCta.classList.toggle('visible', !entry.isIntersecting);
    }, { threshold: 0 }).observe(heroEl);
}

// Hero: Kamera-Video per Scroll vor- und zurueckspulen (sticky Buehne in langer Spur).
// Ohne JS, bei reduzierter Bewegung oder Datensparmodus bleibt das Posterbild stehen.
// Pruef-Parameter: ?hero-p=0.5 setzt den Fortschritt fest (nur zum Testen).
(function () {
    const track = document.getElementById('home');
    const video = track && track.querySelector('.hero-video');
    if (!track || !video) return;
    const copy = track.querySelector('.hero-copy');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const conn = navigator.connection || {};
    const lowPower = conn.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2);
    if (reduce || lowPower || !('IntersectionObserver' in window)) return;

    track.classList.add('is-scrub');
    const paths = track.querySelector('.hero-paths');
    const panels = paths ? [...paths.querySelectorAll('.hp-panel')].map((el) => ({
        el, fill: el.querySelector('.hp-fill'), line: el.querySelector('.hp-line'), body: el.querySelector('.hp-body'), len: 0
    })) : [];
    // Zeitachse (p = Scroll-Fortschritt 0..1): Video laeuft bis VIDEO_END, danach steht die Kamera still.
    // Ohne Panels (Mobil) laeuft das Video ueber die ganze Strecke.
    let VIDEO_END = 0.8;
    // Kamera-Front im letzten Video-Frame (poster-last.jpg), in 1280x720-Koordinaten: Kreis, der den
    // ganzen Gehaeuserand inkl. Schirm oben links umschliesst (aus Pixel-Kanten gemessen).
    const CAM = { x: 628, y: 348, rx: 296, ry: 296 };
    const forced = parseFloat(new URLSearchParams(window.location.search).get('hero-p'));
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const seg = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
    const ease = (v) => 1 - Math.pow(1 - v, 3);
    if (window.innerWidth <= 768 && video.dataset.srcMobile) {
        video.removeAttribute('src');
        video.querySelectorAll('source').forEach((s) => s.remove());
        video.src = video.dataset.srcMobile;
    }
    video.load();

    let ready = false, inView = true, ticking = false, current = 0, target = 0;
    const progress = () => {
        if (!Number.isNaN(forced)) return clamp(forced, 0, 1);
        const rect = track.getBoundingClientRect();
        const range = track.offsetHeight - window.innerHeight;
        return range > 0 ? clamp(-rect.top / range, 0, 1) : 0;
    };
    const frame = () => {
        ticking = false;
        const p = progress();
        target = p;
        if (copy) {
            const f = clamp(p / 0.3, 0, 1);
            copy.style.opacity = String(1 - f);
            copy.style.transform = `translate3d(0, ${(-24 * f).toFixed(1)}px, 0)`;
            copy.style.visibility = f >= 1 ? 'hidden' : '';
        }
        if (panels.length) {
            // Erst zeichnet sich der Umriss (oben, dann unten), danach fuellen sich Flaeche und Text.
            panels.forEach((pn, i) => {
                const o = i * 0.07;
                const d = ease(seg(p, 0.42 + o, 0.70 + o));
                const f = ease(seg(p, 0.66 + o, 0.80 + o));
                pn.line.style.strokeDashoffset = (pn.len * (1 - d)).toFixed(1);
                pn.line.style.opacity = d > 0 ? '1' : '0';
                pn.el.style.setProperty('--hp-fill', f.toFixed(3));
                pn.el.style.setProperty('--hp-txt', f.toFixed(3));
            });
            paths.style.visibility = p > 0.42 ? 'visible' : 'hidden';
        }
        if (!ready) return;
        current += (target - current) * 0.25;
        if (Math.abs(target - current) < 0.0005) current = target;
        const t = clamp(current / VIDEO_END, 0, 1) * Math.max(0, video.duration - 0.04);
        if (!video.seeking && Math.abs(video.currentTime - t) > 0.001) video.currentTime = t;
        if (current !== target) request();
    };
    const request = () => { if (!ticking && inView) { ticking = true; requestAnimationFrame(frame); } };

    // Desktop: Panels links neben der Kamera, rechte Kante folgt (mit Abstand) dem runden Kamerakopf im letzten Frame.
    // Zu wenig Platz (schmale Fenster): schlichte abgerundete Kaesten unten links.
    // Handy, iPad hochkant, schmale/hohe Fenster (alles ausser "breit >=960px und Querformat >=5:4"):
    // zwei Kaesten nebeneinander zwischen Menue und Kamera. Gleiche Bedingung wie in styles.css.
    const layoutPaths = () => {
        VIDEO_END = paths && getComputedStyle(paths).display !== 'none' ? 0.8 : 1;
        if (!panels.length || VIDEO_END === 1) return;
        const stage = video.parentElement;
        const sw = stage.clientWidth, sh = stage.clientHeight;
        const sr = stage.getBoundingClientRect(), vr = video.getBoundingClientRect();
        if (!vr.width || !vr.height) return;
        const pos = getComputedStyle(video).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
        const s = Math.max(vr.width / 1280, vr.height / 720);
        const ox = vr.left - sr.left + (vr.width - 1280 * s) * (Number.isNaN(pos[0]) ? 0.5 : pos[0]);
        const oy = vr.top - sr.top + (vr.height - 720 * s) * (Number.isNaN(pos[1]) ? 0.5 : pos[1]);
        const gap = Math.max(18, sh * 0.035);
        const cx = ox + CAM.x * s, cy = oy + CAM.y * s, rx = CAM.rx * s + gap, ry = CAM.ry * s + gap;
        const left = Math.max(24, (sw - 1200) / 2);
        const navEl = document.querySelector('.navbar');
        const navH = navEl ? navEl.offsetHeight : 64;
        const half = 7, r = 22;
        const arcX = (y) => { const d = (y - cy) / ry; return Math.abs(d) >= 1 ? cx : cx - rx * Math.sqrt(1 - d * d); };
        const mobile = !window.matchMedia('(min-width: 960px) and (min-aspect-ratio: 5/4)').matches;
        const curved = !mobile && cx - rx - left >= 300;
        let boxes;
        if (mobile) {
            const side = 16, mid = 12, pw = (sw - 2 * side - mid) / 2;
            const camTop = oy + (CAM.y - CAM.ry) * s;
            const bottom = Math.max(navH + 236, camTop - 16);
            const top = Math.max(navH + 16, bottom - (pw >= 300 ? 240 : 360)); // breite Kaesten (Tablet) brauchen weniger Hoehe
            boxes = [{ x: side, y0: top, y1: bottom, w: pw }, { x: side + pw + mid, y0: top, y1: bottom, w: pw }];
        } else if (curved) {
            const top = Math.max(navH + 20, cy - ry * 0.82), bottom = Math.min(sh - 24, cy + ry * 0.82);
            boxes = [{ x: left, y0: top, y1: cy - half }, { x: left, y0: cy + half, y1: bottom }];
        } else {
            const w = Math.min(448, sw * 0.38), h = 192, b = sh - Math.min(88, Math.max(40, sh * 0.09));
            boxes = [{ x: left, y0: b - 2 * h - 2 * half, y1: b - h - half, w }, { x: left, y0: b - h + half, y1: b, w }];
        }
        panels.forEach((pn, i) => {
            const { x, y0, y1, w: fixedW } = boxes[i] || boxes[boxes.length - 1];
            const h = y1 - y0;
            const rr = mobile ? 18 : r;
            let d, w, inner;
            if (curved) {
                const xa = arcX(y0) - left, xb = arcX(y1) - left;
                w = Math.max(xa, xb); inner = Math.max(200, Math.min(xa, xb) - 8);
                d = `M${r},0 H${xa.toFixed(1)} A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${xb.toFixed(1)} ${h.toFixed(1)} H${r} Q0 ${h.toFixed(1)} 0 ${(h - r).toFixed(1)} V${r} Q0 0 ${r} 0 Z`;
            } else {
                w = inner = fixedW;
                d = `M${rr},0 H${w - rr} Q${w} 0 ${w} ${rr} V${h - rr} Q${w} ${h} ${w - rr} ${h} H${rr} Q0 ${h} 0 ${h - rr} V${rr} Q0 0 ${rr} 0 Z`;
            }
            Object.assign(pn.el.style, { left: `${x}px`, top: `${y0}px`, width: `${w}px`, height: `${h}px` });
            pn.body.style.width = `${inner}px`;
            pn.fill.setAttribute('d', d);
            pn.line.setAttribute('d', d);
            try { pn.len = pn.line.getTotalLength(); } catch (e) { pn.len = 2 * (w + h); }
            pn.line.style.strokeDasharray = `${pn.len.toFixed(1)} ${pn.len.toFixed(1)}`;
        });
    };
    layoutPaths();
    window.addEventListener('resize', layoutPaths);

    video.addEventListener('loadedmetadata', () => {
        ready = true;
        track.classList.add('is-ready');
        current = progress();
        request();
    });
    // Poster erst verstecken, wenn das Video sichtbar ist (nach dessen 0,4-s-Einblendung).
    video.addEventListener('loadeddata', () => setTimeout(() => { if (ready) track.classList.add('has-frame'); }, 450));
    video.addEventListener('error', () => { ready = false; track.classList.remove('is-ready', 'has-frame'); });
    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; if (inView) request(); }).observe(track);
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    request();
})();

// KI-Kamera-Showcase (#kamera-ki): Nachtsicht-Schalter, Pause-Button,
// Animation laeuft nur im Sichtbereich. Pruef-Parameter: ?sc-t=8.5 friert die
// 12-s-Zeitachse bei 8,5 s ein, ?sc-night=1 startet im Nachtmodus.
document.querySelectorAll('[data-sc]').forEach((root) => {
    const params = new URLSearchParams(window.location.search);
    const freezeAt = parseFloat(params.get('sc-t'));
    const pauseBtn = root.querySelector('[data-sc-pause]');
    const nightBtn = root.querySelector('[data-sc-night]');
    const hasIO = 'IntersectionObserver' in window;
    let visible = !hasIO;
    let userPaused = false;

    if (!Number.isNaN(freezeAt)) {
        root.style.setProperty('--sc-t0', `${-freezeAt}s`);
        root.classList.add('is-frozen');
        root.style.display = 'none';
        void root.offsetWidth; // restart CSS animations with the new negative delay
        root.style.display = '';
    }

    const sync = () => root.classList.toggle('is-paused', !visible || userPaused);

    if (pauseBtn) {
        pauseBtn.addEventListener('click', () => {
            userPaused = !userPaused;
            const text = pauseBtn.getAttribute(userPaused ? 'data-sc-label-play' : 'data-sc-label-pause');
            if (text) pauseBtn.textContent = text;
            sync();
        });
    }

    if (nightBtn) {
        const setNight = (on) => {
            root.classList.toggle('is-night', on);
            nightBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        };
        nightBtn.addEventListener('click', () => setNight(nightBtn.getAttribute('aria-pressed') !== 'true'));
        if (params.get('sc-night') === '1') setNight(true);
    }

    if (hasIO) {
        new IntersectionObserver((entries) => {
            visible = entries[entries.length - 1].isIntersecting;
            sync();
        }, { threshold: 0.2 }).observe(root);
    }
    sync();
});
