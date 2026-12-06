/**
 * Úspora v korunách u zlevněných produktů v seznamu
 * U karty produktu, která má přeškrtnutou původní cenu, doplní
 * štítek "Ušetříte X Kč". Částka se počítá z cen na stránce,
 * nic se nezadává ručně.
 * (c) 2026 NOAH Natural Products s.r.o.
 *
 * @version 1.0.0
 */
(function() {
    'use strict';

    const SavingsBadge = {
        config: {
            cardSelector: 'article.p-i',
            priceBoxSelector: '.p-i-price',
            mainPriceSelector: '.price-main',
            commonPriceSelector: '.price-common',
            badgeClass: 'noah-saving'
        },

        init() {
            if (!document.querySelector(this.config.cardSelector)) return;
            this.addStyles();
            this.render();
            this.watchChanges();
        },

        addStyles() {
            if (document.getElementById('noah-saving-styles')) return;
            const style = document.createElement('style');
            style.id = 'noah-saving-styles';
            style.textContent = `
                .noah-saving { display: inline-block; margin-top: 6px; padding: 3px 10px;
                    border-radius: 999px; background: #eef5ed; color: #2e7d32;
                    font-size: 12px; font-weight: 700; line-height: 1.4; white-space: nowrap; }
            `;
            document.head.appendChild(style);
        },

        // "1 108 Kč" -> { value: 1108, unit: "Kč" }
        parsePrice(text) {
            const match = text.replace(/ /g, ' ').match(/(\d[\d ]*(?:[.,]\d+)?)\s*([^\d\s]+)?/);
            if (!match) return null;
            const value = parseFloat(match[1].replace(/ /g, '').replace(',', '.'));
            if (isNaN(value)) return null;
            return { value: value, unit: match[2] || 'Kč' };
        },

        formatAmount(value) {
            const rounded = Math.round(value * 100) / 100;
            const text = rounded % 1 === 0 ? String(rounded) : rounded.toFixed(2).replace('.', ',');
            // Mezera jako oddělovač tisíců
            return text.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        },

        render() {
            const cfg = this.config;
            document.querySelectorAll(cfg.cardSelector).forEach((card) => {
                const box = card.querySelector(cfg.priceBoxSelector);
                if (!box || box.querySelector('.' + cfg.badgeClass)) return;

                const mainEl = box.querySelector(cfg.mainPriceSelector);
                const commonEl = box.querySelector(cfg.commonPriceSelector);
                if (!mainEl || !commonEl) return;

                const main = this.parsePrice(mainEl.textContent);
                const common = this.parsePrice(commonEl.textContent);
                if (!main || !common) return;

                const saving = common.value - main.value;
                if (saving <= 0) return;

                const badge = document.createElement('div');
                badge.className = cfg.badgeClass;
                badge.textContent = 'Ušetříte ' + this.formatAmount(saving) + ' ' + main.unit;
                box.appendChild(badge);
            });
        },

        // Seznamy produktů se dají přepínat a stránkovat AJAXem
        watchChanges() {
            const self = this;
            if (typeof jQuery === 'undefined') return;
            jQuery(document).ajaxComplete(function() {
                setTimeout(function() { self.render(); }, 80);
            });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { SavingsBadge.init(); });
    } else {
        SavingsBadge.init();
    }

    window.NOAHSavingsBadge = SavingsBadge;
})();
