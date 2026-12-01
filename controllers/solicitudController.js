const Solicitud = require('../models/Solicitud');
const Publicacion = require('../models/Publicacion');
const Conversacion = require('../models/Conversacion');
const Mensaje = require('../models/Mensaje');
const Resena = require('../models/Resena');
const ah = require('../middlewares/asyncHandler');
const { emitir } = require('../sockets');

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']; // índice = getUTCDay()

function validarHorario(pub, fecha, hora) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) return 'Elige una fecha válida';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora || '')) return 'Elige una hora válida';

  const f = new Date(`${fecha}T00:00:00Z`);
  if (isNaN(f) || f.toISOString().slice(0, 10) !== fecha) return 'La fecha no existe';

  // No se permiten fechas pasadas (con un día de margen por la zona horaria del cliente)
  const ayer = new Date(); ayer.setUTCHours(0, 0, 0, 0); ayer.setUTCDate(ayer.getUTCDate() - 1);
  if (f < ayer) return 'La fecha no puede estar en el pasado';

  // Si el oferente definió horarios, la propuesta debe caer dentro de alguno
  if (pub.disponibilidad?.length) {
    const dia = DIAS_SEMANA[f.getUTCDay()];
    const cabe = pub.disponibilidad.some(d => d.dia === dia && hora >= d.horaInicio && hora < d.horaFin);
    if (!cabe) return 'Ese día y hora no están dentro de la disponibilidad del servicio';
  }
  return null;
}

exports.crear = ah(async (req, res) => {
  const { publicacionId, mensaje, fechaPropuesta, horaPropuesta } = req.body;

  const pub = await Publicacion.findOne({ _id: publicacionId, estado: 'activa', activo: true });
  if (!pub) return res.status(404).json({ mensaje: 'Publicación no disponible' });
  if (String(pub.usuarioId) === String(req.usuario._id)) {
    return res.status(400).json({ mensaje: 'No puedes solicitar tu propia publicación' });
  }

  const errorHorario = validarHorario(pub, fechaPropuesta, horaPropuesta);
  if (errorHorario) return res.status(400).json({ mensaje: errorHorario });

  const duplicada = await Solicitud.findOne({ publicacionId, solicitanteId: req.usuario._id, estado: { $in: ['pendiente', 'aceptada'] } });
  if (duplicada) return res.status(409).json({ mensaje: 'Ya tienes una solicitud activa para esta publicación' });

  const solicitud = await Solicitud.create({
    publicacionId, solicitanteId: req.usuario._id, oferenteId: pub.usuarioId,
    mensaje, fechaPropuesta, horaPropuesta
  });
  emitir([solicitud.oferenteId, solicitud.solicitanteId], 'solicitudes-cambiaron');
  res.status(201).json(solicitud);
});

// Agrega a cada solicitud su reseña (o null)
const conResena = async (solicitudes) => {
  const resenas = await Resena.find({ solicitudId: { $in: solicitudes.map(s => s._id) } })
    .select('solicitudId calificacion comentario')
    .lean();
  const porSolicitud = new Map(resenas.map(r => [String(r.solicitudId), r]));
  return solicitudes.map(s => ({ ...s, resena: porSolicitud.get(String(s._id)) || null }));
};

// GET /api/solicitudes/enviadas  (como solicitante)
exports.enviadas = ah(async (req, res) => {
  const solicitudes = await Solicitud.find({ solicitanteId: req.usuario._id })
    .populate('publicacionId', 'titulo precio unidadPrecio tipo imagenes')
    .populate('oferenteId', 'nombre')
    .sort({ createdAt: -1 })
    .lean();
  res.json(await conResena(solicitudes));
});

// GET /api/solicitudes/recibidas  (como oferente)
exports.recibidas = ah(async (req, res) => {
  const solicitudes = await Solicitud.find({ oferenteId: req.usuario._id })
    .populate('publicacionId', 'titulo precio unidadPrecio tipo imagenes')
    .populate('solicitanteId', 'nombre carrera contacto')
    .sort({ createdAt: -1 })
    .lean();
  res.json(await conResena(solicitudes));
});

const transiciones = { pendiente: ['aceptada', 'rechazada'], aceptada: ['completada'] };

exports.cambiarEstado = ah(async (req, res) => {
  const { estado } = req.body;
  const solicitud = await Solicitud.findById(req.params.id);
  if (!solicitud) return res.status(404).json({ mensaje: 'Solicitud no encontrada' });
  if (String(solicitud.oferenteId) !== String(req.usuario._id)) {
    return res.status(403).json({ mensaje: 'Solo el oferente puede cambiar el estado' });
  }
  if (!(transiciones[solicitud.estado] || []).includes(estado)) {
    return res.status(400).json({ mensaje: `No se puede pasar de "${solicitud.estado}" a "${estado}"` });
  }

  if (estado === 'aceptada' && solicitud.fechaPropuesta) {
    const choque = await Solicitud.findOne({
      _id: { $ne: solicitud._id }, oferenteId: solicitud.oferenteId, estado: 'aceptada',
      fechaPropuesta: solicitud.fechaPropuesta, horaPropuesta: solicitud.horaPropuesta
    });
    if (choque) return res.status(409).json({ mensaje: 'Ya aceptaste otra reserva para ese día y hora' });
  }

  solicitud.estado = estado;
  await solicitud.save();

  if (estado === 'aceptada') {
    const conv = await Conversacion.findOneAndUpdate(
      { solicitudId: solicitud._id },
      { $setOnInsert: {
          solicitudId: solicitud._id,
          publicacionId: solicitud.publicacionId,
          participantes: [solicitud.oferenteId, solicitud.solicitanteId]
      } },
      { upsert: true, new: true }
    );
    await Mensaje.create({ conversacionId: conv._id, autorId: req.usuario._id, tipo: 'sistema', texto: 'Solicitud aceptada. ¡Ya pueden coordinarse!' });
  }
    emitir([solicitud.oferenteId, solicitud.solicitanteId], 'solicitudes-cambiaron');
  if (estado === 'aceptada') emitir([solicitud.oferenteId, solicitud.solicitanteId], 'mensajes-cambiaron'); // se crea el chat
  res.json(solicitud);
});