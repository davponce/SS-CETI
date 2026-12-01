(() => {
    const wrapN = document.getElementById('wrap-notif');
    const wrapC = document.getElementById('wrap-correo');
    if (!wrapN || !wrapC) return;

    const btnN = wrapN.querySelector('.ico-btn');
    const badgeN = wrapN.querySelector('.badge-rojo');
    const dropN = wrapN.querySelector('.drop');
    const btnC = wrapC.querySelector('.ico-btn');
    const badgeC = wrapC.querySelector('.badge-rojo');
    const dropC = wrapC.querySelector('.drop');

    const SONDEO_MS = 60000;
    let yoId = null;
    let notifs = { noLeidas: 0, items: [] };
    let convs = [];
    let abierta = null;     
    let sondeoHilo = null;

    const poner = (badge, n) => { badge.textContent = n > 99 ? '99+' : n; badge.hidden = !n; };
    const hora = (f) => new Date(f).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    const urlPerfil = (id) => `/ceti-servicios/views/perfil.html?id=${encodeURIComponent(id)}`;

    function hace(fecha) {
        const min = Math.round((Date.now() - new Date(fecha)) / 60000);
        if (min < 1) return 'ahora';
        if (min < 60) return `hace ${min} min`;
        const h = Math.round(min / 60);
        return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
    }

    function cerrarTodo() {
        dropN.hidden = true; dropC.hidden = true;
        btnN.setAttribute('aria-expanded', 'false');
        btnC.setAttribute('aria-expanded', 'false');
        clearInterval(sondeoHilo); sondeoHilo = null;
        abierta = null;
    }

    /* ================= Notificaciones ================= */
    function pintarNotifs() {
        if (!dropN.hidden) return; // no repintar mientras está abierto
        poner(badgeN, notifs.noLeidas);
        dropN.innerHTML = '<div class="drop-cab">Notificaciones</div>' + (notifs.items.length
            ? `<ul class="drop-lista">${notifs.items.map((n) => `
                <li><a class="drop-item ${n.leida ? '' : 'nuevo'}" href="${esc(n.url)}">
                    <span class="punto ${esc(n.tipo)}"></span>
                    <span class="drop-txt"><b>${esc(n.titulo)}</b><small>${esc(n.texto)}</small></span>
                    <time>${esc(hace(n.fecha))}</time>
                </a></li>`).join('')}</ul>`
            : '<p class="drop-vacio">No tienes notificaciones.</p>');
    }

    async function refrescarNotifs() {
        try {
            const res = await apiFetch('/api/notificaciones');
            if (res.ok) { notifs = await res.json(); pintarNotifs(); }
        } catch { /* se reintenta en el siguiente sondeo */ }
    }

    btnN.addEventListener('click', async () => {
        const abrir = dropN.hidden;
        cerrarTodo();
        if (!abrir) return;
        await refrescarNotifs();            // pinta con lo más reciente (menú aún oculto)
        dropN.hidden = false;
        btnN.setAttribute('aria-expanded', 'true');
        if (notifs.noLeidas) {              // se resaltan las nuevas, pero el globo se apaga
            poner(badgeN, 0);
            apiFetch('/api/notificaciones/vistas', { method: 'POST' }).catch(() => {});
        }
    });

    /* ================= Mensajes ================= */
    const otro = (c) => c.participantes.find((p) => String(p._id) !== String(yoId)) || { _id: '', nombre: 'Usuario' };
    const sinLeer = (c) => Number(c.noLeidos?.[yoId]) || 0;

    function pintarLista() {
        const lista = convs.filter((c) => c.ultimoMensaje?.texto);
        poner(badgeC, lista.reduce((n, c) => n + sinLeer(c), 0));
        if (abierta) return; // no pisar el hilo que se está leyendo
        dropC.innerHTML = '<div class="drop-cab">Mensajes</div>' + (lista.length
            ? `<ul class="drop-lista">${lista.map((c) => {
                const o = otro(c);
                const n = sinLeer(c);
                const mio = String(c.ultimoMensaje.autorId) === String(yoId);
                return `<li><button type="button" class="drop-item ${n ? 'nuevo' : ''}" data-conv="${esc(c._id)}">
                    <span class="drop-av">${avatarHtml(o)}</span>
                    <span class="drop-txt"><b>${esc(o.nombre)}</b><small>${mio ? 'Tú: ' : ''}${esc(c.ultimoMensaje.texto)}</small></span>
                    ${n ? `<span class="drop-n">${n}</span>` : `<time>${esc(hace(c.ultimoMensaje.fecha))}</time>`}
                </button></li>`;
            }).join('')}</ul>`
            : '<p class="drop-vacio">Aún no tienes mensajes.</p>');
    }

    async function refrescarConvs() {
        try {
            const res = await apiFetch('/api/chat');
            if (res.ok) { convs = await res.json(); pintarLista(); }
        } catch { /* se reintenta en el siguiente sondeo */ }
    }

    async function cargarHilo(forzarFondo) {
        if (!abierta) return;
        const hilo = document.getElementById('hilo');
        try {
            const res = await apiFetch(`/api/chat/${abierta}/mensajes`); // también los marca como leídos
            if (!res.ok || !hilo) return;
            const msgs = await res.json();
            const alFondo = forzarFondo === true || hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 60;
            hilo.innerHTML = msgs.length
                ? msgs.map((m) => m.tipo === 'sistema'
                    ? `<p class="h-sis">${esc(m.texto)}</p>`
                    : `<div class="h-msg ${String(m.autorId) === String(yoId) ? 'h-mio' : ''}">${esc(m.texto)}<time>${esc(hora(m.createdAt))}</time></div>`).join('')
                : '<p class="drop-vacio">Aún no hay mensajes.</p>';
            if (alFondo) hilo.scrollTop = hilo.scrollHeight;
        } catch { /* el siguiente sondeo lo reintenta */ }
    }

    async function abrirHilo(id) {
        const c = convs.find((x) => String(x._id) === String(id));
        if (!c) return;
        abierta = id;
        const o = otro(c);
        dropC.innerHTML = `
            <div class="drop-cab">
                <button type="button" class="drop-volver" data-volver aria-label="Volver">←</button>
                <a class="drop-nombre" href="${urlPerfil(o._id)}">${esc(o.nombre)}</a>
            </div>
            <div class="hilo" id="hilo"></div>
            <form class="hilo-form" autocomplete="off">
                <input type="text" id="hilo-texto" maxlength="1000" placeholder="Escribe un mensaje…" aria-label="Mensaje">
                <button type="submit">Enviar</button>
            </form>
            <p class="drop-err" id="hilo-err" role="alert"></p>`;
        await cargarHilo(true);
        document.getElementById('hilo-texto')?.focus();
        clearInterval(sondeoHilo);
        sondeoHilo = setInterval(() => cargarHilo(), 5000);
        refrescarConvs(); // actualiza el globo del correo (ya quedaron leídos)
    }

    btnC.addEventListener('click', async () => {
        const abrir = dropC.hidden;
        cerrarTodo();
        if (!abrir) return;
        await refrescarConvs();
        dropC.hidden = false;
        btnC.setAttribute('aria-expanded', 'true');
    });

    dropC.addEventListener('click', async (e) => {
        const item = e.target.closest('[data-conv]');
        if (item) return abrirHilo(item.dataset.conv);
        if (e.target.closest('[data-volver]')) {
            abierta = null;
            clearInterval(sondeoHilo); sondeoHilo = null;
            await refrescarConvs();
        }
    });

    dropC.addEventListener('submit', async (e) => {
        e.preventDefault();
        const campo = document.getElementById('hilo-texto');
        const err = document.getElementById('hilo-err');
        const texto = campo.value.trim();
        if (!texto || !abierta) return;
        err.textContent = '';
        try {
            const res = await apiFetch(`/api/chat/${abierta}/mensajes`, { method: 'POST', body: { texto } });
            const data = await res.json();
            if (!res.ok) { err.textContent = data.mensaje || 'No se pudo enviar el mensaje'; return; }
            campo.value = '';
            await cargarHilo(true);
        } catch {
            err.textContent = 'No se pudo conectar con el servidor.';
        }
    });

    /* ================= Cierre y arranque ================= */
    document.addEventListener('click', (e) => {
        const ruta = e.composedPath(); // el menú se repinta, así que no sirve e.target.closest
        if (!ruta.includes(wrapN) && !ruta.includes(wrapC)) cerrarTodo();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarTodo(); });

    (async () => {
        try {
            const me = await (await apiFetch('/api/usuarios/me')).json();
            yoId = me._id;
        } catch { return; }
                await Promise.all([refrescarNotifs(), refrescarConvs()]);
        document.addEventListener('solicitudes-cambiaron', refrescarNotifs);
        document.addEventListener('seguidores-cambiaron', refrescarNotifs);
        document.addEventListener('mensajes-cambiaron', refrescarConvs);
        setInterval(() => { refrescarNotifs(); refrescarConvs(); }, SONDEO_MS);
    })();
})();