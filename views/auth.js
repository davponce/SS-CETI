const CLAVE_TOKEN = 'token';
const CLAVE_USUARIO = 'usuario';

function guardarSesion(token, usuario) {
    localStorage.setItem(CLAVE_TOKEN, token);
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
}

function obtenerToken() {
    return localStorage.getItem(CLAVE_TOKEN);
}

function obtenerUsuario() {
    try {
        return JSON.parse(localStorage.getItem(CLAVE_USUARIO));
    } catch {
        return null;
    }
}

function cerrarSesion() {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
    location.href = '/';
}

// Si no hay token, manda al login (usar en páginas privadas)
function exigirSesion() {
    if (!obtenerToken()) location.replace('/');
}

// fetch que agrega el token. Si el body es un objeto, se manda como JSON.
async function apiFetch(url, opciones = {}) {
    const headers = { ...(opciones.headers || {}) };
    const token = obtenerToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    if (opciones.body && typeof opciones.body === 'object' && !(opciones.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
        opciones = { ...opciones, body: JSON.stringify(opciones.body) };
    }

    const res = await fetch(url, { ...opciones, headers });
    if (res.status === 401) cerrarSesion();
    return res;
}

// Cualquier enlace a /logout cierra sesión
document.addEventListener('click', (e) => {
    const enlace = e.target.closest('a[href="/logout"]');
    if (enlace) {
        e.preventDefault();
        cerrarSesion();
    }
});

// Escapa texto antes de insertarlo con innerHTML
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// ---- Guardados ----
const guardados = new Set();
const registrarGuardados = (ids = []) => ids.forEach((id) => guardados.add(String(id)));

const botonGuardar = (id) => `
    <button type="button" class="fav" data-guardar="${esc(id)}" aria-pressed="${guardados.has(String(id))}" aria-label="Guardar">
        <svg class="ic"><use href="#i-heart"/></svg>
    </button>`;

document.addEventListener('click', async (e) => {
    const fav = e.target.closest('[data-guardar]');
    if (!fav) return;
    const id = fav.dataset.guardar;
    const activo = fav.getAttribute('aria-pressed') !== 'true';
    const marcar = (v) => document.querySelectorAll(`[data-guardar="${id}"]`)
        .forEach((b) => b.setAttribute('aria-pressed', String(v)));

    marcar(activo); // optimista; se revierte si falla
    const res = await apiFetch(`/api/usuarios/me/guardados/${id}`, { method: activo ? 'POST' : 'DELETE' });
    if (!res.ok) return marcar(!activo);

    activo ? guardados.add(id) : guardados.delete(id);
    document.dispatchEvent(new CustomEvent('guardado-cambio', { detail: { id, activo } }));
});

// Contenido de un avatar: la foto si existe, si no las iniciales
function avatarHtml(u) {
    if (u.fotoUrl) return `<img src="${esc(u.fotoUrl)}" alt="">`;
    return esc(u.nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase());
}

const pintarAvatar = (el, u) => { el.innerHTML = avatarHtml(u); };