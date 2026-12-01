const $ = (id) => document.getElementById(id);

function mensaje(el, texto, ok = false) {
    el.textContent = texto;
    el.className = `pref-msg ${ok ? 'ok' : 'error'}`;
}

const textoError = (data) => (data.errores || [data.mensaje]).join('. ');

function pintarSidebar(me) {
    document.querySelector('.usuario-nombre').textContent = me.nombre;
    document.querySelector('.usuario-correo').textContent = me.correo;
    pintarAvatar(document.querySelector('.usuario .avatar'), me);
}

const iniciales = (nombre) => nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();

function pintarFoto(me) {
    $('foto-prev').innerHTML = avatarHtml(me);
}   

function llenarPerfil(me) {
    const f = $('form-perfil').elements;
    f.nombre.value = me.nombre ?? '';
    f.carrera.value = me.carrera ?? '';
    f.semestre.value = me.semestre ?? '';
    f.descripcion.value = me.descripcion ?? '';
    f.habilidades.value = (me.habilidades || []).join(', ');
    f.contacto.value = me.contacto ?? '';
}

// Envía un formulario con apiFetch, bloqueando el botón mientras tanto
async function enviar(form, msgEl, enviarPeticion, alExito) {
    mensaje(msgEl, '');
    const boton = form.querySelector('[type="submit"]');
    boton.disabled = true;
    try {
        const res = await enviarPeticion();
        const data = await res.json();
        if (!res.ok) return mensaje(msgEl, textoError(data));
        alExito(data);
    } catch {
        mensaje(msgEl, 'No se pudo conectar con el servidor.');
    } finally {
        boton.disabled = false;
    }
}

/* Perfil */
$('form-perfil').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const body = {
        nombre: f.nombre.value.trim(),
        carrera: f.carrera.value.trim(),
        semestre: f.semestre.value ? Number(f.semestre.value) : null,
        descripcion: f.descripcion.value.trim(),
        habilidades: f.habilidades.value.split(',').map((h) => h.trim()).filter(Boolean),
        contacto: f.contacto.value.trim(),
    };
    enviar(e.target, $('msg-perfil'),
        () => apiFetch('/api/usuarios/me', { method: 'PUT', body }),
        (me) => { pintarSidebar(me); mensaje($('msg-perfil'), 'Cambios guardados', true); });
});

$('foto').addEventListener('change', async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    const msgEl = $('msg-foto');
    if (archivo.size > 2 * 1024 * 1024) return mensaje(msgEl, 'La foto no debe pasar de 2 MB');

    const body = new FormData();
    body.append('foto', archivo);
    mensaje(msgEl, 'Subiendo…', true);

    let res, data;
    try {
        res = await apiFetch('/api/usuarios/me/foto', { method: 'POST', body });
        data = await res.json();
    } catch (err) {
        console.error(err);
        mensaje(msgEl, `Error de red o respuesta no válida: ${err.message}`);
        e.target.value = '';
        return;
    }
    e.target.value = '';

    if (!res.ok) return mensaje(msgEl, textoError(data));

    try {
        pintarFoto(data);
        mensaje(msgEl, 'Foto actualizada', true);
    } catch (err) {
        console.error(err);
        mensaje(msgEl, `La foto se subió, pero falló al mostrarla: ${err.message}`);
    }
});

document.querySelectorAll('[data-accion]').forEach((boton) => {
    boton.addEventListener('click', async () => {
        const msgEl = $(boton.dataset.msg);
        mensaje(msgEl, '');
        boton.disabled = true;
        try {
            const res = await apiFetch('/api/auth/solicitar-accion', {
                method: 'POST',
                body: { accion: boton.dataset.accion }
            });
            const data = await res.json();
            mensaje(msgEl, res.ok ? data.mensaje : textoError(data), res.ok);
        } catch {
            mensaje(msgEl, 'No se pudo conectar con el servidor.');
        } finally {
            boton.disabled = false;
        }
    });
});

/* Carga inicial */
(async () => {
    try {
        const me = await (await apiFetch('/api/usuarios/me')).json();
        pintarSidebar(me);
        llenarPerfil(me);
        pintarFoto(me);
    } catch {
        mensaje($('msg-perfil'), 'No se pudieron cargar tus datos.');
    }
})();