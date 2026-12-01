const btn = document.getElementById('mostrar');
const pass = document.getElementById('password');
const form = document.getElementById('login');
const error = document.getElementById('error');
const exito = document.getElementById('exito');

/* Resultado de la verificación (el backend redirige a /?verificado=1 o 0) */
const verificado = new URLSearchParams(location.search).get('verificado');
if (verificado === '1') exito.textContent = 'Cuenta verificada. Ya puedes iniciar sesión.';
if (verificado === '0') error.textContent = 'El enlace de verificación es inválido o expiró. Usa "Reenviar" para pedir uno nuevo.';

// Si ya hay sesión, no tiene caso mostrar el login
if (obtenerToken()) location.replace('/ceti-servicios/views/marketplace.html');

/* Mostrar / ocultar contraseña */
btn.addEventListener('click', () => {
    const oculto = pass.type === 'password';
    pass.type = oculto ? 'text' : 'password';
    btn.textContent = oculto ? 'Ocultar' : 'Mostrar';
    btn.setAttribute('aria-pressed', String(oculto));
});

/* Login real */
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';

    const correo = document.getElementById('username').value.trim();
    const password = pass.value;

    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ correo, password })
        });
        const data = await res.json();

        if (!res.ok) {
            error.textContent = data.mensaje || 'No se pudo iniciar sesión.';
            pass.value = '';
            pass.focus();
            return;
        }

        guardarSesion(data.token, data.usuario);
        location.href = '/ceti-servicios/views/marketplace.html';
    } catch {
        error.textContent = 'No se pudo conectar con el servidor.';
    }
});

/* Reenviar el correo de verificación al correo escrito arriba */
document.getElementById('reenviar').addEventListener('click', async (e) => {
    e.preventDefault();
    error.textContent = '';
    exito.textContent = '';

    const correo = document.getElementById('username').value.trim();
    if (!correo) {
        error.textContent = 'Escribe tu correo arriba para reenviar la verificación.';
        return;
    }

    try {
        const res = await fetch('/api/auth/reenviar-verificacion', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ correo })
        });
        const data = await res.json();
        (res.ok ? exito : error).textContent = data.mensaje;
    } catch {
        error.textContent = 'No se pudo conectar con el servidor.';
    }
});