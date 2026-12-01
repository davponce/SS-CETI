const Conversacion = require('../models/Conversacion');
const Mensaje = require('../models/Mensaje');
const Usuario = require('../models/Usuario');
const ah = require('../middlewares/asyncHandler');
const { emitir } = require('../sockets');

const obtenerConv = async (req, res) => {
  const conv = await Conversacion.findById(req.params.id);
  if (!conv) { res.status(404).json({ mensaje: 'Conversación no encontrada' }); return null; }
  if (!conv.participantes.some(p => String(p) === String(req.usuario._id))) {
    res.status(403).json({ mensaje: 'No participas en esta conversación' }); return null;
  }
  return conv;
};

// GET /api/chat
exports.misConversaciones = ah(async (req, res) => {
  res.json(await Conversacion.find({ participantes: req.usuario._id })
    .populate('participantes', 'nombre fotoUrl')
    .populate('publicacionId', 'titulo')
    .sort({ updatedAt: -1 }));
});

// GET /api/chat/:id/mensajes  (marca como leídos)
exports.mensajes = ah(async (req, res) => {
  const conv = await obtenerConv(req, res);
  if (!conv) return;

  await Mensaje.updateMany(
    { conversacionId: conv._id, autorId: { $ne: req.usuario._id }, leido: false },
    { leido: true, fechaLectura: new Date() }
  );
  const tenia = Number(conv.noLeidos?.get(String(req.usuario._id))) > 0;
  await Conversacion.updateOne({ _id: conv._id }, { $set: { [`noLeidos.${req.usuario._id}`]: 0 } });
  if (tenia) emitir([req.usuario._id], 'mensajes-cambiaron');

  res.json(await Mensaje.find({ conversacionId: conv._id }).sort({ createdAt: 1 }));
});

// POST /api/chat/:id/mensajes   body: { texto }
exports.enviar = ah(async (req, res) => {
  const conv = await obtenerConv(req, res);
  if (!conv) return;
  if (conv.estado !== 'activa') return res.status(400).json({ mensaje: 'Conversación cerrada' });

  const texto = (req.body.texto || '').trim();
  if (!texto) return res.status(400).json({ mensaje: 'El mensaje no puede estar vacío' });

  const msg = await Mensaje.create({ conversacionId: conv._id, autorId: req.usuario._id, texto });

  const incrementos = {};
  conv.participantes
    .filter(p => String(p) !== String(req.usuario._id))
    .forEach(p => { incrementos[`noLeidos.${p}`] = 1; });

  await Conversacion.updateOne({ _id: conv._id }, {
    $set: { ultimoMensaje: { texto, autorId: req.usuario._id, fecha: msg.createdAt } },
    $inc: incrementos
  });

  emitir(conv.participantes, 'mensajes-cambiaron');
  res.status(201).json(msg);
});

// POST /api/chat/directa/:id   (abre o crea el chat directo con otra persona)
exports.directa = ah(async (req, res) => {
  const yo = String(req.usuario._id);
  if (req.params.id === yo) return res.status(400).json({ mensaje: 'No puedes escribirte a ti mismo' });

  const otro = await Usuario.findOne({ _id: req.params.id, activo: true }).select('_id nombre fotoUrl');
  if (!otro) return res.status(404).json({ mensaje: 'Usuario no encontrado' });

  const parejaKey = [yo, String(otro._id)].sort().join('_');
  const conv = await Conversacion.findOneAndUpdate(
    { parejaKey },
    { $setOnInsert: { parejaKey, participantes: [req.usuario._id, otro._id] } },
    { upsert: true, new: true }
  );
  res.json({ _id: conv._id, usuario: otro });
});