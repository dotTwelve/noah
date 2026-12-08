/**
 * Dorovnání na dopravu zdarma v košíku
 * Když do dopravy zdarma chybí část, nabídne pod lištou 2–3 produkty
 * z řady "Doporučujeme přikoupit", které chybějící částku pokryjí,
 * s přidáním do košíku na jedno kliknutí.
 * (c) 2026 NOAH Natural Products s.r.o.
 *
 * @version 1.1.0
 */
(function() {
    'use strict';

    const CartTopup = {
        config: {
            alertSelector: '.order-alerts .alert',
            textPattern: /dopravu\s+(zdarma|zadarmo)/i,
            sourceSelector: '.products-cart-recommend article[data-product-id]',
            maxItems: 3
        },

        init() {
            const holder = document.querySelector('.order-alerts');
            if (!holder) return;
            if (!document.querySelector('.cart-row-product')) {
                holder.classList.add('noah-topup-ready');
                return;
            }
            this.addStyles();
            this.render();
            this.watchChanges();
        },

        addStyles() {
            if (document.getElementById('noah-cart-topup-styles')) return;
            const style = document.createElement('style');
            style.id = 'noah-cart-topup-styles';
            style.textContent = `
                .noah-topup { order: -1; box-sizing: border-box; height: 96px; padding: 10px 14px; overflow: hidden;
                    background: #fff; border: 1px solid #e6dece; border-radius: 12px; }
                .noah-topup-title { margin: 0 0 6px !important; font-size: .8125rem; line-height: 18px;
                    font-weight: 400; color: #5f6b5c; }
                .noah-topup-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
                .noah-topup-item { display: flex; align-items: center; gap: 10px; height: 50px; box-sizing: border-box;
                    padding: 4px 10px; background: #fbf8f3; border: 1px solid #e6dece; border-radius: 12px; min-width: 0; }
                .noah-topup-item img { flex: none; width: 38px; height: 38px; object-fit: cover; border-radius: 8px; }
                .noah-topup-info { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; line-height: 1.25; }
                .noah-topup-name { font-size: .8125rem; font-weight: 600; color: #051a11 !important;
                    text-decoration: none !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .noah-topup-price { font-size: .8125rem; color: #5f6b5c; }
                .noah-topup-add { flex: none; border: 0; border-radius: 999px; padding: 7px 14px; cursor: pointer;
                    background: #2e7d32; color: #fff; font-size: .8125rem; font-weight: 600; white-space: nowrap; }
                .noah-topup-add:hover { background: #256628; }
                .noah-topup-add[disabled] { opacity: .6; cursor: default; }
                @media (max-width: 991.98px) {
                    .noah-topup-list { display: flex; overflow-x: auto; scroll-snap-type: x proximity;
                        scrollbar-width: none; margin: 0 -14px; padding: 0 14px; }
                    .noah-topup-list::-webkit-scrollbar { display: none; }
                    .noah-topup-item { flex: 0 0 78%; scroll-snap-align: start; }
                }
            `;
            document.head.appendChild(style);
        },

        parsePrice(text) {
            const match = String(text).match(/(\d[\d\s ]*(?:[.,]\d+)?)\s*(?:Kč|CZK|€)/);
            if (!match) return null;
            const value = parseFloat(match[1].replace(/[\s ]/g, '').replace(',', '.'));
            return isNaN(value) ? null : value;
        },

        formatPrice(value) {
            return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' Kč';
        },

        // Produkty, které už v košíku jsou (podle adresy produktu)
        cartLinks() {
            const links = {};
            document.querySelectorAll('.cart-row-product a[href*="/p/"]').forEach((a) => {
                links[a.getAttribute('href').split('?')[0]] = true;
            });
            return links;
        },

        candidates(remaining) {
            const inCart = this.cartLinks();
            const list = [];
            document.querySelectorAll(this.config.sourceSelector).forEach((card) => {
                const button = card.querySelector('a.AddProductToCart');
                if (!button) return; // není skladem (tlačítko Poptávka)
                const href = card.getAttribute('data-href') || '';
                if (!href || inCart[href]) return;
                const priceEl = card.querySelector('.price-main');
                const price = priceEl ? this.parsePrice(priceEl.textContent) : null;
                if (price === null) return;
                const titleEl = card.querySelector('.p-i-header');
                const img = card.querySelector('img');
                list.push({
                    button: button,
                    href: href,
                    price: price,
                    name: titleEl ? titleEl.textContent.trim() : '',
                    img: img ? (img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src') || '') : ''
                });
            });
            // Nejdřív ty, které chybějící částku pokryjí (od nejlevnějšího), potom ostatní (od nejdražšího)
            const covering = list.filter((p) => p.price >= remaining).sort((a, b) => a.price - b.price);
            const rest = list.filter((p) => p.price < remaining).sort((a, b) => b.price - a.price);
            return covering.concat(rest).slice(0, this.config.maxItems);
        },

        findAlert() {
            const alerts = document.querySelectorAll(this.config.alertSelector);
            for (let i = 0; i < alerts.length; i++) {
                const alert = alerts[i];
                if (alert.classList.contains('noah-fs-ok')) continue;
                const p = alert.querySelector('p') || alert;
                if (this.config.textPattern.test(p.textContent)) return alert;
            }
            return null;
        },

        render() {
            // Místo pro nabídku drží předem CSS (skeleton), třída ho po vyhodnocení uvolní
            const holder = document.querySelector('.order-alerts');
            const alert = this.findAlert();
            if (!alert) {
                document.querySelectorAll('.noah-topup').forEach((el) => { el.remove(); });
                if (holder) holder.classList.add('noah-topup-ready');
                return;
            }
            if (holder) holder.classList.add('noah-topup-ready');
            const p = alert.querySelector('p') || alert;
            const remaining = this.parsePrice(p.textContent);
            const old = holder ? holder.querySelector('.noah-topup') : null;
            // Stejná chybějící částka = nabídka už sedí, nic nepřekreslujeme
            if (old && old.getAttribute('data-remaining') === String(remaining)) return;
            if (old) old.remove();
            if (remaining === null || remaining <= 0) return;
            const items = this.candidates(remaining);
            if (!items.length) return;

            const sk = document.documentElement.lang === 'sk';
            const box = document.createElement('div');
            box.className = 'noah-topup';
            box.setAttribute('data-remaining', String(remaining));
            const title = document.createElement('p');
            title.className = 'noah-topup-title';
            title.textContent = sk ? 'Pridajte jedným kliknutím:' : 'Přidejte jedním kliknutím:';
            box.appendChild(title);
            const listEl = document.createElement('div');
            listEl.className = 'noah-topup-list';
            const self = this;
            items.forEach((item) => {
                const row = document.createElement('div');
                row.className = 'noah-topup-item';
                if (item.img) {
                    const img = document.createElement('img');
                    img.src = item.img;
                    img.alt = '';
                    img.loading = 'lazy';
                    row.appendChild(img);
                }
                const info = document.createElement('span');
                info.className = 'noah-topup-info';
                const name = document.createElement('a');
                name.className = 'noah-topup-name';
                name.href = item.href;
                name.textContent = item.name;
                const price = document.createElement('span');
                price.className = 'noah-topup-price';
                price.textContent = self.formatPrice(item.price);
                info.appendChild(name);
                info.appendChild(price);
                row.appendChild(info);
                const add = document.createElement('button');
                add.type = 'button';
                add.className = 'noah-topup-add';
                add.textContent = sk ? 'Pridať' : 'Přidat';
                add.addEventListener('click', function() { self.add(item, add); });
                row.appendChild(add);
                listEl.appendChild(row);
            });
            box.appendChild(listEl);
            alert.parentNode.insertBefore(box, alert.nextSibling);
        },

        // Přidání přes původní tlačítko šablony; po dokončení se košík načte znovu
        add(item, button) {
            if (this.adding) return;
            this.adding = true;
            const sk = document.documentElement.lang === 'sk';
            document.querySelectorAll('.noah-topup-add').forEach((b) => { b.disabled = true; });
            button.textContent = sk ? 'Pridávam…' : 'Přidávám…';
            let done = false;
            const finish = function() {
                if (done) return;
                done = true;
                window.location.reload();
            };
            if (typeof jQuery !== 'undefined') {
                jQuery(document).one('ajaxComplete', function() { setTimeout(finish, 150); });
            }
            setTimeout(finish, 5000);
            item.button.click();
        },

        watchChanges() {
            const self = this;
            const target = document.querySelector('.order-alerts');
            if (!target || typeof MutationObserver === 'undefined') return;
            let timer = null;
            const observer = new MutationObserver(function() {
                clearTimeout(timer);
                timer = setTimeout(function() { self.render(); }, 150);
            });
            observer.observe(target.parentNode || target, { childList: true, subtree: true });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { CartTopup.init(); });
    } else {
        CartTopup.init();
    }

    window.NOAHCartTopup = CartTopup;
})();
