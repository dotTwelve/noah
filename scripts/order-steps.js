/**
 * Kroky objednávky a stránka "Objednávka přijata"
 * - Doprava a platba / Dodací údaje: lišta "doprava zdarma" v rekapitulaci
 * - Objednávka přijata: tlačítka Kopírovat u platebních údajů,
 *   popisek u QR kódu a blok "Co bude dál"
 * (c) 2026 NOAH Natural Products s.r.o.
 *
 * @version 1.0.1
 */
(function() {
    'use strict';

    const OrderSteps = {
        config: {
            // Hranice dopravy zdarma v Kč (stejná jako v nastavení dopravy v Upgates)
            threshold: 700
        },

        sk: document.documentElement.lang === 'sk',

        t(cs, sk) {
            return this.sk ? sk : cs;
        },

        init() {
            this.addStyles();
            if (document.querySelector('.shipment-payment, .section.checkout')) this.recapBar();
            if (document.querySelector('.ordr-rcvd')) this.orderReceived();
        },

        addStyles() {
            if (document.getElementById('noah-order-steps-styles')) return;
            const style = document.createElement('style');
            style.id = 'noah-order-steps-styles';
            style.textContent = `
                .noah-recap-fs { padding: 12px 16px; font-size: 13px; line-height: 1.4; color: #051a11;
                    background: #fff; border-bottom: 1px solid #e3e8e0; }
                .noah-recap-fs.is-mobile { width: 100%; align-self: stretch; box-sizing: border-box; border: 1.5px solid #e3e8e0; border-radius: 12px; margin-bottom: 12px; }
                .noah-recap-fs b { color: #2e7d32; }
                .noah-recap-fs .bar { display: block; height: 6px; margin-top: 8px; border-radius: 999px;
                    background: rgba(61, 90, 58, 0.15); overflow: hidden; }
                .noah-recap-fs .bar i { display: block; height: 100%; border-radius: 999px; background: #2e7d32; }
                .noah-copy { display: inline-flex; align-items: center; margin-left: 8px; padding: 2px 10px;
                    font-size: 12px; font-weight: 600; line-height: 1.6; color: #2e7d32; background: #f1f7f0;
                    border: 1px solid #cfe3cc; border-radius: 999px; cursor: pointer; vertical-align: middle; }
                .noah-copy:hover { background: #e3f0e1; }
                .noah-copy.is-done { color: #fff; background: #2e7d32; border-color: #2e7d32; }
                .noah-next { width: 100%; background: #fff; border: 1.5px solid #e3e8e0; border-radius: 16px;
                    padding: 24px 28px; text-align: left; }
                .noah-next h3 { margin: 0 0 14px; font-size: 1.25rem; }
                .noah-next ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
                .noah-next li { display: flex; gap: 12px; align-items: flex-start; color: #4d4d4d; line-height: 1.5; }
                .noah-next li b { display: block; color: #051a11; }
                .noah-next .num { flex: 0 0 28px; height: 28px; border-radius: 50%; background: #2e7d32;
                    color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center; }
                @media (min-width: 768px) { .noah-next ol { grid-template-columns: repeat(3, 1fr); } }
                @media (max-width: 575.98px) { .noah-next { padding: 20px 16px; } }
            `;
            document.head.appendChild(style);
        },

        parseKc(text) {
            const match = (text || '').match(/(\d[\d\s ]*(?:[.,]\d+)?)\s*(?:Kč|CZK|€|EUR)/);
            if (!match) return null;
            const value = parseFloat(match[1].replace(/[\s ]/g, '').replace(',', '.'));
            return isNaN(value) ? null : value;
        },

        formatKc(value) {
            return Math.ceil(value).toLocaleString('cs-CZ') + ' Kč';
        },

        // Rekapitulace: kolik zbývá do dopravy zdarma
        recapBar() {
            if (this.sk) return; // hranice je v Kč, SK verze má jinou měnu
            const row = document.querySelector('table.summary-total tr.s-u-products');
            const subtotal = row ? this.parseKc(row.textContent) : null;
            if (subtotal === null) return;

            const threshold = this.config.threshold;
            const remaining = threshold - subtotal;
            const percent = Math.max(4, Math.min(100, (subtotal / threshold) * 100));

            const make = (mobile) => {
                const box = document.createElement('div');
                box.className = 'noah-recap-fs' + (mobile ? ' is-mobile' : '');
                box.setAttribute('role', 'status');
                if (remaining > 0) {
                    box.append('Nakupte ještě za ');
                    const b = document.createElement('b');
                    b.textContent = this.formatKc(remaining);
                    box.append(b, ' a máte dopravu zdarma.');
                } else {
                    const b = document.createElement('b');
                    b.textContent = '✓ Máte dopravu zdarma';
                    box.append(b);
                }
                const bar = document.createElement('span');
                bar.className = 'bar';
                const fill = document.createElement('i');
                fill.style.width = percent + '%';
                bar.appendChild(fill);
                box.appendChild(bar);
                return box;
            };

            const header = document.querySelector('.column-right .summary-total .card-header');
            if (header && !header.parentNode.querySelector('.noah-recap-fs')) {
                header.insertAdjacentElement('afterend', make(false));
            }
            const table = document.querySelector('table.summary-total.d-xl-none');
            if (table && !table.previousElementSibling?.classList.contains('noah-recap-fs')) {
                const box = make(true);
                box.classList.add('d-xl-none');
                table.insertAdjacentElement('beforebegin', box);
            }
        },

        // Objednávka přijata
        orderReceived() {
            const section = document.querySelector('.ordr-rcvd');
            const alert = section.querySelector('.ordr-rcvd-alert');

            if (alert) {
                const note = alert.querySelector('.ordr-rcvd-alert-qr-note');
                if (note) note.textContent = this.t('Naskenujte v aplikaci banky', 'Naskenujte v aplikácii banky');

                const copyRows = {
                    'orr-acc-num': (v) => v.replace(/\s+/g, ''),
                    'orr-vs': (v) => v.trim(),
                    'orr-iban': (v) => v.replace(/\s+/g, ''),
                    'orr-amount': (v) => String(this.parseKc(v) ?? v).replace('.', ',')
                };
                alert.querySelectorAll('.ordr-rcvd-alert-details li').forEach((li) => {
                    const key = Object.keys(copyRows).find((k) => li.classList.contains(k));
                    const strong = li.querySelector('strong');
                    if (!key || !strong || li.querySelector('.noah-copy')) return;
                    const raw = strong.textContent.trim();
                    // "Jméno příjemce" má stejnou třídu jako částka; bez čísla ho přeskočíme
                    if (key === 'orr-amount' && this.parseKc(raw) === null) return;
                    if (!raw || raw === '--') return;
                    this.addCopyButton(strong, copyRows[key](raw));
                });
            }

            if (!section.querySelector('.noah-next')) {
                const box = this.nextSteps(!!alert);
                const anchor = alert || section.querySelector('.ordr-rcvd-heading + p, p');
                if (anchor) anchor.insertAdjacentElement('afterend', box);
            }
        },

        addCopyButton(strong, value) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'noah-copy';
            const label = this.t('Kopírovat', 'Kopírovať');
            btn.textContent = label;
            btn.setAttribute('aria-label', label + ': ' + value);
            btn.addEventListener('click', () => {
                const done = () => {
                    btn.textContent = this.t('Zkopírováno', 'Skopírované');
                    btn.classList.add('is-done');
                    setTimeout(() => {
                        btn.textContent = label;
                        btn.classList.remove('is-done');
                    }, 1800);
                };
                if (navigator.clipboard && window.isSecureContext) {
                    navigator.clipboard.writeText(value).then(done, () => this.fallbackCopy(value, done));
                } else {
                    this.fallbackCopy(value, done);
                }
            });
            strong.insertAdjacentElement('afterend', btn);
        },

        fallbackCopy(value, done) {
            const ta = document.createElement('textarea');
            ta.value = value;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); done(); } catch (e) { /* nic */ }
            ta.remove();
        },

        nextSteps(isTransfer) {
            const steps = isTransfer ? [
                [this.t('Zaplaťte převodem', 'Zaplaťte prevodom'),
                 this.t('Nejrychleji přes QR kód. Platbu spárujeme podle variabilního symbolu.',
                        'Najrýchlejšie cez QR kód. Platbu spárujeme podľa variabilného symbolu.')],
                [this.t('Odešleme do 24 hodin', 'Odošleme do 24 hodín'),
                 this.t('Po připsání platby zásilku v pracovní den připravíme a odešleme.',
                        'Po pripísaní platby zásielku v pracovný deň pripravíme a odošleme.')],
                [this.t('Sledujte e-mail a SMS', 'Sledujte e-mail a SMS'),
                 this.t('Dopravce vám dá vědět, kdy bude balíček na cestě a kde si ho vyzvednete.',
                        'Dopravca vám dá vedieť, kedy bude balík na ceste a kde si ho vyzdvihnete.')]
            ] : [
                [this.t('Potvrzení je v e-mailu', 'Potvrdenie je v e-maile'),
                 this.t('Shrnutí objednávky jsme vám poslali e-mailem.',
                        'Zhrnutie objednávky sme vám poslali e-mailom.')],
                [this.t('Odešleme do 24 hodin', 'Odošleme do 24 hodín'),
                 this.t('Zásilku v pracovní den připravíme a odešleme.',
                        'Zásielku v pracovný deň pripravíme a odošleme.')],
                [this.t('Sledujte e-mail a SMS', 'Sledujte e-mail a SMS'),
                 this.t('Dopravce vám dá vědět, kdy bude balíček na cestě a kde si ho vyzvednete.',
                        'Dopravca vám dá vedieť, kedy bude balík na ceste a kde si ho vyzdvihnete.')]
            ];

            const box = document.createElement('div');
            box.className = 'noah-next';
            const h = document.createElement('h3');
            h.textContent = this.t('Co bude dál', 'Čo bude ďalej');
            const ol = document.createElement('ol');
            steps.forEach(([title, text], i) => {
                const li = document.createElement('li');
                const num = document.createElement('span');
                num.className = 'num';
                num.textContent = String(i + 1);
                const body = document.createElement('div');
                const b = document.createElement('b');
                b.textContent = title;
                body.append(b, text);
                li.append(num, body);
                ol.appendChild(li);
            });
            box.append(h, ol);
            return box;
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => OrderSteps.init());
    } else {
        OrderSteps.init();
    }
})();
