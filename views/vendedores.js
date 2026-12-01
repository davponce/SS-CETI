(() => {
    const grid = document.getElementById('grid');
    const cuenta = document.getElementById('cuenta');
    const inputQ = document.getElementById('q');
    const selCategoria = document.getElementById('categoria');
    const selOrden = document.getElementById('orden');

    let miId = null;
    let peticion = 0; // para ignorar respuestas viejas si el usuario sigue escribiendo

    // ---------- Piezas ----------
    const iniciales = (nombre) =>
        String(nombre || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

    const estrellas = (prom) => {
        const n = Math.round(prom);
        return `<span class="vd-estrellas" role="img" aria-label="${prom} de 5 estrellas">${
            [1, 2, 3, 4, 5].map((i) => `<span class="${i <= n ? 'on' : ''}"><svg class="ic"><use href="#i-star"/></svg></span>`).join('')
        }</span>`;
    };

    function tarjeta(v, i) {
        const foto = v.fotoUrl
            ? `<img class="vd-foto" src="${esc(v.fotoUrl)}" alt="Foto de ${esc(v.nombre)}" data-ini="${esc(iniciales(v.nombre))}">`
            : `<div class="vd-foto vd-ini" aria-hidden="true">${esc(iniciales(v.nombre))}</div>`;

        const activa = selCategoria.value;
        const chips = v.categorias.map((c) =>
            `<button type="button" class="vd-chip${c._id === activa ? ' on' : ''}" data-cat="${esc(c._id)}" title="Ver vendedores de ${esc(c.nombre)}">${esc(c.nombre)}</button>`).join('');

        const carrera = [v.carrera, v.semestre ? `${v.semestre}.º semestre` : ''].filter(Boolean).join(' · ');
        const rating = v.totalResenas
            ? `<div class="vd-rating">${estrellas(v.calificacionPromedio)}<b>${esc(v.calificacionPromedio)}</b><small>(${esc(v.totalResenas)} ${v.totalResenas === 1 ? 'reseña' : 'reseñas'})</small></div>`
            : '<p class="vd-sin">Sin reseñas aún</p>';

        const propio = v._id === miId;
        const enlace = propio
            ? `<a class="btn-chico" href="/ceti-servicios/views/perfil.html">Ver mi perfil</a>`
            : `<a class="btn-chico" href="/ceti-servicios/views/perfil.html?id=${esc(v._id)}">Ver perfil</a>
               <a class="btn-chico" href="/ceti-servicios/views/resultados.html?usuario=${esc(v._id)}">Ver ${esc(v.publicaciones)} ${v.publicaciones === 1 ? 'publicación' : 'publicaciones'}</a>`;

        return `
        <article class="vd-card c${(i % 4) + 1}">
            ${foto}
            <div class="vd-chips">${chips}</div>
            <h3 class="vd-nombre">${esc(v.nombre)}${v.verificado ? '<svg class="ic vd-ok" aria-label="Verificado" role="img"><use href="#i-check"/></svg>' : ''}${propio ? '<span class="vd-tu">Tú</span>' : ''}</h3>
            ${carrera ? `<p class="vd-carrera">${esc(carrera)}</p>` : ''}
            ${rating}
            ${v.descripcion ? `<p class="vd-desc">${esc(v.descripcion)}</p>` : ''}
            <div class="vd-pie">${enlace}</div>
        </article>`;
    }

    // ---------- Carga ----------
    async function cargarVendedores() {
        const id = ++peticion;
        const params = new URLSearchParams();
        if (inputQ.value.trim()) params.set('q', inputQ.value.trim());
        if (selCategoria.value) params.set('categoria', selCategoria.value);
        params.set('orden', selOrden.value);

        try {
            const res = await apiFetch(`/api/usuarios/vendedores?${params}`);
            const lista = await res.json();
            if (id !== peticion) return; // llegó una respuesta más nueva
            if (!res.ok) throw new Error(lista.mensaje);

            cuenta.textContent = lista.length
                ? `${lista.length} vendedor${lista.length > 1 ? 'es' : ''}`
                : '';
            grid.innerHTML = lista.length
                ? lista.map(tarjeta).join('')
                : '<p class="vd-vacio">No encontramos vendedores con esos filtros.</p>';
        } catch (e) {
            if (id !== peticion) return;
            cuenta.textContent = '';
            grid.innerHTML = `<p class="vd-vacio">${esc(e.message || 'No se pudieron cargar los vendedores.')}</p>`;
        }
    }

    async function cargarCategorias() {
        try {
            const cats = await (await apiFetch('/api/categorias')).json();
            selCategoria.insertAdjacentHTML('beforeend',
                cats.map((c) => `<option value="${esc(c._id)}">${esc(c.nombre)}</option>`).join(''));
        } catch { /* sin categorías el filtro queda en "Todas" */ }
    }

    async function cargarUsuario() {
        try {
            const me = await (await apiFetch('/api/usuarios/me')).json();
            miId = me._id;
            document.querySelector('.usuario-nombre').textContent = me.nombre;
            document.querySelector('.usuario-correo').textContent = me.correo;
            pintarAvatar(document.querySelector('.usuario .avatar'), me);
        } catch { /* la lista funciona igual */ }
    }

    // ---------- Eventos ----------
    let temporizador;
    inputQ.addEventListener('input', () => { clearTimeout(temporizador); temporizador = setTimeout(cargarVendedores, 300); });
    selCategoria.addEventListener('change', cargarVendedores);
    selOrden.addEventListener('change', cargarVendedores);

    // Clic en un globito: filtra por esa categoría (otro clic en el mismo lo quita)
    grid.addEventListener('click', (e) => {
        const chip = e.target.closest('.vd-chip');
        if (!chip) return;
        selCategoria.value = selCategoria.value === chip.dataset.cat ? '' : chip.dataset.cat;
        cargarVendedores();
    });

    // Si la foto no carga, se muestran las iniciales
    document.addEventListener('error', (e) => {
        const img = e.target;
        if (img.tagName !== 'IMG' || !img.classList.contains('vd-foto')) return;
        const ini = document.createElement('div');
        ini.className = 'vd-foto vd-ini';
        ini.textContent = img.dataset.ini || '?';
        img.replaceWith(ini);
    }, true);

    // Se abre ya filtrado si la URL trae ?categoria=
    const catInicial = new URLSearchParams(location.search).get('categoria');
    Promise.all([cargarUsuario(), cargarCategorias()]).then(() => {
        if (catInicial) selCategoria.value = catInicial;
        cargarVendedores();
    });
})();