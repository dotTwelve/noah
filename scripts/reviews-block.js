/**
 * Blok recenzí na úvodní stránce
 * Nahrazuje nefunkční widget v sekci .pg-txt-widget statickým blokem
 * se skutečnými recenzemi z profilu NOAH na Firmy.cz (ověřené nákupy ze Zboží.cz).
 * Údaje se nenačítají automaticky: při nových recenzích upravte pole níže.
 * @version 1.0.0
 */
(function () {
    'use strict';

    const PROFILE_URL = 'https://www.firmy.cz/detail/13336590-noah-ceska-lipa.html#hodnoceni';
    const RATING = '5,0';
    const COUNT = 27; // stav k 6. 12. 2026
    const REVIEWS = [
        { text: 'Rychlost dodání, kvalita produktu :-)', author: 'Zákazník', date: 'červenec 2026' },
        { text: 'Sortiment, komunikace, rychlé dodání.', author: 'PavelS', date: 'květen 2025' },
        { text: 'Rychlé dodání zboží, krásné obaly.', author: 'Zákazník', date: 'srpen 2023' },
        { text: 'Rychlé zaslání. Se zbožím jsem moc spokojena :)', author: 'Zákazník', date: 'červen 2023' }
    ];

    function esc(s) {
        return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    }

    function render() {
        const target = document.querySelector('main.bic-hp .noah-reviews-slot') || document.querySelector('main.bic-hp .pg-txt-widget .text');
        if (!target || target.querySelector('.noah-reviews')) return;

        const stars = '<span class="noah-reviews__stars" aria-hidden="true">★★★★★</span>';
        const cards = REVIEWS.map(r =>
            '<figure class="noah-reviews__card">' + stars +
            '<blockquote>' + esc(r.text) + '</blockquote>' +
            '<figcaption>' + esc(r.author) + ' · ověřený nákup, Zboží.cz · ' + esc(r.date) + '</figcaption>' +
            '</figure>'
        ).join('');

        target.innerHTML =
            '<div class="noah-reviews">' +
            '<h2 class="noah-reviews__title">Co říkají zákazníci</h2>' +
            '<p class="noah-reviews__summary">' + stars +
            ' <strong>' + RATING + ' z 5</strong> · ' + COUNT + ' hodnocení na Firmy.cz</p>' +
            '<div class="noah-reviews__grid">' + cards + '</div>' +
            '<a class="noah-reviews__link" href="' + PROFILE_URL + '" target="_blank" rel="noopener">Všechna hodnocení na Firmy.cz</a>' +
            '</div>';
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', render);
    } else {
        render();
    }
})();
