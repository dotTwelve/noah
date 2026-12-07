/**
 * Košík: viditelné přepočítávání
 * Upgates po změně množství čeká ~1,5 s a teprve pak košík přepočítá.
 * Do té doby souhrn vpravo vypadal, že se nic nestalo. Tento skript hned
 * po změně (+/−, zadání počtu, odebrání, kupón, body, doprava/platba)
 * ztlumí ceny a souhrn a ukáže "Přepočítávám…", dokud nepřijde nový košík.
 * Tlačítko pro pokračování je mezitím zablokované, aby zákazník neodešel
 * s nepřepočítaným košíkem.
 * (c) 2026 NOAH Natural Products s.r.o.
 *
 * @version 1.1.0
 */
(function() {
    'use strict';

    const CartBusy = {
        config: {
            // Jak dlouho čekat na start přepočtu, než stav zrušíme (Upgates čeká ~1,5 s)
            waitForRequest: 4000,
            // Pojistka: stav se vždy zruší nejpozději po této době
            maxBusy: 15000,
            triggers: [
                '#snippet--cartAjax .ui-spinner-up',
                '#snippet--cartAjax .ui-spinner-down',
                '#snippet--cartAjax a.DeleteProduct',
                '#snippet--cartAjax a.DeleteVoucher',
                '#VoucherRow button', '#VoucherRow input[type=submit]',
                '#PointsRow button', '#PointsRow input[type=submit]'
            ].join(','),
            text: { cs: 'Přepočítávám…', sk: 'Prepočítavam…' }
        },

        busy: false,
        requestSeen: false,
        timers: [],

        init() {
            if (!document.getElementById('snippet--cartSummaryAjax') &&
                !document.getElementById('snippet--cartAjax')) return;
            this.addStyles();
            this.bind();
        },

        lang() {
            return (document.documentElement.lang || '').toLowerCase().indexOf('sk') === 0 ? 'sk' : 'cs';
        },

        addStyles() {
            if (document.getElementById('noah-cart-busy-styles')) return;
            const style = document.createElement('style');
            style.id = 'noah-cart-busy-styles';
            style.textContent = `
                #snippet--cartSummaryAjax, #snippet--cartAlertAjax, #snippet--cartAjax .cart-col-6 {
                    transition: opacity .15s ease; }
                html.noah-cart-busy #snippet--cartSummaryAjax,
                html.noah-cart-busy #snippet--cartAlertAjax,
                html.noah-cart-busy #snippet--cartAjax .cart-col-6,
                html.noah-cart-busy #snippet--cartAjax #VoucherRow,
                html.noah-cart-busy #snippet--cartAjax #PointsRow { opacity: .35; }
                html.noah-cart-busy #snippet--cartButtonsAjax a,
                html.noah-cart-busy #snippet--cartButtonsAjax button { pointer-events: none; opacity: .6; }
                html.noah-cart-sending #snippet--cartAjax .ui-spinner a,
                html.noah-cart-sending #snippet--cartAjax a.DeleteProduct { pointer-events: none; }
                .noah-cart-busy-label { display: none; }
                html.noah-cart-busy .noah-cart-busy-label {
                    display: flex; align-items: center; gap: 8px; justify-content: center;
                    position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 2000;
                    padding: 10px 18px; border-radius: 999px; background: #1b5e20; color: #fff;
                    font: 600 14px/1.2 Roboto, sans-serif; box-shadow: 0 6px 20px rgba(0,0,0,.18); }
                .noah-cart-busy-label::before { content: ""; width: 14px; height: 14px; border-radius: 50%;
                    border: 2px solid rgba(255,255,255,.35); border-top-color: #fff;
                    animation: noah-cart-spin .7s linear infinite; }
                @keyframes noah-cart-spin { to { transform: rotate(360deg); } }
                @media (prefers-reduced-motion: reduce) { .noah-cart-busy-label::before { animation: none; } }
            `;
            document.head.appendChild(style);
            const label = document.createElement('div');
            label.className = 'noah-cart-busy-label';
            label.setAttribute('role', 'status');
            label.setAttribute('aria-live', 'polite');
            label.textContent = this.config.text[this.lang()];
            document.body.appendChild(label);
        },

        bind() {
            // Zachytávání (capture), aby stav naskočil dřív než reakce Upgates
            document.addEventListener('click', (e) => {
                if (e.target.closest && e.target.closest(this.config.triggers)) this.start();
            }, true);
            document.addEventListener('change', (e) => {
                const t = e.target;
                if (!t || !t.matches) return;
                if (t.matches('#snippet--cartAjax input.QuantityObject')) this.start();
                // Doprava a platba na dalším kroku: přepočet jen pokud opravdu proběhne požadavek
                else if (t.matches('input[type=radio]') && document.getElementById('snippet--cartSummaryAjax')) {
                    this.start(800);
                }
            }, true);
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && e.target && e.target.matches &&
                    e.target.matches('#snippet--cartAjax input.QuantityObject, #snippet--cartAjax input.VoucherCode')) this.start();
            }, true);

            // Upgates posílá přepočty přes XMLHttpRequest (množství přes jQuery, kupón bez něj),
            // proto sledujeme přímo XHR požadavky na košík: /cart?do=..., /shipment?do=... apod.
            const self = this;
            let inflight = 0;
            const proto = XMLHttpRequest.prototype;
            const origOpen = proto.open;
            const origSend = proto.send;
            proto.open = function(method, url) {
                this._noahCart = /[?&]do=/.test(String(url));
                this._noahUrl = String(url);
                return origOpen.apply(this, arguments);
            };
            proto.send = function() {
                if (this._noahCart) {
                    inflight++;
                    self.onRequestStart(this._noahUrl);
                    this.addEventListener('loadend', () => {
                        inflight = Math.max(0, inflight - 1);
                        // Upgates vymění HTML až v obsluze odpovědi, proto chvilku počkáme
                        if (inflight === 0) setTimeout(() => { if (inflight === 0) self.onRequestsDone(); }, 60);
                    });
                }
                return origSend.apply(this, arguments);
            };
        },

        onRequestStart(url) {
            // Přepočet spuštěný jinak (např. kupón Enterem) také ukážeme
            if (!this.busy && /do=(changeQuantity|deleteProduct|findVoucher|deleteVoucher|[a-zA-Z]*[Vv]oucher|[a-zA-Z]*[Pp]oints)/.test(url)) {
                this.start();
                this.lastTrigger = 0;
            }
            // Během běžícího požadavku Upgates košík přepíše a další kliknutí by se ztratilo
            document.documentElement.classList.add('noah-cart-sending');
            if (this.busy) {
                this.requestSeen = true;
                this.lastSend = Date.now();
            }
        },

        onRequestsDone() {
            document.documentElement.classList.remove('noah-cart-sending');
            document.dispatchEvent(new CustomEvent('noah:cart-updated'));
            if (!this.busy || !this.requestSeen) return;
            // Kliknutí po odeslání posledního požadavku: Upgates pošle další přepočet
            if (this.lastTrigger > this.lastSend) {
                this.requestSeen = false;
                this.timers.push(setTimeout(() => {
                    if (!this.requestSeen) this.stop();
                }, this.config.waitForRequest));
                return;
            }
            this.stop();
        },

        lastTrigger: 0,
        lastSend: 0,

        start(waitForRequest) {
            this.clearTimers();
            this.lastTrigger = Date.now();
            this.busy = true;
            this.requestSeen = false;
            document.documentElement.classList.add('noah-cart-busy');
            // Když přepočet vůbec nezačne (např. množství už je na minimu), stav zrušíme
            this.timers.push(setTimeout(() => {
                if (!this.requestSeen) this.stop();
            }, waitForRequest || this.config.waitForRequest));
            this.timers.push(setTimeout(() => this.stop(), this.config.maxBusy));
        },

        stop() {
            this.clearTimers();
            this.busy = false;
            this.requestSeen = false;
            document.documentElement.classList.remove('noah-cart-busy');
        },

        clearTimers() {
            this.timers.forEach(clearTimeout);
            this.timers = [];
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => CartBusy.init());
    } else {
        CartBusy.init();
    }
})();
