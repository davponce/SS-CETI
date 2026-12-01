const DIAS = { lunes: 'Lun', martes: 'Mar', miercoles: 'Mié', jueves: 'Jue', viernes: 'Vie', sabado: 'Sáb', domingo: 'Dom' };

const contenedor = document.getElementById('guardados');
const cuenta = document.getElementById('cuenta');
const pubs = {}; // para el modal de reserva

function textoDisponibilidad(pub) {
    const d = pub.disponibilidad?.[0];
    return d ? `${DIAS[d.dia]} ${d.horaInicio}–${d.horaFin}` : 'Disponibilidad a convenir';
}

function tarjeta(pub, i, miId) {
    const propio = pub.usuarioId?._id === miId;
    const boton = propio ? '' : `<a href="#" class="btn-chico" data-reservar="${esc(pub._id)}">Reservar</a>`;
    const img = pub.imagenes?.[0] ? `<img src="${esc(pub.imagenes[0])}" alt="">` : '';

    return `
    <article class="servicio">
        <div class="thumb t${(i % 4) + 1}">${img}${botonGuardar(pub._id)}</div>
        <div class="servicio-cuerpo">
            <div class="servicio-cab"><h3>${esc(pub.titulo)}</h3>${boton}</div>
            <p class="desc">${esc(pub.descripcion)}</p>
            <p class="meta">${esc(textoDisponibilidad(pub))} · ${esc(pub.tipo)}<br>
                ${esc(pub.usuarioId?.nombre)} · $${esc(pub.precio)}/${esc(pub.unidadPrecio)}</p>
        </div>
    </article>`;
}

function pintarSidebar(me) {
    document.querySelector('.usuario-nombre').textContent = me.nombre;
    document.querySelector('.usuario-correo').textContent = me.correo;
    pintarAvatar(document.querySelector('.usuario .avatar'), me);
}

function actualizarCuenta() {
    const n = contenedor.querySelectorAll('.servicio').length;
    if (n) {
        cuenta.textContent = `${n} publicaci${n > 1 ? 'ones guardadas' : 'ón guardada'}`;
    } else {
        cuenta.textContent = '';
        contenedor.innerHTML = '<p class="desc">Aún no has guardado nada. Toca el corazón en cualquier publicación para verla aquí.</p>';
    }
}

async function cargar() {
    try {
        const [resMe, resLista] = await Promise.all([
            apiFetch('/api/usuarios/me'),
            apiFetch('/api/usuarios/me/guardados')
        ]);
        const me = await resMe.json();
        const lista = await resLista.json();
        if (!resLista.ok) throw new Error(lista.mensaje);

        registrarGuardados(me.guardados);
        pintarSidebar(me);

        lista.forEach((p) => { pubs[p._id] = p; });
        contenedor.innerHTML = lista.map((p, i) => tarjeta(p, i, me._id)).join('');
        actualizarCuenta();
    } catch (e) {
        cuenta.textContent = '';
        contenedor.innerHTML = `<p class="desc">${esc(e.message || 'No se pudieron cargar tus guardados.')}</p>`;
    }
}

// Al quitar el corazón, la tarjeta sale de la lista
document.addEventListener('guardado-cambio', (e) => {
    if (e.detail.activo) return;
    contenedor.querySelector(`[data-guardar="${e.detail.id}"]`)?.closest('.servicio')?.remove();
    actualizarCuenta();
});

// Reservar
contenedor.addEventListener('click', (e) => {
    const enlace = e.target.closest('[data-reservar]');
    if (!enlace) return;
    e.preventDefault();
    abrirReserva(pubs[enlace.dataset.reservar], () => {
        enlace.textContent = 'Solicitud enviada';
        enlace.style.pointerEvents = 'none';
    });
});

cargar();