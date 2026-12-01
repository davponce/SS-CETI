const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const Usuario = require('./models/Usuario');

let io = null;

function iniciar(servidor) {
  io = new Server(servidor);

  // Misma validación que verificarToken, pero para el socket
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('token'));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (payload.proposito) return next(new Error('token'));
      const usuario = await Usuario.findById(payload.id).select('activo');
      if (!usuario || !usuario.activo) return next(new Error('token'));
      socket.data.usuarioId = String(usuario._id);
      next();
    } catch {
      next(new Error('token'));
    }
  });

  // Cada usuario entra a su propia sala: así se le avisa en todas sus pestañas abiertas
  io.on('connection', (socket) => {
    socket.join(`usuario:${socket.data.usuarioId}`);
  });
}

// Avisa a uno o varios usuarios. No hace nada si los sockets aún no están iniciados.
function emitir(usuarios, evento) {
  if (!io) return;
  const salas = [...new Set([].concat(usuarios).map((u) => `usuario:${String(u)}`))];
  io.to(salas).emit(evento);
}

module.exports = { iniciar, emitir };