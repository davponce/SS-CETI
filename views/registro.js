const form = document.getElementById('registro');
const pass = document.getElementById('password');
const btn = document.getElementById('mostrar');
const error = document.getElementById('error');
const exito = document.getElementById('exito');

const valor = (id) => document.getElementById(id).value.trim();

/* Mostrar / ocultar contraseña */
btn.addEventListener('click', () => {
    const oculto = pass.type === 'password';
    pass.type = oculto ? 'text' : 'password';
    btn.textContent = oculto ? 'Ocultar' : 'Mostrar';
    btn.setAttribute('aria-pressed', String(oculto));
});

/* Registro */
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    exito.replaceChildren();

    const boton = form.querySelector('[type="submit"]');
    boton.disabled = true;

    const body = {
        noRegistro: valor('noRegistro'),
        nombre: valor('nombre'),
        correo: valor('correo'),
        password: pass.value
    };

    try {
        const res = await fetch('/api/auth/registro', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await res.json();

        if (!res.ok) {
            error.textContent = data.mensaje || (data.errores || []).join('. ') || 'No se pudo crear la cuenta.';
            return;
        }

        form.reset();
        exito.textContent = data.mensaje;
    } catch {
        error.textContent = 'No se pudo conectar con el servidor.';
    } finally {
        boton.disabled = false;
    }
});