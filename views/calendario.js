(() => {
    const SEMANAS_VISIBLES = 3;
    const DIAS_SEM = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

    const cal = document.getElementById('calendario');
    const rango = document.getElementById('cal-rango');
    if (!cal) return;

    const clave = (d) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const sumarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

    const lunesDe = (d) => {
        const dif = (d.getDay() + 6) % 7; 
        return sumarDias(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -dif);
    };

    let inicio = lunesDe(new Date());
    let eventos = {}; 

    function agregarEvento(s, otraPersona) {
        if (!s.fechaPropuesta || !['pendiente', 'aceptada'].includes(s.estado)) return;
        (eventos[s.fechaPropuesta] ||= []).push({
            titulo: s.publicacionId?.titulo ?? 'Servicio',
            hora: s.horaPropuesta || '',
            detalle: otraPersona,
            estado: s.estado
        });
    }

    function pintar() {
        const hoy = clave(new Date());
        const fin = sumarDias(inicio, SEMANAS_VISIBLES * 7 - 1);

        // Rango: "23 nov – 13 dic 2026"
        rango.textContent =
            `${inicio.getDate()} ${MESES[inicio.getMonth()]} – ${fin.getDate()} ${MESES[fin.getMonth()]} ${fin.getFullYear()}`;

        let html = DIAS_SEM.map((d) => `<div class="dsem">${d}</div>`).join('');

        for (let i = 0; i < SEMANAS_VISIBLES * 7; i++) {
            const d = sumarDias(inicio, i);
            const k = clave(d);
            // El primer día de cada mes (y la primera celda) muestra el mes: "1 dic"
            const etiqueta = (d.getDate() === 1 || i === 0) ? `${d.getDate()} ${MESES[d.getMonth()]}` : d.getDate();

            const lista = (eventos[k] || []).sort((a, b) => a.hora.localeCompare(b.hora));
            const evs = lista.map((e) => `
                <div class="evento${e.estado === 'pendiente' ? ' pendiente' : ''}">
                    <b>${esc(e.titulo)}</b>
                    <small>${esc([e.hora, e.detalle, e.estado === 'pendiente' ? 'Pendiente' : ''].filter(Boolean).join(' · '))}</small>
                </div>`).join('');

            html += `<div class="dia${k === hoy ? ' hoy' : ''}${k < hoy ? ' pasado' : ''}">
                <span class="num">${etiqueta}</span>${evs}</div>`;
        }
        cal.innerHTML = html;
    }

    async function cargarEventos() {
        try {
            const [env, rec] = await Promise.all([
                apiFetch('/api/solicitudes/enviadas'),
                apiFetch('/api/solicitudes/recibidas')
            ]);
            const enviadas = env.ok ? await env.json() : [];
            const recibidas = rec.ok ? await rec.json() : [];

            eventos = {};
            enviadas.forEach((s) => agregarEvento(s, s.oferenteId?.nombre));
            recibidas.forEach((s) => agregarEvento(s, s.solicitanteId?.nombre));
            pintar();
        } catch { /* si falla, el calendario queda sin eventos */ }
    }

    document.getElementById('cal-prev').addEventListener('click', () => { inicio = sumarDias(inicio, -7); pintar(); });
    document.getElementById('cal-next').addEventListener('click', () => { inicio = sumarDias(inicio, 7); pintar(); });
    document.getElementById('cal-hoy').addEventListener('click', () => { inicio = lunesDe(new Date()); pintar(); });

    // Al crear una reserva: salta a la semana de esa fecha (si no está visible) y recarga los eventos
    document.addEventListener('solicitud-creada', (e) => {
        const f = e.detail?.fechaPropuesta;
        if (f) {
            const [y, m, d] = f.split('-').map(Number);
            const fecha = new Date(y, m - 1, d);
            const fin = sumarDias(inicio, SEMANAS_VISIBLES * 7 - 1);
            if (fecha < inicio || fecha > fin) inicio = lunesDe(fecha);
        }
        cargarEventos();
    });

    document.addEventListener('solicitud-actualizada', cargarEventos);
    document.addEventListener('solicitudes-cambiaron', cargarEventos);
    pintar();       
    cargarEventos(); 
})();