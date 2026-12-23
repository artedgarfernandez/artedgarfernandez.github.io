(function () {
    'use strict';

    /* ---------------- Lightbox con zoom y pinza ---------------- */
    var tarjetas = Array.prototype.slice.call(document.querySelectorAll('.taller-foto'));
    var lightbox = document.getElementById('tgLightbox');

    if (tarjetas.length && lightbox) {
        var img = document.getElementById('tgImg');
        var caption = document.getElementById('tgCaption');
        var obra = document.getElementById('tgObra');
        var contador = document.getElementById('tgContador');
        var btnCerrar = document.getElementById('tgCerrar');
        var btnPrev = document.getElementById('tgPrev');
        var btnNext = document.getElementById('tgNext');
        var btnZoom = document.getElementById('tgZoom');
        var btnFull = document.getElementById('tgFull');

        var items = tarjetas.map(function (el) {
            var media = el.querySelector('img');
            return {
                webp: el.getAttribute('data-grande'),
                avif: el.getAttribute('data-avif'),
                caption: el.getAttribute('data-caption') || '',
                num: el.getAttribute('data-num') || '',
                work: el.getAttribute('data-work') || '',
                alt: media ? (media.getAttribute('alt') || '') : '',
                w: media ? (media.getAttribute('width') || '') : '',
                h: media ? (media.getAttribute('height') || '') : ''
            };
        });

        var indice = 0;
        var abierto = false;
        var fondo = Array.prototype.slice.call(document.querySelectorAll('main, .site-header, .site-footer, .flotantes, .diario-lectura-barra'));
        var fondoInerte = function (activo) {
            fondo.forEach(function (el) {
                if (el.contains(lightbox)) return;
                if (activo) {
                    el.inert = true;
                    el.setAttribute('aria-hidden', 'true');
                } else {
                    el.inert = false;
                    el.removeAttribute('aria-hidden');
                }
            });
        };
        var token = 0;
        var ultimoFoco = null;
        var zoom = 1;
        var pinch = null;

        function setZoom(z) {
            zoom = Math.max(1, Math.min(3, z));
            img.style.transform = zoom === 1 ? '' : 'scale(' + zoom.toFixed(2) + ')';
            img.classList.toggle('is-zoomed', zoom > 1);
            if (btnZoom) {
                btnZoom.setAttribute('aria-label', zoom > 1 ? 'Reducir imagen' : 'Ampliar imagen');
                btnZoom.setAttribute('aria-pressed', zoom > 1 ? 'true' : 'false');
            }
        }

        function distancia(t) {
            var dx = t[0].clientX - t[1].clientX;
            var dy = t[0].clientY - t[1].clientY;
            return Math.sqrt(dx * dx + dy * dy);
        }

        function pintar(i) {
            indice = (i + items.length) % items.length;
            var it = items[indice];
            var t = ++token;

            setZoom(1);
            img.alt = (it.caption ? it.caption : 'Fotografía ' + (it.num || '')) + '. En el taller.';
            if (it.w && it.h) {
                img.setAttribute('width', it.w);
                img.setAttribute('height', it.h);
            }
            if (it.caption) {
                caption.hidden = false;
                caption.textContent = it.num ? it.num + ' · ' + it.caption : it.caption;
            } else {
                caption.hidden = true;
                caption.textContent = '';
            }
            if (it.work) {
                obra.href = (window.TG_OBRAS_BASE || 'obras/') + it.work + '.html';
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
            if (abierto) actualizarHash();

            [indice - 1, indice + 1].forEach(function (pos) {
                var vecino = items[(pos + items.length) % items.length];
                if (vecino && vecino.webp) {
                    var pre = new Image();
                    pre.src = vecino.webp;
                }
            });
        }

        function actualizarHash() {
            if (!window.history || !history.replaceState) return;
            try {
                var base = location.pathname + location.search;
                if (abierto && items[indice]) history.replaceState(null, '', base + '#foto-' + items[indice].num);
                else history.replaceState(null, '', base);
            } catch (e) { }
        }

        function abrir(i, opener) {
            ultimoFoco = opener || document.activeElement;
            abierto = true;
            lightbox.classList.add('is-open');
            lightbox.setAttribute('aria-hidden', 'false');
            fondoInerte(true);
            document.body.classList.add('tg-open');
            pintar(i);
            if (btnCerrar) btnCerrar.focus();
        }

        function cerrar() {
            abierto = false;
            setZoom(1);
            actualizarHash();
            lightbox.classList.remove('is-open');
            lightbox.setAttribute('aria-hidden', 'true');
            fondoInerte(false);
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
        if (btnZoom) btnZoom.addEventListener('click', function () { setZoom(zoom > 1 ? 1 : 2.2); });
        if (btnFull) {
            if (!lightbox.requestFullscreen || !document.fullscreenEnabled) {
                btnFull.hidden = true;
            } else {
                btnFull.addEventListener('click', function () {
                    try {
                        if (!document.fullscreenElement) {
                            var p = lightbox.requestFullscreen();
                            if (p && p.catch) p.catch(function () { });
                        } else if (document.exitFullscreen) {
                            document.exitFullscreen();
                        }
                    } catch (e) { }
                });
                document.addEventListener('fullscreenchange', function () {
                    var on = !!document.fullscreenElement;
                    btnFull.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa');
                    btnFull.setAttribute('aria-pressed', on ? 'true' : 'false');
                });
            }
        }

        img.addEventListener('dblclick', function (e) {
            e.preventDefault();
            setZoom(zoom > 1 ? 1 : 2.2);
        });

        img.addEventListener('touchstart', function (e) {
            if (e.touches.length === 2) {
                pinch = { d: distancia(e.touches), z: zoom };
                e.preventDefault();
            }
        }, { passive: false });
        img.addEventListener('touchmove', function (e) {
            if (pinch && e.touches.length === 2) {
                setZoom(pinch.z * (distancia(e.touches) / pinch.d));
                e.preventDefault();
            }
        }, { passive: false });
        img.addEventListener('touchend', function (e) {
            if (e.touches.length < 2) pinch = null;
        });

        lightbox.addEventListener('click', function (e) {
            if (e.target === lightbox) cerrar();
        });

        var toqueInicio = null;
        img.addEventListener('touchstart', function (e) {
            if (e.touches.length === 1 && zoom === 1) {
                toqueInicio = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
            } else {
                toqueInicio = null;
            }
        }, { passive: true });
        img.addEventListener('touchend', function (e) {
            if (!toqueInicio || zoom !== 1) { toqueInicio = null; return; }
            var t = e.changedTouches && e.changedTouches[0];
            if (!t) { toqueInicio = null; return; }
            var dx = t.clientX - toqueInicio.x;
            var dy = t.clientY - toqueInicio.y;
            var dt = Date.now() - toqueInicio.t;
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2 && dt < 700) {
                pintar(indice + (dx < 0 ? 1 : -1));
            }
            toqueInicio = null;
        }, { passive: true });

        var hashInicial = /^#foto-(\d+)$/.exec(location.hash || '');
        if (hashInicial) {
            var idxInicial = items.findIndex(function (it) { return it.num === hashInicial[1]; });
            if (idxInicial >= 0) abrir(idxInicial, null);
        }

        document.addEventListener('keydown', function (e) {
            if (!abierto) return;
            if (e.key === 'Escape') { cerrar(); e.preventDefault(); }
            else if (e.key === 'ArrowLeft') { pintar(indice - 1); e.preventDefault(); }
            else if (e.key === 'ArrowRight') { pintar(indice + 1); e.preventDefault(); }
            else if (e.key === 'Tab') {
                var focos = Array.prototype.slice.call(
                    lightbox.querySelectorAll('button, a[href]')
                ).filter(function (el) { return !el.disabled && el.getClientRects().length > 0; });
                if (!focos.length) return;
                var primero = focos[0];
                var ultimo = focos[focos.length - 1];
                if (e.shiftKey && document.activeElement === primero) {
                    e.preventDefault();
                    ultimo.focus();
                } else if (!e.shiftKey && document.activeElement === ultimo) {
                    e.preventDefault();
                    primero.focus();
                }
            }
        });
    }

    /* ---------------- Cabecera que se oculta al leer ---------------- */
    (function cabeceraLecturaDiario() {
        var header = document.querySelector('.site-header');
        if (!header || !document.querySelector('.diario-post')) return;
        header.classList.add('cabecera-lectura');
        var botonCab = document.querySelector('[data-cabecera-toggle]');
        var esMovil = window.matchMedia && window.matchMedia('(max-width: 880px)').matches;
        var ultimo = window.pageYOffset || document.documentElement.scrollTop || 0;
        var pendiente = false;
        var actualizar = function () {
            pendiente = false;
            var y = window.pageYOffset || document.documentElement.scrollTop || 0;
            var delta = y - ultimo;
            if (esMovil) {
                header.classList.remove('cabecera-oculta');
                if (document.body.classList.contains('cabecera-visible') && delta > 10 && y > 90) {
                    document.body.classList.remove('cabecera-visible');
                    if (botonCab) {
                        botonCab.setAttribute('aria-expanded', 'false');
                        botonCab.setAttribute('aria-label', 'Mostrar cabecera');
                        botonCab.setAttribute('title', 'Mostrar cabecera');
                    }
                }
                ultimo = y;
                return;
            }
            if (y <= 90) {
                header.classList.remove('cabecera-oculta');
            } else if (delta > 10) {
                header.classList.add('cabecera-oculta');
            } else if (delta < -10) {
                header.classList.remove('cabecera-oculta');
            }
            ultimo = y;
        };
        window.addEventListener('scroll', function () {
            if (pendiente) return;
            pendiente = true;
            window.requestAnimationFrame(actualizar);
        }, { passive: true });
        window.addEventListener('resize', function () {
            if ((window.pageYOffset || document.documentElement.scrollTop || 0) <= 90) {
                header.classList.remove('cabecera-oculta');
            }
        });
        actualizar();
    })();

    /* ---------------- Botón para mostrar la cabecera en móvil ---------------- */
    (function botonCabeceraDiario() {
        var boton = document.querySelector('[data-cabecera-toggle]');
        if (!boton) return;
        var body = document.body;
        var actualizar = function () {
            var visible = body.classList.contains('cabecera-visible');
            var accion = visible ? 'Ocultar cabecera' : 'Mostrar cabecera';
            boton.setAttribute('aria-expanded', visible ? 'true' : 'false');
            boton.setAttribute('aria-label', accion);
            boton.setAttribute('title', accion);
        };
        boton.addEventListener('click', function () {
            body.classList.toggle('cabecera-visible');
            actualizar();
        });
        actualizar();
    })();

    /* ---------------- Barra de lectura del Diario ---------------- */
    (function barraLecturaDiario() {
        var barra = document.querySelector('[data-diario-barra]');
        var articulo = document.querySelector('.diario-post');
        var cab = document.querySelector('.diario-post-cab');
        if (!barra || !articulo || !cab) return;
        var progreso = barra.querySelector('[data-diario-progreso]');
        var header = document.querySelector('.site-header');
        var pendiente = false;
        var actualizar = function () {
            pendiente = false;
            var y = window.pageYOffset || document.documentElement.scrollTop || 0;
            var r = articulo.getBoundingClientRect();
            var rCab = cab.getBoundingClientRect();
            var inicio = r.top + y + cab.offsetHeight * 0.78;
            var alcance = Math.max(1, articulo.offsetHeight - window.innerHeight * 0.45);
            var p = Math.max(0, Math.min(1, (y - inicio) / alcance));
            var pasoCabecera = rCab.bottom < 80;
            var articuloFuera = r.bottom < 80;
            var visible = y > 80 && pasoCabecera && !articuloFuera;
            barra.classList.toggle('is-visible', visible);
            if (progreso) progreso.style.transform = 'scaleX(' + p.toFixed(4) + ')';
        };
        var programar = function () {
            if (pendiente) return;
            pendiente = true;
            window.requestAnimationFrame(actualizar);
        };
        window.addEventListener('scroll', programar, { passive: true });
        window.addEventListener('resize', programar);
        actualizar();
    })();

    /* ---------------- Botón Desliza: avanzar carrusel móvil ---------------- */
    (function botonDeslizaGaleria() {
        var boton = document.querySelector('[data-desliza]');
        var pista = document.querySelector('.diario-revista-fotos');
        if (!boton || !pista) return;
        boton.addEventListener('click', function () {
            var max = pista.scrollWidth - pista.clientWidth;
            if (max <= 4) return;
            var primera = pista.querySelector('.diario-foto-revista');
            var paso = primera ? primera.getBoundingClientRect().width : pista.clientWidth;
            var destino = pista.scrollLeft >= max - 4 ? 0 : Math.min(max, pista.scrollLeft + paso);
            var suave = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            try { pista.scrollTo({ left: destino, behavior: suave ? 'smooth' : 'auto' }); }
            catch (e) { pista.scrollLeft = destino; }
        });
    })();

    /* ---------------- Mosaico orgánico y filtros ---------------- */
    var grids = Array.prototype.slice.call(document.querySelectorAll('.taller-galeria'));
    if (!grids.length) return;

    var capitulos = Array.prototype.slice.call(document.querySelectorAll('.taller-capitulo'));
    var filtros = Array.prototype.slice.call(document.querySelectorAll('.taller-filtro'));
    var raf = null;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function layoutGrid(grid) {
        if (!grid || grid.offsetParent === null) return;
        if (grid.closest('.diario-post')) return;
        grid.classList.add('is-mosaico');
        var cs = getComputedStyle(grid);
        var cols = cs.gridTemplateColumns.split(' ').filter(Boolean).length;
        if (!cols) return;
        var gapX = parseFloat(cs.columnGap) || 0;
        var gapY = 12;
        var gridW = grid.getBoundingClientRect().width;
        if (!gridW) return;
        var colW = (gridW - gapX * (cols - 1)) / cols;

        Array.prototype.forEach.call(grid.querySelectorAll('.taller-item'), function (item) {
            var media = item.querySelector('img');
            if (!media) return;
            var iw = parseFloat(media.getAttribute('width')) || 800;
            var ih = parseFloat(media.getAttribute('height')) || 800;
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

    function layoutAll() {
        grids.forEach(layoutGrid);
    }

    function scheduleLayout() {
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(layoutAll);
    }

    /* Entrada escalonada */
    function revelarCapitulo(cap) {
        if (!cap) return;
        Array.prototype.forEach.call(cap.querySelectorAll('.taller-item'), function (item) {
            item.classList.add('is-visible');
        });
    }

    if (!reduce && 'IntersectionObserver' in window) {
        var obs = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-visible');
                obs.unobserve(entry.target);
            });
        }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });

        grids.forEach(function (grid) {
            grid.classList.add('reveal-ready');
            Array.prototype.forEach.call(grid.querySelectorAll('.taller-item'), function (item, i) {
                item.style.transitionDelay = ((i % 6) * 45) + 'ms';
                obs.observe(item);
            });
        });
    }

    /* Filtros por capítulo, con estado en la URL */
    var filtroValido = function (f) {
        return filtros.some(function (b) { return b.getAttribute('data-filtro') === f; });
    };
    var leerFiltroURL = function () {
        try {
            var p = new URLSearchParams(location.search);
            var c = p.get('capitulo');
            return c && filtroValido(c) ? c : 'todas';
        } catch (e) { return 'todas'; }
    };
    var escribirFiltroURL = function (f, modo) {
        if (!modo) return;
        try {
            var url = new URL(location.href);
            if (f === 'todas') url.searchParams.delete('capitulo');
            else url.searchParams.set('capitulo', f);
            var destino = url.pathname + url.search + url.hash;
            if (modo === 'push') history.pushState({ capitulo: f }, '', destino);
            else history.replaceState({ capitulo: f }, '', destino);
        } catch (e) { }
    };
    var aplicarFiltro = function (f, modo) {
        if (!filtroValido(f)) f = 'todas';
        filtros.forEach(function (b) {
            var act = b.getAttribute('data-filtro') === f;
            b.classList.toggle('is-activo', act);
            b.setAttribute('aria-pressed', act ? 'true' : 'false');
        });
        capitulos.forEach(function (cap) {
            var mostrar = f === 'todas' || cap.getAttribute('data-capitulo') === f;
            cap.hidden = !mostrar;
            if (mostrar) revelarCapitulo(cap);
        });
        escribirFiltroURL(f, modo);
        scheduleLayout();
    };
    filtros.forEach(function (btn) {
        btn.addEventListener('click', function () {
            aplicarFiltro(btn.getAttribute('data-filtro') || 'todas', 'push');
        });
    });
    window.addEventListener('popstate', function () {
        aplicarFiltro(leerFiltroURL(), null);
    });
    aplicarFiltro(leerFiltroURL(), null);

    if (!filtros.length) {
        // Si no hay filtros, aseguramos que todo esté visible al cambiar de tamaño
    }

    layoutAll();
    window.addEventListener('resize', scheduleLayout);
    window.addEventListener('load', scheduleLayout);
})();
