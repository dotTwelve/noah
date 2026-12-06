/**
 * Jemná animace hlavního banneru
 * - pomalý zoom obrázku na aktivním snímku
 * - efekt podle obrázku: pára nad hrnkem, světýlka, sníh s mlhou
 * Efekt se přiřazuje podle názvu souboru obrázku (viz EFFECTS). Snímek bez
 * záznamu dostane jen pomalý zoom. Animuje se pouze transform a opacity,
 * vrstva nezachytává kliknutí a při "omezit pohyb" v systému se nespustí.
 * @version 1.0.2
 */
(function () {
    'use strict';

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // klíč = část názvu souboru obrázku; x, y = bod v obrázku (0-1), kde efekt vzniká
    const EFFECTS = [
        { match: '1ay2qw1ay2qw1ay2', type: 'steam', x: 0.795, y: 0.335, size: 0.075, mobileFocusX: 0.9 },
        { match: 'zc1z90zc1z90zc1z', type: 'lights', area: [0.38, 0.0, 0.78, 0.3] },
        { match: 'cza1f7cza1f7cza1', type: 'snow', mistY: 0.56 }
    ];

    const CSS = `
@keyframes noahHmZoom{from{transform:scale(1)}to{transform:scale(1.07)}}
@keyframes noahHmSteam{0%{transform:translate3d(0,0,0) scale(.35);opacity:0}18%{opacity:var(--o,.5)}100%{transform:translate3d(var(--dx,10%),-290%,0) scale(1.5);opacity:0}}
@keyframes noahHmTwinkle{0%,100%{opacity:.08;transform:scale(.7)}50%{opacity:var(--o,.8);transform:scale(1.15)}}
@keyframes noahHmSnow{from{transform:translate3d(0,-12px,0)}to{transform:translate3d(var(--dx,20px),var(--fall,600px),0)}}
@keyframes noahHmMist{from{transform:translate3d(-6%,0,0)}to{transform:translate3d(6%,0,0)}}
.bnr-main .carousel-item>span.ov.bi,.bnr-main .carousel-item>.noah-hm{transform-origin:62% 48%;will-change:transform}
.bnr-main .carousel-item.active>span.ov.bi,.bnr-main .carousel-item.active>.noah-hm{animation:noahHmZoom 16s ease-out forwards}
.noah-hm{position:absolute;top:0;right:0;bottom:0;left:0;z-index:3;overflow:hidden;pointer-events:none}
.bnr-main .carousel-item:not(.active) .noah-hm *{animation-play-state:paused!important}
.noah-hm-steam{position:absolute;transform:translate(-50%,-100%)}
.noah-hm-steam i{position:absolute;left:0;bottom:0;width:100%;padding-top:120%;border-radius:50%;background:radial-gradient(ellipse at 50% 60%,rgba(255,255,255,.5) 0%,rgba(255,255,255,.2) 40%,rgba(255,255,255,0) 68%);filter:blur(10px);opacity:0;animation:noahHmSteam 6s linear infinite}
.noah-hm-light{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(255,236,190,.95) 0%,rgba(255,214,140,.45) 40%,rgba(255,214,140,0) 70%);opacity:.08;animation:noahHmTwinkle 4s ease-in-out infinite}
.noah-hm-flake{position:absolute;top:0;border-radius:50%;background:#fff;opacity:.75;animation:noahHmSnow 12s linear infinite}
.noah-hm-mist{position:absolute;left:-10%;width:120%;height:22%;background:radial-gradient(ellipse at 50% 50%,rgba(255,255,255,.34) 0%,rgba(255,255,255,.12) 45%,rgba(255,255,255,0) 72%);filter:blur(10px);animation:noahHmMist 18s ease-in-out infinite alternate}
`;

    const rnd = (a, b) => a + Math.random() * (b - a);
    const isSmall = () => window.innerWidth < 768;
    const sizes = {}; // url -> [w, h]
    const steamLayers = []; // přepočet polohy při změně velikosti
    const pointLayers = [];

    function bgUrl(el) {
        const m = getComputedStyle(el).backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
        return m ? m[1] : null;
    }

    function imageSize(url, cb) {
        if (sizes[url]) return cb(sizes[url]);
        const img = new Image();
        img.onload = function () { sizes[url] = [img.naturalWidth, img.naturalHeight]; cb(sizes[url]); };
        img.src = url;
    }

    // vodorovné zarovnání obrázku (0-1); na mobilu ho lze posunout k motivu
    function focusX(entry) {
        return isSmall() && entry.cfg && entry.cfg.mobileFocusX != null ? entry.cfg.mobileFocusX : 0.5;
    }

    function applyFocus(entry) {
        if (!entry.bg || !entry.cfg || entry.cfg.mobileFocusX == null) return;
        entry.bg.style.backgroundPosition = isSmall() ? (entry.cfg.mobileFocusX * 100) + '% 50%' : '';
    }

    // poloha bodu obrázku na ploše s background-size: cover
    function place(entry) {
        const W = entry.item.offsetWidth, H = entry.item.offsetHeight;
        if (!W || !H) return;
        const iw = entry.dim[0], ih = entry.dim[1];
        const s = Math.max(W / iw, H / ih);
        applyFocus(entry);
        const x = entry.cfg.x * iw * s + (W - iw * s) * focusX(entry);
        const y = entry.cfg.y * ih * s + (H - ih * s) / 2;
        const w = entry.cfg.size * iw * s * (isSmall() ? 1.25 : 1);
        const visible = x > w / 2 && x < W - w / 2 && y > 0 && y < H;
        entry.el.style.display = visible ? '' : 'none';
        entry.el.style.left = x + 'px';
        entry.el.style.top = y + 'px';
        entry.el.style.width = w + 'px';
        entry.el.style.height = w * 1.2 + 'px';
    }

    function addSteam(layer, item, cfg, url, bg) {
        const el = document.createElement('div');
        el.className = 'noah-hm-steam';
        for (let i = 0; i < 5; i++) {
            const p = document.createElement('i');
            p.style.animationDuration = rnd(5.5, 7.5).toFixed(2) + 's';
            p.style.animationDelay = (-i * 1.35).toFixed(2) + 's';
            p.style.setProperty('--dx', rnd(-22, 30).toFixed(0) + '%');
            p.style.setProperty('--o', rnd(0.28, 0.45).toFixed(2));
            el.appendChild(p);
        }
        layer.appendChild(el);
        imageSize(url, function (dim) {
            const entry = { item: item, el: el, cfg: cfg, dim: dim, bg: bg };
            steamLayers.push(entry);
            place(entry);
        });
    }

    function addLights(layer, item, cfg, url) {
        const n = isSmall() ? 9 : 18;
        const a = cfg.area || [0.02, 0.04, 0.96, 0.88];
        const dots = [];
        for (let i = 0; i < n; i++) {
            const d = document.createElement('span');
            const size = rnd(8, 26);
            d.className = 'noah-hm-light';
            d.style.width = d.style.height = size.toFixed(0) + 'px';
            d.dataset.ix = rnd(a[0], a[2]).toFixed(4);
            d.dataset.iy = rnd(a[1], a[3]).toFixed(4);
            d.style.animationDuration = rnd(3, 6.5).toFixed(2) + 's';
            d.style.animationDelay = (-rnd(0, 6)).toFixed(2) + 's';
            d.style.setProperty('--o', rnd(0.45, 0.9).toFixed(2));
            layer.appendChild(d);
            dots.push(d);
        }
        imageSize(url, function (dim) {
            const entry = { item: item, dots: dots, dim: dim };
            pointLayers.push(entry);
            placeDots(entry);
        });
    }

    // světýlka drží místo v obrázku i při ořezu (cover)
    function placeDots(entry) {
        const W = entry.item.offsetWidth, H = entry.item.offsetHeight;
        if (!W || !H) return;
        const iw = entry.dim[0], ih = entry.dim[1];
        const s = Math.max(W / iw, H / ih);
        const offX = (W - iw * s) / 2, offY = (H - ih * s) / 2;
        entry.dots.forEach(function (d, i) {
            let x = d.dataset.ix * iw * s + offX;
            const y = d.dataset.iy * ih * s + offY;
            // světýlko mimo záběr (úzký displej) přesuneme do viditelné části
            if (x < 8 || x > W - 8) x = 8 + ((i * 0.618) % 1) * (W - 16);
            d.style.left = x + 'px';
            d.style.top = Math.max(6, y) + 'px';
        });
    }

    function addSnow(layer, item, cfg) {
        const mist = document.createElement('div');
        mist.className = 'noah-hm-mist';
        mist.style.top = ((cfg.mistY || 0.55) * 100 - 11) + '%';
        layer.appendChild(mist);
        const n = isSmall() ? 16 : 34;
        const fall = (item.offsetHeight || 600) + 30;
        for (let i = 0; i < n; i++) {
            const f = document.createElement('span');
            const size = rnd(2, 5);
            const dur = rnd(9, 17);
            f.className = 'noah-hm-flake';
            f.style.width = f.style.height = size.toFixed(1) + 'px';
            f.style.left = rnd(0, 100).toFixed(1) + '%';
            f.style.opacity = rnd(0.35, 0.85).toFixed(2);
            f.style.animationDuration = dur.toFixed(2) + 's';
            f.style.animationDelay = (-rnd(0, dur)).toFixed(2) + 's';
            f.style.setProperty('--fall', fall + 'px');
            f.style.setProperty('--dx', rnd(-30, 50).toFixed(0) + 'px');
            layer.appendChild(f);
        }
    }

    function initItem(item) {
        const bg = item.querySelector(':scope > span.ov.bi');
        if (!bg) return true; // snímek bez obrázku na pozadí, nic k animaci
        const url = bgUrl(bg);
        if (!url) return false; // obrázek se ještě nenačetl, zkusíme později
        const cfg = EFFECTS.find(e => url.indexOf(e.match) !== -1);
        if (cfg) {
            const layer = document.createElement('div');
            layer.className = 'noah-hm';
            layer.setAttribute('aria-hidden', 'true');
            bg.insertAdjacentElement('afterend', layer);
            if (cfg.type === 'steam') addSteam(layer, item, cfg, url, bg);
            if (cfg.type === 'lights') addLights(layer, item, cfg, url);
            if (cfg.type === 'snow') addSnow(layer, item, cfg);
        }
        return true;
    }

    function init() {
        const items = Array.prototype.slice.call(document.querySelectorAll('.bnr-main .carousel-item'));
        if (!items.length) return;

        const style = document.createElement('style');
        style.id = 'noah-hero-motion';
        style.textContent = CSS;
        document.head.appendChild(style);

        let pending = items;
        let tries = 0;
        (function attempt() {
            pending = pending.filter(item => !initItem(item));
            if (pending.length && ++tries < 30) setTimeout(attempt, 700);
        })();

        let timer;
        window.addEventListener('resize', function () {
            clearTimeout(timer);
            timer = setTimeout(function () { steamLayers.forEach(place); pointLayers.forEach(placeDots); }, 150);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
