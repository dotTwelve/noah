/**
 * Filtry v kategorii: zavření otevřeného filtru druhým kliknutím
 * Šablona filtry otevírá jako záložky, které nejdou zavřít.
 * Kliknutí na už otevřený filtr ho zase sbalí.
 * (c) 2026 NOAH Natural Products s.r.o.
 *
 * @version 1.0.0
 */
(function() {
    'use strict';

    document.addEventListener('click', function(e) {
        var link = e.target.closest && e.target.closest('#collapsedFilter .pfh-options .nav-link[data-toggle="tab"]');
        if (!link || !link.classList.contains('active')) return;

        e.preventDefault();
        e.stopPropagation();

        link.classList.remove('active');
        link.setAttribute('aria-selected', 'false');

        var target = link.getAttribute('href') || '';
        var pane = target.charAt(0) === '#' ? document.getElementById(target.slice(1)) : null;
        if (pane) pane.classList.remove('active', 'show');
    }, true);
})();
