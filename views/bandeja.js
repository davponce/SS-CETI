/* Bandeja de entrada: el oferente acepta o rechaza las solicitudes de reserva pendientes. */
(() => {
    const titulo = document.querySelector('.bandeja-t');
    const lista = document.getElementById('solicitudes');
    const error = document.getElementById('bandeja-err');
    if (!lista) return;

    const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const MAX_VISIBLES = 5;

    // "2026-11-27" -> "vie 27 nov"
    function fechaTexto(f) {
        if (!f) return 'Sin fecha';
        const [y, m, d] = f.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        return `${DIAS[dt.getDay()]} ${d} ${MESES[m - 1]}`;
    }

    function pintar(pendientes) {
        const n = pendientes.length;
        titulo.textContent = n
            ? `Tienes ${n} solicitud${n > 1 ? 'es' : ''} de reserva pendiente${n > 1 ? 's' : ''}`
            : 'No tienes solicitudes pendientes';

        lista.innerHTML = pendientes.slice(0, MAX_VISIBLES).map((s) => `
            <li data-id="${esc(s._id)}">
                <p class="sol-t">${esc(s.publicacionId?.titulo)}</p>
                <p class="sol-m">${esc(s.solicitanteId?.nombre)} · ${esc(fechaTexto(s.fechaPropuesta))}${s.horaPropuesta ? ' · ' + esc(s.horaPropuesta) : ''}</p>
                ${s.mensaje ? `<p class="sol-msg">“${esc(s.mensaje)}”</p>` : ''}
                <div class="sol-acc">
                    <button type="button" class="sol-si" data-estado="aceptada">Aceptar</button>
                    <button type="button" class="sol-no" data-estado="rechazada">Rechazar</button>
                </div>
            </li>`).join('');

        if (n > MAX_VISIBLES) {
            lista.insertAdjacentHTML('beforeend', `<li class="sol-m">y ${n - MAX_VISIBLES} más…</li>`);
        }
    }

    async function cargar() {
        try {
            const res = await apiFetch('/api/solicitudes/recibidas');
            const recibidas = await res.json();
            // Solo las pendientes necesitan una respuesta; las más próximas primero
            const pendientes = recibidas
                .filter((s) => s.estado === 'pendiente')
                .sort((a, b) => `${a.fechaPropuesta} ${a.horaPropuesta}`.localeCompare(`${b.fechaPropuesta} ${b.horaPropuesta}`));
            pintar(pendientes);
        } catch {
            titulo.textContent = 'No se pudo cargar la bandeja';
        }
    }

    lista.addEventListener('click', async (e) => {
        const boton = e.target.closest('button[data-estado]');
        if (!boton) return;

        const item = boton.closest('li');
        error.textContent = '';
        item.querySelectorAll('button').forEach((b) => { b.disabled = true; });

        try {
            const res = await apiFetch(`/api/solicitudes/${item.dataset.id}/estado`, {
                method: 'PATCH',
                body: { estado: boton.dataset.estado }
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.mensaje || 'No se pudo actualizar la solicitud');

            document.dispatchEvent(new CustomEvent('solicitud-actualizada', { detail: data }));
            await cargar();
        } catch (err) {
            error.textContent = err.message;
            item.querySelectorAll('button').forEach((b) => { b.disabled = false; });
        }
    });
    document.addEventListener('solicitudes-cambiaron', cargar);
    cargar();
})();