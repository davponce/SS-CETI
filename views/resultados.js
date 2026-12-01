const params = new URLSearchParams(location.search);
const PAGINA = 'resultados.html';
const grid = document.getElementById('resultados');
const cuenta = document.getElementById('cuenta');
const titulo = document.getElementById('titulo-res');
const pag = document.getElementById('paginacion');
const selOrden = document.getElementById('orden');
const pubs = {}; // publicaciones cargadas, por id (el modal de reserva las necesita)

const pagActual = Math.max(parseInt(params.get('pagina')) || 1, 1);
selOrden.value = params.get('orden') || 'relevancia';
document.getElementById('q-top').value = params.get('q') || '';

function tarjeta(p, i, miId) {
    const propio = p.usuarioId?._id === miId;
    const img = p.imagenes?.[0] ? `<img src="${esc(p.imagenes[0])}" alt="">` : '';
    const calif = p.totalResenas ? `★ ${esc(p.calificacionPromedio)}` : 'Nuevo';
    const boton = propio
        ? '<span class="propia">Tu publicación</span>'
        : `<a href="#" class="btn" data-reservar="${esc(p._id)}">Reservar</a>`;
    return `
    <article class="card">
        <div class="thumb t${(i % 4) + 1}">${img}
            ${propio ? '' : botonGuardar(p._id)}
        </div>
        <h3>${esc(p.titulo)}</h3>
        <p class="sub">${p.usuarioId ? `<a href="/ceti-servicios/views/perfil.html?id=${esc(p.usuarioId._id)}" style="color:inherit;text-decoration:underline">${esc(p.usuarioId.nombre)}</a>` : ''} · ${calif}</p>
        <div class="precio-fila"><p class="precio"><b>$${esc(p.precio)}</b>/ ${esc(p.unidadPrecio)}</p></div>
        ${boton}
    </article>`;
}

async function describirBusqueda() {
    const q = params.get('q');
    const ids = params.getAll('categoria').flatMap((v) => v.split(','));
    let texto = q ? `Resultados para “${q}”` : 'Todos los servicios';
    if (ids.length) {
        try {
            const cats = await (await apiFetch('/api/categorias')).json();
            const nombres = cats.filter((c) => ids.includes(c._id)).map((c) => c.nombre);
            if (nombres.length) texto += ` en ${nombres.join(', ')}`;
        } catch { /* si falla, se deja el texto base */ }
    }
    const usuario = params.get('usuario');
    if (usuario) {
        try {
            const u = await (await apiFetch(`/api/usuarios/${usuario}`)).json();
            if (u.nombre) texto = q ? `${texto} de ${u.nombre}` : `Publicaciones de ${u.nombre}`;
        } catch { /* se deja el texto base */ }
    }
    titulo.textContent = texto;
}

function pintarPaginacion(pagina, paginas) {
    if (paginas <= 1) { pag.innerHTML = ''; return; }
    const url = (n) => { const u = new URLSearchParams(params); u.set('pagina', n); return `${PAGINA}?${u}`; };
    pag.innerHTML = `
        ${pagina > 1 ? `<a href="${url(pagina - 1)}">← Anterior</a>` : ''}
        <span>Página ${pagina} de ${paginas}</span>
        ${pagina < paginas ? `<a href="${url(pagina + 1)}">Siguiente →</a>` : ''}`;
}

async function cargar() {
    try {
        // Los mismos parámetros de la URL se reenvían a la API (q, categoria, rating, vendedor, orden, ...)
        const api = new URLSearchParams(params);
        api.set('pagina', pagActual);
        api.set('limite', 12);

        const [resMe, resPubs, resRec] = await Promise.all([
            apiFetch('/api/usuarios/me'),
            apiFetch(`/api/publicaciones?${api}`),
            apiFetch('/api/publicaciones?orden=calificacion&limite=5')
        ]);
        const me = await resMe.json();
        registrarGuardados(me.guardados);
        const data = await resPubs.json();
        if (!resPubs.ok) throw new Error(data.mensaje);

        pintarAvatar(document.querySelector('.avatar'), me);

        cuenta.textContent = data.total
            ? `Mostrando ${data.publicaciones.length} de ${data.total} servicio${data.total > 1 ? 's' : ''}`
            : 'Sin resultados';
        grid.innerHTML = data.publicaciones.length
            ? data.publicaciones.map((p, i) => tarjeta(p, i, me._id)).join('')
            : '<p class="vacio">No encontramos servicios con esos filtros. Prueba con otra búsqueda o <a href="busqueda.html">cambia los filtros</a>.</p>';
        pintarPaginacion(data.pagina, data.paginas);

        const rec = (await resRec.json()).publicaciones || [];
        [...data.publicaciones, ...rec].forEach((p) => { pubs[p._id] = p; });
        document.getElementById('recomendados').innerHTML =
            rec.map((p, i) => tarjeta(p, i, me._id)).join('');
    } catch (e) {
        cuenta.textContent = '';
        grid.innerHTML = `<p class="vacio">${esc(e.message || 'No se pudieron cargar los resultados.')}</p>`;
    }
}

// Cambiar el orden conserva el resto de filtros
selOrden.addEventListener('change', () => {
    params.set('orden', selOrden.value);
    params.delete('pagina');
    location.search = params.toString();
});

document.addEventListener('click', (e) => {
    const enlace = e.target.closest('[data-reservar]');
    if (!enlace) return;
    e.preventDefault();

    abrirReserva(pubs[enlace.dataset.reservar], () => {
        enlace.textContent = 'Solicitud enviada';
        enlace.style.pointerEvents = 'none';
    });
});

function tarjetaPersona(u) {
    const carrera = [u.carrera, u.semestre ? `${u.semestre}.º semestre` : ''].filter(Boolean).join(' · ') || 'Estudiante';
    const calif = u.totalResenas ? `★ ${esc(u.calificacionPromedio)} (${esc(u.totalResenas)})` : 'Sin reseñas';
    const urlPerfil = `/ceti-servicios/views/perfil.html?id=${encodeURIComponent(u._id)}`;
    const enlace = u.publicaciones
        ? `<a class="ver-pubs" href="resultados.html?usuario=${esc(u._id)}">Ver ${esc(u.publicaciones)} publicaci${u.publicaciones === 1 ? 'ón' : 'ones'}</a>`
        : '<span class="sin">Sin publicaciones</span>';
    return `
    <article class="persona">
        <div class="persona-foto">${avatarHtml(u)}</div>
        <div>
            <h3><a class="persona-link" href="${urlPerfil}">${esc(u.nombre)}</a></h3>
            <p>${esc(carrera)} · ${calif}</p>
            ${enlace}
        </div>
    </article>`;
}

async function cargarPersonas() {
    const q = params.get('q');
    if (!q || params.get('usuario') || pagActual > 1) return; // solo en la primera página de una búsqueda por texto
    try {
        const res = await apiFetch(`/api/usuarios/buscar?q=${encodeURIComponent(q)}`);
        const personas = await res.json();
        if (!res.ok || !personas.length) return;
        document.getElementById('personas').innerHTML = personas.map(tarjetaPersona).join('');
        document.getElementById('personas-sec').hidden = false;
        document.getElementById('titulo-servicios').hidden = false;
    } catch (err) { console.error('Personas:', err); }
}

describirBusqueda();
cargarPersonas();
cargar();