/* Service-BB – KI-Kamera-Showcase (A: SVG-Animation, B: Video, C: Foto + Overlay)
   Pruef-Parameter: ?sc-t=8.5 friert die 12-s-Zeitachse bei 8,5 s ein, ?sc-night=1 startet im Nachtmodus. */
(function () {
    'use strict';
    var roots = document.querySelectorAll('[data-sc]');
    if (!roots.length) return;
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var params = new URLSearchParams(window.location.search);
    var freezeAt = parseFloat(params.get('sc-t'));
    var startNight = params.get('sc-night') === '1';
    function each(list, fn) { Array.prototype.forEach.call(list, fn); }

    each(roots, function (root) {
        var videos = root.querySelectorAll('video[data-sc-video]');
        var timed = root.querySelectorAll('[data-sc-at]');
        var pauseBtn = root.querySelector('[data-sc-pause]');
        var nightBtn = root.querySelector('[data-sc-night]');
        var posterT = parseFloat(root.getAttribute('data-sc-poster-t')) || 0;
        var visible = false;
        var userPaused = reduce && videos.length > 0;
        var night = false;

        if (!isNaN(freezeAt)) {
            root.style.setProperty('--sc-t0', (-freezeAt) + 's');
            root.classList.add('is-frozen');
            root.style.display = 'none';
            void root.offsetWidth;
            root.style.display = '';
        }

        function label() {
            if (!pauseBtn) return;
            var text = pauseBtn.getAttribute(userPaused ? 'data-sc-label-play' : 'data-sc-label-pause');
            if (text) pauseBtn.textContent = text;
        }

        function activeVideo() {
            var want = night ? 'night' : 'day';
            var found = null;
            each(videos, function (v) {
                if ((v.getAttribute('data-sc-variant') || 'day') === want) found = v;
            });
            return found || videos[0] || null;
        }

        function applyTime(t) {
            var mode = night ? 'night' : 'day';
            each(timed, function (el) {
                var a = parseFloat(el.getAttribute('data-sc-at'));
                var b = parseFloat(el.getAttribute('data-sc-until'));
                var only = el.getAttribute('data-sc-for');
                el.classList.toggle('is-on', t >= a && (isNaN(b) || t < b) && (!only || only === mode));
            });
        }

        function loadVideo(v) {
            if (v.hasAttribute('data-sc-loaded')) return;
            each(v.querySelectorAll('source[data-src]'), function (s) { s.src = s.getAttribute('data-src'); });
            v.setAttribute('data-sc-loaded', '');
            v.load();
        }

        function sync() {
            var run = visible && !userPaused;
            root.classList.toggle('is-paused', !run);
            var cur = activeVideo();
            each(videos, function (v) {
                if (!run || v !== cur) {
                    if (!v.paused) v.pause();
                    return;
                }
                loadVideo(v);
                v.muted = true;
                var p = v.play();
                if (p && typeof p.catch === 'function') {
                    p.catch(function (e) {
                        if (e && e.name === 'NotAllowedError') { userPaused = true; label(); root.classList.add('is-paused'); }
                    });
                }
            });
        }

        each(videos, function (v) {
            if (reduce) v.removeAttribute('autoplay');
            v.addEventListener('timeupdate', function () {
                if (v === activeVideo()) applyTime(v.currentTime);
            });
        });
        applyTime(posterT);
        label();

        if (pauseBtn) {
            pauseBtn.addEventListener('click', function () {
                userPaused = !userPaused;
                label();
                sync();
            });
        }

        function setNight(on) {
            night = on;
            root.classList.toggle('is-night', on);
            if (nightBtn) nightBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
            var v = activeVideo();
            applyTime(v && v.hasAttribute('data-sc-loaded') ? v.currentTime : posterT);
            sync();
        }
        if (nightBtn) {
            nightBtn.addEventListener('click', function () { setNight(!night); });
            if (startNight) setNight(true);
        }

        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (entries) {
                visible = entries[entries.length - 1].isIntersecting;
                sync();
            }, { threshold: 0.2 }).observe(root);
        } else {
            visible = true;
            sync();
        }
    });
})();
