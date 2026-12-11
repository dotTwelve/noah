// Quantity Selector with Range Support and Dynamic Pricing
// (c) 2025 NOAH Natural Products s.r.o.
(function($) {
    'use strict';
    
    $(document).ready(function() {
        // Základní elementy
        const containers = $('.quantity-discounts');
        if (!containers.length) return;
        
        // Zobrazovat v boxech řádek "při N ks ušetříte X Kč"
        const showTotalSaving = true;

        // Nový vzhled dlaždic (cena za kus velká, kolečko výběru, štítek Nejvýhodnější).
        // Zatím jen na testovací doméně; po schválení podmínku nahradit hodnotou true.
        const newLook = location.hostname === 'noah.s3.upgates.shop';
        if (newLook) {
            containers.addClass('qd2');
            containers.each(function() {
                const $h = $(this).children('h3').first();
                if ($h.length && !$(this).children('.qd-head').length) {
                    $h.text($h.text().replace(/!\s*$/, ''));
                    $h.wrap('<div class="qd-head"></div>');
                    $h.after('<span class="qd-sub">Sleva se v košíku odečte sama</span>');
                }
            });
        }
        
        // Popisek pásma v novém vzhledu: "1–2 ks", "3–4 ks", "5 a více ks"
        function getLabel(range) {
            if (range.indexOf('+') > -1) return range.replace('+', '') + ' a více ks';
            return range.replace('-', '–') + ' ks';
        }
        
        // Získat data z upgates
        function getPriceData() {
            if (typeof upgates === 'undefined' || !upgates.product || !upgates.product.price) {
                return null;
            }
            
            const price = upgates.product.price.withVat;
            const currency = upgates.currency;
            
            let symbol = 'Kč';
            if (currency === 'EUR') symbol = '€';
            else if (currency === 'USD') symbol = '$';
            else if (currency !== 'CZK') symbol = currency;
            
            return { price: price, symbol: symbol };
        }
        
        // Určit rozmezí pro box
        function getRange(boxes, index) {
            const current = parseInt($(boxes[index]).data('quantity'));
            const next = boxes[index + 1] ? parseInt($(boxes[index + 1]).data('quantity')) : null;
            
            if (index === 0) {
                return next ? `1-${next - 1}` : '1';
            } else if (!next) {
                return `${current}+`;
            } else {
                return `${current}-${next - 1}`;
            }
        }
        
        // Pluralizace
        function getWord(range) {
            const lastNum = parseInt(range.match(/\d+/g).pop());
            if (lastNum === 1) return 'kus';
            if (lastNum >= 2 && lastNum <= 4) return 'kusy';
            return 'kusů';
        }
        
        // Formátovat cenu
        function formatPrice(price) {
            const rounded = Math.round(price * 100) / 100;
            return rounded % 1 === 0 ? rounded.toString() : rounded.toFixed(2).replace('.', ',');
        }
        
        // Aktualizovat obsah boxů
        function updateBoxes() {
            const priceData = getPriceData();
            if (!priceData) return;
            
            containers.each(function() {
                const boxes = $(this).find('.discount-boxes .box').toArray();
                const maxSave = Math.max.apply(null, boxes.map(b => parseInt($(b).data('save')) || 0));
                
                boxes.forEach((box, index) => {
                    const $box = $(box);
                    const savePercent = parseInt($box.data('save')) || 0;
                    const range = getRange(boxes, index);
                    const word = getWord(range);
                    
                    // Vypočítat ceny
                    const discountedPrice = priceData.price * (1 - savePercent / 100);
                    const saved = priceData.price - discountedPrice;
                    
                    // Vyčistit box
                    $box.empty();
                    
                    if (newLook) {
                        const minQ = parseInt($box.data('quantity')) || 1;
                        const total = Math.floor(saved * minQ + 0.0001);
                        const isBest = savePercent > 0 && savePercent === maxSave;
                        $box.toggleClass('highlight', savePercent > 0).toggleClass('best', isBest);
                        if (isBest) $box.append('<span class="qd-tag">Nejvýhodnější</span>');
                        $box.append(
                            '<span class="qd-top"><i class="qd-radio"></i>' +
                            `<span class="quantity">${getLabel(range)}</span>` +
                            (savePercent > 0 ? `<span class="savings">−${savePercent} %</span>` : '') +
                            '</span>'
                        );
                        $box.append(`<span class="price">${formatPrice(discountedPrice)} ${priceData.symbol} <small>/ ks</small></span>`);
                        if (savePercent > 0 && total > 0) {
                            $box.append(`<span class="saved">${minQ} ks: ušetříte ${total} ${priceData.symbol}</span>`);
                        } else {
                            $box.append('<span class="qd-base">běžná cena</span>');
                        }
                        return;
                    }
                    
                    if (savePercent > 0) {
                        // Box se slevou
                        $box.addClass('highlight');
                        $box.append(`<span class="savings">-${savePercent}%</span>`);
                        $box.append(`<span class="quantity">${range} ${word}</span>`);
                        $box.append(`<span class="price">${formatPrice(discountedPrice)} ${priceData.symbol}/ks</span>`);
                        if (showTotalSaving) {
                            // Úspora za celý nákup na spodní hranici pásma, zaokrouhlená dolů na celé jednotky měny
                            const minQuantity = parseInt($box.data('quantity')) || 1;
                            const totalSaved = Math.floor(saved * minQuantity + 0.0001);
                            if (totalSaved > 0) {
                                $box.append(`<span class="saved">při ${minQuantity} ks ušetříte ${totalSaved} ${priceData.symbol}</span>`);
                            }
                        }
                    } else {
                        // Základní box
                        $box.append(`<span class="quantity">${range} ${word}</span>`);
                        $box.append(`<span class="price">${formatPrice(priceData.price)} ${priceData.symbol}/ks</span>`);
                    }
                });
            });
        }
        
        // Vybrat box podle množství
        function selectBox(quantity) {
            containers.each(function() {
                const boxes = $(this).find('.discount-boxes .box');
                boxes.removeClass('selected');
                
                let selectedBox = null;
                const values = [];
                
                boxes.each(function() {
                    const val = parseInt($(this).data('quantity'));
                    if (!isNaN(val)) {
                        values.push({ element: $(this), value: val });
                    }
                });
                
                values.sort((a, b) => a.value - b.value);
                
                // Najít správný box
                for (let i = 0; i < values.length; i++) {
                    const current = values[i];
                    const next = values[i + 1];
                    
                    if (i === 0 && quantity < (next ? next.value : 999)) {
                        selectedBox = current.element;
                        break;
                    } else if (!next && quantity >= current.value) {
                        selectedBox = current.element;
                        break;
                    } else if (next && quantity >= current.value && quantity < next.value) {
                        selectedBox = current.element;
                        break;
                    }
                }
                
                if (selectedBox) {
                    selectedBox.addClass('selected');
                }
            });
        }
        
        // Event handlery
        function initEvents() {
            // Klik na box
            containers.on('click', '.discount-boxes .box', function(e) {
                e.preventDefault();
                const quantity = parseInt($(this).data('quantity'));
                
                if (!isNaN(quantity)) {
                    // Najít input znovu pro jistotu
                    const $input = $('#frmproductForm-quantity');
                    
                    if ($input.length) {
                        const oldVal = $input.val();
                        
                        $input.val(quantity);
                        
                        // Zkusit různé způsoby triggerování
                        $input.trigger('change');
                        $input.change();
                    }
                    selectBox(quantity);
                }
            });
            
            // Sledovat změny inputu
            const $input = $('#frmproductForm-quantity');
            if ($input.length) {
                $input.on('change input', function() {
                    const val = parseInt($(this).val()) || 1;
                    selectBox(val);
                });
                
                // Sledovat klikání na spinner tlačítka
                $('.ui-spinner-button').on('click', function() {
                    setTimeout(function() {
                        const val = parseInt($input.val()) || 1;
                        selectBox(val);
                    }, 50);
                });
            }
        }
        
        // Inicializace
        updateBoxes();
        
        const $input = $('#frmproductForm-quantity');
        if ($input.length) {
            const initialVal = parseInt($input.val()) || 1;
            selectBox(initialVal);
        }
        
        initEvents();
        
        // Debug
        const priceData = getPriceData();
        if (priceData) {
            console.log('Quantity selector initialized:', {
                price: priceData.price + ' ' + priceData.symbol,
                boxes: containers.find('.box').length
            });
        }
    });
})(jQuery);
