const Resena = require('../models/Resena');
const Solicitud = require('../models/Solicitud');
const Publicacion = require('../models/Publicacion');
const Usuario = require('../models/Usuario');
const ah = require('../middlewares/asyncHandler');

const recalcular = async (Modelo, campoFiltro, id) => {
  const [r] = await Resena.aggregate([
    { $match: { [campoFiltro]: id } },
    { $group: { _id: null, promedio: { $avg: '$calificacion' }, total: { $sum: 1 } } }
  ]);
  await Modelo.findByIdAndUpdate(id, {
    calificacionPromedio: r ? Math.round(r.promedio * 10) / 10 : 0,
    totalResenas: r ? r.total : 0
  });
};

// ¿Ya pasó la fecha y hora de la reserva? (hora del servidor)
const yaOcurrio = (s) => {
  if (!s.fechaPropuesta) return false;
  const [y, m, d] = s.fechaPropuesta.split('-').map(Number);
  const [h, mi] = (s.horaPropuesta || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, h, mi) <= new Date();
};

// POST /api/resenas   body: { solicitudId, calificacion (1-5), comentario }
exports.crear = ah(async (req, res) => {
  const { solicitudId, comentario } = req.body;
  const calificacion = Number(req.body.calificacion);
  if (!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5) {
    return res.status(400).json({ mensaje: 'La calificación debe ser un número entero de 1 a 5' });
  }

  const solicitud = await Solicitud.findById(solicitudId);
  if (!solicitud) return res.status(404).json({ mensaje: 'Solicitud no encontrada' });
  if (String(solicitud.solicitanteId) !== String(req.usuario._id)) {
    return res.status(403).json({ mensaje: 'Solo el solicitante puede reseñar' });
  }
  // Se puede reseñar lo ya completado, o una reserva aceptada cuya fecha ya pasó
  const reseñable = solicitud.estado === 'completada' || (solicitud.estado === 'aceptada' && yaOcurrio(solicitud));
  if (!reseñable) {
    return res.status(400).json({ mensaje: 'Solo puedes reseñar servicios o productos que ya ocurrieron' });
  }
  if (await Resena.findOne({ solicitudId })) {
    return res.status(409).json({ mensaje: 'Esta solicitud ya fue reseñada' });
  }

  const resena = await Resena.create({
    solicitudId, calificacion, comentario,
    publicacionId: solicitud.publicacionId,
    autorId: req.usuario._id,
    oferenteId: solicitud.oferenteId
  });

  // Reseñarla la cierra: pasa a "completada"
  if (solicitud.estado !== 'completada') {
    solicitud.estado = 'completada';
    await solicitud.save();
  }

  await recalcular(Publicacion, 'publicacionId', solicitud.publicacionId);
  await recalcular(Usuario, 'oferenteId', solicitud.oferenteId);

  res.status(201).json(resena);
});

// GET /api/resenas/publicacion/:id
exports.porPublicacion = ah(async (req, res) => {
  res.json(await Resena.find({ publicacionId: req.params.id })
    .populate('autorId', 'nombre fotoUrl')
    .sort({ createdAt: -1 }));
});

// GET /api/resenas/usuario/:id  (reseñas que ha recibido una persona)
exports.porUsuario = ah(async (req, res) => {
  res.json(await Resena.find({ oferenteId: req.params.id })
    .populate('autorId', 'nombre fotoUrl')
    .populate('publicacionId', 'titulo')
    .sort({ createdAt: -1 })
    .limit(100));
});