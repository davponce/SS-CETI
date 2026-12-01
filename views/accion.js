const $ = (id) => document.getElementById(id);

const token = location.hash.slice(1);
history.replaceState(null, '', location.pathname); // el token no se queda en la barra de direcciones

const TEXTOS = {
    'cambiar-password': {
        titulo: 'Cambiar contraseña',
        texto: 'Elige tu nueva contraseña (mínimo 8 caracteres).',
        boton: 'Guardar contraseña'
    },
    'desactivar-cuenta': {
        titulo: 'Desactivar cuenta',
        texto: 'Tus publicaciones se pausarán y ya no podrás iniciar sesión. Para reactivarla deberás contactar a un administrador.',
        boton: 'Desactivar mi cuenta'
    }
};

// Solo para decidir qué mostrar; el servidor es quien valida el token de verdad
function propositoDe(t) {
    try {
        const p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(p)).proposito;
    } catch {
        return null;
    }
}

const accion = propositoDe(token);
const cfg = TEXTOS[accion];

if (!cfg) {
    $('titulo').textContent = 'Enlace inválido';
    $('texto').textContent = 'Este enlace no es válido. Pide uno nuevo desde Preferencias.';
    $('volver').hidden = false;
} else {
    $('titulo').textContent = cfg.titulo;
    $('texto').textContent = cfg.texto;
    $('boton').textContent = cfg.boton;
    $('form').hidden = false;
    if (accion === 'cambiar-password') {
        $('campos-pass').hidden = false;
        $('form').elements.nueva.required = true;
        $('form').elements.confirmar.required = true;
    } else {
        $('boton').classList.add('peligro');
    }
}

$('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    $('msg').textContent = '';

    const body = { token };
    if (accion === 'cambiar-password') {
        if (f.nueva.value !== f.confirmar.value) {
            $('msg').textContent = 'Las contraseñas no coinciden';
            return;
        }
        body.nueva = f.nueva.value;
    }

    $('boton').disabled = true;
    try {
        const res = await fetch('/api/auth/accion', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) {
            $('msg').textContent = data.mensaje || 'No se pudo completar la acción.';
            return;
        }
        if (accion === 'desactivar-cuenta') {
            localStorage.removeItem('token');
            localStorage.removeItem('usuario');
        }
        $('form').hidden = true;
        $('titulo').textContent = 'Listo';
        $('texto').textContent = data.mensaje;
        $('volver').hidden = false;
    } catch {
        $('msg').textContent = 'No se pudo conectar con el servidor.';
    } finally {
        $('boton').disabled = false;
    }
});