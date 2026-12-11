/**
 * Lišta dopravy zdarma v košíku
 * Pod hlášku "Nakupte ještě za X Kč a získáte dopravu zdarma" přidá
 * ukazatel, kolik zbývá do dopravy zdarma.
 * (c) 2026 NOAH Natural Products s.r.o.
 *
 * @version 1.2.0
 */
(function() {
    'use strict';

    const FreeShippingBar = {
        config: {
            // Hranice dopravy zdarma v Kč (stejná jako v nastavení dopravy v Upgates)
            threshold: 700,
            alertSelector: '.order-alerts .alert',
            // Hláška o dopravě zdarma se pozná podle textu
            textPattern: /dopravu\s+zdarma/i,
            // Potvrzení "Máte dopravu zdarma" po dosažení hranice (false = vypnout)
            showReached: true
        },

        init() {
            if (!document.querySelector('.order-alerts')) return;
            this.addStyles();
            this.render();
            this.watchChanges();
        },

        addStyles() {
            if (document.getElementById('noah-free-shipping-bar-styles')) return;
            const style = document.createElement('style');
            style.id = 'noah-free-shipping-bar-styles';
            style.textContent = `
                .noah-fsb { display: block; max-width: 420px; height: 8px; margin: 8px auto 2px;
                    border-radius: 999px; background: rgba(61, 90, 58, 0.15); overflow: hidden; }
                .order-alerts .alert.noah-fs-ok { background: #e8f5e9; color: #1b5e20; border: 0; }
                .order-alerts .alert.noah-fs-ok p { margin: 0; }
                .noah-fsb-fill { display: block; height: 100%; border-radius: 999px;
                    background: #2e7d32; transition: width 0.5s ease; }
            `;
            document.head.appendChild(style);
        },

        // Vytáhne z textu hlášky částku, která zbývá ("1 041 Kč" -> 1041)
        parseRemaining(text) {
            const match = text.match(/(\d[\d\s ]*(?:[.,]\d+)?)\s*(?:Kč|CZK)/);
            if (!match) return null;
            const value = parseFloat(match[1].replace(/[\s ]/g, '').replace(',', '.'));
            return isNaN(value) ? null : value;
        },

        // "Nakupte ještě za 320 Kč a získáte dopravu zdarma." -> "Ještě 320 Kč a máte dopravu zdarma"
        // (kratší text se na mobilu vejde na jeden řádek; částka zůstává z Upgates)
        shortenText(alert) {
            if (document.documentElement.lang === 'sk') return;
            const p = alert.querySelector('p') || alert;
            const text = p.textContent.replace(/\s+/g, ' ').trim();
            const m = text.match(/^Nakupte ještě za (.+?) a získáte dopravu zdarma\.?$/i);
            if (!m) return;
            p.textContent = 'Ještě ';
            const strong = document.createElement('strong');
            strong.textContent = m[1];
            p.append(strong, ' a máte dopravu zdarma');
        },

        render() {
            const alerts = document.querySelectorAll(this.config.alertSelector);
            let found = false;
            alerts.forEach((alert) => {
                if (alert.classList.contains('noah-fs-ok')) return;
                if (!this.config.textPattern.test(alert.textContent)) return;

                const remaining = this.parseRemaining(alert.textContent);
                if (remaining === null) return;
                found = true;
                this.shortenText(alert);

                const threshold = this.config.threshold;
                const percent = Math.max(4, Math.min(100, ((threshold - remaining) / threshold) * 100));

                let bar = alert.querySelector('.noah-fsb');
                if (!bar) {
                    bar = document.createElement('span');
                    bar.className = 'noah-fsb';
                    bar.setAttribute('role', 'progressbar');
                    bar.setAttribute('aria-valuemin', '0');
                    bar.setAttribute('aria-valuemax', '100');
                    const fill = document.createElement('span');
                    fill.className = 'noah-fsb-fill';
                    bar.appendChild(fill);
                    alert.appendChild(bar);
                }
                bar.setAttribute('aria-valuenow', String(Math.round(percent)));
                bar.querySelector('.noah-fsb-fill').style.width = percent + '%';
            });
            this.renderReached(found);
        },

        // Součet řádků košíku (sloupec s cenou za řádek)
        cartTotal() {
            let sum = 0;
            document.querySelectorAll('.cart-row-product').forEach((row) => {
                const cell = row.querySelector('.cart-col-6') || row.querySelector('td.fw-b');
                if (cell) sum += this.parseRemaining(cell.textContent) || 0;
            });
            return sum;
        },

        // Po dosažení hranice Upgates hlášku o dopravě zdarma prostě skryje.
        // Místo ní ukážeme potvrzení "Máte dopravu zdarma" s plnou lištou.
        renderReached(found) {
            if (!this.config.showReached) return;
            const box = document.querySelector('.order-alerts');
            if (!box) return;
            let ok = box.querySelector('.noah-fs-ok');
            const reached = !found && document.querySelector('.cart-row-product') &&
                this.cartTotal() >= this.config.threshold;
            if (!reached) {
                if (ok) ok.remove();
                return;
            }
            if (ok) return;
            const sk = document.documentElement.lang === 'sk';
            ok = document.createElement('div');
            ok.className = 'alert text noah-fs-ok';
            ok.setAttribute('role', 'status');
            const p = document.createElement('p');
            const strong = document.createElement('strong');
            strong.textContent = sk ? '✓ Máte dopravu zadarmo' : '✓ Máte dopravu zdarma';
            p.appendChild(strong);
            ok.appendChild(p);
            const bar = document.createElement('span');
            bar.className = 'noah-fsb';
            bar.setAttribute('role', 'progressbar');
            bar.setAttribute('aria-valuemin', '0');
            bar.setAttribute('aria-valuemax', '100');
            bar.setAttribute('aria-valuenow', '100');
            const fill = document.createElement('span');
            fill.className = 'noah-fsb-fill';
            fill.style.width = '100%';
            bar.appendChild(fill);
            ok.appendChild(bar);
            box.insertBefore(ok, box.firstChild);
        },

        // Košík se po změně množství překresluje AJAXem, lištu je potřeba doplnit znovu
        watchChanges() {
            const self = this;
            if (typeof jQuery !== 'undefined') {
                jQuery(document).ajaxComplete(function() {
                    setTimeout(function() { self.render(); }, 80);
                });
            }
            // Kupón a některé další akce Upgates posílá bez jQuery: sledujeme i přímé XHR
            const origOpen = XMLHttpRequest.prototype.open;
            XMLHttpRequest.prototype.open = function(method, url) {
                if (/[?&]do=/.test(String(url))) {
                    this.addEventListener('loadend', function() {
                        setTimeout(function() { self.render(); }, 80);
                    });
                }
                return origOpen.apply(this, arguments);
            };
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { FreeShippingBar.init(); });
    } else {
        FreeShippingBar.init();
    }

    window.NOAHFreeShippingBar = FreeShippingBar;
})();
