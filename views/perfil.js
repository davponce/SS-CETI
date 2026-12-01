const $ = (id) => document.getElementById(id);

const lista = $('lista-servicios');
const form = $('form-publicar');
const errorPublicar = $('error-publicar');

let yo = null;        
let perfil = null;    
let esPropio = true;
let tabActual = 'publicaciones';
let subConexiones = 'seguidores';
const cache = {};     
const propias = {};   
const visibles = {};  

/* ================= Utilidades ================= */
function hace(fecha) {
    const min = Math.floor((Date.now() - new Date(fecha)) / 60000);
    if (min < 1) return 'Hace un momento';
    if (min < 60) return `Hace ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `Hace ${h} h`;
    const d = Math.floor(h / 24);
    return `Hace ${d} día${d > 1 ? 's' : ''}`;
}

const fechaLarga = (f) => new Date(f).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
const horaCorta = (f) => new Date(f).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

function tamano(bytes) {
    if (!bytes) return '';
    return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const urlPerfil = (id) => `/ceti-servicios/views/perfil.html?id=${encodeURIComponent(id)}`;

let temporizadorAviso;
function aviso(texto) {
    const el = $('aviso');
    el.textContent = texto;
    el.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => { el.hidden = true; }, 4000);
}

const estrellas = (prom) => {
    const n = Math.round(prom);
    return `<span class="estrellas" role="img" aria-label="${esc(prom)} de 5 estrellas">${
        [1, 2, 3, 4, 5].map((i) => `<svg class="ic${i <= n ? ' on' : ''}"><use href="#i-star"/></svg>`).join('')
    }</span>`;
};

const vacio = (t) => `<p class="vacio">${esc(t)}</p>`;
const quien = (propio, ajeno) => (esPropio ? propio : ajeno);

/* ================= Cabecera ================= */
function pintarCabecera() {
    document.querySelectorAll('.topbar .avatar, .publicar .avatar').forEach((a) => pintarAvatar(a, yo));
    document.querySelectorAll('.avatar-grande').forEach((a) => pintarAvatar(a, perfil));
    document.querySelector('.identidad-texto h1').textContent = perfil.nombre;
    document.title = `S&S-CETI | ${perfil.nombre}`;
    if (!yo.verificado) document.querySelector('.verificado').style.display = 'none';

    $('btn-seguir').hidden = esPropio;
    $('btn-mensaje').hidden = esPropio;
    $('btn-editar-perfil').hidden = !esPropio;
    form.hidden = !esPropio;
    $('titulo-servicios').textContent = esPropio ? 'Mis servicios' : 'Servicios';
    pintarSeguir();
}

function pintarContadores(totalServicios) {
    if (totalServicios !== undefined) perfil._servicios = totalServicios;
    const partes = [];
    if (perfil._servicios !== undefined) partes.push(plural(perfil._servicios, 'servicio', 'servicios'));
    partes.push(plural(perfil.seguidores, 'seguidor', 'seguidores'), `${perfil.siguiendo} siguiendo`);
    document.querySelector('.identidad-texto p').textContent = partes.join(' · ');
    $('n-seguidores').textContent = perfil.seguidores;
    $('n-siguiendo').textContent = perfil.siguiendo;
}

function pintarSeguir() {
    const b = $('btn-seguir');
    b.textContent = perfil.loSigo ? 'Siguiendo' : 'Seguir';
    b.title = perfil.loSigo ? 'Dejar de seguir' : '';
    b.setAttribute('aria-pressed', String(perfil.loSigo));
    b.classList.toggle('siguiendo', perfil.loSigo);
}

/* ================= Publicaciones ================= */
function adjuntosHtml(p) {
    const imgs = (p.imagenes || []).map((u) =>
        `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Imagen de ${esc(p.titulo)}" loading="lazy"></a>`).join('');
    const archs = (p.archivos || []).map((a) => `
        <a class="adjunto" href="${esc(a.url)}" download="${esc(a.nombre)}">
            <svg class="ic"><use href="#i-clip"/></svg><span>${esc(a.nombre)}</span><small>${esc(tamano(a.tamano))}</small>
        </a>`).join('');
    return (imgs ? `<div class="servicio-fotos n${Math.min(p.imagenes.length, 4)}">${imgs}</div>` : '')
        + (archs ? `<div class="adjuntos">${archs}</div>` : '');
}

function pintarServicios(pubs) {
    pintarContadores(pubs.length);
    pubs.forEach((p) => {
        visibles[p._id] = p;
        if (esPropio) propias[p._id] = p;
    });

    const acciones = (p) => `
        <div class="servicio-acciones">${esPropio ? `
            <button type="button" class="btn btn-sec btn-chico" data-editar="${esc(p._id)}">Editar</button>
            <button type="button" class="btn btn-peligro btn-chico" data-eliminar="${esc(p._id)}">Eliminar</button>`
            : `<button type="button" class="btn btn-pri btn-chico" data-reservar="${esc(p._id)}">Reservar</button>`}
        </div>`;

    lista.innerHTML = pubs.length
        ? pubs.map((p) => `
        <article class="panel servicio" data-pub="${esc(p._id)}">
            <header class="servicio-cab">
                <span class="avatar avatar-chico">${avatarHtml(perfil)}</span>
                <div>
                    <h3>${esc(p.titulo)}</h3>
                    <time datetime="${esc(p.createdAt)}">${hace(p.createdAt)}</time>
                </div>
                ${acciones(p)}
            </header>
            <p class="servicio-texto">${esc(p.descripcion)}</p>
            ${adjuntosHtml(p)}
            <p class="servicio-texto"><b>$${esc(p.precio)}/${esc(p.unidadPrecio)}</b> · ${esc(p.categoriaId?.nombre)}${p.estado === 'pausada' ? ' · Pausada' : ''}</p>
        </article>`).join('')
        : vacio(quien('Todavía no has publicado servicios.', 'Todavía no ha publicado servicios.'));
}

async function cargarServicios() {
    const url = esPropio
        ? '/api/publicaciones/mias'
        : `/api/publicaciones?usuario=${encodeURIComponent(perfil._id)}&limite=50`;
    const res = await apiFetch(url);
    const data = await res.json();
    pintarServicios(esPropio ? data : data.publicaciones);
}

async function cargarCategorias() {
    const res = await apiFetch('/api/categorias');
    const cats = await res.json();
    $('categoria').innerHTML =
        '<option value="" disabled selected>Categoría</option>' +
        cats.map((c) => `<option value="${esc(c._id)}">${esc(c.nombre)}</option>`).join('');
}

/* ================= Galería (columna izquierda) ================= */
function pintarGaleria(imagenes) {
    $('galeria').innerHTML = imagenes.length
        ? imagenes.slice(0, 4).map((i) =>
            `<a href="${esc(i.url)}" target="_blank" rel="noopener" class="foto-g"><img src="${esc(i.url)}" alt="Imagen de ${esc(i.titulo)}" loading="lazy"></a>`).join('')
        : `<p class="vacio galeria-vacia">${esc(quien('Las fotos que subas al publicar aparecerán aquí.', 'Aún no hay fotos.'))}</p>`;
}

async function obtenerPortafolio(forzar = false) {
    if (!cache.portafolio || forzar) {
        const res = await apiFetch(`/api/usuarios/${perfil._id}/portafolio`);
        if (!res.ok) throw new Error();
        cache.portafolio = await res.json();
    }
    return cache.portafolio;
}

async function cargarGaleria(forzar) {
    try {
        pintarGaleria((await obtenerPortafolio(forzar)).imagenes);
    } catch {
        $('galeria').innerHTML = vacio('No se pudo cargar la galería.');
    }
}

/* ================= Acerca de ================= */
const textoAcerca = $('acerca-texto');
const formAcerca = $('form-acerca');
const inputAcerca = $('acerca-input');
const btnEditarAcerca = $('btn-editar-acerca');

function pintarAcerca() {
    const d = perfil.descripcion?.trim();
    textoAcerca.hidden = false;
    textoAcerca.classList.toggle('vacio', !d);
    textoAcerca.textContent = d || quien('Aún no has agregado una descripción sobre ti.', 'Esta persona aún no ha agregado una descripción.');
    formAcerca.hidden = true;
    btnEditarAcerca.hidden = !esPropio;
    btnEditarAcerca.textContent = d ? 'Editar' : 'Agregar descripción';

    const filas = [
        ['Carrera', perfil.carrera],
        ['Semestre', perfil.semestre ? `${perfil.semestre}.º` : ''],
        ['Calificación', perfil.totalResenas ? `${perfil.calificacionPromedio} (${plural(perfil.totalResenas, 'reseña', 'reseñas')})` : ''],
        ['Miembro desde', perfil.createdAt ? fechaLarga(perfil.createdAt) : '']
    ].filter(([, v]) => v);
    const habilidades = (perfil.habilidades || []).filter(Boolean);

    $('acerca-datos').innerHTML = filas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
        + (habilidades.length
            ? `<div><dt>Habilidades</dt><dd class="etiquetas">${habilidades.map((h) => `<span class="etiqueta">${esc(h)}</span>`).join('')}</dd></div>`
            : '');
}

function abrirEdicionAcerca() {
    inputAcerca.value = perfil.descripcion || '';
    $('acerca-contador').textContent = `${inputAcerca.value.length}/500`;
    $('acerca-error').textContent = '';
    textoAcerca.hidden = true;
    btnEditarAcerca.hidden = true;
    formAcerca.hidden = false;
    inputAcerca.focus();
}

btnEditarAcerca.addEventListener('click', abrirEdicionAcerca);
$('acerca-cancelar').addEventListener('click', () => { pintarAcerca(); btnEditarAcerca.focus(); });
inputAcerca.addEventListener('input', () => { $('acerca-contador').textContent = `${inputAcerca.value.length}/500`; });

formAcerca.addEventListener('submit', async (e) => {
    e.preventDefault();
    const boton = formAcerca.querySelector('[type="submit"]');
    boton.disabled = true;
    $('acerca-error').textContent = '';
    try {
        const res = await apiFetch('/api/usuarios/me', { method: 'PUT', body: { descripcion: inputAcerca.value.trim() } });
        const data = await res.json();
        if (!res.ok) {
            $('acerca-error').textContent = (data.errores || [data.mensaje]).join('. ');
            return;
        }
        perfil.descripcion = data.descripcion;
        pintarAcerca();
        aviso('Descripción guardada');
    } catch {
        $('acerca-error').textContent = 'No se pudo conectar con el servidor.';
    } finally {
        boton.disabled = false;
    }
});

/* ================= Portafolio ================= */
async function cargarPortafolio() {
    const cuerpo = $('portafolio-cuerpo');
    cuerpo.innerHTML = vacio('Cargando…');
    try {
        const { imagenes, archivos } = await obtenerPortafolio(true);
        if (!imagenes.length && !archivos.length) {
            cuerpo.innerHTML = vacio(quien('Aquí aparecerán las imágenes y archivos que agregues a tus publicaciones.', 'Todavía no hay imágenes ni archivos.'));
            return;
        }
        cuerpo.innerHTML = `
            ${imagenes.length ? `
            <h3 class="sub-titulo">Imágenes <small>${imagenes.length}</small></h3>
            <div class="portafolio-grid">${imagenes.map((i) => `
                <a href="${esc(i.url)}" target="_blank" rel="noopener" class="portafolio-img" title="${esc(i.titulo)}">
                    <img src="${esc(i.url)}" alt="Imagen de ${esc(i.titulo)}" loading="lazy">
                    <span>${esc(i.titulo)}</span>
                </a>`).join('')}</div>` : ''}
            ${archivos.length ? `
            <h3 class="sub-titulo">Archivos <small>${archivos.length}</small></h3>
            <ul class="archivos-lista">${archivos.map((a) => `
                <li><a href="${esc(a.url)}" download="${esc(a.nombre)}">
                    <svg class="ic"><use href="#i-file"/></svg>
                    <span class="archivo-nombre">${esc(a.nombre)}</span>
                    <small>${esc(a.titulo)} · ${esc(tamano(a.tamano))}</small>
                </a></li>`).join('')}</ul>` : ''}`;
    } catch {
        cuerpo.innerHTML = vacio('No se pudo cargar el portafolio.');
    }
}

/* ================= Reseñas ================= */
async function cargarResenas() {
    const cuerpo = $('resenas-cuerpo');
    cuerpo.innerHTML = vacio('Cargando…');
    try {
        const res = await apiFetch(`/api/resenas/usuario/${perfil._id}`);
        if (!res.ok) throw new Error();
        const resenas = await res.json();
        if (!resenas.length) {
            cuerpo.innerHTML = vacio(quien('Todavía no has recibido reseñas.', 'Todavía no ha recibido reseñas.'));
            return;
        }
        const prom = perfil.calificacionPromedio || 0;
        cuerpo.innerHTML = `
            <div class="resumen-resenas">
                <b>${esc(prom)}</b>${estrellas(prom)}
                <span>${esc(plural(perfil.totalResenas || resenas.length, 'reseña', 'reseñas'))}</span>
            </div>
            <ul class="resenas-lista">${resenas.map((r) => `
                <li class="resena">
                    <span class="avatar avatar-chico">${r.autorId ? avatarHtml(r.autorId) : '?'}</span>
                    <div class="resena-cuerpo">
                        <div class="resena-cab">
                            <b>${esc(r.autorId?.nombre || 'Usuario')}</b>
                            ${estrellas(r.calificacion)}
                            <time datetime="${esc(r.createdAt)}">${esc(fechaLarga(r.createdAt))}</time>
                        </div>
                        ${r.publicacionId?.titulo ? `<p class="resena-pub">${esc(r.publicacionId.titulo)}</p>` : ''}
                        ${r.comentario ? `<p class="resena-texto">${esc(r.comentario)}</p>` : ''}
                    </div>
                </li>`).join('')}</ul>`;
    } catch {
        cuerpo.innerHTML = vacio('No se pudieron cargar las reseñas.');
    }
}

/* ================= Conexiones y seguir ================= */
async function cambiarSeguir(id, seguir) {
    const res = await apiFetch(`/api/usuarios/${id}/seguir`, { method: seguir ? 'POST' : 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.mensaje || 'No se pudo completar la acción');
    return data;
}

$('btn-seguir').addEventListener('click', async (e) => {
    const boton = e.currentTarget;
    boton.disabled = true;
    try {
        const data = await cambiarSeguir(perfil._id, !perfil.loSigo);
        perfil.loSigo = data.loSigo;
        perfil.seguidores = data.seguidores;
        pintarSeguir();
        pintarContadores();
        cache.conexiones = null;
        if (tabActual === 'conexiones') cargarConexiones();
    } catch (err) {
        aviso(err.message);
    } finally {
        boton.disabled = false;
    }
});

const tarjetaPersona = (u) => {
    const sub = [u.carrera, u.semestre ? `${u.semestre}.º semestre` : ''].filter(Boolean).join(' · ');
    return `
    <li class="persona">
        <a href="${urlPerfil(u._id)}" class="avatar avatar-chico" aria-label="Ver perfil de ${esc(u.nombre)}">${avatarHtml(u)}</a>
        <div class="persona-datos">
            <a href="${urlPerfil(u._id)}" class="persona-nombre">${esc(u.nombre)}${u.soyYo ? ' <small>(tú)</small>' : ''}</a>
            ${sub ? `<p>${esc(sub)}</p>` : ''}
        </div>
        ${u.soyYo ? '' : `<button type="button" class="btn ${u.loSigo ? 'btn-sec' : 'btn-pri'} btn-chico" data-seguir="${esc(u._id)}" data-sigo="${u.loSigo}" aria-pressed="${u.loSigo}">${u.loSigo ? 'Siguiendo' : 'Seguir'}</button>`}
    </li>`;
};

function pintarConexiones() {
    const lis = cache.conexiones[subConexiones];
    $('conexiones-cuerpo').innerHTML = lis.length
        ? `<ul class="personas">${lis.map(tarjetaPersona).join('')}</ul>`
        : vacio(subConexiones === 'seguidores'
            ? quien('Todavía no tienes seguidores.', 'Todavía no tiene seguidores.')
            : quien('Todavía no sigues a nadie.', 'Todavía no sigue a nadie.'));
}

async function cargarConexiones() {
    const cuerpo = $('conexiones-cuerpo');
    if (!cache.conexiones) cuerpo.innerHTML = vacio('Cargando…');
    try {
        const res = await apiFetch(`/api/usuarios/${perfil._id}/conexiones`);
        if (!res.ok) throw new Error();
        cache.conexiones = await res.json();
        pintarConexiones();
    } catch {
        cuerpo.innerHTML = vacio('No se pudieron cargar las conexiones.');
    }
}

document.querySelector('.segmentos').addEventListener('click', (e) => {
    const b = e.target.closest('[data-con]');
    if (!b) return;
    subConexiones = b.dataset.con;
    document.querySelectorAll('.segmento').forEach((s) => {
        const activo = s === b;
        s.classList.toggle('activo', activo);
        s.setAttribute('aria-pressed', String(activo));
    });
    if (cache.conexiones) pintarConexiones();
});

// Seguir / dejar de seguir desde las tarjetas de la lista
$('conexiones-cuerpo').addEventListener('click', async (e) => {
    const boton = e.target.closest('[data-seguir]');
    if (!boton) return;
    boton.disabled = true;
    try {
        await cambiarSeguir(boton.dataset.seguir, boton.dataset.sigo !== 'true');
        // Los contadores del perfil pueden cambiar (si es el propio, cambia "siguiendo")
        const res = await apiFetch(`/api/usuarios/${perfil._id}`);
        if (res.ok) Object.assign(perfil, await res.json());
        pintarContadores();
        await cargarConexiones();
    } catch (err) {
        aviso(err.message);
        boton.disabled = false;
    }
});

/* ================= Pestañas ================= */
const CARGADORES = {
    acerca: () => pintarAcerca(),
    portafolio: cargarPortafolio,
    resenas: cargarResenas,
    conexiones: cargarConexiones
};

function activarTab(nombre) {
    if (!document.getElementById(`tab-${nombre}`)) nombre = 'publicaciones';
    tabActual = nombre;
    document.querySelectorAll('.tab-panel').forEach((p) => { p.hidden = p.id !== `tab-${nombre}`; });
    document.querySelectorAll('.pestanas a').forEach((a) => {
        const activa = a.dataset.tab === nombre;
        a.classList.toggle('activa', activa);
        if (activa) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (perfil && CARGADORES[nombre]) CARGADORES[nombre]();
}

const tabDeHash = () => location.hash.slice(1) || 'publicaciones';
window.addEventListener('hashchange', () => activarTab(tabDeHash()));

/* ================= Adjuntos del formulario ================= */
const MAX_IMAGENES = 4;
const MAX_ARCHIVOS = 3;
const MAX_MB_IMAGEN = 3;
const MAX_MB_ARCHIVO = 5;
const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'];
const EXT_ARCHIVO = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt'];

let imagenesSel = [];
let archivosSel = [];
const urlsPrevia = new Map();

const mismoArchivo = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
const extDe = (f) => (f.name.match(/\.[^.]+$/) || [''])[0].toLowerCase();

function pintarPrevias() {
    // Libera las vistas previas que ya no se usan
    urlsPrevia.forEach((url, f) => { if (!imagenesSel.includes(f)) { URL.revokeObjectURL(url); urlsPrevia.delete(f); } });

    const cont = $('previas');
    cont.hidden = !imagenesSel.length && !archivosSel.length;
    cont.innerHTML = imagenesSel.map((f, i) => {
        if (!urlsPrevia.has(f)) urlsPrevia.set(f, URL.createObjectURL(f));
        return `<div class="previa previa-img">
            <img src="${urlsPrevia.get(f)}" alt="Vista previa de ${esc(f.name)}">
            <button type="button" data-quitar-img="${i}" aria-label="Quitar ${esc(f.name)}"><svg class="ic"><use href="#i-x"/></svg></button>
        </div>`;
    }).join('') + archivosSel.map((f, i) => `
        <div class="previa previa-arch">
            <svg class="ic"><use href="#i-clip"/></svg>
            <span>${esc(f.name)}</span><small>${esc(tamano(f.size))}</small>
            <button type="button" data-quitar-arch="${i}" aria-label="Quitar ${esc(f.name)}"><svg class="ic"><use href="#i-x"/></svg></button>
        </div>`).join('');
}

function agregarImagenes(files) {
    const errores = [];
    for (const f of files) {
        if (!TIPOS_IMAGEN.includes(f.type)) { errores.push(`"${f.name}" no es JPG, PNG o WebP`); continue; }
        if (f.size > MAX_MB_IMAGEN * 1024 * 1024) { errores.push(`"${f.name}" pesa más de ${MAX_MB_IMAGEN} MB`); continue; }
        if (imagenesSel.some((x) => mismoArchivo(x, f))) continue;
        if (imagenesSel.length >= MAX_IMAGENES) { errores.push(`Máximo ${MAX_IMAGENES} imágenes`); break; }
        imagenesSel.push(f);
    }
    errorPublicar.textContent = errores.join('. ');
    pintarPrevias();
}

function agregarArchivos(files) {
    const errores = [];
    for (const f of files) {
        if (!EXT_ARCHIVO.includes(extDe(f))) { errores.push(`"${f.name}" no es un formato permitido (PDF, Word, Excel, PowerPoint o TXT)`); continue; }
        if (f.size > MAX_MB_ARCHIVO * 1024 * 1024) { errores.push(`"${f.name}" pesa más de ${MAX_MB_ARCHIVO} MB`); continue; }
        if (archivosSel.some((x) => mismoArchivo(x, f))) continue;
        if (archivosSel.length >= MAX_ARCHIVOS) { errores.push(`Máximo ${MAX_ARCHIVOS} archivos`); break; }
        archivosSel.push(f);
    }
    errorPublicar.textContent = errores.join('. ');
    pintarPrevias();
}

$('btn-imagen').addEventListener('click', () => $('in-imagen').click());
$('btn-archivo').addEventListener('click', () => $('in-archivo').click());
$('in-imagen').addEventListener('change', (e) => { agregarImagenes([...e.target.files]); e.target.value = ''; });
$('in-archivo').addEventListener('change', (e) => { agregarArchivos([...e.target.files]); e.target.value = ''; });

$('previas').addEventListener('click', (e) => {
    const img = e.target.closest('[data-quitar-img]');
    const arch = e.target.closest('[data-quitar-arch]');
    if (img) imagenesSel.splice(Number(img.dataset.quitarImg), 1);
    else if (arch) archivosSel.splice(Number(arch.dataset.quitarArch), 1);
    else return;
    errorPublicar.textContent = '';
    pintarPrevias();
});

/* ================= Emojis ================= */
const EMOJIS = [
    '😀', '😄', '😁', '😂', '🙂', '😉', '😊', '😍', '🤩', '😎', '🤓', '🤔',
    '🙌', '👏', '👍', '🙏', '💪', '🤝', '👋', '✌️', '🔥', '✨', '⭐', '💯',
    '🎉', '🎓', '📚', '📖', '✏️', '📝', '💻', '🖥️', '📱', '🎧', '🎨', '📷',
    '🎵', '🎸', '⚽', '🏀', '🍕', '☕', '🍰', '🚀', '💡', '🔧', '📈', '✅',
    '❤️', '💙', '💚', '💜', '🌟', '🌎', '🕐', '📅', '💬', '🛒', '🎁', '😅'
];

const panelEmoji = $('emoji-panel');
const btnEmoji = $('btn-emoji');
panelEmoji.innerHTML = EMOJIS.map((e) => `<button type="button" data-emoji="${e}">${e}</button>`).join('');

function alternarEmojis(abrir) {
    panelEmoji.hidden = !abrir;
    btnEmoji.setAttribute('aria-expanded', String(abrir));
}

function insertarEmoji(emoji) {
    const campo = form.elements.descripcion;
    const ini = campo.selectionStart ?? campo.value.length;
    const fin = campo.selectionEnd ?? ini;
    const nuevo = campo.value.slice(0, ini) + emoji + campo.value.slice(fin);
    if (nuevo.length > campo.maxLength) {
        errorPublicar.textContent = `La descripción no puede pasar de ${campo.maxLength} caracteres`;
        return;
    }
    errorPublicar.textContent = '';
    campo.value = nuevo;
    const pos = ini + emoji.length;
    campo.focus();
    campo.setSelectionRange(pos, pos);
}

btnEmoji.addEventListener('click', () => alternarEmojis(panelEmoji.hidden));
panelEmoji.addEventListener('click', (e) => {
    const b = e.target.closest('[data-emoji]');
    if (!b) return;
    insertarEmoji(b.dataset.emoji);
    alternarEmojis(false);
});
document.addEventListener('click', (e) => {
    if (!panelEmoji.hidden && !e.target.closest('.emoji-wrap')) alternarEmojis(false);
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panelEmoji.hidden) { alternarEmojis(false); btnEmoji.focus(); }
});

/* ================= Publicar ================= */
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorPublicar.textContent = '';
    const boton = form.querySelector('[type="submit"]');
    boton.disabled = true;

    const f = new FormData(form);
    const datos = new FormData();
    datos.append('categoriaId', f.get('categoriaId'));
    datos.append('tipo', f.get('tipo'));
    datos.append('titulo', f.get('titulo').trim());
    datos.append('descripcion', f.get('descripcion').trim());
    datos.append('precio', f.get('precio'));
    datos.append('unidadPrecio', f.get('unidadPrecio'));
    imagenesSel.forEach((img) => datos.append('imagenes', img));
    archivosSel.forEach((arch) => datos.append('archivos', arch));

    try {
        const res = await apiFetch('/api/publicaciones', { method: 'POST', body: datos });
        const data = await res.json();

        if (!res.ok) {
            errorPublicar.textContent = (data.errores || [data.mensaje]).join('. ');
            return;
        }

        form.reset();
        imagenesSel = [];
        archivosSel = [];
        pintarPrevias();
        await Promise.all([cargarServicios(), cargarGaleria(true)]);
        aviso('Publicación creada');
    } catch {
        errorPublicar.textContent = 'No se pudo conectar con el servidor.';
    } finally {
        boton.disabled = false;
    }
});

/* ================= Mensajes directos ================= */
const dlg = $('dlg-chat');
const chatMsgs = $('chat-msgs');
const chatError = $('chat-error');
let convId = null;
let sondeo = null;
let ultimaFirma = '';

function pintarMensajes(mensajes, forzarFondo) {
    const firma = mensajes.map((m) => m._id).join(',');
    if (firma === ultimaFirma && !forzarFondo) return;
    ultimaFirma = firma;

    const alFondo = chatMsgs.scrollHeight - chatMsgs.scrollTop - chatMsgs.clientHeight < 60;
    chatMsgs.innerHTML = mensajes.length
        ? mensajes.map((m) => m.tipo === 'sistema'
            ? `<p class="msg-sistema">${esc(m.texto)}</p>`
            : `<div class="msg ${String(m.autorId) === String(yo._id) ? 'mio' : 'suyo'}">
                <p>${esc(m.texto)}</p><time datetime="${esc(m.createdAt)}">${esc(horaCorta(m.createdAt))}</time>
            </div>`).join('')
        : '<p class="vacio chat-vacio">Aún no hay mensajes. ¡Escribe el primero!</p>';
    if (alFondo || forzarFondo) chatMsgs.scrollTop = chatMsgs.scrollHeight;
}

async function cargarMensajes(forzarFondo = false) {
    if (!convId) return;
    try {
        const res = await apiFetch(`/api/chat/${convId}/mensajes`);
        if (!res.ok) return;
        pintarMensajes(await res.json(), forzarFondo);
    } catch { /* el siguiente sondeo lo reintenta */ }
}

$('btn-mensaje').addEventListener('click', async (e) => {
    const boton = e.currentTarget;
    boton.disabled = true;
    try {
        const res = await apiFetch(`/api/chat/directa/${perfil._id}`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.mensaje || 'No se pudo abrir la conversación');

        convId = data._id;
        ultimaFirma = '';
        $('chat-titulo').textContent = perfil.nombre;
        pintarAvatar($('chat-avatar'), perfil);
        chatMsgs.innerHTML = '';
        chatError.textContent = '';
        $('chat-texto').value = '';
        dlg.showModal();
        await cargarMensajes(true);
        $('chat-texto').focus();
        clearInterval(sondeo);
        sondeo = setInterval(cargarMensajes, 5000);
    } catch (err) {
        aviso(err.message);
    } finally {
        boton.disabled = false;
    }
});

$('chat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const campo = $('chat-texto');
    const texto = campo.value.trim();
    if (!texto) return;

    const boton = e.currentTarget.querySelector('[type="submit"]');
    boton.disabled = true;
    chatError.textContent = '';
    try {
        const res = await apiFetch(`/api/chat/${convId}/mensajes`, { method: 'POST', body: { texto } });
        const data = await res.json();
        if (!res.ok) { chatError.textContent = data.mensaje || 'No se pudo enviar el mensaje'; return; }
        campo.value = '';
        await cargarMensajes(true);
    } catch {
        chatError.textContent = 'No se pudo conectar con el servidor.';
    } finally {
        boton.disabled = false;
        campo.focus();
    }
});

$('chat-cerrar').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // clic en el fondo
dlg.addEventListener('close', () => { clearInterval(sondeo); sondeo = null; });

/* ================= Editar y eliminar publicaciones ================= */
const dlgEditar = $('dlg-editar');
const formEditar = $('form-editar');
const errorEditar = $('error-editar');
const dlgEliminar = $('dlg-eliminar');
const errorEliminar = $('error-eliminar');
let editandoId = null;
let eliminandoId = null;

// Tras cambiar algo se refrescan la lista, los contadores y la galería
async function refrescarPublicaciones() {
    await Promise.all([cargarServicios(), cargarGaleria(true)]);
}

function abrirEditar(id) {
    const p = propias[id];
    if (!p) return;
    editandoId = id;
    errorEditar.textContent = '';

    // Categorías: las mismas del formulario de publicar (más la actual, por si ya no estuviera activa)
    const catId = String(p.categoriaId?._id || p.categoriaId || '');
    const opciones = [...$('categoria').options].filter((o) => o.value)
        .map((o) => ({ id: o.value, nombre: o.textContent }));
    if (catId && !opciones.some((o) => o.id === catId)) {
        opciones.unshift({ id: catId, nombre: p.categoriaId?.nombre || 'Categoría actual' });
    }
    const f = formEditar.elements;
    f.categoriaId.innerHTML = opciones.map((o) => `<option value="${esc(o.id)}">${esc(o.nombre)}</option>`).join('');

    f.categoriaId.value = catId;
    f.titulo.value = p.titulo;
    f.descripcion.value = p.descripcion;
    f.tipo.value = p.tipo;
    f.precio.value = p.precio;
    f.unidadPrecio.value = p.unidadPrecio;

    dlgEditar.showModal();
    f.titulo.focus();
}

function abrirEliminar(id) {
    const p = propias[id];
    if (!p) return;
    eliminandoId = id;
    errorEliminar.textContent = '';
    $('eliminar-texto').textContent =
        `“${p.titulo}” se eliminará junto con sus imágenes y archivos. Esta acción no se puede deshacer.`;
    dlgEliminar.showModal();
}

lista.addEventListener('click', (e) => {
    const ed = e.target.closest('[data-editar]');
    const el = e.target.closest('[data-eliminar]');
    const rs = e.target.closest('[data-reservar]');

    if (ed) abrirEditar(ed.dataset.editar);
    else if (el) abrirEliminar(el.dataset.eliminar);
    else if (rs) {
        abrirReserva(visibles[rs.dataset.reservar], () => {
            rs.textContent = 'Solicitud enviada';
            rs.disabled = true;
        });
    }
});

formEditar.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEditar.textContent = '';
    const boton = formEditar.querySelector('[type="submit"]');
    boton.disabled = true;
    const f = formEditar.elements;

    try {
        const res = await apiFetch(`/api/publicaciones/${editandoId}`, {
            method: 'PUT',
            body: {
                categoriaId: f.categoriaId.value,
                tipo: f.tipo.value,
                titulo: f.titulo.value.trim(),
                descripcion: f.descripcion.value.trim(),
                precio: Number(f.precio.value),
                unidadPrecio: f.unidadPrecio.value
            }
        });
        const data = await res.json();
        if (!res.ok) { errorEditar.textContent = (data.errores || [data.mensaje]).join('. '); return; }

        dlgEditar.close();
        await refrescarPublicaciones();
        aviso('Publicación actualizada');
    } catch {
        errorEditar.textContent = 'No se pudo conectar con el servidor.';
    } finally {
        boton.disabled = false;
    }
});

$('eliminar-confirmar').addEventListener('click', async (e) => {
    const boton = e.currentTarget;
    boton.disabled = true;
    errorEliminar.textContent = '';

    try {
        const res = await apiFetch(`/api/publicaciones/${eliminandoId}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) { errorEliminar.textContent = data.mensaje || 'No se pudo eliminar la publicación'; return; }

        delete propias[eliminandoId];
        dlgEliminar.close();
        await refrescarPublicaciones();
        aviso('Publicación eliminada');
    } catch {
        errorEliminar.textContent = 'No se pudo conectar con el servidor.';
    } finally {
        boton.disabled = false;
    }
});

[[dlgEditar, ['editar-cerrar', 'editar-cancelar']], [dlgEliminar, ['eliminar-cancelar']]].forEach(([d, ids]) => {
    ids.forEach((id) => $(id).addEventListener('click', () => d.close()));
    d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); });
});

function resaltarPublicacion() {
    const id = new URLSearchParams(location.search).get('pub');
    if (!id) return;
    const tarjeta = lista.querySelector(`[data-pub="${CSS.escape(id)}"]`);
    if (!tarjeta) { aviso('Esa publicación ya no está disponible'); return; }
    tarjeta.classList.add('resaltada');
    tarjeta.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

document.addEventListener('seguidores-cambiaron', async () => {
    if (!esPropio || !perfil) return;
    try {
        const res = await apiFetch(`/api/usuarios/${perfil._id}`);
        if (!res.ok) return;
        const nuevo = await res.json();
        perfil.seguidores = nuevo.seguidores;
        perfil.siguiendo = nuevo.siguiendo;
        pintarContadores();
        if (tabActual === 'conexiones') cargarConexiones(); else cache.conexiones = null;
    } catch { /* se actualiza en el siguiente aviso */ }
});

/* ================= Carga inicial ================= */
async function cargarPerfil() {
    try {
        const resMe = await apiFetch('/api/usuarios/me');
        yo = await resMe.json();

        const pedido = new URLSearchParams(location.search).get('id');
        const idPerfil = pedido || yo._id;
        esPropio = idPerfil === yo._id;

        const resPerfil = await apiFetch(`/api/usuarios/${encodeURIComponent(idPerfil)}`);
        if (!resPerfil.ok) {
            document.querySelector('.identidad-texto h1').textContent = 'Perfil no encontrado';
            document.querySelector('.pestanas').hidden = true;
            document.querySelector('.columnas').hidden = true;
            return;
        }
        perfil = await resPerfil.json();

        pintarCabecera();
        pintarContadores();
        activarTab(tabDeHash());
        await Promise.all([
            cargarServicios(),
            cargarGaleria(),
            esPropio ? cargarCategorias() : null
        ])
                await Promise.all([
            cargarServicios(),
            cargarGaleria(),
            esPropio ? cargarCategorias() : null
        ]);
        resaltarPublicacion();
    } catch {
        lista.innerHTML = vacio('No se pudo cargar el perfil.');
    }
}

cargarPerfil();