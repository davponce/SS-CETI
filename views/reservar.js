(() => {
    const DIAS_IDX = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']; // getUTCDay()
    const DIAS_TXT = { lunes: 'Lun', martes: 'Mar', miercoles: 'Mié', jueves: 'Jue', viernes: 'Vie', sabado: 'Sáb', domingo: 'Dom' };

    // ---- Estilos (inyectados para no depender de la hoja de cada página) ----
    const estilo = document.createElement('style');
    estilo.textContent = `
        .rsv-fondo { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 1rem;
            background: rgba(18, 37, 31, .45); }
        .rsv-caja { width: min(440px, 100%); max-height: 100%; overflow: auto; padding: 1.4rem 1.5rem;
            background: #fff; border-radius: 16px; box-shadow: 0 20px 60px rgba(0,0,0,.25);
            font: 14px/1.4 Inter, system-ui, sans-serif; color: #12251f; }
        .rsv-caja h2 { margin: 0 0 .15rem; font-size: 1.15rem; font-weight: 600; }
        .rsv-sub { margin: 0 0 .9rem; color: #6b7774; font-size: .85rem; }
        .rsv-disp { margin: 0 0 1rem; padding: .55rem .7rem; font-size: .8rem; color: #253b5c;
            background: rgba(63,133,239,.1); border-radius: 8px; }
        .rsv-fila { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; }
        .rsv-caja label { display: block; margin-bottom: .8rem; font-size: .8rem; font-weight: 500; }
        .rsv-caja input, .rsv-caja textarea { display: block; width: 100%; margin-top: .3rem; padding: .55rem .65rem;
            font: inherit; color: inherit; background: #fff; border: 1px solid #dde2e0; border-radius: 8px; box-sizing: border-box; }
        .rsv-caja input:focus, .rsv-caja textarea:focus { outline: 2px solid #253b5c; outline-offset: 1px; }
        .rsv-caja textarea { resize: vertical; min-height: 64px; }
        .rsv-error { min-height: 1.2em; margin: 0 0 .6rem; color: #b3261e; font-size: .8rem; }
        .rsv-acc { display: flex; justify-content: flex-end; gap: .6rem; }
        .rsv-acc button { padding: .55rem 1rem; font: inherit; font-weight: 600; border-radius: 8px; cursor: pointer; }
        .rsv-cancel { color: #253b5c; background: #fff; border: 1px solid #dde2e0; }
        .rsv-ok { color: #fff; background: #253b5c; border: 1px solid #253b5c; }
        .rsv-ok:disabled { opacity: .6; cursor: default; }
    `;
    document.head.appendChild(estilo);

    const pad = (n) => String(n).padStart(2, '0');
    const hoyLocal = () => {
        const d = new Date();
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };

    // Devuelve un mensaje de error o null (misma regla que valida el backend)
    function validarDisponibilidad(pub, fecha, hora) {
        if (!pub.disponibilidad?.length) return null;
        const dia = DIAS_IDX[new Date(`${fecha}T00:00:00Z`).getUTCDay()];
        const cabe = pub.disponibilidad.some((d) => d.dia === dia && hora >= d.horaInicio && hora < d.horaFin);
        return cabe ? null : 'Ese día y hora no están dentro de la disponibilidad del servicio.';
    }

    window.abrirReserva = function abrirReserva(pub, alCrear) {
        if (!pub) {
            console.error('abrirReserva: no se recibió la publicación. Revisa que marketplace.js / resultados.js llenen "pubs".');
            alert('No se pudo abrir la reserva. Recarga la página con Ctrl+F5 e inténtalo de nuevo.');
            return;
        }

        const disp = pub.disponibilidad?.length
            ? 'Disponible: ' + pub.disponibilidad.map((d) => `${DIAS_TXT[d.dia]} ${d.horaInicio}–${d.horaFin}`).join(', ')
            : 'Horario a convenir con quien ofrece el servicio.';

        const fondo = document.createElement('div');
        fondo.className = 'rsv-fondo';
        fondo.innerHTML = `
            <form class="rsv-caja" role="dialog" aria-modal="true" aria-labelledby="rsv-titulo" novalidate>
                <h2 id="rsv-titulo">Reservar: ${esc(pub.titulo)}</h2>
                <p class="rsv-sub">${esc(pub.usuarioId?.nombre)} · $${esc(pub.precio)}/${esc(pub.unidadPrecio)}</p>
                <p class="rsv-disp">${esc(disp)}</p>
                <div class="rsv-fila">
                    <label>Fecha<input type="date" name="fecha" min="${hoyLocal()}" required></label>
                    <label>Hora<input type="time" name="hora" required></label>
                </div>
                <label>Mensaje (opcional)
                    <textarea name="mensaje" maxlength="500" placeholder="Cuéntale qué necesitas"></textarea>
                </label>
                <p class="rsv-error" role="alert"></p>
                <div class="rsv-acc">
                    <button type="button" class="rsv-cancel">Cancelar</button>
                    <button type="submit" class="rsv-ok">Enviar solicitud</button>
                </div>
            </form>`;
        document.body.appendChild(fondo);

        const form = fondo.querySelector('form');
        const error = fondo.querySelector('.rsv-error');
        const enviar = fondo.querySelector('.rsv-ok');
        const cerrar = () => { fondo.remove(); document.removeEventListener('keydown', alTeclear); };
        const alTeclear = (e) => { if (e.key === 'Escape') cerrar(); };

        document.addEventListener('keydown', alTeclear);
        fondo.addEventListener('mousedown', (e) => { if (e.target === fondo) cerrar(); });
        fondo.querySelector('.rsv-cancel').addEventListener('click', cerrar);
        form.elements.fecha.focus();

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            error.textContent = '';
            const fecha = form.elements.fecha.value;
            const hora = form.elements.hora.value;

            if (!fecha || !hora) { error.textContent = 'Elige la fecha y la hora.'; return; }
            if (fecha < hoyLocal()) { error.textContent = 'La fecha no puede estar en el pasado.'; return; }
            const noDisp = validarDisponibilidad(pub, fecha, hora);
            if (noDisp) { error.textContent = noDisp; return; }

            enviar.disabled = true;
            enviar.textContent = 'Enviando…';
            try {
                const res = await apiFetch('/api/solicitudes', {
                    method: 'POST',
                    body: { publicacionId: pub._id, fechaPropuesta: fecha, horaPropuesta: hora, mensaje: form.elements.mensaje.value.trim() }
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.mensaje || 'No se pudo enviar la solicitud');

                cerrar();
                document.dispatchEvent(new CustomEvent('solicitud-creada', { detail: data }));
                if (alCrear) alCrear(data);
            } catch (err) {
                error.textContent = err.message;
                enviar.disabled = false;
                enviar.textContent = 'Enviar solicitud';
            }
        });
    };
})();