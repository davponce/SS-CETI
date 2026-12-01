const mongoose = require('mongoose');
const Publicacion = require('../models/Publicacion');
const Usuario = require('../models/Usuario');
const Categoria = require('../models/Categoria');
const ah = require('../middlewares/asyncHandler');
const { urlDe, borrarPorUrl, nombreLimpio, todos } = require('../middlewares/subirAdjuntos');
const Solicitud = require('../models/Solicitud');

const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// POST /api/publicaciones   (JSON, o multipart con "imagenes" y "archivos")
exports.crear = ah(async (req, res) => {
  const { categoriaId, tipo, titulo, descripcion, precio, unidadPrecio, disponibilidad, stock } = req.body;

  const subidos = todos(req);
  const imagenes = subidos.filter(f => f.fieldname === 'imagenes').map(urlDe);
  const archivos = subidos.filter(f => f.fieldname === 'archivos')
    .map(f => ({ nombre: nombreLimpio(f.originalname), url: urlDe(f), tamano: f.size }));
  const limpiar = () => borrarPorUrl([...imagenes, ...archivos.map(a => a.url)]);

  try {
    const cat = await Categoria.findOne({ _id: categoriaId, activo: true });
    if (!cat) {
      limpiar();
      return res.status(400).json({ mensaje: 'Categoría inexistente o inactiva' });
    }

    const pub = await Publicacion.create({
      usuarioId: req.usuario._id, categoriaId, tipo, titulo, descripcion,
      precio, unidadPrecio, disponibilidad, stock, imagenes, archivos
    });
    res.status(201).json(pub);
  } catch (err) {
    limpiar(); // no dejar archivos huérfanos si la publicación no se guardó
    throw err;
  }
});

const ORDENES = {
  relevancia: { createdAt: -1 },
  'precio-asc': { precio: 1, createdAt: -1 },
  'precio-desc': { precio: -1, createdAt: -1 },
  calificacion: { calificacionPromedio: -1, totalResenas: -1, createdAt: -1 }
};

const lista = (v) => [].concat(v ?? []).flatMap(x => String(x).split(',')).map(x => x.trim()).filter(Boolean);

exports.catalogo = ah(async (req, res) => {
  const { q, tipo, precioMin, precioMax, rating, orden } = req.query;
  const pagina = Math.max(parseInt(req.query.pagina) || 1, 1);
  const limite = Math.min(parseInt(req.query.limite) || 12, 50);

  const filtro = { estado: 'activa', activo: true };

  if (q && q.trim()) {
    const rx = new RegExp(escapar(q.trim()), 'i');
    filtro.$or = [{ titulo: rx }, { descripcion: rx }];
  }

  const categorias = lista(req.query.categoria);
  if (categorias.length) {
    if (!categorias.every(id => mongoose.isValidObjectId(id))) {
      return res.status(400).json({ mensaje: 'Categoría inválida' });
    }
    filtro.categoriaId = { $in: categorias };
  }

  if (tipo) filtro.tipo = tipo;
    if (req.query.usuario) {
    if (!mongoose.isValidObjectId(req.query.usuario)) return res.status(400).json({ mensaje: 'Usuario inválido' });
    filtro.usuarioId = req.query.usuario;
  }

  if (precioMin || precioMax) {
    filtro.precio = {};
    if (precioMin) filtro.precio.$gte = Number(precioMin);
    if (precioMax) filtro.precio.$lte = Number(precioMax);
  }

  const min = Number(rating);
  if (min >= 1 && min <= 5) filtro.calificacionPromedio = { $gte: min };

  // Filtros sobre el vendedor: se resuelven buscando los usuarios que cumplen
  const vendedor = lista(req.query.vendedor).filter(v => ['verificado', 'top'].includes(v));
  if (vendedor.length) {
    const fu = { activo: true };
    if (vendedor.includes('verificado')) fu.verificado = true;
    if (vendedor.includes('top')) fu.calificacionPromedio = { $gte: 4 };
    const ids = await Usuario.find(fu).distinct('_id');
    filtro.usuarioId = filtro.usuarioId ? (ids.some(id => String(id) === String(filtro.usuarioId)) ? filtro.usuarioId : { $in: [] }) : { $in: ids };
  }

  const [total, publicaciones] = await Promise.all([
    Publicacion.countDocuments(filtro),
    Publicacion.find(filtro)
      .populate('usuarioId', 'nombre carrera calificacionPromedio fotoUrl verificado')
      .populate('categoriaId', 'nombre')
      .sort(ORDENES[orden] || ORDENES.relevancia)
      .skip((pagina - 1) * limite)
      .limit(limite)
  ]);

  res.json({ total, pagina, paginas: Math.ceil(total / limite), publicaciones });
});

// GET /api/publicaciones/mias
exports.mias = ah(async (req, res) => {
  res.json(await Publicacion.find({ usuarioId: req.usuario._id }).populate('categoriaId', 'nombre').sort({ createdAt: -1 }));
});

// GET /api/publicaciones/:id
exports.obtener = ah(async (req, res) => {
  const pub = await Publicacion.findOne({ _id: req.params.id, activo: true })
    .populate('usuarioId', 'nombre carrera descripcion habilidades contacto calificacionPromedio totalResenas fotoUrl')
    .populate('categoriaId', 'nombre');
  if (!pub) return res.status(404).json({ mensaje: 'Publicación no encontrada' });
  res.json(pub);
});

// helper: busca una publicación que pertenece al usuario
const propia = async (req, res) => {
  const pub = await Publicacion.findById(req.params.id);
  if (!pub) { res.status(404).json({ mensaje: 'Publicación no encontrada' }); return null; }
  if (String(pub.usuarioId) !== String(req.usuario._id)) {
    res.status(403).json({ mensaje: 'No eres el dueño de esta publicación' }); return null;
  }
  return pub;
};

// PUT /api/publicaciones/:id
exports.actualizar = ah(async (req, res) => {
  const pub = await propia(req, res);
  if (!pub) return;

  if (req.body.categoriaId !== undefined && String(req.body.categoriaId) !== String(pub.categoriaId)) {
    const cat = await Categoria.findOne({ _id: req.body.categoriaId, activo: true });
    if (!cat) return res.status(400).json({ mensaje: 'Categoría inexistente o inactiva' });
  }

  const campos = ['categoriaId', 'tipo', 'titulo', 'descripcion', 'precio', 'unidadPrecio', 'disponibilidad', 'stock'];
  campos.forEach(c => { if (req.body[c] !== undefined) pub[c] = req.body[c]; });
  await pub.save();
  res.json(pub);
});

// PATCH /api/publicaciones/:id/estado   body: { estado: "pausada" | "activa" }
exports.cambiarEstado = ah(async (req, res) => {
  const { estado } = req.body;
  if (!['activa', 'pausada'].includes(estado)) return res.status(400).json({ mensaje: 'Estado inválido' });
  const pub = await propia(req, res);
  if (!pub) return;
  pub.estado = estado;
  await pub.save();
  res.json(pub);
});

// DELETE /api/publicaciones/:id
exports.eliminar = ah(async (req, res) => {
  const pub = await propia(req, res);
  if (!pub) return;

  // No se elimina si hay clientes esperando respuesta o con una cita por venir
  const hoy = new Date().toISOString().slice(0, 10);
  const abiertas = await Solicitud.countDocuments({
    publicacionId: pub._id,
    $or: [{ estado: 'pendiente' }, { estado: 'aceptada', fechaPropuesta: { $gte: hoy } }]
  });
  if (abiertas) {
    return res.status(409).json({
      mensaje: `Esta publicación tiene ${abiertas} reserva${abiertas > 1 ? 's' : ''} pendiente${abiertas > 1 ? 's' : ''} o por venir. Respóndelas o complétalas antes de eliminarla.`
    });
  }

  const adjuntos = [...pub.imagenes, ...pub.archivos.map(a => a.url)];
  await pub.deleteOne();
  await Usuario.updateMany({ guardados: pub._id }, { $pull: { guardados: pub._id } }); // la quita de los guardados de otros
  borrarPorUrl(adjuntos);
  res.json({ mensaje: 'Publicación eliminada' });
});

// ---- ADMIN ----
// PATCH /api/admin/publicaciones/:id/estado   body: { activo: false }
exports.adminCambiarEstado = ah(async (req, res) => {
  const { activo } = req.body;
  if (typeof activo !== 'boolean') return res.status(400).json({ mensaje: '"activo" debe ser booleano' });
  const pub = await Publicacion.findByIdAndUpdate(req.params.id, { activo }, { new: true });
  if (!pub) return res.status(404).json({ mensaje: 'Publicación no encontrada' });
  res.json(pub);
});