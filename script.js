/* ============================================================
   Edgar Fernández — portafolio
   Comportamiento del sitio. Sin dependencias.
   Todo el contenido está en el HTML: si este archivo falla,
   el sitio se sigue viendo y navegando.
   ============================================================ */

(function () {
    'use strict';

    var WA = 'https://wa.me/584247818447';

    /* ---------------- Carrusel de la portada ----------------
       Sustituye las tres piezas de respaldo por quince obras al azar.
       Va antes del lightbox para que las fichas nuevas queden enlazadas. */
    var pista = document.querySelector('[data-carrusel]');

    if (pista && window.OBRAS && window.OBRAS.length) {
        var CUANTAS = Math.min(15, window.OBRAS.length);

        var tarjetaCarrusel = function (o) {
            var enlace = document.createElement('a');
            enlace.className = 'obra-card';
            enlace.href = 'imagenes/' + o.g;
            enlace.setAttribute('data-obra', '');
            enlace.setAttribute('data-titulo', o.t);
            enlace.setAttribute('data-tecnica', o.te);
            enlace.setAttribute('data-medidas', o.m);
            enlace.setAttribute('aria-label', o.t + ' — ' + o.te + (o.m ? ', ' + o.m : ''));
            if (o.v && o.v.length > 1) {
                enlace.setAttribute('data-vistas', o.v.join('|'));
                enlace.setAttribute('data-vistas-mini', o.vm.join('|'));
            }

            var figura = document.createElement('span');
            figura.className = 'obra-card-figura';

            var img = document.createElement('img');
            img.src = 'imagenes/' + o.s[o.s.length - 1][0];
            img.srcset = o.s.map(function (par) {
                return 'imagenes/' + par[0] + ' ' + par[1] + 'w';
            }).join(', ');
            img.sizes = '360px';
            img.width = o.w;
            img.height = o.h;
            img.loading = 'lazy';
            img.decoding = 'async';
            img.alt = o.alt;

            var velo = document.createElement('span');
            velo.className = 'obra-card-velo';
            velo.setAttribute('aria-hidden', 'true');

            var titulo = document.createElement('span');
            titulo.className = 'obra-card-velo-titulo';
            titulo.textContent = o.t;

            var meta = document.createElement('span');
            meta.className = 'obra-card-velo-meta';
            meta.textContent = o.te + (o.m ? ' · ' + o.m : '');

            velo.appendChild(titulo);
            velo.appendChild(meta);
            figura.appendChild(img);
            figura.appendChild(velo);
            enlace.appendChild(figura);

            if (o.v && o.v.length > 1) {
                var aviso = document.createElement('span');
                aviso.className = 'obra-card-vistas';
                aviso.textContent = o.v.length + ' vistas';
                figura.appendChild(aviso);
            }

            return enlace;
        };

        // Barajado de Fisher-Yates: cada visita, una seleccion distinta
        var copia = window.OBRAS.slice();
        for (var i = copia.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var cambio = copia[i];
            copia[i] = copia[j];
            copia[j] = cambio;
        }

        pista.innerHTML = '';
        copia.slice(0, CUANTAS).forEach(function (o) {
            pista.appendChild(tarjetaCarrusel(o));
        });

        var flechaPrev = document.querySelector('[data-carrusel-prev]');
        var flechaNext = document.querySelector('[data-carrusel-next]');

        var paso = function () {
            var primera = pista.querySelector('.obra-card');
            return primera ? primera.getBoundingClientRect().width + 10 : 300;
        };

        var estadoFlechas = function () {
            var tope = pista.scrollWidth - pista.clientWidth - 2;
            if (flechaPrev) flechaPrev.disabled = pista.scrollLeft <= 2;
            if (flechaNext) flechaNext.disabled = pista.scrollLeft >= tope;
        };

        // La suavidad la pone el CSS (scroll-behavior), asi que aqui basta con
        // desplazar: si el sistema pide reducir movimiento, el CSS lo desactiva.
        // Tras desplazar se recalcula el estado de las flechas: no depende
        // solo del evento scroll, que puede llegar tarde en algunos casos.
        var refrescar = function (delta) {
            pista.scrollBy(delta, 0);
            setTimeout(estadoFlechas, 380);
        };

        if (flechaPrev) {
            flechaPrev.addEventListener('click', function () {
                refrescar(-paso() * 2);
            });
        }
        if (flechaNext) {
            flechaNext.addEventListener('click', function () {
                refrescar(paso() * 2);
            });
        }

        pista.addEventListener('scroll', estadoFlechas, { passive: true });
        window.addEventListener('resize', estadoFlechas);
        estadoFlechas();
    }

    /* ---------------- Cabecera: se compacta al bajar ---------------- */
    var header = document.querySelector('.site-header');
    if (header) {
        var barraProgreso = header.querySelector('.progreso');
        var alHacerScroll = function () {
            header.classList.toggle('is-scrolled', window.scrollY > 16);
            if (barraProgreso) {
                var recorrido = document.documentElement.scrollHeight - window.innerHeight;
                var avance = recorrido > 0 ? Math.min(1, window.scrollY / recorrido) : 0;
                barraProgreso.style.transform = 'scaleX(' + avance.toFixed(4) + ')';
            }
        };
        window.addEventListener('scroll', alHacerScroll, { passive: true });
        window.addEventListener('resize', alHacerScroll);
        alHacerScroll();
    }

    /* ---------------- Menú móvil ---------------- */
    var botonMenu = document.querySelector('[data-menu-btn]');
    var menu = document.querySelector('[data-menu]');

    if (botonMenu && menu) {
        var cerrarMenu = function () {
            menu.classList.remove('abierto');
            botonMenu.setAttribute('aria-expanded', 'false');
            botonMenu.setAttribute('aria-label', 'Abrir menú');
            document.body.classList.remove('menu-abierto');
        };
        var abrirMenu = function () {
            menu.classList.add('abierto');
            botonMenu.setAttribute('aria-expanded', 'true');
            botonMenu.setAttribute('aria-label', 'Cerrar menú');
            document.body.classList.add('menu-abierto');
        };

        botonMenu.addEventListener('click', function () {
            if (menu.classList.contains('abierto')) {
                cerrarMenu();
            } else {
                abrirMenu();
            }
        });

        menu.addEventListener('click', function (e) {
            if (e.target.closest('a')) cerrarMenu();
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && menu.classList.contains('abierto')) {
                cerrarMenu();
                botonMenu.focus();
            }
        });

        document.addEventListener('click', function (e) {
            if (!menu.classList.contains('abierto')) return;
            if (e.target.closest('[data-menu]') || e.target.closest('[data-menu-btn]')) return;
            cerrarMenu();
        });

        window.addEventListener('resize', function () {
            if (window.innerWidth > 860) cerrarMenu();
        });
    }

    /* ---------------- Tema claro / oscuro ---------------- */
    var botonTema = document.querySelector('[data-tema-btn]');
    if (botonTema) {
        var raiz = document.documentElement;
        var metaTema = document.querySelector('meta[name="theme-color"]');

        var pintarBoton = function (tema) {
            var oscuro = tema === 'oscuro';
            botonTema.setAttribute('aria-pressed', oscuro ? 'true' : 'false');
            botonTema.setAttribute('aria-label', oscuro ? 'Activar modo claro' : 'Activar modo oscuro');
            if (metaTema) metaTema.setAttribute('content', oscuro ? '#0b0b0b' : '#ffffff');
        };

        pintarBoton(raiz.getAttribute('data-tema') || 'claro');

        botonTema.addEventListener('click', function () {
            var nuevo = raiz.getAttribute('data-tema') === 'oscuro' ? 'claro' : 'oscuro';
            raiz.setAttribute('data-tema', nuevo);
            pintarBoton(nuevo);
            try { localStorage.setItem('tema', nuevo); } catch (e) { /* modo privado */ }
        });

        // Sin eleccion guardada, se sigue lo que haga el sistema
        var consultaTema = window.matchMedia('(prefers-color-scheme: dark)');
        var seguirSistema = function (e) {
            var guardado = null;
            try { guardado = localStorage.getItem('tema'); } catch (err) { /* nada */ }
            if (guardado) return;
            var tema = e.matches ? 'oscuro' : 'claro';
            raiz.setAttribute('data-tema', tema);
            pintarBoton(tema);
        };
        if (consultaTema.addEventListener) {
            consultaTema.addEventListener('change', seguirSistema);
        }
    }

    /* ---------------- Aparición suave al hacer scroll ---------------- */
    var conMovimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var revelables = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

    if (revelables.length && 'IntersectionObserver' in window && !conMovimientoReducido) {
        revelables.forEach(function (el) { el.classList.add('reveal--armado'); });
        var observador = new IntersectionObserver(function (entradas) {
            entradas.forEach(function (entrada) {
                if (entrada.isIntersecting) {
                    entrada.target.classList.add('visible');
                    observador.unobserve(entrada.target);
                }
            });
        }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
        revelables.forEach(function (el) { observador.observe(el); });
    }

    /* ---------------- Lightbox de obras ---------------- */
    var lightbox = document.getElementById('lightbox');

    if (lightbox) {
        var tarjetas = Array.prototype.slice.call(document.querySelectorAll('[data-obra]'));
        // El lightbox recorre solo las obras visibles con el filtro activo
        var activas = tarjetas;
        var visibles = function () {
            return tarjetas.filter(function (el) { return !el.classList.contains('oculto'); });
        };
        var img = document.getElementById('lightboxImg');
        var pie = document.getElementById('lightboxPie');
        var contenedorVistas = document.getElementById('lightboxVistas');
        var panel = lightbox.querySelector('.lightbox-panel');
        var btnCerrar = document.getElementById('lightboxCerrar');
        var btnPrev = document.getElementById('lightboxPrev');
        var btnNext = document.getElementById('lightboxNext');

        var indice = 0;
        var focoPrevio = null;
        var obraActual = null;
        var vistaActual = 0;

        // Una obra puede tener varias vistas (la misma pieza en dos imagenes)
        var datosDe = function (el) {
            var imagen = el.querySelector('img');
            var vistas = el.getAttribute('data-vistas');
            var minis = el.getAttribute('data-vistas-mini');
            return {
                grandes: vistas ? vistas.split('|') : [el.getAttribute('href')],
                minis: minis ? minis.split('|') : [],
                titulo: el.getAttribute('data-titulo') || '',
                tecnica: el.getAttribute('data-tecnica') || '',
                medidas: el.getAttribute('data-medidas') || '',
                alt: imagen ? imagen.getAttribute('alt') : ''
            };
        };

        var pintarMiniaturas = function (d) {
            if (!contenedorVistas) return;
            contenedorVistas.innerHTML = '';
            if (panel) panel.classList.toggle('con-vistas', d.grandes.length > 1);
            if (d.grandes.length < 2) {
                contenedorVistas.hidden = true;
                return;
            }
            d.grandes.forEach(function (grande, j) {
                var boton = document.createElement('button');
                boton.type = 'button';
                boton.className = 'lightbox-vista' + (j === vistaActual ? ' is-activa' : '');
                boton.setAttribute('aria-label', 'Vista ' + (j + 1) + ' de ' + d.grandes.length);
                boton.setAttribute('aria-pressed', j === vistaActual ? 'true' : 'false');

                var mini = document.createElement('img');
                mini.src = 'imagenes/' + (d.minis[j] || grande.replace(/^imagenes\//, ''));
                mini.alt = '';
                boton.appendChild(mini);

                boton.addEventListener('click', function () {
                    vistaActual = j;
                    pintarVista();
                });
                contenedorVistas.appendChild(boton);
            });
            contenedorVistas.hidden = false;
        };

        // Pinta la vista actual de la obra abierta
        var pintarVista = function () {
            var d = obraActual;
            if (!d) return;

            img.src = 'imagenes/' + d.grandes[vistaActual].replace(/^imagenes\//, '');
            img.alt = d.alt;
            pie.innerHTML = '';

            var fuerte = document.createElement('strong');
            fuerte.textContent = d.titulo;

            var partes = [d.tecnica, d.medidas].filter(Boolean);
            if (d.grandes.length > 1) {
                partes.push('Vista ' + (vistaActual + 1) + ' de ' + d.grandes.length);
            }

            var detalle = document.createElement('span');
            detalle.textContent = ' ' + partes.join(' · ');

            var enlace = document.createElement('a');
            enlace.href = WA + '?text=' + encodeURIComponent(
                'Hola Edgar, me interesa la obra «' + d.titulo + '». ¿Está disponible?'
            );
            enlace.target = '_blank';
            enlace.rel = 'noopener noreferrer';
            enlace.textContent = 'Consultar por esta obra';

            pie.appendChild(fuerte);
            pie.appendChild(detalle);
            pie.appendChild(document.createElement('br'));
            pie.appendChild(enlace);

            pintarMiniaturas(d);
        };

        // Pinta una obra por su posicion en la lista activa
        var pintar = function (i) {
            if (!activas.length) return;
            indice = (i + activas.length) % activas.length;
            obraActual = datosDe(activas[indice]);
            vistaActual = 0;
            pintarVista();
        };

        var abrir = function (el, disparador) {
            activas = visibles();
            var i = activas.indexOf(el);
            if (i < 0) {
                activas = tarjetas;
                i = tarjetas.indexOf(el);
            }
            focoPrevio = disparador || document.activeElement;
            pintar(i);
            lightbox.classList.add('active');
            lightbox.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
            setTimeout(function () { btnCerrar.focus(); }, 0);
        };

        var cerrar = function () {
            if (!lightbox.classList.contains('active')) return;
            lightbox.classList.remove('active');
            lightbox.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
            img.removeAttribute('src');
            if (contenedorVistas) {
                contenedorVistas.hidden = true;
                contenedorVistas.innerHTML = '';
            }
            if (focoPrevio && typeof focoPrevio.focus === 'function') focoPrevio.focus();
            focoPrevio = null;
        };

        tarjetas.forEach(function (el) {
            el.addEventListener('click', function (e) {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                abrir(el, el);
            });
        });

        btnCerrar.addEventListener('click', cerrar);
        if (btnPrev) btnPrev.addEventListener('click', function () { pintar(indice - 1); });
        if (btnNext) btnNext.addEventListener('click', function () { pintar(indice + 1); });

        lightbox.addEventListener('click', function (e) {
            if (e.target === lightbox) cerrar();
        });

        document.addEventListener('keydown', function (e) {
            if (!lightbox.classList.contains('active')) return;

            if (e.key === 'Escape') {
                e.preventDefault();
                cerrar();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                pintar(indice + 1);
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                pintar(indice - 1);
            } else if (e.key === 'Tab') {
                var enfocables = [btnCerrar, btnPrev, btnNext].filter(Boolean);
                var primero = enfocables[0];
                var ultimo = enfocables[enfocables.length - 1];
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

    /* ---------------- Filtros de la galería ---------------- */
    var botonesFiltro = Array.prototype.slice.call(document.querySelectorAll('[data-filtro]'));

    if (botonesFiltro.length) {
        var tarjetasFiltro = Array.prototype.slice.call(document.querySelectorAll('[data-categoria]'));
        var cuenta = document.querySelector('[data-cuenta]');
        var vacio = document.querySelector('[data-vacio]');

        var aplicarFiltro = function (clave) {
            botonesFiltro.forEach(function (b) {
                var activo = b.getAttribute('data-filtro') === clave;
                b.classList.toggle('is-activo', activo);
                b.setAttribute('aria-pressed', activo ? 'true' : 'false');
            });

            var mostradas = 0;
            tarjetasFiltro.forEach(function (t) {
                var coincide = clave === 'todas' || t.getAttribute('data-categoria') === clave;
                t.classList.toggle('oculto', !coincide);
                if (coincide) mostradas++;
            });

            if (cuenta) {
                cuenta.textContent = mostradas + (mostradas === 1 ? ' obra' : ' obras');
            }
            if (vacio) vacio.hidden = mostradas > 0;
        };

        botonesFiltro.forEach(function (b) {
            b.addEventListener('click', function () {
                aplicarFiltro(b.getAttribute('data-filtro'));
            });
        });

        // Los contadores de los filtros se calculan del propio HTML: al añadir
        // obras nuevas no hay que tocar las etiquetas de los botones.
        var contar = function (clave) {
            if (clave === 'todas') return tarjetasFiltro.length;
            return tarjetasFiltro.filter(function (t) {
                return t.getAttribute('data-categoria') === clave;
            }).length;
        };
        botonesFiltro.forEach(function (b) {
            var num = b.querySelector('.filtro-num');
            if (num) num.textContent = contar(b.getAttribute('data-filtro'));
        });
        if (cuenta) {
            cuenta.textContent = tarjetasFiltro.length +
                (tarjetasFiltro.length === 1 ? ' obra' : ' obras');
        }
    }

    /* ---------------- Enlaces antiguos (#trabajos, #acerca, #encargar) -------- */
    var antiguos = {
        '#trabajos': '#obra',
        '#acerca': 'sobre-mi.html',
        '#encargar': 'servicios.html'
    };
    var hash = window.location.hash;
    if (antiguos[hash]) {
        var destino = antiguos[hash];
        if (destino.charAt(0) === '#') {
            var nodo = document.querySelector(destino);
            if (nodo) {
                nodo.scrollIntoView();
                if (window.history.replaceState) window.history.replaceState(null, '', destino);
            }
        } else {
            window.location.replace(destino);
        }
    }
})();
