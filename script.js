/* ============================================================
   Edgar Fernández — portafolio
   Comportamiento del sitio. Sin dependencias.
   Todo el contenido está en el HTML: si este archivo falla,
   el sitio se sigue viendo y navegando.
   ============================================================ */

(function () {
    'use strict';

    var WA = 'https://wa.me/584247818447';
    var WORKER_PANEL = 'https://panel-trafico.artedgarfernandez.workers.dev';

    /* ---------------- Protección de imágenes: sin copiar ni guardar ---------------- */
    (function protegerImagenes() {
        var esImagen = function (el) {
            return !!(el && el.closest && (el.tagName === 'IMG' || el.closest('img')));
        };
        document.addEventListener('contextmenu', function (e) {
            if (esImagen(e.target)) { e.preventDefault(); e.stopPropagation(); }
        }, true);
        document.addEventListener('dragstart', function (e) {
            if (esImagen(e.target)) { e.preventDefault(); e.stopPropagation(); }
        }, true);
        document.addEventListener('selectstart', function (e) {
            if (esImagen(e.target)) { e.preventDefault(); }
        }, true);
        document.addEventListener('copy', function (e) {
            var sel = window.getSelection ? window.getSelection() : null;
            if (!sel || sel.isCollapsed || !sel.rangeCount) return;
            try {
                var frag = sel.getRangeAt(0).cloneContents();
                if (frag && frag.querySelector && frag.querySelector('img')) e.preventDefault();
            } catch (err) { }
        }, true);
    })();

    /* ---------------- Exclusión de avisos y contadores (dispositivo propio) ---------------- */
    var NO_AVISAR = false;
    var PARAM_NO_AVISAR = null;
    (function configNoAvisar() {
        try {
            var q = new URLSearchParams(window.location.search);
            if (q.has('noavisar')) {
                PARAM_NO_AVISAR = q.get('noavisar');
                if (PARAM_NO_AVISAR === '1') localStorage.setItem('efNoAvisar', '1');
                else if (PARAM_NO_AVISAR === '0') localStorage.removeItem('efNoAvisar');
            }
            NO_AVISAR = localStorage.getItem('efNoAvisar') === '1';
        } catch (e) { }
        if (NO_AVISAR) {
            try { window['ga-disable-G-2WDPK6LZJT'] = true; } catch (e) { }
        }
        if (PARAM_NO_AVISAR === '1' || PARAM_NO_AVISAR === '0') {
            window.setTimeout(function () {
                try {
                    var aviso = document.createElement('div');
                    aviso.className = 'aviso-exclusion';
                    aviso.setAttribute('role', 'status');
                    aviso.textContent = NO_AVISAR
                        ? 'Este navegador no enviará avisos ni contará vistas.'
                        : 'Este navegador volverá a enviar avisos y contar vistas.';
                    document.body.appendChild(aviso);
                    window.setTimeout(function () { if (aviso.parentNode) aviso.parentNode.removeChild(aviso); }, 6000);
                } catch (e) { }
            }, 0);
        }
    })();

    function idAleatorio(prefijo) {
        try {
            if (window.crypto && crypto.randomUUID) return prefijo + crypto.randomUUID();
        } catch (e) { }
        return prefijo + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    }

    function detectarOrigen() {
        var ref = document.referrer || '';
        if (!ref) return 'Directo';
        try {
            var u = new URL(ref);
            if (u.hostname === window.location.hostname) return 'navegación interna';
            var h = u.hostname.replace(/^www\./, '');
            if (/google\./.test(h)) return 'Google';
            if (/bing\./.test(h)) return 'Bing';
            if (/duckduckgo\./.test(h)) return 'DuckDuckGo';
            if (/instagram\.com$/.test(h)) return 'Instagram';
            if (/whatsapp\.com$|wa\.me$/.test(h)) return 'WhatsApp';
            if (/facebook\.com$|fb\.me$/.test(h)) return 'Facebook';
            if (/tiktok\.com$/.test(h)) return 'TikTok';
            if (/(^|\.)x\.com$|twitter\.com$/.test(h)) return 'X';
            if (/pinterest\./.test(h)) return 'Pinterest';
            if (/youtube\.com$/.test(h)) return 'YouTube';
            return h;
        } catch (e) {
            return 'Directo';
        }
    }

    function datosVisitante() {
        var d = { visitante: '', sesion: '', recurrente: false, origen: 'Directo' };
        try {
            var v = localStorage.getItem('efVisitante');
            if (!v) {
                v = idAleatorio('v-');
                localStorage.setItem('efVisitante', v);
                d.recurrente = false;
            } else {
                d.recurrente = localStorage.getItem('efVisitado') === '1';
            }
            localStorage.setItem('efVisitado', '1');
            d.visitante = v;
            var s = sessionStorage.getItem('efSesion');
            if (!s) {
                s = idAleatorio('s-');
                sessionStorage.setItem('efSesion', s);
            }
            d.sesion = s;
            var origen = sessionStorage.getItem('efOrigen');
            if (!origen) {
                origen = detectarOrigen();
                sessionStorage.setItem('efOrigen', origen);
            }
            d.origen = origen;
        } catch (e) { }
        return d;
    }

    function nombrePagina() {
        var ruta = window.location.pathname;
        if (/\/obras\/[a-z0-9-]+(?:\.html)?$/.test(ruta) || /\/diario\/[a-z0-9-]+(?:\.html)?$/.test(ruta)) {
            var h1 = document.querySelector('h1');
            return h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : document.title;
        }
        var mapa = {
            '/': 'Inicio', '/index.html': 'Inicio',
            '/obra.html': 'Obra', '/diario.html': 'Diario de Taller',
            '/sobre-mi.html': 'Sobre mí', '/servicios.html': 'Servicios',
            '/contacto.html': 'Contacto', '/faq.html': 'Preguntas frecuentes',
            '/privacidad.html': 'Privacidad', '/404.html': 'Página no encontrada'
        };
        return mapa[ruta] || document.title;
    }

    function enviarEventoWorker(nombre, params) {
        if (NO_AVISAR || !window.fetch) return;
        var d = datosVisitante();
        var datos = {
            evento: nombre,
            visitante: d.visitante,
            sesion: d.sesion,
            recurrente: d.recurrente,
            origen: d.origen,
            pagina: nombrePagina(),
            ruta: window.location.pathname,
            titulo: document.title
        };
        if (params && typeof params === 'object') {
            Object.keys(params).forEach(function (k) {
                if (k === 'pagina') datos.ruta = params[k];
                else if (params[k] !== undefined && params[k] !== null) datos[k] = params[k];
            });
        }
        try {
            fetch(WORKER_PANEL + '/api/public/evento', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(datos),
                keepalive: true
            }).catch(function () { });
        } catch (e) { }
    }

    /* ---------------- Acciones flotantes: WhatsApp y FAQ ---------------- */
    (function crearFlotantes() {
        if (document.querySelector('.flotantes')) return;
        var prefijo = /\/(diario|obras)\//.test(window.location.pathname) ? '../' : '';
        var enFaq = /\/faq(?:\.html)?$/.test(window.location.pathname);
        var enFichaObra = /\/obras\/[a-z0-9-]+(?:\.html)?$/.test(window.location.pathname);
        var cont = document.createElement('div');
        cont.className = 'flotantes';
        cont.setAttribute('role', 'group');
        cont.setAttribute('aria-label', 'Acciones rápidas');

        var wa = document.createElement('a');
        wa.className = 'flotante flotante--wa';
        var waTexto = 'Hola Edgar, vi tu portafolio y quiero consultarte.';
        try {
            var ruta = window.location.pathname;
            var h1 = document.querySelector('h1');
            var tituloPag = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
            if (/\/obras\//.test(ruta) && tituloPag) {
                waTexto = 'Hola Edgar, vi la obra «' + tituloPag + '» en tu portafolio y quiero consultarte.';
            } else if (/\/diario\//.test(ruta) && tituloPag) {
                waTexto = 'Hola Edgar, leí «' + tituloPag + '» en tu Diario de Taller y quiero consultarte.';
            }
        } catch (err) { }
        wa.href = WA + '?text=' + encodeURIComponent(waTexto);
        wa.target = '_blank';
        wa.rel = 'noopener noreferrer';
        wa.setAttribute('aria-label', 'Escribir por WhatsApp');
        wa.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.35-.35.52-.52.17-.18.23-.3.35-.5.12-.2.06-.37-.03-.52-.09-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.89-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.89-9.89 9.89m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.69 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.49-8.42Z"/></svg>';

        var arriba = document.createElement('button');
        arriba.type = 'button';
        arriba.className = 'flotante flotante--arriba';
        arriba.setAttribute('aria-label', 'Volver arriba');
        arriba.setAttribute('title', 'Volver arriba');
        arriba.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 19V5M6 11l6-6 6 6"></path></svg>';
        arriba.addEventListener('click', function () {
            var suave = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            try { window.scrollTo({ top: 0, behavior: suave ? 'smooth' : 'auto' }); }
            catch (e) { window.scrollTo(0, 0); }
        });
        var esArticuloDiario = !!document.querySelector('.diario-post');
        var actualizarArriba = function () {
            var y = window.pageYOffset || document.documentElement.scrollTop || 0;
            var recorrido = document.documentElement.scrollHeight - window.innerHeight;
            var umbral = esArticuloDiario ? Math.min(280, recorrido * 0.25) : recorrido / 2;
            arriba.classList.toggle('visible', recorrido > 0 && y > umbral);
        };
        window.addEventListener('scroll', actualizarArriba, { passive: true });
        window.addEventListener('resize', actualizarArriba);
        window.addEventListener('load', actualizarArriba);
        actualizarArriba();

        var faq = document.createElement('a');
        faq.className = 'flotante flotante--faq';
        faq.href = prefijo + 'faq.html';
        if (enFaq) {
            faq.classList.add('flotante--cerrar');
            faq.setAttribute('aria-label', 'Cerrar preguntas frecuentes');
            faq.setAttribute('title', 'Cerrar preguntas frecuentes');
            faq.addEventListener('click', function (e) {
                e.preventDefault();
                var mismoSitio = false;
                try {
                    if (document.referrer) mismoSitio = new URL(document.referrer).origin === window.location.origin;
                } catch (err) { }
                if (mismoSitio || window.history.length > 1) {
                    window.history.back();
                } else {
                    window.location.href = prefijo + 'index.html';
                }
            });
        } else {
            faq.setAttribute('aria-label', 'Preguntas frecuentes');
        }
        faq.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"></circle><path d="M9.6 9.3a2.5 2.5 0 1 1 4.1 1.9c-.9.7-1.7 1.1-1.7 2.4"></path><path d="M12 17h.01"></path></svg>';

        if (enFichaObra && !enFaq) {
            faq.classList.add('flotante--faq-obra');
            var textoFaq = document.createElement('span');
            textoFaq.className = 'flotante-texto';
            textoFaq.innerHTML = '<strong>¿Dudas sobre esta obra?</strong><span>Pulsa para ver las respuestas</span>';
            faq.appendChild(textoFaq);
            faq.setAttribute('aria-label', '¿Dudas sobre esta obra? Pulsa para ver las respuestas');
            var mostrarTimer = null;
            var hideTimer = null;
            var programaOcultar = function () {
                if (hideTimer) clearTimeout(hideTimer);
                hideTimer = setTimeout(function () {
                    textoFaq.classList.remove('is-visible');
                    faq.classList.remove('is-aviso');
                    hideTimer = null;
                }, 6800);
            };
            var mostrarFaq = function () {
                if (mostrarTimer) { clearTimeout(mostrarTimer); mostrarTimer = null; }
                textoFaq.classList.add('is-visible');
                faq.classList.add('is-aviso');
                programaOcultar();
            };
            var ocultarFaq = function (demora) {
                if (hideTimer) clearTimeout(hideTimer);
                hideTimer = setTimeout(function () {
                    textoFaq.classList.remove('is-visible');
                    faq.classList.remove('is-aviso');
                    hideTimer = null;
                }, demora || 0);
            };
            mostrarTimer = setTimeout(mostrarFaq, 650);
            faq.addEventListener('mouseenter', mostrarFaq);
            faq.addEventListener('mouseleave', function () { ocultarFaq(1400); });
            faq.addEventListener('focus', mostrarFaq);
            faq.addEventListener('blur', function () { ocultarFaq(1400); });
        }
        var compartirFlotante = null;
        if (esArticuloDiario) {
            var compartirOriginal = document.querySelector('.diario-post [data-compartir]');
            if (compartirOriginal) {
                compartirFlotante = compartirOriginal.cloneNode(true);
                compartirFlotante.className = 'flotante flotante--compartir';
                compartirFlotante.removeAttribute('style');
            }
        }
        var temporizadorInactivo = null;
        var marcarActivo = function () {
            cont.classList.remove('flotantes--inactivos');
            if (temporizadorInactivo) clearTimeout(temporizadorInactivo);
            temporizadorInactivo = setTimeout(function () {
                cont.classList.add('flotantes--inactivos');
            }, 5000);
        };
        window.addEventListener('scroll', marcarActivo, { passive: true });
        var carruselFotos = document.querySelector('.diario-revista-fotos');
        if (carruselFotos) {
            carruselFotos.addEventListener('scroll', function () {
                if (temporizadorInactivo) { clearTimeout(temporizadorInactivo); temporizadorInactivo = null; }
                cont.classList.add('flotantes--inactivos');
            }, { passive: true });
        }
        marcarActivo();
        cont.appendChild(arriba);
        if (compartirFlotante) cont.appendChild(compartirFlotante);
        cont.appendChild(wa);
        cont.appendChild(faq);
        document.body.appendChild(cont);
    })();

    /* ---------------- Compartir obra o entrada ---------------- */
    (function initCompartir() {
        var botones = Array.prototype.slice.call(document.querySelectorAll('[data-compartir]'));
        if (!botones.length) return;
        var menuAbierto = null;
        var botonActivo = null;
        var avisoTimer = null;

        function datosCompartir(boton) {
            var canonical = document.querySelector('link[rel="canonical"]');
            var metaDesc = document.querySelector('meta[name="description"]');
            var url = boton.getAttribute('data-share-url') || (canonical && canonical.href) || window.location.href;
            var titulo = boton.getAttribute('data-share-title') || document.title;
            var texto = boton.getAttribute('data-share-text') || (metaDesc && metaDesc.content) || titulo;
            var storyAttr = boton.getAttribute('data-story-image');
            var storyUrl = null;
            if (storyAttr) {
                try { storyUrl = new URL(storyAttr, window.location.href).href; }
                catch (e) { storyUrl = storyAttr; }
            }
            return { url: url, titulo: titulo, texto: texto, storyUrl: storyUrl };
        }

        function cerrarMenu() {
            if (menuAbierto) {
                var viejo = menuAbierto;
                menuAbierto = null;
                viejo.classList.remove('abierto');
                viejo.classList.add('cerrando');
                window.setTimeout(function () {
                    if (viejo.parentNode) viejo.remove();
                }, 180);
            }
            botonActivo = null;
        }

        function avisoCompartir(texto) {
            var viejo = document.querySelector('.share-aviso');
            if (viejo) viejo.remove();
            if (avisoTimer) clearTimeout(avisoTimer);
            var aviso = document.createElement('div');
            aviso.className = 'share-aviso';
            aviso.setAttribute('role', 'status');
            aviso.textContent = texto;
            document.body.appendChild(aviso);
            avisoTimer = setTimeout(function () {
                if (aviso.parentNode) aviso.remove();
            }, 4200);
        }

        function descargarArchivo(url, nombre) {
            var a = document.createElement('a');
            a.href = url;
            a.download = nombre;
            a.rel = 'noopener';
            document.body.appendChild(a);
            a.click();
            a.remove();
        }

        function copiarTexto(texto) {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                return navigator.clipboard.writeText(texto);
            }
            return new Promise(function (resolve, reject) {
                try {
                    var area = document.createElement('textarea');
                    area.value = texto;
                    area.setAttribute('readonly', '');
                    area.style.position = 'fixed';
                    area.style.opacity = '0';
                    document.body.appendChild(area);
                    area.select();
                    var ok = document.execCommand('copy');
                    document.body.removeChild(area);
                    if (ok) resolve(); else reject(new Error('copy'));
                } catch (e) { reject(e); }
            });
        }

        var iconos = {
            instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"></circle></svg>',
            mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="M8.6 10.7l6.8-4.1M8.6 13.3l6.8 4.1"></path></svg>',
            whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.35-.35.52-.52.17-.18.23-.3.35-.5.12-.2.06-.37-.03-.52-.09-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.89-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.89-9.89 9.89m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.69 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.49-8.42Z"/></svg>',
            telegram: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.3 19 19.2c-.2 1-.8 1.2-1.6.8l-4.4-3.2-2.1 2c-.2.2-.4.4-.9.4l.3-4.5 8.2-7.4c.4-.3-.1-.5-.6-.2L7.7 13.5 3.3 12c-1-.3-1-1 .2-1.5l17.1-6.6c.8-.3 1.5.2 1.3.4Z"/></svg>',
            x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23 22h-6.3l-4.9-6.4L6.2 22H3l7.3-8.4L1.5 2h6.4l4.4 5.8L18.9 2Zm-1.1 18h1.7L7.2 3.9H5.4L17.8 20Z"/></svg>',
            facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.6 1.7-1.6h1.6V4.3c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.5H7.7V14h2.7v8h3.1Z"/></svg>',
            email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m3 7 9 6 9-6"></path></svg>',
            copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"></rect><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"></path></svg>'
        };

        function compartirNativo(data) {
            cerrarMenu();
            if (!navigator.share) return;
            navigator.share({ title: data.titulo, text: data.texto, url: data.url }).catch(function (err) {
                if (err && err.name === 'AbortError') return;
                avisoCompartir('No se pudo abrir el menú para compartir.');
            });
        }

        function compartirHistoria(data) {
            cerrarMenu();
            if (!data.storyUrl) {
                avisoCompartir('No hay imagen de historia disponible.');
                return;
            }
            copiarTexto(data.url).catch(function () { });
            var listo = function () {
                avisoCompartir('Imagen lista. Enlace copiado para el sticker de Instagram.');
            };
            fetch(data.storyUrl)
                .then(function (r) { if (!r.ok) throw new Error('imagen'); return r.blob(); })
                .then(function (blob) {
                    var archivo = new File([blob], 'historia-instagram.jpg', { type: blob.type || 'image/jpeg' });
                    if (navigator.canShare && navigator.canShare({ files: [archivo] }) && navigator.share) {
                        return navigator.share({ files: [archivo], title: data.titulo, text: data.texto }).then(listo).catch(function (err) {
                            if (err && err.name === 'AbortError') return;
                            descargarArchivo(data.storyUrl, 'historia-instagram.jpg');
                            listo();
                        });
                    }
                    descargarArchivo(data.storyUrl, 'historia-instagram.jpg');
                    listo();
                })
                .catch(function () {
                    try { descargarArchivo(data.storyUrl, 'historia-instagram.jpg'); } catch (e) { }
                    copiarTexto(data.url).catch(function () { });
                    avisoCompartir('Imagen descargada. Enlace copiado para el sticker de Instagram.');
                });
        }

        function crearMenu(boton, data) {
            cerrarMenu();
            var menu = document.createElement('div');
            menu.className = 'share-menu';
            menu.setAttribute('role', 'menu');

            var historia = document.createElement('button');
            historia.type = 'button';
            historia.className = 'share-menu-item share-menu-item--destacado';
            historia.setAttribute('role', 'menuitem');
            historia.innerHTML = iconos.instagram + '<span>Historia de Instagram</span>';
            historia.addEventListener('click', function () { compartirHistoria(data); });
            menu.appendChild(historia);

            if (navigator.share) {
                var mas = document.createElement('button');
                mas.type = 'button';
                mas.className = 'share-menu-item';
                mas.setAttribute('role', 'menuitem');
                mas.innerHTML = iconos.mas + '<span>Más apps para compartir</span>';
                mas.addEventListener('click', function () { compartirNativo(data); });
                menu.appendChild(mas);
            }

            var sep1 = document.createElement('div');
            sep1.className = 'share-menu-sep';
            menu.appendChild(sep1);

            var textoCompartir = data.texto ? data.texto + ' ' + data.url : data.url;
            var opciones = [
                { etiqueta: 'WhatsApp', icono: iconos.whatsapp, href: 'https://wa.me/?text=' + encodeURIComponent(textoCompartir) },
                { etiqueta: 'Telegram', icono: iconos.telegram, href: 'https://t.me/share/url?url=' + encodeURIComponent(data.url) + '&text=' + encodeURIComponent(data.titulo) },
                { etiqueta: 'X', icono: iconos.x, href: 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(data.titulo) + '&url=' + encodeURIComponent(data.url) },
                { etiqueta: 'Facebook', icono: iconos.facebook, href: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(data.url) },
                { etiqueta: 'Correo electrónico', icono: iconos.email, href: 'mailto:?subject=' + encodeURIComponent(data.titulo) + '&body=' + encodeURIComponent(textoCompartir) }
            ];
            opciones.forEach(function (op) {
                var a = document.createElement('a');
                a.className = 'share-menu-item';
                a.setAttribute('role', 'menuitem');
                a.href = op.href;
                if (op.etiqueta !== 'Correo electrónico') {
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                }
                a.innerHTML = op.icono + '<span>' + op.etiqueta + '</span>';
                menu.appendChild(a);
            });
            var sep = document.createElement('div');
            sep.className = 'share-menu-sep';
            menu.appendChild(sep);
            var copiar = document.createElement('button');
            copiar.type = 'button';
            copiar.className = 'share-menu-item';
            copiar.setAttribute('role', 'menuitem');
            copiar.innerHTML = iconos.copy + '<span>Copiar enlace</span>';
            copiar.addEventListener('click', function () {
                copiarTexto(data.url).then(function () {
                    copiar.querySelector('span').textContent = 'Enlace copiado';
                    copiar.classList.add('copiado');
                    avisoCompartir('Enlace copiado al portapapeles.');
                    setTimeout(cerrarMenu, 900);
                }).catch(function () {
                    copiar.querySelector('span').textContent = 'No se pudo copiar';
                });
            });
            menu.appendChild(copiar);
            menu.hidden = true;
            document.body.appendChild(menu);

            var rect = boton.getBoundingClientRect();
            menu.hidden = false;
            var menuRect = menu.getBoundingClientRect();
            var ancho = menu.offsetWidth || menuRect.width;
            var alto = menu.offsetHeight || menuRect.height;
            var margen = 12;
            var anchoVista = window.innerWidth || document.documentElement.clientWidth;
            var altoVista = window.innerHeight || document.documentElement.clientHeight;
            var left = Math.min(Math.max(margen, rect.left), Math.max(margen, anchoVista - ancho - margen));
            var top = rect.bottom + 8;
            var abreArriba = false;
            if (top + alto > altoVista - margen) {
                var arriba = rect.top - alto - 8;
                if (arriba >= margen) {
                    top = arriba;
                    abreArriba = true;
                } else {
                    top = Math.max(margen, altoVista - alto - margen);
                    abreArriba = top < rect.top;
                }
            }
            menu.style.left = Math.round(left) + 'px';
            menu.style.top = Math.round(top) + 'px';
            var origenX = (left + ancho / 2 < rect.left + rect.width / 2) ? 'left' : 'right';
            menu.style.transformOrigin = (abreArriba ? 'bottom ' : 'top ') + origenX;
            menuAbierto = menu;
            botonActivo = boton;
            window.requestAnimationFrame(function () { menu.classList.add('abierto'); });
            var primero = menu.querySelector('.share-menu-item');
            if (primero) primero.focus();
        }

        botones.forEach(function (boton) {
            boton.addEventListener('click', function (e) {
                e.stopPropagation();
                crearMenu(boton, datosCompartir(boton));
            });
        });
        document.addEventListener('click', function (e) {
            if (menuAbierto && !menuAbierto.contains(e.target)) cerrarMenu();
        });
        window.addEventListener('resize', function () {
            if (menuAbierto) cerrarMenu();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && menuAbierto) {
                var boton = botonActivo;
                cerrarMenu();
                if (boton) boton.focus();
            }
        });
        window.addEventListener('resize', cerrarMenu);
    })();

    /* ---------------- FAQ: buscar, expandir y cerrar ---------------- */
    (function initFaq() {
        var faqLista = document.querySelector('.faq-lista');
        if (!faqLista) return;
        var faqItems = Array.prototype.slice.call(faqLista.querySelectorAll('.faq-item'));
        var faqBuscar = document.querySelector('[data-faq-buscar]');
        var faqAbrir = document.querySelector('[data-faq-abrir]');
        var faqCerrar = document.querySelector('[data-faq-cerrar]');
        var faqContador = document.querySelector('[data-faq-contador]');
        var faqVacio = document.querySelector('[data-faq-vacio]');
        function faqNormalizar(t) {
            return (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
        }
        function faqFiltrar() {
            var q = faqNormalizar(faqBuscar ? faqBuscar.value : '');
            var visibles = 0;
            faqItems.forEach(function (item) {
                var coincide = !q || faqNormalizar(item.textContent).indexOf(q) !== -1;
                item.hidden = !coincide;
                if (coincide) visibles++;
            });
            if (faqContador) faqContador.textContent = visibles + (visibles === 1 ? ' pregunta' : ' preguntas');
            if (faqVacio) faqVacio.hidden = visibles !== 0;
        }
        if (faqBuscar) faqBuscar.addEventListener('input', faqFiltrar);
        if (faqAbrir) faqAbrir.addEventListener('click', function () {
            faqItems.forEach(function (item) { if (!item.hidden) item.open = true; });
        });
        if (faqCerrar) faqCerrar.addEventListener('click', function () {
            faqItems.forEach(function (item) { item.open = false; });
        });
        faqFiltrar();
    })();

    /* ---------------- Eventos personalizados para GA4 ---------------- */
    function enviarEvento(nombre, params) {
        if (typeof window.gtag === 'function') {
            window.gtag('event', nombre, params || {});
        }
        enviarEventoWorker(nombre, params);
    }

    document.addEventListener('click', function (e) {
        var enlace = e.target && e.target.closest ? e.target.closest('a') : null;
        if (!enlace) return;
        var href = enlace.getAttribute('href') || '';
        if (href.indexOf('wa.me') !== -1) {
            enviarEvento('whatsapp_click', {
                pagina: window.location.pathname,
                texto: (enlace.getAttribute('aria-label') || enlace.textContent || '').trim().slice(0, 80)
            });
        } else if (href.indexOf('mailto:') === 0) {
            enviarEvento('email_click', { pagina: window.location.pathname });
        } else if (href.indexOf('tel:') === 0) {
            enviarEvento('telefono_click', { pagina: window.location.pathname });
        } else if ((enlace.classList.contains('btn') || enlace.classList.contains('pie-cta') || enlace.classList.contains('nav-cta')) && /contacto\.html|servicios\.html/.test(href)) {
            enviarEvento('encargo_click', {
                pagina: window.location.pathname,
                texto: (enlace.getAttribute('aria-label') || enlace.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80)
            });
        }
    });

    (function eventosDePagina() {
        enviarEventoWorker('page_view', {});
        var ruta = window.location.pathname;
        var h1 = document.querySelector('h1');
        var titulo = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
        if (/\/obras\/[a-z0-9-]+(?:\.html)?$/.test(ruta)) {
            enviarEvento('obra_abierta', { obra: titulo, ficha: '1' });
        } else if (/\/diario\/[a-z0-9-]+(?:\.html)?$/.test(ruta)) {
            enviarEvento('diario_abierto', { entrada: titulo });
        }
    })();

    document.addEventListener('toggle', function (e) {
        var el = e.target;
        if (!el || !el.matches || !el.matches('details.faq-item')) return;
        if (!el.open) return;
        var resumen = el.querySelector('summary');
        enviarEvento('faq_abierta', {
            pagina: window.location.pathname,
            pregunta: resumen ? resumen.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : ''
        });
    }, true);

    /* ---------------- Contadores de vistas: detalle, visor y tarjetas ---------------- */
    var CACHE_CONTADORES = {};
    function claveVistaLocal(tipo, clave) {
        return 'vista-' + tipo + '-' + clave;
    }
    function vistaYaContada(tipo, clave) {
        try { return localStorage.getItem(claveVistaLocal(tipo, clave)) === '1'; } catch (e) { return false; }
    }
    function marcarVistaContada(tipo, clave) {
        try { localStorage.setItem(claveVistaLocal(tipo, clave), '1'); } catch (e) { }
    }
    function cachearContador(tipo, clave, n) {
        if (!CACHE_CONTADORES[tipo]) CACHE_CONTADORES[tipo] = {};
        CACHE_CONTADORES[tipo][clave] = Number(n) || 0;
    }
    function obtenerContador(tipo, clave, cb) {
        if (!clave) { if (cb) cb(null); return; }
        if (CACHE_CONTADORES[tipo] && CACHE_CONTADORES[tipo][clave] !== undefined) {
            if (cb) cb(Number(CACHE_CONTADORES[tipo][clave]));
            return;
        }
        fetch(WORKER_PANEL + '/api/public/contadores?tipo=' + encodeURIComponent(tipo) + '&clave=' + encodeURIComponent(clave))
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (j) {
                if (j && j.ok) { cachearContador(tipo, clave, j.vistas); if (cb) cb(Number(j.vistas)); }
                else if (cb) cb(null);
            })
            .catch(function () { if (cb) cb(null); });
    }
    function registrarVista(tipo, clave, cb) {
        if (!clave) { if (cb) cb(null); return; }
        if (NO_AVISAR || vistaYaContada(tipo, clave)) { obtenerContador(tipo, clave, cb); return; }
        fetch(WORKER_PANEL + '/api/public/vista', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tipo: tipo, clave: clave }),
            keepalive: true
        }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
            if (j && j.ok && Number(j.vistas) > 0) {
                marcarVistaContada(tipo, clave);
                cachearContador(tipo, clave, j.vistas);
                if (cb) cb(Number(j.vistas));
            } else {
                obtenerContador(tipo, clave, cb);
            }
        }).catch(function () { obtenerContador(tipo, clave, cb); });
    }
    function cargarContadores(tipo, cb) {
        fetch(WORKER_PANEL + '/api/public/contadores?tipo=' + encodeURIComponent(tipo))
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (j) {
                const mapa = j && j.ok && j.claves ? j.claves : {};
                CACHE_CONTADORES[tipo] = mapa;
                if (cb) cb(mapa);
            })
            .catch(function () { if (cb) cb({}); });
    }
    function etiquetaContador(tipo, n) {
        n = Number(n) || 0;
        if (n <= 0) return '';
        if (tipo === 'obra') return n === 1 ? '1 persona' : n + ' personas';
        return n === 1 ? '1 lectura' : n + ' lecturas';
    }
    function pintarContadoresEnTarjetas(selector, tipo, patron) {
        if (!CACHE_CONTADORES[tipo]) return;
        var tarjetas = document.querySelectorAll(selector);
        Array.prototype.forEach.call(tarjetas, function (tarjeta) {
            var href = tarjeta.getAttribute('href') || '';
            var m = href.match(patron);
            if (!m) return;
            var clave = m[1];
            var n = Number(CACHE_CONTADORES[tipo][clave] || 0);
            var etiqueta = tarjeta.querySelector('[data-contador-card]');
            if (n <= 0) {
                if (etiqueta) etiqueta.parentNode.removeChild(etiqueta);
                return;
            }
            if (!etiqueta) {
                etiqueta = document.createElement('span');
                etiqueta.className = 'contador-card contador-card--' + tipo;
                etiqueta.setAttribute('data-contador-card', '');
                tarjeta.appendChild(etiqueta);
            }
            etiqueta.textContent = etiquetaContador(tipo, n);
        });
    }
    function pintarContadoresObras() {
        pintarContadoresEnTarjetas('.obra-card', 'obra', /obras\/([a-z0-9-]+)(?:\.html)?$/);
    }
    function pintarContadoresDiario() {
        pintarContadoresEnTarjetas('.diario-card, .diario-home-card, .diario-destacado-portada, .diario-home-destacado-enlace, .diario-home-item', 'diario', /diario\/([a-z0-9-]+)(?:\.html)?$/);
    }

    (function contadorDetalle() {
        var ruta = window.location.pathname;
        var m = ruta.match(/\/obras\/([a-z0-9-]+)(?:\.html)?$/);
        var tipo = m ? 'obra' : null;
        var clave = m ? m[1] : null;
        if (!m) {
            m = ruta.match(/\/diario\/([a-z0-9-]+)(?:\.html)?$/);
            if (m) { tipo = 'diario'; clave = m[1]; }
        }
        if (!tipo || !clave) return;
        var destino = tipo === 'obra' ? document.querySelector('.obra-detalle-meta') : document.querySelector('.diario-post-meta');
        if (destino) {
            var p = document.createElement(tipo === 'diario' ? 'span' : 'p');
            p.className = 'vistas';
            p.setAttribute('data-contador-vistas', '');
            p.setAttribute('aria-live', 'polite');
            p.hidden = true;
            var grupoDiario = tipo === 'diario' ? destino.querySelector('.diario-meta-desliza-grupo') : null;
            if (grupoDiario) {
                grupoDiario.insertBefore(p, grupoDiario.firstChild);
            } else if (destino.parentNode) {
                destino.parentNode.insertBefore(p, destino.nextSibling);
            } else {
                return;
            }
            var ojo = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
            var pintarDetalle = function (n) {
                n = Number(n) || 0;
                if (n <= 0 && !NO_AVISAR) return;
                var texto = tipo === 'obra'
                    ? (n === 1 ? '1 persona ha visto esta obra' : n + ' personas han visto esta obra')
                    : (n === 1 ? '1 persona ha leído este proceso' : n + ' personas han leído este proceso');
                p.innerHTML = ojo + '<span class="vistas-numero">' + n + '</span>';
                p.setAttribute('aria-label', texto);
                p.setAttribute('title', texto);
                p.hidden = false;
            };
            registrarVista(tipo, clave, pintarDetalle);
        }
    })();

    (function contadoresTarjetas() {
        if (document.querySelector('.obra-card')) {
            cargarContadores('obra', function () { pintarContadoresObras(); });
        }
        if (document.querySelector('.diario-card, .diario-home-card, .diario-destacado-portada, .diario-home-destacado-enlace, .diario-home-item')) {
            cargarContadores('diario', function () { pintarContadoresDiario(); });
        }
    })();

    /* ---------------- Carrusel de la portada ----------------
       Sustituye las tres piezas de respaldo por quince obras al azar.
       Va antes del lightbox para que las fichas nuevas queden enlazadas. */
    var pista = document.querySelector('[data-carrusel]');

    if (pista && window.OBRAS && window.OBRAS.length) {
        var CUANTAS = Math.min(15, window.OBRAS.length);

        var tarjetaCarrusel = function (o) {
            var enlace = document.createElement('a');
            enlace.className = 'obra-card';
            enlace.href = o.slug ? 'obras/' + o.slug + '.html' : 'imagenes/' + o.g;
            enlace.setAttribute('data-imagen', 'imagenes/' + o.g);
            if (o.slug) enlace.setAttribute('data-pagina', 'obras/' + o.slug + '.html');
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
                aviso.textContent = o.v.length + ' imágenes';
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

    }

    /* ---------------- Diario de Taller: orden aleatorio en cada carga ---------------- */
    var pistaDiarioInicio = document.querySelector('[data-diario-carrusel]');
    if (pistaDiarioInicio) {
        var tarjetasDiarioInicio = Array.prototype.slice.call(pistaDiarioInicio.querySelectorAll('.diario-home-card'));
        for (var i = tarjetasDiarioInicio.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var cambio = tarjetasDiarioInicio[i];
            tarjetasDiarioInicio[i] = tarjetasDiarioInicio[j];
            tarjetasDiarioInicio[j] = cambio;
        }
        tarjetasDiarioInicio.forEach(function (t) { pistaDiarioInicio.appendChild(t); });
    }

    /* ---------------- Galería de Obra: orden aleatorio en cada carga ---------------- */
    var rejillaObrasAleatoria = document.querySelector('#obras');
    if (rejillaObrasAleatoria) {
        var tarjetasObrasGaleria = Array.prototype.slice.call(rejillaObrasAleatoria.children).filter(function (el) {
            return el.classList && el.classList.contains('obra-card');
        });
        for (var oi = tarjetasObrasGaleria.length - 1; oi > 0; oi--) {
            var oj = Math.floor(Math.random() * (oi + 1));
            var cambioObra = tarjetasObrasGaleria[oi];
            tarjetasObrasGaleria[oi] = tarjetasObrasGaleria[oj];
            tarjetasObrasGaleria[oj] = cambioObra;
        }
        tarjetasObrasGaleria.forEach(function (tarjeta) { rejillaObrasAleatoria.appendChild(tarjeta); });
    }

    /* ---------------- Carruseles con avance automático y arrastre ---------------- */
    var pistasAuto = Array.prototype.slice.call(document.querySelectorAll('[data-carrusel], [data-diario-carrusel]'));
    pistasAuto.forEach(function (pistaAuto) {
        var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        var velocidad = 50;
        var direccion = 1;
        var arrastrando = false;
        var pointerId = null;
        var inicioX = 0;
        var inicioScroll = 0;
        var movimientoPuntero = false;
        var suprimirClick = false;
        var pausaHasta = 0;
        var pausaTeclado = false;
        var ultimoTiempo = performance.now();
        var posicionAuto = null;

        Array.prototype.forEach.call(pistaAuto.querySelectorAll('img'), function (img) {
            img.setAttribute('draggable', 'false');
        });

        var maxScroll = function () {
            return Math.max(0, pistaAuto.scrollWidth - pistaAuto.clientWidth);
        };
        var pausarUnPoco = function (ms) {
            pausaHasta = performance.now() + ms;
        };

        pistaAuto.addEventListener('pointerdown', function (e) {
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            pointerId = e.pointerId;
            arrastrando = true;
            movimientoPuntero = false;
            suprimirClick = false;
            inicioX = e.clientX;
            inicioScroll = pistaAuto.scrollLeft;
            posicionAuto = null;
            pausaTeclado = false;
            pistaAuto.classList.add('is-dragging');
        });

        window.addEventListener('pointermove', function (e) {
            if (!arrastrando || e.pointerId !== pointerId) return;
            var dx = e.clientX - inicioX;
            if (Math.abs(dx) > 5) {
                movimientoPuntero = true;
                if (e.cancelable) e.preventDefault();
                pistaAuto.scrollLeft = inicioScroll - dx;
            }
        }, { passive: false });

        var terminarArrastre = function (e) {
            if (!arrastrando || (e.pointerId !== undefined && e.pointerId !== pointerId)) return;
            arrastrando = false;
            pointerId = null;
            pistaAuto.classList.remove('is-dragging');
            if (movimientoPuntero) {
                suprimirClick = true;
                setTimeout(function () { suprimirClick = false; }, 350);
                pausarUnPoco(900);
            } else {
                pausarUnPoco(350);
            }
        };
        window.addEventListener('pointerup', terminarArrastre);
        window.addEventListener('pointercancel', terminarArrastre);

        pistaAuto.addEventListener('click', function (e) {
            if (!suprimirClick) return;
            e.preventDefault();
            e.stopPropagation();
            suprimirClick = false;
        }, true);

        pistaAuto.addEventListener('touchstart', function () {
            arrastrando = true;
            pausaTeclado = false;
            posicionAuto = null;
            pausarUnPoco(60000);
        }, { passive: true });
        var soltarTactil = function () {
            if (!arrastrando) return;
            arrastrando = false;
            pausarUnPoco(900);
        };
        pistaAuto.addEventListener('touchend', soltarTactil, { passive: true });
        pistaAuto.addEventListener('touchcancel', soltarTactil, { passive: true });

        pistaAuto.addEventListener('wheel', function () {
            posicionAuto = null;
            pausarUnPoco(1200);
        }, { passive: true });

        pistaAuto.addEventListener('focusin', function (e) {
            if (e.target && e.target.matches && e.target.matches(':focus-visible')) {
                pausaTeclado = true;
            }
        });
        pistaAuto.addEventListener('focusout', function (e) {
            if (!pistaAuto.contains(e.relatedTarget)) pausaTeclado = false;
        });

        var animar = function (ahora) {
            var dt = Math.min(0.05, (ahora - ultimoTiempo) / 1000);
            ultimoTiempo = ahora;
            var max = maxScroll();
            if (max > 2 && !arrastrando && !pausaTeclado && !document.hidden && ahora >= pausaHasta && !reduceMotion.matches) {
                if (posicionAuto === null || Math.abs(pistaAuto.scrollLeft - posicionAuto) > 4) {
                    posicionAuto = pistaAuto.scrollLeft;
                }
                if (posicionAuto <= 0.5) direccion = 1;
                else if (posicionAuto >= max - 0.5) direccion = -1;
                posicionAuto += direccion * velocidad * dt;
                if (posicionAuto > max) posicionAuto = max;
                if (posicionAuto < 0) posicionAuto = 0;
                pistaAuto.scrollLeft = posicionAuto;
            }
            window.requestAnimationFrame(animar);
        };
        window.requestAnimationFrame(animar);
    });

    /* ---------------- Página del Diario: entradas aleatorias y destacada rotativa ---------------- */
    var rejillaDiario = document.querySelector('.diario-grid');
    if (rejillaDiario) {
        var tarjetasDiario = Array.prototype.slice.call(rejillaDiario.querySelectorAll('.diario-card'));
        var destacadaDiario = document.querySelector('.diario-card--destacado');
        if (destacadaDiario) tarjetasDiario.unshift(destacadaDiario);
        if (tarjetasDiario.length > 1) {
            for (var d = tarjetasDiario.length - 1; d > 0; d--) {
                var r = Math.floor(Math.random() * (d + 1));
                var aux = tarjetasDiario[d];
                tarjetasDiario[d] = tarjetasDiario[r];
                tarjetasDiario[r] = aux;
            }
            tarjetasDiario.forEach(function (tarjeta, idx) {
                tarjeta.classList.toggle('diario-card--destacado', idx === 0);
                var imagen = tarjeta.querySelector('img');
                if (imagen) {
                    if (idx === 0) {
                        imagen.setAttribute('loading', 'eager');
                        imagen.setAttribute('fetchpriority', 'high');
                    } else {
                        imagen.setAttribute('loading', 'lazy');
                        imagen.removeAttribute('fetchpriority');
                    }
                }
            });
            if (destacadaDiario) {
                var hueco = document.createComment('diario-destacado');
                destacadaDiario.parentNode.insertBefore(hueco, destacadaDiario);
                destacadaDiario.remove();
                rejillaDiario.innerHTML = '';
                hueco.parentNode.insertBefore(tarjetasDiario[0], hueco);
                hueco.remove();
                for (var k = 1; k < tarjetasDiario.length; k++) rejillaDiario.appendChild(tarjetasDiario[k]);
            } else {
                rejillaDiario.innerHTML = '';
                tarjetasDiario.forEach(function (tarjeta) { rejillaDiario.appendChild(tarjeta); });
            }
        }
    }

    /* ---------------- Visor de vistas en la ficha de obra ---------------- */
    var visorObra = document.querySelector('[data-obra-vistas]');
    if (visorObra) {
        var imagenObra = document.querySelector('[data-obra-principal]');
        var botonesVista = Array.prototype.slice.call(visorObra.querySelectorAll('.obra-vista'));
        var contadorVista = visorObra.querySelector('[data-obra-vistas-contador]');
        if (contadorVista) contadorVista.setAttribute('aria-live', 'polite');
        botonesVista.forEach(function (boton, indice) {
            boton.addEventListener('click', function () {
                if (!imagenObra) return;
                var src = boton.getAttribute('data-vista-src');
                if (!src) return;
                imagenObra.removeAttribute('srcset');
                imagenObra.removeAttribute('sizes');
                imagenObra.setAttribute('width', boton.getAttribute('data-vista-w') || imagenObra.getAttribute('width'));
                imagenObra.setAttribute('height', boton.getAttribute('data-vista-h') || imagenObra.getAttribute('height'));
                imagenObra.alt = boton.getAttribute('data-vista-alt') || imagenObra.alt;
                imagenObra.src = src;
                botonesVista.forEach(function (otro, i) {
                    var activo = i === indice;
                    otro.classList.toggle('is-active', activo);
                    otro.setAttribute('aria-pressed', activo ? 'true' : 'false');
                });
                if (contadorVista) contadorVista.textContent = (indice + 1) + ' / ' + botonesVista.length;
            });
        });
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
        var fondoMenu = Array.prototype.slice.call(document.querySelectorAll('main, .site-footer, .flotantes'));
        var fondoMenuInerte = function (activo) {
            fondoMenu.forEach(function (el) {
                if (el.contains(menu)) return;
                if (activo) {
                    el.inert = true;
                    el.setAttribute('aria-hidden', 'true');
                } else {
                    el.inert = false;
                    el.removeAttribute('aria-hidden');
                }
            });
        };
        var cerrarMenu = function () {
            menu.classList.remove('abierto');
            botonMenu.setAttribute('aria-expanded', 'false');
            botonMenu.setAttribute('aria-label', 'Abrir menú');
            document.body.classList.remove('menu-abierto');
            fondoMenuInerte(false);
        };
        var abrirMenu = function () {
            menu.classList.add('abierto');
            botonMenu.setAttribute('aria-expanded', 'true');
            botonMenu.setAttribute('aria-label', 'Cerrar menú');
            document.body.classList.add('menu-abierto');
            fondoMenuInerte(true);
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
            if (!menu.classList.contains('abierto')) return;
            if (e.key === 'Escape') {
                cerrarMenu();
                botonMenu.focus();
                e.preventDefault();
                return;
            }
            if (e.key === 'Tab') {
                var focos = Array.prototype.slice.call(
                    document.querySelectorAll('.site-header a[href], .site-header button:not([disabled])')
                ).filter(function (el) { return el.getClientRects().length > 0; });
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
            var sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!sinMovimiento) {
                raiz.classList.add('tema-cambiando');
                window.setTimeout(function () { raiz.classList.remove('tema-cambiando'); }, 380);
            }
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
        var activas = tarjetas;

        var fondoLightbox = Array.prototype.slice.call(document.querySelectorAll('main, .site-header, .site-footer, .flotantes'));
        var fondoLightboxInerte = function (activo) {
            fondoLightbox.forEach(function (el) {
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

        // Detección de AVIF; si no esta soportado se usa el WebP de respaldo.
        var avifOk = false;
        (function () {
            var prueba = new Image();
            prueba.onload = function () { avifOk = true; };
            prueba.onerror = function () { avifOk = false; };
            prueba.src = 'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAACEAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgUBsAAAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwwMDAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAApbWRhdBIACghYADa0BDQbhDITGUeHhiGJpppmgAAAkD+bDGCKZg==';
        })();

        var visibles = function () {
            return tarjetas.filter(function (el) { return !el.classList.contains('oculto'); });
        };

        var img = document.getElementById('lightboxImg');
        var pie = document.getElementById('lightboxPie');
        var contador = document.getElementById('lightboxContador');
        var cargando = document.getElementById('lightboxCargando');
        var contenedorVistas = document.getElementById('lightboxVistas');
        var btnCerrar = document.getElementById('lightboxCerrar');
        var btnPrev = document.getElementById('lightboxPrev');
        var btnNext = document.getElementById('lightboxNext');
        var stage = lightbox.querySelector('.lb-stage');
        var media = lightbox.querySelector('.lb-media');

        var indice = 0;
        var vistaActual = 0;
        var obraActual = null;
        var focoPrevio = null;
        var pedido = 0;
        var historialActivo = false;
        var zoomNivel = 1;
        var panX = 0;
        var panY = 0;
        var arrastrandoMouse = false;
        var ultimoMouseX = 0;
        var ultimoMouseY = 0;
        var pinchActivo = false;
        var pinchInicial = 0;
        var pinchZoom = 1;
        var panTouch = false;
        var panTX = 0;
        var panTY = 0;
        var ultimoTap = 0;
        var ultimoTapX = 0;
        var ultimoTapY = 0;

        var topbar = lightbox.querySelector('.lb-topbar');
        var zoomCtl = document.createElement('div');
        zoomCtl.className = 'lb-zoom';
        var btnMenos = document.createElement('button');
        btnMenos.type = 'button';
        btnMenos.className = 'lb-zoom-btn';
        btnMenos.textContent = '−';
        btnMenos.setAttribute('aria-label', 'Reducir zoom');
        var btnNivel = document.createElement('button');
        btnNivel.type = 'button';
        btnNivel.className = 'lb-zoom-btn lb-zoom-nivel';
        btnNivel.textContent = '100%';
        btnNivel.setAttribute('aria-label', 'Restablecer zoom');
        var btnMas = document.createElement('button');
        btnMas.type = 'button';
        btnMas.className = 'lb-zoom-btn';
        btnMas.textContent = '+';
        btnMas.setAttribute('aria-label', 'Ampliar zoom');
        var btnFull = document.createElement('button');
        btnFull.type = 'button';
        btnFull.className = 'lb-zoom-btn';
        btnFull.textContent = '⛶';
        btnFull.setAttribute('aria-label', 'Pantalla completa');
        zoomCtl.appendChild(btnMenos);
        zoomCtl.appendChild(btnNivel);
        zoomCtl.appendChild(btnMas);
        zoomCtl.appendChild(btnFull);
        if (topbar && btnCerrar) topbar.insertBefore(zoomCtl, btnCerrar);

        var aplicarZoom = function () {
            if (!img) return;
            if (zoomNivel === 1 && panX === 0 && panY === 0) {
                img.style.transform = '';
            } else {
                img.style.transform = 'translate(' + panX + 'px,' + panY + 'px) scale(' + zoomNivel + ')';
            }
            img.classList.toggle('con-zoom', zoomNivel > 1.01);
            if (btnNivel) {
                btnNivel.textContent = Math.round(zoomNivel * 100) + '%';
                btnNivel.disabled = zoomNivel <= 1.001;
            }
            if (btnMenos) btnMenos.disabled = zoomNivel <= 1.001;
            if (btnMas) btnMas.disabled = zoomNivel >= 3.49;
        };

        var limitarPan = function () {
            if (!img) return;
            var maxX = Math.max(0, (img.offsetWidth * (zoomNivel - 1)) / 2);
            var maxY = Math.max(0, (img.offsetHeight * (zoomNivel - 1)) / 2);
            panX = Math.max(-maxX, Math.min(maxX, panX));
            panY = Math.max(-maxY, Math.min(maxY, panY));
        };

        var resetZoom = function () {
            zoomNivel = 1;
            panX = 0;
            panY = 0;
            img.classList.remove('arrastrando');
            aplicarZoom();
        };

        var zoomEn = function (factor, clientX, clientY) {
            var nueva = Math.max(1, Math.min(3.5, zoomNivel * factor));
            if (Math.abs(nueva - zoomNivel) < 0.001) return;
            var real = nueva / zoomNivel;
            if (clientX != null && media) {
                var r = media.getBoundingClientRect();
                var cx = r.left + r.width / 2;
                var cy = r.top + r.height / 2;
                panX = (panX + (cx - clientX)) * real + (clientX - cx);
                panY = (panY + (cy - clientY)) * real + (clientY - cy);
            }
            zoomNivel = nueva;
            limitarPan();
            aplicarZoom();
        };

        if (btnMenos) btnMenos.addEventListener('click', function () { zoomEn(1 / 1.25); });
        if (btnMas) btnMas.addEventListener('click', function () { zoomEn(1.25); });
        if (btnNivel) btnNivel.addEventListener('click', resetZoom);
        if (btnFull) {
            btnFull.addEventListener('click', function () {
                try {
                    if (document.fullscreenElement) document.exitFullscreen();
                    else lightbox.requestFullscreen();
                } catch (e) { }
            });
            document.addEventListener('fullscreenchange', function () {
                var activa = !!document.fullscreenElement;
                btnFull.textContent = activa ? '⤢' : '⛶';
                btnFull.setAttribute('aria-label', activa ? 'Salir de pantalla completa' : 'Pantalla completa');
            });
        }

        if (img) {
            img.addEventListener('dblclick', function (e) {
                e.preventDefault();
                if (zoomNivel > 1.05) resetZoom();
                else zoomEn(2, e.clientX, e.clientY);
            });
            img.addEventListener('pointerdown', function (e) {
                if (e.pointerType !== 'mouse' || zoomNivel <= 1.01) return;
                if (e.button !== 0) return;
                arrastrandoMouse = true;
                ultimoMouseX = e.clientX;
                ultimoMouseY = e.clientY;
                img.classList.add('arrastrando');
                if (img.setPointerCapture) { try { img.setPointerCapture(e.pointerId); } catch (err) { } }
                e.preventDefault();
            });
            img.addEventListener('pointermove', function (e) {
                if (!arrastrandoMouse) return;
                panX += e.clientX - ultimoMouseX;
                panY += e.clientY - ultimoMouseY;
                ultimoMouseX = e.clientX;
                ultimoMouseY = e.clientY;
                limitarPan();
                aplicarZoom();
            });
            var soltarMouse = function () {
                if (!arrastrandoMouse) return;
                arrastrandoMouse = false;
                img.classList.remove('arrastrando');
                aplicarZoom();
            };
            img.addEventListener('pointerup', soltarMouse);
            img.addEventListener('pointercancel', soltarMouse);
        }

        if (stage) {
            stage.addEventListener('wheel', function (e) {
                if (!lightbox.classList.contains('active')) return;
                if (media && !media.contains(e.target)) return;
                e.preventDefault();
                zoomEn(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
            }, { passive: false });
        }

        // Una obra puede tener varias vistas (la misma pieza en dos imagenes)
        var datosDe = function (el) {
            var imagen = el.querySelector('img');
            var vistas = el.getAttribute('data-vistas');
            var minis = el.getAttribute('data-vistas-mini');
            return {
                grandes: vistas ? vistas.split('|') : [el.getAttribute('data-imagen') || el.getAttribute('href')],
                minis: minis ? minis.split('|') : [],
                mini: imagen ? (imagen.getAttribute('src') || '') : '',
                titulo: el.getAttribute('data-titulo') || '',
                tecnica: el.getAttribute('data-tecnica') || '',
                medidas: el.getAttribute('data-medidas') || '',
                pagina: el.getAttribute('data-pagina') || '',
                slug: (function () {
                    var ruta = el.getAttribute('data-pagina') || el.getAttribute('href') || '';
                    var m = ruta.match(/obras\/([a-z0-9-]+)(?:\.html)?$/);
                    return m ? m[1] : '';
                })(),
                alt: imagen ? imagen.getAttribute('alt') : '',
                ancho: imagen ? (imagen.getAttribute('width') || '') : '',
                alto: imagen ? (imagen.getAttribute('height') || '') : ''
            };
        };

        // Acepta tanto "imagenes/x.webp" como "x.webp"
        var rutaGrande = function (nombre) {
            return nombre.indexOf('imagenes/') === 0 ? nombre : 'imagenes/' + nombre;
        };

        var pintarMiniaturas = function (d) {
            if (!contenedorVistas) return;
            contenedorVistas.innerHTML = '';
            if (d.grandes.length < 2) {
                contenedorVistas.hidden = true;
                return;
            }
            d.grandes.forEach(function (grande, j) {
                var boton = document.createElement('button');
                boton.type = 'button';
                boton.className = 'lb-vista' + (j === vistaActual ? ' is-activa' : '');
                boton.setAttribute('aria-label', 'Vista ' + (j + 1) + ' de ' + d.grandes.length);
                boton.setAttribute('aria-pressed', j === vistaActual ? 'true' : 'false');

                var mini = document.createElement('img');
                mini.src = 'imagenes/' + (d.minis[j] || grande.replace(/^imagenes\//, ''));
                mini.alt = '';
                mini.loading = 'lazy';
                boton.appendChild(mini);

                boton.addEventListener('click', function () {
                    vistaActual = j;
                    pintarVista();
                });
                contenedorVistas.appendChild(boton);
            });
            contenedorVistas.hidden = false;
        };

        // Precarga las obras vecinas para que el cambio sea instantaneo
        // En móvil, una obra con una sola vista usa su versión de 800 px
        // en lugar de descargar la de 1080/1400 para el lightbox.
        var aAvif = function (ruta) {
            if (!avifOk || !/\.webp$/i.test(ruta)) return ruta;
            return ruta.replace(/\.webp$/i, '.avif');
        };

        var urlDe = function (d, vista) {
            if (window.matchMedia('(max-width: 700px)').matches && d.grandes.length === 1 && d.mini) {
                return rutaGrande(d.mini);
            }
            return rutaGrande(aAvif(d.grandes[vista]));
        };

        var precargarVecinas = function () {
            if (!activas.length || activas.length < 2) return;
            [indice - 1, indice + 1].forEach(function (pos) {
                var el = activas[(pos + activas.length) % activas.length];
                if (!el) return;
                var d = datosDe(el);
                var pre = new Image();
                pre.src = urlDe(d, 0);
            });
        };

        var pintarVista = function () {
            var d = obraActual;
            if (!d) return;

            var url = urlDe(d, vistaActual);
            resetZoom();
            pedido++;
            img.setAttribute('data-pedido', String(pedido));
            img.classList.remove('is-visible');
            if (cargando) cargando.hidden = false;
            img.src = url;
            img.alt = d.alt;
            if (d.ancho && d.alto) {
                img.setAttribute('width', d.ancho);
                img.setAttribute('height', d.alto);
            }

            pie.innerHTML = '';

            var fuerte = document.createElement('strong');
            fuerte.textContent = d.titulo;

            var partes = [d.tecnica, d.medidas].filter(Boolean);
            if (d.grandes.length > 1) {
                partes.push('Vista ' + (vistaActual + 1) + ' de ' + d.grandes.length);
            }

            var detalle = document.createElement('span');
            detalle.className = 'lb-meta';
            detalle.textContent = partes.join(' · ');

            var cta = document.createElement('a');
            cta.className = 'lb-cta';
            cta.href = WA + '?text=' + encodeURIComponent(
                'Hola Edgar, me interesa la obra «' + d.titulo + '». ¿Está disponible?'
            );
            cta.target = '_blank';
            cta.rel = 'noopener noreferrer';
            cta.textContent = 'Consultar por WhatsApp';

            var acciones = document.createElement('span');
            acciones.className = 'lb-acciones';
            acciones.appendChild(cta);
            if (d.pagina) {
                var ficha = document.createElement('a');
                ficha.className = 'lb-ficha';
                ficha.href = d.pagina;
                ficha.innerHTML = 'Ver ficha de la obra<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>';
                acciones.appendChild(ficha);
            }

            pie.appendChild(fuerte);
            pie.appendChild(detalle);
            pie.appendChild(acciones);

            pintarMiniaturas(d);
            precargarVecinas();
        };

        if (img) {
            img.addEventListener('load', function () {
                if (img.getAttribute('data-pedido') !== String(pedido)) return;
                if (cargando) cargando.hidden = true;
                img.classList.add('is-visible');
            });
            img.addEventListener('error', function () {
                if (img.getAttribute('data-pedido') !== String(pedido)) return;
                var ruta = img.getAttribute('src') || '';
                if (/\.avif$/i.test(ruta)) {
                    img.src = ruta.replace(/\.avif$/i, '.webp');
                    return;
                }
                if (cargando) cargando.hidden = true;
                img.classList.add('is-visible');
            });
        }

        // Pinta una obra por su posicion en la lista activa
        var pintar = function (i) {
            if (!activas.length) return;
            indice = (i + activas.length) % activas.length;
            obraActual = datosDe(activas[indice]);
            vistaActual = 0;
            pintarVista();
            if (contador) {
                contador.textContent = (indice + 1) + ' / ' + activas.length;
            }
            if (obraActual && obraActual.slug) {
                registrarVista('obra', obraActual.slug, function (n) {
                    if (n && n > 0) pintarContadoresObras();
                });
            }
        };

        var abrir = function (el, disparador) {
            activas = visibles();
            var i = activas.indexOf(el);
            if (i < 0) {
                activas = tarjetas;
                i = tarjetas.indexOf(el);
            }
            focoPrevio = disparador || document.activeElement;
            lightbox.classList.toggle('solo-una', activas.length <= 1);
            pintar(i);
            if (obraActual) {
                enviarEvento('obra_abierta', {
                    obra: obraActual.titulo,
                    tecnica: obraActual.tecnica,
                    medidas: obraActual.medidas
                });
            }
            lightbox.classList.add('active');
            lightbox.setAttribute('aria-hidden', 'false');
            fondoLightboxInerte(true);

            var barra = window.innerWidth - document.documentElement.clientWidth;
            document.body.style.overflow = 'hidden';
            if (barra > 0) document.body.style.paddingRight = barra + 'px';

            try {
                history.pushState({ lightbox: true }, '');
                historialActivo = true;
            } catch (e) {
                historialActivo = false;
            }

            window.setTimeout(function () {
                if (btnCerrar) btnCerrar.focus();
            }, 0);
        };

        var cerrar = function (desdeHistorial) {
            if (!lightbox.classList.contains('active')) return;

            lightbox.classList.remove('active');
            lightbox.setAttribute('aria-hidden', 'true');
            fondoLightboxInerte(false);
            if (img) img.classList.remove('is-visible');
            resetZoom();
            if (cargando) cargando.hidden = true;

            document.body.style.overflow = '';
            document.body.style.paddingRight = '';

            if (contenedorVistas) {
                contenedorVistas.hidden = true;
                contenedorVistas.innerHTML = '';
            }

            if (focoPrevio && typeof focoPrevio.focus === 'function') {
                try { focoPrevio.focus({ preventScroll: true }); }
                catch (e) { focoPrevio.focus(); }
            }
            focoPrevio = null;

            if (historialActivo && !desdeHistorial) {
                historialActivo = false;
                try { history.back(); } catch (e) {}
            } else {
                historialActivo = false;
            }
        };

        tarjetas.forEach(function (el) {
            el.addEventListener('click', function (e) {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                abrir(el, el);
            });
        });

        if (btnCerrar) btnCerrar.addEventListener('click', function () { cerrar(false); });
        if (btnPrev) btnPrev.addEventListener('click', function () { pintar(indice - 1); });
        if (btnNext) btnNext.addEventListener('click', function () { pintar(indice + 1); });

        // Tocar fuera de la imagen cierra
        lightbox.addEventListener('click', function (e) {
            if (e.target === lightbox || e.target === stage || e.target === media) {
                cerrar(false);
            }
        });

        // El boton Atras del movil cierra el visor en vez de salir de la pagina
        window.addEventListener('popstate', function () {
            if (lightbox.classList.contains('active')) {
                cerrar(true);
            }
            historialActivo = false;
        });

        // Deslizar: horizontal cambia de obra, hacia abajo cierra; con zoom: pellizcar/arrastrar
        var tx = 0, ty = 0, t0 = 0, arrastrando = false;
        if (stage) {
            stage.addEventListener('touchstart', function (e) {
                if (e.touches.length === 2) {
                    pinchActivo = true;
                    arrastrando = false;
                    panTouch = false;
                    var a = e.touches[0];
                    var b = e.touches[1];
                    pinchInicial = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
                    pinchZoom = zoomNivel;
                    return;
                }
                pinchActivo = false;
                if (zoomNivel > 1.01) {
                    panTouch = true;
                    arrastrando = false;
                    var pt = e.touches[0];
                    panTX = pt.clientX;
                    panTY = pt.clientY;
                    img.classList.add('arrastrando');
                    return;
                }
                panTouch = false;
                if (e.touches.length !== 1) { arrastrando = false; return; }
                arrastrando = true;
                tx = e.touches[0].clientX;
                ty = e.touches[0].clientY;
                t0 = Date.now();
            }, { passive: true });

            stage.addEventListener('touchmove', function (e) {
                if (pinchActivo && e.touches.length === 2) {
                    e.preventDefault();
                    var a = e.touches[0];
                    var b = e.touches[1];
                    var dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
                    if (pinchInicial > 0) {
                        var nueva = Math.max(1, Math.min(3.5, pinchZoom * (dist / pinchInicial)));
                        zoomNivel = nueva;
                        limitarPan();
                        aplicarZoom();
                    }
                } else if (panTouch && e.touches.length === 1) {
                    e.preventDefault();
                    var pt = e.touches[0];
                    panX += pt.clientX - panTX;
                    panY += pt.clientY - panTY;
                    panTX = pt.clientX;
                    panTY = pt.clientY;
                    limitarPan();
                    aplicarZoom();
                }
            }, { passive: false });

            stage.addEventListener('touchend', function (e) {
                if (pinchActivo) {
                    if (e.touches.length < 2) pinchActivo = false;
                    return;
                }
                if (panTouch) {
                    panTouch = false;
                    img.classList.remove('arrastrando');
                    aplicarZoom();
                    return;
                }
                if (!arrastrando) return;
                arrastrando = false;
                if (!e.changedTouches || !e.changedTouches.length) return;

                var t = e.changedTouches[0];
                var dx = t.clientX - tx;
                var dy = t.clientY - ty;
                var dt = Date.now() - t0;

                if (dt > 900) return;

                if (dt < 300 && Math.abs(dx) < 12 && Math.abs(dy) < 12) {
                    var ahora = Date.now();
                    if (ahora - ultimoTap < 320 && Math.abs(t.clientX - ultimoTapX) < 30 && Math.abs(t.clientY - ultimoTapY) < 30) {
                        if (zoomNivel > 1.05) resetZoom();
                        else zoomEn(2, t.clientX, t.clientY);
                        ultimoTap = 0;
                        return;
                    }
                    ultimoTap = ahora;
                    ultimoTapX = t.clientX;
                    ultimoTapY = t.clientY;
                    return;
                }

                if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.25) {
                    pintar(dx < 0 ? indice + 1 : indice - 1);
                } else if (dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.3) {
                    cerrar(false);
                }
            }, { passive: true });
        }

        document.addEventListener('keydown', function (e) {
            if (!lightbox.classList.contains('active')) return;

            if (e.key === 'Escape') {
                e.preventDefault();
                cerrar(false);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                pintar(indice + 1);
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                pintar(indice - 1);
            } else if (e.key === '+' || e.key === '=') {
                e.preventDefault();
                zoomEn(1.25);
            } else if (e.key === '-' || e.key === '_') {
                e.preventDefault();
                zoomEn(1 / 1.25);
            } else if (e.key === '0') {
                e.preventDefault();
                resetZoom();
            } else if (e.key === 'Tab') {
                var enfocables = Array.prototype.slice.call(
                    lightbox.querySelectorAll('button, a[href]')
                ).filter(function (el) {
                    return !el.disabled && el.getClientRects().length > 0;
                });
                if (!enfocables.length) return;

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

    /* ---------------- Filtros y búsqueda de la galería ---------------- */
    var botonesFiltro = Array.prototype.slice.call(document.querySelectorAll('[data-filtro]:not(.taller-filtro)'));

    if (botonesFiltro.length) {
        var tarjetasFiltro = Array.prototype.slice.call(document.querySelectorAll('[data-categoria]'));
        var cuenta = document.querySelector('[data-cuenta]');
        var vacio = document.querySelector('[data-vacio]');
        var buscador = document.querySelector('[data-buscar-obra]');
        var filtroActual = 'todas';

        var normalizarTexto = function (texto) {
            return (texto || '')
                .toString()
                .replace(/\u00a0/g, ' ')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .trim();
        };
        var claveValida = function (clave) {
            return botonesFiltro.some(function (b) { return b.getAttribute('data-filtro') === clave; });
        };
        var leerFiltroURL = function () {
            try {
                var p = new URLSearchParams(location.search);
                var c = p.get('tecnica');
                return c && claveValida(c) ? c : 'todas';
            } catch (e) { return 'todas'; }
        };
        var escribirFiltroURL = function (clave, modo) {
            if (!modo) return;
            try {
                var url = new URL(location.href);
                if (clave === 'todas') url.searchParams.delete('tecnica');
                else url.searchParams.set('tecnica', clave);
                var destino = url.pathname + url.search + url.hash;
                if (modo === 'push') history.pushState({ filtro: clave }, '', destino);
                else history.replaceState({ filtro: clave }, '', destino);
            } catch (e) { }
        };
        var terminosBusqueda = function () {
            var q = normalizarTexto(buscador ? buscador.value : '');
            return q ? q.split(/\s+/).filter(Boolean) : [];
        };
        var tarjetaCoincideBusqueda = function (t, terminos) {
            if (!terminos.length) return true;
            var texto = normalizarTexto([
                t.getAttribute('data-titulo') || '',
                t.getAttribute('data-tecnica') || '',
                t.getAttribute('data-medidas') || '',
                t.getAttribute('data-categoria') || '',
                t.textContent || ''
            ].join(' '));
            return terminos.every(function (termino) { return texto.indexOf(termino) !== -1; });
        };
        var actualizarContadores = function (terminos) {
            botonesFiltro.forEach(function (b) {
                var clave = b.getAttribute('data-filtro');
                var num = b.querySelector('.filtro-num');
                if (!num) return;
                var n = tarjetasFiltro.filter(function (t) {
                    var coincideCat = clave === 'todas' || t.getAttribute('data-categoria') === clave;
                    return coincideCat && tarjetaCoincideBusqueda(t, terminos);
                }).length;
                num.textContent = n;
            });
        };
        var aplicarVisibilidad = function () {
            var terminos = terminosBusqueda();
            var mostradas = 0;
            tarjetasFiltro.forEach(function (t) {
                var coincide = (filtroActual === 'todas' || t.getAttribute('data-categoria') === filtroActual) &&
                    tarjetaCoincideBusqueda(t, terminos);
                t.classList.toggle('oculto', !coincide);
                if (coincide) mostradas++;
            });
            if (cuenta) cuenta.textContent = mostradas + (mostradas === 1 ? ' obra' : ' obras');
            if (vacio) {
                vacio.hidden = mostradas > 0;
                vacio.textContent = terminos.length ? 'No hay obras que coincidan con la búsqueda.' : 'No hay obras con ese filtro.';
            }
            actualizarContadores(terminos);
        };
        var aplicarFiltro = function (clave, modo) {
            filtroActual = claveValida(clave) ? clave : 'todas';
            botonesFiltro.forEach(function (b) {
                var activo = b.getAttribute('data-filtro') === filtroActual;
                b.classList.toggle('is-activo', activo);
                b.setAttribute('aria-pressed', activo ? 'true' : 'false');
            });
            aplicarVisibilidad();
            escribirFiltroURL(filtroActual, modo);
        };

        botonesFiltro.forEach(function (b) {
            b.addEventListener('click', function () {
                aplicarFiltro(b.getAttribute('data-filtro'), 'push');
            });
        });
        var botonLimpiar = document.querySelector('[data-limpiar-busqueda]');
        var actualizarLimpiar = function () {
            if (botonLimpiar) botonLimpiar.hidden = !buscador || buscador.value.trim() === '';
        };
        if (buscador) {
            var alCambiarBusqueda = function () {
                actualizarLimpiar();
                aplicarVisibilidad();
            };
            buscador.addEventListener('input', alCambiarBusqueda);
            buscador.addEventListener('search', alCambiarBusqueda);
        }
        if (botonLimpiar) {
            botonLimpiar.addEventListener('click', function () {
                if (!buscador) return;
                buscador.value = '';
                actualizarLimpiar();
                aplicarVisibilidad();
                buscador.focus();
            });
        }
        actualizarLimpiar();
        document.addEventListener('keydown', function (e) {
            if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
            var el = e.target;
            var tag = el && el.tagName ? el.tagName.toLowerCase() : '';
            if (tag === 'input' || tag === 'textarea' || tag === 'select' || (el && el.isContentEditable)) return;
            if (!buscador) return;
            e.preventDefault();
            buscador.focus();
            buscador.select();
        });
        window.addEventListener('popstate', function () {
            aplicarFiltro(leerFiltroURL(), null);
        });
        aplicarFiltro(leerFiltroURL(), null);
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

/* ---------------- Prefill de contacto desde una obra ---------------- */
(function () {
    var params;
    try { params = new URLSearchParams(location.search); } catch (e) { return; }
    var obra = params.get('obra');
    if (!obra) return;

    var mensaje = 'Hola Edgar, vi tu portafolio y me interesa la obra «' + obra + '». ¿Está disponible?';
    Array.prototype.forEach.call(document.querySelectorAll('a[href*="wa.me/584247818447"]'), function (a) {
        a.href = 'https://wa.me/584247818447?text=' + encodeURIComponent(mensaje);
    });
    Array.prototype.forEach.call(document.querySelectorAll('a[href^="mailto:Artedgarfernandez@gmail.com"]'), function (a) {
        a.href = 'mailto:Artedgarfernandez@gmail.com?subject=' + encodeURIComponent('Consulta sobre «' + obra + '»');
    });
    var aviso = document.getElementById('contactoObra');
    if (aviso) {
        aviso.hidden = false;
        aviso.textContent = 'Consulta sobre la obra «' + obra + '»';
    }
})();


/* ---------------- Aparición suave de imágenes ---------------- */
(function () {
    if (!('querySelectorAll' in document)) return;
    var mapa = window.LQIP || null;
    var imagenes = document.querySelectorAll('img');
    Array.prototype.forEach.call(imagenes, function (img) {
        if (img.closest && img.closest('.lightbox')) return;
        if (img.id === 'lightboxImg') return;
        if (img.complete && img.naturalWidth > 0) return;
        var src = img.getAttribute('src') || '';
        var nombre = src.split('/').pop().split('?')[0];
        var lqip = mapa && mapa[nombre];
        if (lqip) {
            img.style.backgroundImage = 'url("' + lqip + '")';
            var pos = img.style.objectPosition;
            if (pos) img.style.backgroundPosition = pos;
        }
        img.classList.add('img-pendiente');
        var mostrar = function () {
            img.style.backgroundImage = '';
            img.classList.remove('img-pendiente');
            img.classList.add('img-visible');
        };
        img.addEventListener('load', mostrar, { once: true });
        img.addEventListener('error', mostrar, { once: true });
        if (img.complete) window.setTimeout(mostrar, 0);
    });
})();;


/* ---------------- Progreso de lectura y volver arriba ---------------- */
(function () {
    var articulo = document.querySelector('.diario-post-cuerpo');
    var barra = null;
    if (articulo) {
        barra = document.createElement('div');
        barra.className = 'barra-lectura';
        barra.setAttribute('aria-hidden', 'true');
        document.body.appendChild(barra);
    }

    var programado = false;
    var actualizar = function () {
        programado = false;
        var y = window.pageYOffset || document.documentElement.scrollTop || 0;
        if (barra && articulo) {
            var inicio = articulo.getBoundingClientRect().top + y - 90;
            var fin = articulo.getBoundingClientRect().bottom + y - window.innerHeight + 90;
            var total = fin - inicio;
            var progreso = total > 0 ? (y - inicio) / total : 0;
            progreso = Math.max(0, Math.min(1, progreso));
            barra.style.transform = 'scaleX(' + progreso + ')';
            barra.classList.toggle('activa', progreso > 0.005 && progreso < 0.995);
        }
    };
    var pedir = function () {
        if (programado) return;
        programado = true;
        window.requestAnimationFrame(actualizar);
    };
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
    actualizar();
})();


/* ---------------- Hero: rotacion suave de fondos ---------------- */
(function () {
    var fondo = document.querySelector('.hero-fondo');
    if (!fondo) return;
    var hero = document.querySelector('.hero');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var movil = window.matchMedia('(max-width: 700px)');
    var todas = Array.prototype.slice.call(fondo.querySelectorAll('.hero-fondo-img'));
    var imagenes = [];
    var actual = 0;
    var timer = null;
    var pausado = false;
    var iconoPausa = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="5" width="3.5" height="14" rx="1"></rect><rect x="13.5" y="5" width="3.5" height="14" rx="1"></rect></svg>';
    var iconoPlay = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"></path></svg>';

    function conjunto() {
        return todas.filter(function (img) {
            return img.classList.contains('hero-fondo-img--movil') === movil.matches;
        });
    }
    function pintar(i) {
        if (!imagenes.length) return;
        actual = i;
        imagenes.forEach(function (img, k) {
            img.classList.toggle('activa', k === i);
        });
    }
    function iniciar() {
        if (timer || pausado || reduce.matches || imagenes.length < 2) return;
        timer = window.setInterval(function () {
            if (document.hidden) return;
            pintar((actual + 1) % imagenes.length);
        }, 10000);
    }
    function detener() {
        if (timer) { window.clearInterval(timer); timer = null; }
    }

    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'hero-pausa';
    boton.setAttribute('aria-pressed', 'false');
    boton.setAttribute('aria-label', 'Pausar cambio automático de fondo');
    boton.innerHTML = iconoPausa;
    boton.addEventListener('click', function () {
        pausado = !pausado;
        if (pausado) detener(); else iniciar();
        boton.setAttribute('aria-pressed', pausado ? 'true' : 'false');
        boton.setAttribute('aria-label', pausado ? 'Reanudar cambio automático de fondo' : 'Pausar cambio automático de fondo');
        boton.innerHTML = pausado ? iconoPlay : iconoPausa;
    });
    if (hero) hero.appendChild(boton);

    function reiniciar() {
        detener();
        pausado = false;
        imagenes = conjunto();
        pintar(0);
        var sinRotacion = reduce.matches || imagenes.length < 2;
        boton.hidden = sinRotacion;
        boton.setAttribute('aria-pressed', 'false');
        boton.setAttribute('aria-label', 'Pausar cambio automático de fondo');
        boton.innerHTML = iconoPausa;
        if (!sinRotacion) iniciar();
    }
    if (reduce.addEventListener) reduce.addEventListener('change', reiniciar);
    if (movil.addEventListener) movil.addEventListener('change', reiniciar);
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) detener(); else iniciar();
    });
    reiniciar();
})();
