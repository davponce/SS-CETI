const DIAS = { lunes: 'Lun', martes: 'Mar', miercoles: 'Mié', jueves: 'Jue', viernes: 'Vie', sabado: 'Sáb', domingo: 'Dom' };

const contenedor = document.querySelector('.servicios');
const pubs = {}; // publicaciones cargadas, por id (el modal de reserva las necesita)

function textoDisponibilidad(pub) {
    const d = pub.disponibilidad?.[0];
    return d ? `${DIAS[d.dia]} ${d.horaInicio}–${d.horaFin}` : 'Disponibilidad a convenir';
}

function urlPublicacion(pub) {
    return pub.usuarioId?._id
        ? `/ceti-servicios/views/perfil.html?id=${encodeURIComponent(pub.usuarioId._id)}&pub=${encodeURIComponent(pub._id)}`
        : '';
}

const tituloEnlace = (pub) => {
    const url = urlPublicacion(pub);
    return url ? `<a href="${esc(url)}" class="enlace-pub">${esc(pub.titulo)}</a>` : esc(pub.titulo);
};

function tarjeta(pub, i, miId) {
    const propio = pub.usuarioId?._id === miId;
    const boton = propio ? '' : `<a href="#" class="btn-chico" data-reservar="${pub._id}">Reservar</a>`;
    const img = pub.imagenes?.[0] ? `<img src="${esc(pub.imagenes[0])}" alt="">` : '';
    const url = urlPublicacion(pub);

    return `
    <article class="servicio"${url ? ` data-href="${esc(url)}"` : ''}>
        <div class="thumb t${(i % 4) + 1}">${img}${propio ? '' : botonGuardar(pub._id)}</div>
        <div class="servicio-cuerpo">
            <div class="servicio-cab"><h3>${tituloEnlace(pub)}</h3>${boton}</div>
            <p class="desc">${esc(pub.descripcion)}</p>
            <p class="meta">${esc(textoDisponibilidad(pub))} · ${esc(pub.tipo)}<br>
               ${pub.usuarioId ? `<a href="/ceti-servicios/views/perfil.html?id=${esc(pub.usuarioId._id)}" style="color:inherit;text-decoration:underline">${esc(pub.usuarioId.nombre)}</a>` : ''} · $${esc(pub.precio)}/${esc(pub.unidadPrecio)}</p>
        </div>
    </article>`;
}

function pintarSidebar(me) {
    document.querySelector('.usuario-nombre').textContent = me.nombre;
    document.querySelector('.usuario-correo').textContent = me.correo;
    pintarAvatar(document.querySelector('.usuario .avatar'), me);
}

function pintarDestacado(pub) {
    const caja = document.querySelector('.destacado');
    const url = urlPublicacion(pub);
    if (url) caja.dataset.href = url; else delete caja.dataset.href;

    caja.querySelector('h3').innerHTML = tituloEnlace(pub);
    caja.querySelector('.etq').textContent = pub.totalResenas ? `★ ${pub.calificacionPromedio}` : 'Nuevo';
    const dt = caja.querySelectorAll('dt');
    const dd = caja.querySelectorAll('dd');
    dd[0].textContent = `$${pub.precio}/${pub.unidadPrecio}`;
    dt[1].textContent = 'Categoría';
    dd[1].textContent = pub.categoriaId?.nombre ?? '';
}

function pintarMejores(pubs) {
    document.querySelector('.picks').innerHTML = pubs.map((p) => {
        const url = urlPublicacion(p);
        return `
        <li${url ? ` data-href="${esc(url)}"` : ''}><span class="pick-ic"><svg class="ic"><use href="#i-list"/></svg></span>
            <div><p class="pick-t">${tituloEnlace(p)}</p><p class="pick-s">${esc(p.categoriaId?.nombre)}</p></div>
            <span class="precio">$${esc(p.precio)}</span></li>`;
    }).join('');
}

const MAX_DESTACADAS = 4;

function elegirDestacadas(recientes, mejores) {
    const elegidas = [];
    const ids = new Set();
    const agregar = (p) => {
        if (elegidas.length >= MAX_DESTACADAS || ids.has(p._id)) return;
        ids.add(p._id);
        elegidas.push(p);
    };

    mejores.filter((p) => p.totalResenas > 0).slice(0, MAX_DESTACADAS / 2).forEach(agregar);
    recientes.forEach(agregar);
    return elegidas;
}

async function cargarMarketplace() {
    try {
        const [resMe, resRecientes, resMejores] = await Promise.all([
            apiFetch('/api/usuarios/me'),
            apiFetch('/api/publicaciones?limite=12'),                     
            apiFetch('/api/publicaciones?orden=calificacion&limite=12')    
        ]);
        const me = await resMe.json();
        registrarGuardados(me.guardados);
        const recientes = (await resRecientes.json()).publicaciones || [];
        const mejores = (await resMejores.json()).publicaciones || [];
        [...recientes, ...mejores].forEach((p) => { pubs[p._id] = p; });

        pintarSidebar(me);

        const destacadas = elegirDestacadas(recientes, mejores);
        contenedor.innerHTML = destacadas.length
            ? destacadas.map((p, i) => tarjeta(p, i, me._id)).join('')
            : '<p class="desc">Aún no hay servicios publicados.</p>';

        if (mejores.length) {
            pintarDestacado(mejores[0]);
            pintarMejores(mejores.slice(1, 4));
        }
    } catch {
        contenedor.innerHTML = '<p class="desc">No se pudo cargar el marketplace.</p>';
    }
}

/* Reservar: abre el selector de fecha y hora */
contenedor.addEventListener('click', (e) => {
    const enlace = e.target.closest('[data-reservar]');
    if (!enlace) return;
    e.preventDefault();

    abrirReserva(pubs[enlace.dataset.reservar], () => {
        enlace.textContent = 'Solicitud enviada';
        enlace.style.pointerEvents = 'none';
    });
});

document.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const caja = e.target.closest('[data-href]');
    if (caja) location.href = caja.dataset.href;
});

cargarMarketplace();