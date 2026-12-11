/**
 * Interaktivní mini košík v hlavičce
 * Po otevření košíku v hlavičce načte položky z /cart a zobrazí je
 * s tlačítky − / +, odebráním položky, ukazatelem dopravy zdarma
 * a tlačítkem "Přejít do košíku". Změny posílá stejnými AJAX voláními
 * jako stránka košíku (changeQuantity, deleteProduct).
 * (c) 2026 NOAH Natural Products s.r.o.
 *
 * @version 1.1.0
 */
(function() {
    'use strict';

    const MiniCart = {
        config: {
            // Hranice dopravy zdarma v Kč, jen záloha, když košík nepošle hlášku
            threshold: 700,
            menuSelector: '#snippet--basketTotalAjax .UserCart, #snippet--basketNavbarAjax .UserCart',
            dropdownSelector: '#snippet--basketTotalAjax .dropdown, #snippet--basketNavbarAjax .dropdown',
            cartUrl: '/cart'
        },

        state: null,
        busy: false,
        // Zvýší se při každé změně, starší načtení košíku se pak zahodí
        generation: 0,
        loading: null,

        init() {
            // Na stránkách košíku a objednávky mají položky vlastní ovládání
            if (document.getElementById('snippet--cartAjax')) return;
            if (!document.querySelector(this.config.menuSelector)) return;
            this.addStyles();
            this.bind();
        },

        txt(cz, sk) {
            return document.documentElement.lang === 'sk' ? sk : cz;
        },

        bind() {
            const self = this;
            const open = (e) => {
                const dd = e.target.closest && e.target.closest('#snippet--basketTotalAjax .dropdown, #snippet--basketNavbarAjax .dropdown');
                if (dd) self.load();
            };
            // Načíst už při najetí myší, aby byl obsah hotový při otevření
            document.addEventListener('mouseover', open, true);
            document.addEventListener('touchstart', open, { passive: true, capture: true });
            document.addEventListener('focusin', open, true);
            if (typeof jQuery !== 'undefined') {
                jQuery(document).on('show.bs.dropdown', this.config.dropdownSelector, () => self.load());
            }
            // Návrat tlačítkem Zpět (např. z košíku): stránka je z paměti prohlížeče, srovnat karty
            window.addEventListener('pageshow', (e) => { if (e.persisted) self.load(); });
        },

        parseNumber(text) {
            const m = String(text).replace(/ /g, ' ').match(/-?\d[\d\s]*(?:[.,]\d+)?/);
            if (!m) return 0;
            return parseFloat(m[0].replace(/\s/g, '').replace(',', '.')) || 0;
        },

        currencyOf(text) {
            const m = String(text).replace(/ /g, ' ').match(/(Kč|€|EUR|CZK)/);
            return m ? m[1] : 'Kč';
        },

        format(value, currency) {
            const decimals = currency === 'Kč' || currency === 'CZK' ? 0 : 2;
            const n = value.toLocaleString('cs-CZ', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
            return currency === '€' ? n + ' €' : n + ' ' + currency;
        },

        // Přečte položky z HTML stránky košíku nebo ze snippetu košíku
        parseCart(root) {
            const items = [...root.querySelectorAll('.cart-row-product')].map((row) => {
                const link = row.querySelector('.cart-col-2 a') || row.querySelector('a');
                const img = row.querySelector('.cart-col-1 img');
                const qtyInput = row.querySelector('input.QuantityObject');
                const unitCell = row.querySelector('.cart-col-4');
                // Sloupec s cenou za řádek (u NOAH cart-col-6, tučně)
                const totalCell = row.querySelector('.cart-col-6') || row.querySelector('td.fw-b') || unitCell;
                return {
                    key: row.getAttribute('data-keyname'),
                    productId: (row.getAttribute('data-id') || '').split('_')[0],
                    href: link ? link.getAttribute('href') : '#',
                    title: link ? link.textContent.trim() : '',
                    img: img ? img.getAttribute('src') : '',
                    qty: qtyInput ? parseInt(qtyInput.value, 10) || 1 : 1,
                    unitText: unitCell ? unitCell.textContent.trim() : '',
                    total: totalCell ? this.parseNumber(totalCell.textContent) : 0,
                    totalText: totalCell ? totalCell.textContent.trim() : ''
                };
            }).filter((it) => it.key);

            const currency = items.length ? this.currencyOf(items[0].totalText) : 'Kč';
            const sum = items.reduce((s, it) => s + it.total, 0);
            const count = items.reduce((s, it) => s + it.qty, 0);

            // Hláška Upgates "Nakupte ještě za X Kč a získáte dopravu zdarma"
            let remaining = null;
            let free = false;
            root.querySelectorAll('.order-alerts .alert, #snippet--cartAlertAjax .alert').forEach((a) => {
                const t = a.textContent.replace(/\s+/g, ' ');
                const m = t.match(/(?:ještě|ešte)\s+za\s+(\d[\d\s\u00a0]*(?:[.,]\d+)?)\s*(?:Kč|€|EUR|CZK)[^.]*doprav/i);
                if (m) remaining = this.parseNumber(m[1]);
            });
            if (remaining === null && !free && (currency === 'Kč' || currency === 'CZK')) {
                if (sum >= this.config.threshold) free = true;
                else if (sum > 0) remaining = this.config.threshold - sum;
            }
            return { items, currency, sum, count, remaining, free };
        },

        load() {
            if (this.loading || this.busy) return this.loading;
            const cartUrl = this.cartUrl();
            const gen = this.generation;
            this.loading = fetch(cartUrl, { credentials: 'same-origin' })
                .then((r) => r.text())
                .then((html) => {
                    if (gen !== this.generation || this.busy) return;
                    const doc = new DOMParser().parseFromString(html, 'text/html');
                    this.state = this.parseCart(doc);
                    this.syncCards();
                    this.renderAll();
                })
                .catch(() => {})
                .finally(() => { setTimeout(() => { this.loading = null; }, 1500); });
            return this.loading;
        },

        cartUrl() {
            const btn = document.querySelector('.UserCart .uc-btn[data-href]');
            return (btn && btn.getAttribute('data-href')) || this.config.cartUrl;
        },

        request(params) {
            const url = this.cartUrl() + '?' + params;
            return fetch(url, {
                credentials: 'same-origin',
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            }).then((r) => r.json());
        },

        // Po změně: z odpovědi vezme nový obsah košíku a čísla do hlavičky
        applyResponse(json) {
            const snippets = (json && json.snippets) || {};
            const wrap = document.createElement('div');
            wrap.innerHTML = snippets['snippet--cartAjax'] || '';
            if (snippets['snippet--cartAjax'] !== undefined) {
                const alertBox = document.createElement('div');
                alertBox.id = 'snippet--cartAlertAjax';
                alertBox.innerHTML = snippets['snippet--cartAlertAjax'] || '';
                wrap.appendChild(alertBox);
                this.state = this.parseCart(wrap);
                this.syncCards();
            }
            this.updateHeaderNumbers(snippets['snippet--basketTotalAjax']);
            this.renderAll();
            if (json && json.quantity_exceed) {
                this.flash(this.txt('Více kusů teď nemáme skladem.', 'Viac kusov teraz nemáme na sklade.'));
            }
        },

        // Karty produktů na stránce: co už v košíku není, nesmí dál ukazovat "V košíku"
        syncCards() {
            if (!this.state) return;
            const inCart = {};
            this.state.items.forEach((it) => { if (it.productId) inCart[it.productId] = true; });
            const sample = document.querySelector('article.p-i:not(.in-cart) a.btn-to-cart');
            const label = sample ? (sample.getAttribute('title') || 'Do košíku') : this.txt('Do košíku', 'Do košíka');
            document.querySelectorAll('article.p-i.in-cart[data-product-id]').forEach((card) => {
                if (inCart[card.getAttribute('data-product-id')]) return;
                card.classList.remove('in-cart');
                const btn = card.querySelector('a.btn-in-cart');
                if (!btn) return;
                btn.classList.remove('btn-in-cart', 'sh-0', 'bov-bl-o-5');
                btn.classList.add('btn-to-cart', 'bg-co', 'sh-md', 'c-wh');
                btn.setAttribute('title', label);
                const span = btn.querySelector('span');
                if (span) span.textContent = label;
            });
        },

        updateHeaderNumbers(totalSnippet) {
            const count = this.state ? this.state.count : 0;
            document.querySelectorAll('header .BasketTotalQuantity').forEach((b) => {
                b.textContent = String(count);
                b.setAttribute('title', count + ' ks');
                b.style.display = count ? '' : 'none';
            });
            if (totalSnippet) {
                const tmp = document.createElement('div');
                tmp.innerHTML = totalSnippet;
                const fresh = tmp.querySelector('.uc-amount');
                if (fresh) {
                    document.querySelectorAll('header .uc-amount').forEach((el) => { el.innerHTML = fresh.innerHTML; });
                }
            }
        },

        change(key, qty) {
            if (this.busy) return;
            this.busy = true;
            this.generation++;
            this.setBusy(key, true);
            const p = 'do=changeQuantity&product=' + encodeURIComponent(key + ';' + qty + ';') +
                '&serialized=' + encodeURIComponent(qty + ';');
            this.request(p)
                .then((json) => this.applyResponse(json))
                .catch(() => this.flash(this.txt('Změna se nepovedla, zkuste to znovu.', 'Zmena sa nepodarila, skúste to znova.')))
                .finally(() => { this.busy = false; this.setBusy(key, false); });
        },

        remove(key) {
            if (this.busy) return;
            this.busy = true;
            this.generation++;
            this.setBusy(key, true);
            this.request('do=deleteProduct&key=' + encodeURIComponent(key))
                .then((json) => this.applyResponse(json))
                .catch(() => this.flash(this.txt('Odebrání se nepovedlo, zkuste to znovu.', 'Odobranie sa nepodarilo, skúste to znova.')))
                .finally(() => { this.busy = false; this.setBusy(key, false); });
        },

        setBusy(key, on) {
            document.querySelectorAll('.noah-mc-item[data-key="' + key + '"]').forEach((el) => {
                el.classList.toggle('is-busy', on);
            });
        },

        flash(message) {
            document.querySelectorAll('.noah-mc-msg').forEach((el) => {
                el.textContent = message;
                el.hidden = false;
                clearTimeout(el._t);
                el._t = setTimeout(() => { el.hidden = true; }, 3500);
            });
        },

        renderAll() {
            if (!this.state) return;
            document.querySelectorAll(this.config.menuSelector).forEach((menu) => this.render(menu));
        },

        el(tag, cls, text) {
            const e = document.createElement(tag);
            if (cls) e.className = cls;
            if (text !== undefined) e.textContent = text;
            return e;
        },

        render(menu) {
            const s = this.state;
            let box = menu.querySelector(':scope > .noah-mc');
            if (!box) {
                box = this.el('div', 'noah-mc');
                // Kliknutí uvnitř nesmí zavřít dropdown (Bootstrap zavírá na kliknutí)
                box.addEventListener('click', (e) => {
                    const btn = e.target.closest('[data-act]');
                    if (!btn) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const key = btn.getAttribute('data-key');
                    const item = this.state.items.find((it) => it.key === key);
                    if (!item) return;
                    const act = btn.getAttribute('data-act');
                    if (act === 'plus') this.change(key, item.qty + 1);
                    if (act === 'minus' && item.qty > 1) this.change(key, item.qty - 1);
                    if (act === 'remove') this.remove(key);
                });
                menu.appendChild(box);
            }
            menu.classList.add('noah-mc-on');
            this.placeMobile(menu);
            box.innerHTML = '';

            // Hlavička
            const head = this.el('div', 'noah-mc-head');
            head.appendChild(this.el('strong', 'noah-mc-title', this.txt('Váš košík', 'Váš košík')));
            if (s.count) head.appendChild(this.el('span', 'noah-mc-count', s.count + ' ks'));
            box.appendChild(head);

            if (!s.items.length) {
                const empty = this.el('div', 'noah-mc-empty');
                empty.appendChild(this.el('p', '', this.txt('Košík je zatím prázdný.', 'Košík je zatiaľ prázdny.')));
                box.appendChild(empty);
                return;
            }

            // Doprava zdarma
            if (s.free || s.remaining !== null) {
                const ship = this.el('div', 'noah-mc-ship' + (s.free ? ' is-free' : ''));
                const label = this.el('div', 'noah-mc-ship-text');
                if (s.free) {
                    label.textContent = '✓ ' + this.txt('Máte dopravu zdarma', 'Máte dopravu zadarmo');
                } else {
                    label.appendChild(document.createTextNode(this.txt('Do dopravy zdarma zbývá ', 'Do dopravy zadarmo zostáva ')));
                    label.appendChild(this.el('strong', '', this.format(s.remaining, s.currency)));
                }
                ship.appendChild(label);
                const goal = s.free ? 1 : (s.sum + s.remaining);
                const pct = s.free ? 100 : Math.max(4, Math.min(100, (s.sum / goal) * 100));
                const bar = this.el('div', 'noah-mc-bar');
                bar.setAttribute('role', 'progressbar');
                bar.setAttribute('aria-valuemin', '0');
                bar.setAttribute('aria-valuemax', '100');
                bar.setAttribute('aria-valuenow', String(Math.round(pct)));
                const fill = this.el('span', 'noah-mc-bar-fill');
                fill.style.width = pct + '%';
                bar.appendChild(fill);
                ship.appendChild(bar);
                box.appendChild(ship);
            }

            const msg = this.el('div', 'noah-mc-msg');
            msg.hidden = true;
            msg.setAttribute('role', 'status');
            box.appendChild(msg);

            // Položky
            const list = this.el('ul', 'noah-mc-list');
            s.items.forEach((it) => {
                const li = this.el('li', 'noah-mc-item');
                li.setAttribute('data-key', it.key);

                const pic = this.el('a', 'noah-mc-img');
                pic.href = it.href;
                if (it.img) {
                    const img = this.el('img');
                    img.src = it.img;
                    img.alt = '';
                    img.loading = 'lazy';
                    pic.appendChild(img);
                }
                li.appendChild(pic);

                const body = this.el('div', 'noah-mc-body');
                const name = this.el('a', 'noah-mc-name', it.title);
                name.href = it.href;
                body.appendChild(name);

                const row = this.el('div', 'noah-mc-row');
                const step = this.el('div', 'noah-mc-step');
                const minus = this.el('button', 'noah-mc-btn', '−');
                minus.type = 'button';
                minus.setAttribute('data-act', 'minus');
                minus.setAttribute('data-key', it.key);
                minus.setAttribute('aria-label', this.txt('Ubrat kus', 'Ubrať kus'));
                minus.disabled = it.qty <= 1;
                const qty = this.el('span', 'noah-mc-qty', String(it.qty));
                qty.setAttribute('aria-label', this.txt('Množství', 'Množstvo'));
                const plus = this.el('button', 'noah-mc-btn', '+');
                plus.type = 'button';
                plus.setAttribute('data-act', 'plus');
                plus.setAttribute('data-key', it.key);
                plus.setAttribute('aria-label', this.txt('Přidat kus', 'Pridať kus'));
                step.appendChild(minus);
                step.appendChild(qty);
                step.appendChild(plus);
                row.appendChild(step);
                row.appendChild(this.el('strong', 'noah-mc-price', it.totalText));
                body.appendChild(row);

                if (it.qty > 1 && it.unitText) {
                    body.appendChild(this.el('div', 'noah-mc-unit', it.unitText + ' / ks'));
                }
                li.appendChild(body);

                const del = this.el('button', 'noah-mc-del', '×');
                del.type = 'button';
                del.setAttribute('data-act', 'remove');
                del.setAttribute('data-key', it.key);
                del.setAttribute('aria-label', this.txt('Odebrat z košíku', 'Odobrať z košíka'));
                del.title = this.txt('Odebrat z košíku', 'Odobrať z košíka');
                li.appendChild(del);

                list.appendChild(li);
            });
            box.appendChild(list);

            // Patička
            const foot = this.el('div', 'noah-mc-foot');
            const total = this.el('div', 'noah-mc-total');
            total.appendChild(this.el('span', '', this.txt('Celkem za zboží', 'Spolu za tovar')));
            total.appendChild(this.el('strong', '', this.format(s.sum, s.currency)));
            foot.appendChild(total);
            const go = this.el('a', 'noah-mc-go', this.txt('Přejít do košíku', 'Prejsť do košíka'));
            go.href = this.cartUrl();
            go.setAttribute('rel', 'nofollow');
            foot.appendChild(go);
            box.appendChild(foot);
        },

        // Na mobilu by menu vyjelo mimo obrazovku, proto ho roztáhneme na šířku displeje
        placeMobile(menu) {
            const props = ['position', 'top', 'left', 'right', 'width', 'transform', 'margin'];
            if (window.innerWidth >= 1200) {
                props.forEach((p) => menu.style.removeProperty(p));
                return;
            }
            const toggle = menu.parentElement && menu.parentElement.querySelector('.dropdown-toggle');
            const top = toggle ? toggle.getBoundingClientRect().bottom + 8 : 70;
            menu.style.setProperty('position', 'fixed', 'important');
            menu.style.setProperty('top', top + 'px', 'important');
            menu.style.setProperty('left', '12px', 'important');
            menu.style.setProperty('right', '12px', 'important');
            menu.style.setProperty('width', 'auto', 'important');
            menu.style.setProperty('transform', 'none', 'important');
            menu.style.setProperty('margin', '0', 'important');
        },

        addStyles() {
            if (document.getElementById('noah-mini-cart-styles')) return;
            const style = document.createElement('style');
            style.id = 'noah-mini-cart-styles';
            style.textContent = `
                .UserCart.noah-mc-on { padding: 0 !important; min-width: 360px; max-height: min(80vh, 640px) !important; }
                .UserCart.noah-mc-on > :not(.noah-mc) { display: none !important; }
                .noah-mc { font-size: .9rem; color: #0c1310; text-transform: none; }
                .noah-mc-head { display: flex; align-items: baseline; justify-content: space-between;
                    padding: 14px 16px 10px; position: sticky; top: 0; background: #fff; z-index: 2; }
                .noah-mc-title { font-family: Poppins, sans-serif; font-size: 1.05rem; font-weight: 600; }
                .noah-mc-count { color: #5b6b5e; font-size: .85rem; }
                .noah-mc-ship { margin: 0 16px 10px; padding: 10px 12px; border-radius: 10px; background: #f1f7ee; }
                .noah-mc-ship-text { font-size: .85rem; margin-bottom: 6px; }
                .noah-mc-ship.is-free .noah-mc-ship-text { font-weight: 600; color: #2e7d32; }
                .noah-mc-bar { height: 6px; border-radius: 999px; background: rgba(46,125,50,.15); overflow: hidden; }
                .noah-mc-bar-fill { display: block; height: 100%; border-radius: 999px; background: #2e7d32; transition: width .4s ease; }
                .noah-mc-msg { margin: 0 16px 8px; padding: 6px 10px; border-radius: 8px; background: #fff4e5; color: #8a4b00; font-size: .8rem; }
                .noah-mc-list { list-style: none; margin: 0; padding: 0 16px; }
                .noah-mc-item { display: grid; grid-template-columns: 52px 1fr 24px; gap: 12px; align-items: start;
                    padding: 12px 0; border-top: 1px solid #edf0ec; transition: opacity .2s; }
                .noah-mc-item.is-busy { opacity: .45; pointer-events: none; }
                .noah-mc-img { display: block; width: 52px; height: 64px; border-radius: 8px; background: #fff;
                    box-shadow: 0 1px 4px rgba(0,0,0,.08); overflow: hidden; }
                .noah-mc-img img { width: 100%; height: 100%; object-fit: contain; }
                .noah-mc-name { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
                    color: inherit !important; font-weight: 600; line-height: 1.3; text-decoration: none !important; white-space: normal; }
                .noah-mc-name:hover { color: #2e7d32 !important; }
                .noah-mc-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
                .noah-mc-step { display: inline-flex; align-items: center; border: 1px solid #d6ddd4; border-radius: 999px; overflow: hidden; }
                .noah-mc-btn { width: 30px; height: 30px; border: 0; background: transparent; font-size: 1.05rem; line-height: 1;
                    color: #0c1310; cursor: pointer; padding: 0; }
                .noah-mc-btn:hover:not(:disabled) { background: #f1f7ee; color: #2e7d32; }
                .noah-mc-btn:disabled { color: #b8c0b6; cursor: default; }
                .noah-mc-qty { min-width: 26px; text-align: center; font-weight: 600; }
                .noah-mc-price { white-space: nowrap; font-size: .95rem; }
                .noah-mc-unit { margin-top: 2px; font-size: .75rem; color: #5b6b5e; text-align: right; }
                .noah-mc-del { width: 24px; height: 24px; border: 0; border-radius: 50%; background: transparent; color: #8b968c;
                    font-size: 1.2rem; line-height: 1; cursor: pointer; padding: 0; }
                .noah-mc-del:hover { background: #fdecea; color: #c62828; }
                .noah-mc-foot { position: sticky; bottom: 0; background: #fff; padding: 12px 16px 16px;
                    border-top: 1px solid #edf0ec; box-shadow: 0 -6px 12px rgba(255,255,255,.9); }
                .noah-mc-total { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 10px; }
                .noah-mc-total strong { font-size: 1.1rem; }
                .noah-mc-go { display: block; text-align: center; padding: 11px 16px; border-radius: 999px;
                    background: #2e7d32; color: #fff !important; font-weight: 600; text-decoration: none !important; }
                .noah-mc-go:hover { background: #256628; }
                .noah-mc-empty { padding: 4px 16px 18px; color: #5b6b5e; }
                @media (max-width: 1199.98px) {
                    .UserCart.noah-mc-on { min-width: 0; max-height: calc(100vh - 90px) !important; }
                }
            `;
            document.head.appendChild(style);
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => MiniCart.init());
    } else {
        MiniCart.init();
    }
})();
