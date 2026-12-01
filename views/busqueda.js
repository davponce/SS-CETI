const chips = document.getElementById('chips-categorias');
const opciones = document.getElementById('opciones-categorias');
const recomendados = document.getElementById('recomendados');

const RESULTADOS = '/ceti-servicios/views/resultados.html';

async function cargarCategorias() {
    try {
        const res = await apiFetch('/api/categorias');
        const cats = await res.json();

        // Chips: atajo a una sola categoría
        chips.innerHTML = cats.map((c) =>
            `<a href="${RESULTADOS}?categoria=${esc(c._id)}">${esc(c.nombre)}</a>`).join('');

        // Checkboxes: sin marcar ninguna = todas las categorías
        opciones.innerHTML = cats.map((c) =>
            `<label><input type="checkbox" name="categoria" value="${esc(c._id)}"> ${esc(c.nombre)}</label>`).join('');
    } catch {
        chips.innerHTML = opciones.innerHTML = '<span class="vacio">No se pudieron cargar las categorías.</span>';
    }
}

async function cargarRecomendados() {
    try {
        const res = await apiFetch('/api/publicaciones?orden=calificacion&limite=4');
        const { publicaciones } = await res.json();
        recomendados.innerHTML = publicaciones.length
            ? publicaciones.map((p, i) => `
                <a href="${RESULTADOS}?categoria=${esc(p.categoriaId?._id)}" class="tarjeta">
                    <div class="thumb t${(i % 4) + 1}">${p.imagenes?.[0] ? `<img src="${esc(p.imagenes[0])}" alt="">` : ''}</div>
                    <h3>${esc(p.titulo)}</h3><p>${esc(p.usuarioId?.nombre)}</p>
                </a>`).join('')
            : '<p class="vacio">Aún no hay publicaciones.</p>';
    } catch {
        recomendados.innerHTML = '<p class="vacio">No se pudieron cargar las recomendaciones.</p>';
    }
}

cargarCategorias();
cargarRecomendados();