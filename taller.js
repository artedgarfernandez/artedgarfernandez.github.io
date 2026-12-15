(function () {
    'use strict';

    var tarjetas = Array.prototype.slice.call(document.querySelectorAll('.taller-foto'));
    if (!tarjetas.length) return;

    var lightbox = document.getElementById('tgLightbox');
    if (!lightbox) return;

    var img = document.getElementById('tgImg');
    var caption = document.getElementById('tgCaption');
    var obra = document.getElementById('tgObra');
    var contador = document.getElementById('tgContador');
    var btnCerrar = document.getElementById('tgCerrar');
    var btnPrev = document.getElementById('tgPrev');
    var btnNext = document.getElementById('tgNext');

    var items = tarjetas.map(function (el) {
        var media = el.querySelector('img');
        return {
            webp: el.getAttribute('data-grande'),
            avif: el.getAttribute('data-avif'),
            caption: el.getAttribute('data-caption') || '',
            num: el.getAttribute('data-num') || '',
            work: el.getAttribute('data-work') || '',
            alt: media ? (media.getAttribute('alt') || '') : ''
        };
    });

    var indice = 0;
    var abierto = false;
    var token = 0;
    var ultimoFoco = null;

    function pintar(i) {
        indice = (i + items.length) % items.length;
        var it = items[indice];
        var t = ++token;

        img.alt = it.caption + '. En el taller.';
        caption.textContent = it.num ? it.num + ' · ' + it.caption : it.caption;
        if (it.work) {
            obra.href = 'obras/' + it.work + '.html';
            obra.hidden = false;
        } else {
            obra.hidden = true;
            obra.removeAttribute('href');
        }
        if (contador) contador.textContent = (indice + 1) + ' / ' + items.length;

        img.onerror = function () {
            if (t !== token) return;
            if (img.getAttribute('data-fallback') === '1') {
                img.setAttribute('data-fallback', '0');
                img.src = it.webp;
            }
        };
        img.setAttribute('data-fallback', it.avif ? '1' : '0');
        img.src = it.avif || it.webp;

        // Precargar las fotos vecinas
        [indice - 1, indice + 1].forEach(function (pos) {
            var vecino = items[(pos + items.length) % items.length];
            if (vecino && vecino.webp) {
                var pre = new Image();
                pre.src = vecino.webp;
            }
        });
    }

    function abrir(i, opener) {
        ultimoFoco = opener || document.activeElement;
        abierto = true;
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.classList.add('tg-open');
        pintar(i);
        if (btnCerrar) btnCerrar.focus();
    }

    function cerrar() {
        abierto = false;
        lightbox.classList.remove('is-open');
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('tg-open');
        if (ultimoFoco && typeof ultimoFoco.focus === 'function') ultimoFoco.focus();
    }

    tarjetas.forEach(function (el, i) {
        el.addEventListener('click', function (e) {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            abrir(i, el);
        });
    });

    if (btnCerrar) btnCerrar.addEventListener('click', cerrar);
    if (btnPrev) btnPrev.addEventListener('click', function () { pintar(indice - 1); });
    if (btnNext) btnNext.addEventListener('click', function () { pintar(indice + 1); });

    lightbox.addEventListener('click', function (e) {
        if (e.target === lightbox) cerrar();
    });

    document.addEventListener('keydown', function (e) {
        if (!abierto) return;
        if (e.key === 'Escape') { cerrar(); e.preventDefault(); }
        else if (e.key === 'ArrowLeft') { pintar(indice - 1); e.preventDefault(); }
        else if (e.key === 'ArrowRight') { pintar(indice + 1); e.preventDefault(); }
    });
})();


/* ---------------- Mosaico orgánico (masonry) ---------------- */
(function () {
    var grid = document.querySelector('.taller-galeria');
    if (!grid) return;
    var items = Array.prototype.slice.call(grid.querySelectorAll('.taller-item'));
    var raf = null;

    function layout() {
        grid.classList.add('is-mosaico');
        var cs = getComputedStyle(grid);
        var cols = cs.gridTemplateColumns.split(' ').filter(Boolean).length;
        if (!cols) return;
        var gapX = parseFloat(cs.columnGap) || 0;
        var gapY = 12;
        var gridW = grid.getBoundingClientRect().width;
        var colW = (gridW - gapX * (cols - 1)) / cols;

        items.forEach(function (item) {
            var img = item.querySelector('img');
            if (!img) return;
            var iw = parseFloat(img.getAttribute('width')) || 800;
            var ih = parseFloat(img.getAttribute('height')) || 800;
            var span;
            if (cols >= 12) {
                if (item.classList.contains('taller-item--destacada')) span = 6;
                else if (item.classList.contains('taller-item--pequena')) span = 3;
                else span = 4;
            } else {
                span = item.classList.contains('taller-item--destacada') ? 6 : 3;
            }
            span = Math.min(span, cols);
            var w = colW * span + gapX * (span - 1);
            var h = w * (ih / iw);
            item.style.gridColumnEnd = 'span ' + span;
            item.style.gridRowEnd = 'span ' + Math.ceil(h + gapY);
        });
    }

    function schedule() {
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(layout);
    }

    layout();
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
})();
