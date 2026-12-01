(() => {
    if (typeof io !== 'function' || typeof obtenerToken !== 'function' || !obtenerToken()) return;

    const EVENTOS = ['solicitudes-cambiaron', 'mensajes-cambiaron', 'seguidores-cambiaron'];
    const avisar = (nombre) => document.dispatchEvent(new CustomEvent(nombre));

    // El token se lee en cada (re)conexión
    const socket = io({ auth: (cb) => cb({ token: obtenerToken() }) });

    EVENTOS.forEach((nombre) => socket.on(nombre, () => avisar(nombre)));

    let yaConecto = false;
    socket.on('connect', () => {
        if (yaConecto) EVENTOS.forEach(avisar);
        yaConecto = true;
    });

    socket.on('connect_error', (err) => {
        if (err.message === 'token') cerrarSesion();
    });
})();