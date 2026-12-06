/**
 * Lišta dopravy zdarma v košíku
 * Pod hlášku "Nakupte ještě za X Kč a získáte dopravu zdarma" přidá
 * ukazatel, kolik zbývá do dopravy zdarma.
 * (c) 2026 NOAH Natural Products s.r.o.
 *
 * @version 1.0.0
 */
(function() {
    'use strict';

    const FreeShippingBar = {
        config: {
            // Hranice dopravy zdarma v Kč (stejná jako v nastavení dopravy v Upgates)
            threshold: 1200,
            alertSelector: '.order-alerts .alert',
            // Hláška o dopravě zdarma se pozná podle textu
            textPattern: /dopravu\s+zdarma/i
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

        render() {
            const alerts = document.querySelectorAll(this.config.alertSelector);
            alerts.forEach((alert) => {
                if (!this.config.textPattern.test(alert.textContent)) return;

                const remaining = this.parseRemaining(alert.textContent);
                if (remaining === null) return;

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
        },

        // Košík se po změně množství překresluje AJAXem, lištu je potřeba doplnit znovu
        watchChanges() {
            const self = this;
            if (typeof jQuery !== 'undefined') {
                jQuery(document).ajaxComplete(function() {
                    setTimeout(function() { self.render(); }, 80);
                });
            }
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { FreeShippingBar.init(); });
    } else {
        FreeShippingBar.init();
    }

    window.NOAHFreeShippingBar = FreeShippingBar;
})();
