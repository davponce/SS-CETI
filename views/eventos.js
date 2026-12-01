(() => {
    const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

    const listas = {
        pendientes: document.getElementById('lista-pendientes'),
        proximos: document.getElementById('lista-proximos'),
        pasados: document.getElementById('lista-pasados')
    };
    const contadores = {
        pendientes: document.getElementById('n-pendientes'),
        proximos: document.getElementById('n-proximos'),
        pasados: document.getElementById('n-pasados')
    };
    let solicitudes = [];
    let filtroRol = 'todos'; // todos | cliente | proveedor

    // ---------- Fechas ----------
    function fechaHora(s) {
        if (!s.fechaPropuesta) return null;
        const [y, m, d] = s.fechaPropuesta.split('-').map(Number);
        const [h, mi] = (s.horaPropuesta || '00:00').split(':').map(Number);
        return new Date(y, m - 1, d, h, mi);
    }

    function fechaTexto(s) {
        const f = fechaHora(s);
        if (!f) return 'Fecha por definir';
        return `${DIAS[f.getDay()]} ${f.getDate()} ${MESES[f.getMonth()]} ${f.getFullYear()}` +
            (s.horaPropuesta ? ` · ${s.horaPropuesta}` : '');
    }

    // ---------- Clasificación ----------
    function clasificar(lista) {
        const ahora = new Date();
        const g = { pendientes: [], proximos: [], pasados: [] };

        for (const s of lista) {
            if (filtroRol !== 'todos' && s.rol !== filtroRol) continue;
            const f = fechaHora(s);
            if (s.estado === 'completada') g.pasados.push(s);
            else if (s.estado === 'aceptada') (f && f > ahora ? g.proximos : g.pasados).push(s);
            else if (s.estado === 'pendiente' && f && f > ahora) g.pendientes.push(s);
            // rechazadas y pendientes vencidas no se muestran
        }
        const asc = (a, b) => (fechaHora(a) || 0) - (fechaHora(b) || 0);
        g.pendientes.sort(asc);
        g.proximos.sort(asc);
        g.pasados.sort((a, b) => asc(b, a)); // lo más reciente primero
        return g;
    }

    // ---------- Estrellas ----------
    const estrella = (activa) =>
        `<span class="${activa ? 'on' : ''}"><svg class="ic"><use href="#i-star"/></svg></span>`;

    const estrellasFijas = (n) =>
        `<div class="ev-estrellas" role="img" aria-label="${n} de 5 estrellas">${[1, 2, 3, 4, 5].map((i) => estrella(i <= n)).join('')}</div>`;

    // ---------- Tarjetas ----------
    function bloqueResena(s) {
        if (s.resena) {
            return `${estrellasFijas(s.resena.calificacion)}
                ${s.resena.comentario ? `<p class="ev-coment">“${esc(s.resena.comentario)}”</p>` : ''}`;
        }
        return `
            <div class="ev-sin-resena">
                <button type="button" class="btn-chico" data-calificar>Calificar</button>
                <small>Aún sin calificar</small>
            </div>
            <form class="ev-form" hidden novalidate>
                <div class="ev-pick" role="group" aria-label="Calificación">
                    ${[1, 2, 3, 4, 5].map((n) =>
                        `<button type="button" data-n="${n}" aria-label="${n} ${n === 1 ? 'estrella' : 'estrellas'}" aria-pressed="false"><svg class="ic"><use href="#i-star"/></svg></button>`).join('')}
                </div>
                <textarea name="comentario" maxlength="500" placeholder="Cuéntanos cómo te fue (opcional)"></textarea>
                <p class="ev-error" role="alert"></p>
                <div class="ev-acc">
                    <button type="button" class="btn-chico" data-cancelar>Cancelar</button>
                    <button type="submit" class="btn-chico ev-enviar">Publicar reseña</button>
                </div>
            </form>`;
    }

    // Para el proveedor: solo lectura de lo que calificó el cliente
    function bloqueResenaProveedor(s) {
        if (!s.resena) return '<span class="ev-estado">Aún sin calificación del cliente</span>';
        return `${estrellasFijas(s.resena.calificacion)}
            ${s.resena.comentario ? `<p class="ev-coment">“${esc(s.resena.comentario)}”</p>` : ''}`;
    }

    function tarjeta(s, i, seccion) {
        const p = s.publicacionId || {};
        const img = p.imagenes?.[0] ? `<img src="${esc(p.imagenes[0])}" alt="">` : '';
        const tipo = p.tipo === 'producto' ? 'Producto' : 'Servicio';
        const prov = s.rol === 'proveedor';
        let extra;
        if (seccion === 'pasados') extra = prov ? bloqueResenaProveedor(s) : bloqueResena(s);
        else if (seccion === 'pendientes') {
            extra = prov
                ? `<div class="ev-prov-acc">
                       <button type="button" class="btn-chico ev-enviar" data-responder="aceptada">Aceptar</button>
                       <button type="button" class="btn-chico" data-responder="rechazada">Rechazar</button>
                   </div>
                   <p class="ev-error" role="alert"></p>`
                : '<span class="ev-estado">Esperando que el proveedor confirme</span>';
        } else extra = '<span class="ev-estado">Confirmado</span>';

        const otra = prov ? s.solicitanteId?.nombre : s.oferenteId?.nombre;
        const rol = prov
            ? `<span class="ev-rol prov">Tú ofreces</span>Cliente: ${esc(otra)}`
            : `<span class="ev-rol">Contratado</span>${esc(otra)}`;
        const mensaje = prov && s.mensaje && seccion !== 'pasados' ? `<p class="ev-coment">“${esc(s.mensaje)}”</p>` : '';

        return `
        <article class="ev-card${seccion === 'pendientes' ? ' pendiente' : ''}" data-id="${esc(s._id)}">
            <div class="thumb t${(i % 4) + 1}">${img}</div>
            <div class="ev-cuerpo">
                <div class="ev-cab"><h3>${esc(p.titulo ?? 'Publicación eliminada')}</h3><span class="etq">${tipo}</span></div>
                <p class="ev-meta"><b>${esc(fechaTexto(s))}</b><br>
                    ${rol}${p.precio != null ? ` · $${esc(p.precio)}/${esc(p.unidadPrecio)}` : ''}</p>
                ${mensaje}
                ${extra}
            </div>
        </article>`;
    }

    const VACIO = {
        pendientes: '',
        proximos: 'No tienes eventos próximos. <a href="/ceti-servicios/views/busqueda.html"><b>Busca un servicio</b></a> y resérvalo.',
        pasados: 'Aquí aparecerán tus servicios y productos ya realizados.'
    };

    function pintar() {
        const g = clasificar(solicitudes);
        for (const k of Object.keys(listas)) {
            listas[k].innerHTML = g[k].length
                ? g[k].map((s, i) => tarjeta(s, i, k)).join('')
                : (VACIO[k] ? `<p class="ev-vacio">${VACIO[k]}</p>` : '');
            contadores[k].textContent = g[k].length || '';
        }
        document.getElementById('sec-pendientes').hidden = !g.pendientes.length;
    }

    // ---------- Reseñas ----------
    const tarjetaDe = (el) => el.closest('.ev-card');

    function marcarEstrellas(form, n) {
        form.dataset.nota = n;
        form.querySelectorAll('.ev-pick button').forEach((b) => {
            const activa = Number(b.dataset.n) <= n;
            b.classList.toggle('on', activa);
            b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n));
        });
    }

    document.addEventListener('click', async (e) => {
        // Filtro por rol
        const botonRol = e.target.closest('.ev-filtro button');
        if (botonRol) {
            filtroRol = botonRol.dataset.rol;
            document.querySelectorAll('.ev-filtro button').forEach((b) =>
                b.setAttribute('aria-pressed', String(b === botonRol)));
            pintar();
            return;
        }

        // El proveedor acepta o rechaza una reserva pendiente
        const responder = e.target.closest('[data-responder]');
        if (responder) {
            const tarj = tarjetaDe(responder);
            const error = tarj.querySelector('.ev-error');
            error.textContent = '';
            tarj.querySelectorAll('.ev-prov-acc button').forEach((b) => { b.disabled = true; });
            try {
                const res = await apiFetch(`/api/solicitudes/${tarj.dataset.id}/estado`, {
                    method: 'PATCH',
                    body: { estado: responder.dataset.responder }
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.mensaje || 'No se pudo actualizar la solicitud');
                solicitudes.find((x) => x._id === tarj.dataset.id).estado = data.estado;
                pintar();
            } catch (err) {
                error.textContent = err.message;
                tarj.querySelectorAll('.ev-prov-acc button').forEach((b) => { b.disabled = false; });
            }
            return;
        }

        const calificar = e.target.closest('[data-calificar]');
        if (calificar) {
            const tarj = tarjetaDe(calificar);
            tarj.querySelector('.ev-sin-resena').hidden = true;
            tarj.querySelector('.ev-form').hidden = false;
            return;
        }
        const cancelar = e.target.closest('[data-cancelar]');
        if (cancelar) {
            const tarj = tarjetaDe(cancelar);
            tarj.querySelector('.ev-form').hidden = true;
            tarj.querySelector('.ev-sin-resena').hidden = false;
            return;
        }
        const estr = e.target.closest('.ev-pick button');
        if (estr) {
            const form = estr.closest('.ev-form');
            marcarEstrellas(form, Number(estr.dataset.n));
            form.querySelector('.ev-error').textContent = '';
        }
    });

    document.addEventListener('submit', async (e) => {
        const form = e.target.closest('.ev-form');
        if (!form) return;
        e.preventDefault();

        const error = form.querySelector('.ev-error');
        const boton = form.querySelector('.ev-enviar');
        const nota = Number(form.dataset.nota || 0);
        if (!nota) { error.textContent = 'Elige de 1 a 5 estrellas.'; return; }

        const id = tarjetaDe(form).dataset.id;
        boton.disabled = true;
        boton.textContent = 'Enviando…';
        try {
            const res = await apiFetch('/api/resenas', {
                method: 'POST',
                body: { solicitudId: id, calificacion: nota, comentario: form.elements.comentario.value.trim() }
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.mensaje || 'No se pudo guardar la reseña');

            const s = solicitudes.find((x) => x._id === id);
            s.resena = { calificacion: data.calificacion, comentario: data.comentario };
            s.estado = 'completada';
            pintar();
        } catch (err) {
            error.textContent = err.message;
            boton.disabled = false;
            boton.textContent = 'Publicar reseña';
        }
    });

    // ---------- Carga ----------
    async function cargar() {
        try {
            const [resMe, resEnv, resRec] = await Promise.all([
                apiFetch('/api/usuarios/me'),
                apiFetch('/api/solicitudes/enviadas'),
                apiFetch('/api/solicitudes/recibidas')
            ]);
            const me = await resMe.json();
            document.querySelector('.usuario-nombre').textContent = me.nombre;
            document.querySelector('.usuario-correo').textContent = me.correo;
            pintarAvatar(document.querySelector('.usuario .avatar'), me);

            if (!resEnv.ok || !resRec.ok) throw new Error();
            const enviadas = (await resEnv.json()).map((s) => ({ ...s, rol: 'cliente' }));
            const recibidas = (await resRec.json()).map((s) => ({ ...s, rol: 'proveedor' }));
            solicitudes = [...enviadas, ...recibidas];
            pintar();
        } catch {
            listas.proximos.innerHTML = '<p class="ev-vacio">No se pudieron cargar tus eventos.</p>';
        }
    }
    let refrescando = false;
    async function refrescar() {
        if (refrescando) return;
        refrescando = true;
        try {
            // Si hay un formulario de reseña abierto se espera, para no borrar lo que se está escribiendo
            while (document.querySelector('.ev-form:not([hidden])')) {
                await new Promise((r) => setTimeout(r, 3000));
            }
            await cargar();
        } finally {
            refrescando = false;
        }
    }
    document.addEventListener('solicitudes-cambiaron', refrescar);
    cargar();
})();