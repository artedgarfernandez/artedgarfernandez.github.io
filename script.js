// ---------- GALERÍA Y LIGHTBOX ----------
// Las obras están escritas en el HTML (se ven sin JavaScript y las indexa Google).
// Este script sólo añade la ampliación, el teclado y la navegación entre obras.
(function () {
    'use strict';

    // ---------- HEADER: se compacta al hacer scroll ----------
    // Va antes de cualquier salida temprana para que funcione también en
    // privacidad.html y 404.html, que no tienen galería.
    const header = document.querySelector('.main-header');
    if (header) {
        const actualizarHeader = () => {
            header.classList.toggle('is-scrolled', window.scrollY > 16);
        };
        window.addEventListener('scroll', actualizarHeader, { passive: true });
        actualizarHeader();
    }

    const artworks = Array.from(document.querySelectorAll('.artwork'));
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const closeBtn = document.getElementById('closeLightboxBtn');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');

    if (!lightbox || !lightboxImg || !lightboxCaption || !closeBtn || artworks.length === 0) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let currentIndex = -1;
    let lastFocused = null;

    // Animación de entrada escalonada de las tarjetas
    artworks.forEach((artwork, index) => {
        artwork.style.animationDelay = `${Math.min(index * 0.06, 0.3)}s`;
    });

    function datosObra(artwork) {
        const img = artwork.querySelector('img');
        return {
            src: artwork.getAttribute('href'),
            title: artwork.dataset.title || (img ? img.alt : ''),
            medium: artwork.dataset.medium || ''
        };
    }

    function pintarObra(index) {
        const obra = datosObra(artworks[index]);
        currentIndex = index;
        lightboxImg.src = obra.src;
        lightboxImg.alt = obra.title;
        lightboxCaption.textContent = obra.medium
            ? `${obra.title} — ${obra.medium}`
            : obra.title;
    }

    function abrirLightbox(index, trigger) {
        lastFocused = trigger || document.activeElement;
        pintarObra(index);
        lightbox.classList.add('active');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        // El foco entra en el diálogo para que el teclado y el lector de pantalla lo sigan.
        // Se aplaza al siguiente tick porque el navegador enfoca el enlace al recibir el clic.
        setTimeout(() => closeBtn.focus(), 0);
    }

    function cerrarLightbox() {
        if (!lightbox.classList.contains('active')) return;
        lightbox.classList.remove('active');
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        lightboxImg.removeAttribute('src');
        lightboxImg.alt = '';
        if (lastFocused && typeof lastFocused.focus === 'function') {
            lastFocused.focus();
        }
        lastFocused = null;
    }

    function moverObra(delta) {
        if (currentIndex < 0) return;
        const total = artworks.length;
        pintarObra((currentIndex + delta + total) % total);
    }

    artworks.forEach((artwork, index) => {
        artwork.addEventListener('click', (event) => {
            // Respeta abrir en pestaña nueva (Ctrl/Cmd/Shift/clic central)
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            abrirLightbox(index, artwork);
        });
    });

    closeBtn.addEventListener('click', cerrarLightbox);

    if (prevBtn) prevBtn.addEventListener('click', () => moverObra(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => moverObra(1));

    lightbox.addEventListener('click', (event) => {
        if (event.target === lightbox) cerrarLightbox();
    });

    document.addEventListener('keydown', (event) => {
        if (!lightbox.classList.contains('active')) return;

        if (event.key === 'Escape') {
            cerrarLightbox();
        } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            moverObra(1);
        } else if (event.key === 'ArrowLeft') {
            event.preventDefault();
            moverObra(-1);
        } else if (event.key === 'Tab') {
            // Atrapa el foco dentro del diálogo
            const focusables = Array.from(lightbox.querySelectorAll('button'));
            if (focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });

    // ---------- NAVEGACIÓN ENTRE SECCIONES (con URL y botón atrás) ----------
    const navBtns = Array.from(document.querySelectorAll('.nav-btn'));
    const sections = {
        trabajos: document.getElementById('trabajos-section'),
        acerca: document.getElementById('acerca-section')
    };

    function showSection(sectionId) {
        if (!sections[sectionId]) sectionId = 'trabajos';

        Object.keys(sections).forEach((id) => {
            const section = sections[id];
            if (!section) return;
            const activa = id === sectionId;
            section.classList.toggle('active-section', activa);
            section.hidden = !activa;
        });

        navBtns.forEach((btn) => {
            const activo = btn.dataset.section === sectionId;
            btn.classList.toggle('active', activo);
            if (activo) btn.setAttribute('aria-current', 'page');
            else btn.removeAttribute('aria-current');
        });
    }

    function sectionFromHash() {
        const hash = (location.hash || '').replace('#', '');
        return hash === 'acerca' ? 'acerca' : 'trabajos';
    }

    navBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const sectionId = btn.dataset.section;
            showSection(sectionId);
            if (location.hash !== '#' + sectionId) {
                history.pushState(null, '', '#' + sectionId);
            }
            window.scrollTo({
                top: 0,
                behavior: reduceMotion ? 'auto' : 'smooth'
            });
        });
    });

    window.addEventListener('hashchange', () => showSection(sectionFromHash()));
    window.addEventListener('popstate', () => showSection(sectionFromHash()));

    showSection(sectionFromHash());
})();
