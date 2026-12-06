/**
 * Přilepené tlačítko "Do košíku" na mobilu
 * V detailu produktu zobrazí dole lištu s cenou a tlačítkem,
 * jakmile původní tlačítko zmizí z obrazovky.
 * (c) 2026 NOAH Natural Products s.r.o.
 *
 * @version 1.0.1
 */
(function() {
    'use strict';

    const StickyAddToCart = {
        config: {
            // Lišta se zobrazuje jen pod tímto breakpointem (lg)
            maxWidth: 991.98,
            buttonSelector: '.pd-tocart .AddToCartButton',
            priceSelector: '.pd-prices .price-main',
            titleSelector: 'h1, .pd-hdr-heading'
        },

        bar: null,

        init() {
            const button = document.querySelector(this.config.buttonSelector);
            if (!button) return;

            this.addStyles();
            this.createBar();
            this.watchScroll();
            this.watchChanges();
        },

        addStyles() {
            if (document.getElementById('noah-sticky-cart-styles')) return;
            const style = document.createElement('style');
            style.id = 'noah-sticky-cart-styles';
            style.textContent = `
                .noah-sticky-cart { display: none; }
                @media (max-width: ${this.config.maxWidth}px) {
                    .noah-sticky-cart { position: fixed; left: 0; right: 0; bottom: 0; z-index: 1020;
                        display: flex; align-items: center; gap: 12px;
                        padding: 10px 14px calc(10px + env(safe-area-inset-bottom, 0px));
                        background: #fff; box-shadow: 0 -4px 18px rgba(31, 42, 29, 0.12);
                        transform: translateY(110%); transition: transform 0.25s ease; }
                    .noah-sticky-cart.is-visible { transform: translateY(0); }
                    .noah-sticky-cart-info { flex: 1 1 auto; min-width: 0; line-height: 1.25; text-align: left; }
                    .noah-sticky-cart-title { display: block; font-size: 12px; color: #5f6b5c;
                        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                    .noah-sticky-cart-price { display: block; font-size: 17px; font-weight: 700; color: #1f2a1d; }
                    .noah-sticky-cart-btn { flex: 0 0 auto; border: 0; border-radius: 999px;
                        padding: 12px 22px; background: #2e7d32; color: #fff;
                        font-size: 15px; font-weight: 700; cursor: pointer; }
                    .noah-sticky-cart-btn:active { background: #256628; }
                }
            `;
            document.head.appendChild(style);
        },

        createBar() {
            const bar = document.createElement('div');
            bar.className = 'noah-sticky-cart';
            bar.setAttribute('aria-hidden', 'true');

            const info = document.createElement('div');
            info.className = 'noah-sticky-cart-info';

            const title = document.createElement('span');
            title.className = 'noah-sticky-cart-title';
            const titleEl = document.querySelector(this.config.titleSelector);
            title.textContent = titleEl ? titleEl.textContent.trim() : '';

            const price = document.createElement('span');
            price.className = 'noah-sticky-cart-price';

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'noah-sticky-cart-btn';
            btn.textContent = 'Do košíku';
            btn.addEventListener('click', () => {
                // Použije původní tlačítko, takže se zachová množství i chování košíku
                const original = document.querySelector(this.config.buttonSelector);
                if (original) original.click();
            });

            info.appendChild(title);
            info.appendChild(price);
            bar.appendChild(info);
            bar.appendChild(btn);
            document.body.appendChild(bar);

            this.bar = bar;
            this.updatePrice();
        },

        updatePrice() {
            if (!this.bar) return;
            const priceEl = document.querySelector(this.config.priceSelector);
            this.bar.querySelector('.noah-sticky-cart-price').textContent =
                priceEl ? priceEl.textContent.trim() : '';
        },

        // Zobrazit lištu jen když je původní tlačítko odscrollované nahoru mimo obrazovku.
        // Kontroluje se při scrollu (ne přes IntersectionObserver), aby to fungovalo
        // i při rychlém skoku stránky, kdy tlačítko obrazovkou vůbec neprojde.
        check() {
            const button = document.querySelector(this.config.buttonSelector);
            const scrolledPast = !!button && button.getBoundingClientRect().bottom < 0;
            this.bar.classList.toggle('is-visible', scrolledPast);
            this.bar.setAttribute('aria-hidden', scrolledPast ? 'false' : 'true');
        },

        watchScroll() {
            let ticking = false;
            const onChange = () => {
                if (ticking) return;
                ticking = true;
                window.requestAnimationFrame(() => {
                    ticking = false;
                    this.check();
                });
            };
            window.addEventListener('scroll', onChange, { passive: true });
            window.addEventListener('resize', onChange);
            this.check();
        },

        // Po AJAXu (např. změna varianty) se tlačítko i cena překreslí
        watchChanges() {
            const self = this;
            if (typeof jQuery === 'undefined') return;
            jQuery(document).ajaxComplete(function() {
                setTimeout(function() {
                    self.updatePrice();
                    self.check();
                }, 80);
            });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { StickyAddToCart.init(); });
    } else {
        StickyAddToCart.init();
    }

    window.NOAHStickyAddToCart = StickyAddToCart;
})();
