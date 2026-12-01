const Solicitud = require('../models/Solicitud');
const Usuario = require('../models/Usuario');
const ah = require('../middlewares/asyncHandler');
const Conversacion = require('../models/Conversacion');

const DIA = 24 * 60 * 60 * 1000;
const DIAS_EVENTO_CERCANO = 2; // un evento se avisa cuando faltan 2 días o menos
const DIAS_HISTORIAL = 14;     // cuánto tiempo siguen apareciendo en la lista

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function fechaEvento(s) {
  if (!s.fechaPropuesta) return null;
  const [y, m, d] = s.fechaPropuesta.split('-').map(Number);
  const [h, mi] = (s.horaPropuesta || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, h, mi);
}

// GET /api/notificaciones -> { noLeidas, items: [{ tipo, titulo, texto, fecha, url, leida }] }
exports.listar = ah(async (req, res) => {
  const yo = req.usuario._id;
  const ahora = new Date();
  const desde = new Date(ahora.getTime() - DIAS_HISTORIAL * DIA);
  const limite = iso(new Date(ahora.getTime() + DIAS_EVENTO_CERCANO * DIA));

  const [yoDoc, recibidas, respondidas, cercanas, seguidores] = await Promise.all([
    Usuario.findById(yo).select('notifVistas').lean(),
    Solicitud.find({ oferenteId: yo, estado: 'pendiente', createdAt: { $gte: desde } })
      .populate('solicitanteId', 'nombre').populate('publicacionId', 'titulo').lean(),
    Solicitud.find({ solicitanteId: yo, estado: { $in: ['aceptada', 'rechazada'] }, updatedAt: { $gte: desde } })
      .populate('oferenteId', 'nombre').populate('publicacionId', 'titulo').lean(),
    Solicitud.find({
      estado: 'aceptada',
      $or: [{ solicitanteId: yo }, { oferenteId: yo }],
      fechaPropuesta: { $gte: iso(ahora), $lte: limite }
    }).populate('publicacionId', 'titulo').lean(),
    Usuario.find({ siguiendo: yo, activo: true }).select('nombre siguiendoDesde').lean()
  ]);

  const vistas = yoDoc?.notifVistas ? new Date(yoDoc.notifVistas) : new Date(0);
  const items = [];

  // Reservas: solicitudes nuevas que recibí
  for (const s of recibidas) {
    items.push({
      tipo: 'reserva', titulo: 'Nueva solicitud de reserva',
      texto: `${s.solicitanteId?.nombre || 'Alguien'} quiere reservar “${s.publicacionId?.titulo || 'tu servicio'}”`,
      fecha: s.createdAt, url: '/ceti-servicios/views/marketplace.html'
    });
  }

  // Reservas: respuestas a las solicitudes que envié
  for (const s of respondidas) {
    items.push({
      tipo: 'reserva',
      titulo: s.estado === 'aceptada' ? 'Reserva aceptada' : 'Reserva rechazada',
      texto: `${s.oferenteId?.nombre || 'El oferente'} ${s.estado === 'aceptada' ? 'aceptó' : 'rechazó'} “${s.publicacionId?.titulo || 'tu solicitud'}”`,
      fecha: s.updatedAt, url: '/ceti-servicios/views/eventos.html'
    });
  }

  // Eventos con fecha cercana (reservas aceptadas, como cliente o como oferente)
  const hoy = iso(ahora);
  const manana = iso(new Date(ahora.getTime() + DIA));
  for (const s of cercanas) {
    const f = fechaEvento(s);
    if (!f || f < ahora) continue;
    const dia = s.fechaPropuesta === hoy ? 'hoy' : s.fechaPropuesta === manana ? 'mañana'
      : `el ${s.fechaPropuesta.split('-').reverse().slice(0, 2).join('/')}`;
    items.push({
      tipo: 'evento', titulo: 'Evento próximo',
      texto: `“${s.publicacionId?.titulo || 'Reserva'}” es ${dia}${s.horaPropuesta ? ` a las ${s.horaPropuesta}` : ''}`,
      // se "genera" al entrar en la ventana de aviso (o al aceptarse, si fue después)
      fecha: new Date(Math.max(new Date(s.updatedAt).getTime(), f.getTime() - DIAS_EVENTO_CERCANO * DIA)),
      url: '/ceti-servicios/views/eventos.html'
    });
  }

  // Seguidores nuevos (solo los que tienen fecha registrada)
  for (const u of seguidores) {
    const f = u.siguiendoDesde?.[String(yo)];
    if (!f || new Date(f) < desde) continue;
    items.push({
      tipo: 'seguidor', titulo: 'Nuevo seguidor', texto: `${u.nombre} empezó a seguirte`,
      fecha: f, url: `/ceti-servicios/views/perfil.html?id=${u._id}`
    });
  }

  items.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  items.forEach(i => { i.leida = new Date(i.fecha) <= vistas; });

  res.json({ noLeidas: items.filter(i => !i.leida).length, items: items.slice(0, 20) });
});

// POST /api/notificaciones/vistas  (al abrir la campana)
exports.marcarVistas = ah(async (req, res) => {
  await Usuario.updateOne({ _id: req.usuario._id }, { $set: { notifVistas: new Date() } });
  res.json({ ok: true });
});

// GET /api/notificaciones/pulso -> huella liviana de lo que puede cambiar (el front la consulta cada pocos segundos)
exports.pulso = ah(async (req, res) => {
  const yo = req.usuario._id;
  const mias = { $or: [{ oferenteId: yo }, { solicitanteId: yo }] };

  const [ultima, total, convs, seguidores] = await Promise.all([
    Solicitud.findOne(mias).sort({ updatedAt: -1 }).select('updatedAt').lean(),
    Solicitud.countDocuments(mias),
    Conversacion.find({ participantes: yo }).select('updatedAt noLeidos').lean(),
    Usuario.countDocuments({ siguiendo: yo, activo: true })
  ]);

  const ultimaConv = convs.reduce((m, c) => Math.max(m, new Date(c.updatedAt).getTime()), 0);
  const sinLeer = convs.reduce((n, c) => n + (Number(c.noLeidos?.[String(yo)]) || 0), 0);

  res.json({
    solicitudes: `${total}:${ultima ? new Date(ultima.updatedAt).getTime() : 0}`,
    chat: `${convs.length}:${ultimaConv}:${sinLeer}`,
    seguidores
  });
});