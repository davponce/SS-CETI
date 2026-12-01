const mongoose = require('mongoose');
const Usuario = require('../models/Usuario');
const Publicacion = require('../models/Publicacion');
const Categoria = require('../models/Categoria');
const ah = require('../middlewares/asyncHandler');
const fs = require('fs');
const path = require('path');
const { DIR } = require('../middlewares/subirFoto');
const { emitir } = require('../sockets');

const PREFIJO_FOTOS = '/ceti-servicios/uploads/fotos/';

const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.miPerfil = ah(async (req, res) => {
  res.json(req.usuario);
});

exports.actualizarPerfil = ah(async (req, res) => {
  const permitidos = ['nombre', 'carrera', 'semestre', 'descripcion', 'habilidades', 'contacto'];
  const cambios = {};
  permitidos.forEach(c => { if (req.body[c] !== undefined) cambios[c] = req.body[c]; });

  const usuario = await Usuario.findByIdAndUpdate(req.usuario._id, cambios, { new: true, runValidators: true });
  res.json(usuario);
});

exports.vendedores = ah(async (req, res) => {
  const { q, categoria, orden } = req.query;
  if (categoria && !mongoose.isValidObjectId(categoria)) {
    return res.status(400).json({ mensaje: 'Categoría inválida' });
  }

  const grupos = await Publicacion.aggregate([
    { $match: { estado: 'activa', activo: true } },
    { $group: { _id: '$usuarioId', categorias: { $addToSet: '$categoriaId' }, publicaciones: { $sum: 1 } } }
  ]);
  const filtrados = categoria
    ? grupos.filter(g => g.categorias.some(c => String(c) === categoria))
    : grupos;

  const filtroUsuario = { _id: { $in: filtrados.map(g => g._id) }, activo: true };
  if (q && q.trim()) filtroUsuario.nombre = new RegExp(escapar(q.trim()), 'i');

  const idsCategorias = [...new Set(filtrados.flatMap(g => g.categorias.map(String)))];
  const [usuarios, categorias] = await Promise.all([
    Usuario.find(filtroUsuario)
      .select('nombre carrera semestre descripcion fotoUrl calificacionPromedio totalResenas verificado')
      .lean(),
    Categoria.find({ _id: { $in: idsCategorias } }).select('nombre').lean()
  ]);

  const nombreCategoria = new Map(categorias.map(c => [String(c._id), c.nombre]));
  const infoPorUsuario = new Map(filtrados.map(g => [String(g._id), g]));

  const lista = usuarios.map(u => {
    const g = infoPorUsuario.get(String(u._id));
    return {
      ...u,
      publicaciones: g.publicaciones,
      categorias: g.categorias
        .map(c => ({ _id: c, nombre: nombreCategoria.get(String(c)) }))
        .filter(c => c.nombre)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    };
  });

  const ORDENES = {
    calificacion: (a, b) => b.calificacionPromedio - a.calificacionPromedio || b.totalResenas - a.totalResenas || a.nombre.localeCompare(b.nombre, 'es'),
    resenas: (a, b) => b.totalResenas - a.totalResenas || b.calificacionPromedio - a.calificacionPromedio || a.nombre.localeCompare(b.nombre, 'es'),
    nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es')
  };
  lista.sort(ORDENES[orden] || ORDENES.calificacion);

  res.json(lista);
});

// GET /api/usuarios/:id  (perfil público)
exports.verUsuario = ah(async (req, res) => {
  const usuario = await Usuario.findOne({ _id: req.params.id, activo: true })
    .select('-correo -noRegistro -activo -guardados')
    .lean();
  if (!usuario) return res.status(404).json({ mensaje: 'Usuario no encontrado' });

  const seguidores = await Usuario.countDocuments({ siguiendo: usuario._id, activo: true });
  const siguiendo = (usuario.siguiendo || []).length;
  delete usuario.siguiendo;

  res.json({
    ...usuario,
    seguidores,
    siguiendo,
    loSigo: req.usuario.siguiendo.some(i => String(i) === String(usuario._id))
  });
});

// POST /api/usuarios/:id/seguir
exports.seguir = ah(async (req, res) => {
  if (req.params.id === String(req.usuario._id)) {
    return res.status(400).json({ mensaje: 'No puedes seguirte a ti mismo' });
  }
  const objetivo = await Usuario.findOne({ _id: req.params.id, activo: true }).select('_id');
  if (!objetivo) return res.status(404).json({ mensaje: 'Usuario no encontrado' });

  const yaLoSigue = req.usuario.siguiendo.some(id => String(id) === String(objetivo._id));
  if (!yaLoSigue) {
    await Usuario.updateOne({ _id: req.usuario._id }, {
      $addToSet: { siguiendo: objetivo._id },
      $set: { [`siguiendoDesde.${objetivo._id}`]: new Date() }
    });
    emitir(objetivo._id, 'seguidores-cambiaron');
  }
  res.json({ loSigo: true, seguidores: await Usuario.countDocuments({ siguiendo: objetivo._id, activo: true }) });
});

// DELETE /api/usuarios/:id/seguir
exports.dejarDeSeguir = ah(async (req, res) => {
  await Usuario.updateOne({ _id: req.usuario._id }, {
    $pull: { siguiendo: req.params.id },
    $unset: { [`siguiendoDesde.${req.params.id}`]: '' }
  });
  emitir(req.params.id, 'seguidores-cambiaron');
  res.json({ loSigo: false, seguidores: await Usuario.countDocuments({ siguiendo: req.params.id, activo: true }) });
});

// GET /api/usuarios/:id/conexiones  -> { seguidores: [...], siguiendo: [...] }
exports.conexiones = ah(async (req, res) => {
  const u = await Usuario.findOne({ _id: req.params.id, activo: true }).select('siguiendo').lean();
  if (!u) return res.status(404).json({ mensaje: 'Usuario no encontrado' });

  const campos = 'nombre carrera semestre fotoUrl verificado';
  const [seguidores, siguiendo] = await Promise.all([
    Usuario.find({ siguiendo: u._id, activo: true }).select(campos).sort({ nombre: 1 }).lean(),
    Usuario.find({ _id: { $in: u.siguiendo || [] }, activo: true }).select(campos).sort({ nombre: 1 }).lean()
  ]);

  const mios = new Set(req.usuario.siguiendo.map(String));
  const marcar = (lista) => lista.map(x => ({ ...x, loSigo: mios.has(String(x._id)), soyYo: String(x._id) === String(req.usuario._id) }));
  res.json({ seguidores: marcar(seguidores), siguiendo: marcar(siguiendo) });
});

// GET /api/usuarios/:id/portafolio  -> imágenes y archivos de sus publicaciones
exports.portafolio = ah(async (req, res) => {
  const propio = req.params.id === String(req.usuario._id);
  const filtro = { usuarioId: req.params.id, activo: true };
  if (!propio) filtro.estado = 'activa'; // las pausadas solo las ve su dueño

  const pubs = await Publicacion.find(filtro)
    .select('titulo imagenes archivos createdAt')
    .sort({ createdAt: -1 })
    .lean();

  const imagenes = [];
  const archivos = [];
  pubs.forEach(p => {
    const base = { publicacionId: p._id, titulo: p.titulo, fecha: p.createdAt };
    (p.imagenes || []).forEach(url => imagenes.push({ ...base, url }));
    (p.archivos || []).forEach(a => archivos.push({ ...base, ...a }));
  });
  res.json({ imagenes, archivos });
});

// GET /api/usuarios/me/guardados
exports.guardados = ah(async (req, res) => {
  const u = await Usuario.findById(req.usuario._id).populate({
    path: 'guardados',
    match: { estado: 'activa', activo: true },
    populate: [
      { path: 'usuarioId', select: 'nombre carrera calificacionPromedio fotoUrl verificado' },
      { path: 'categoriaId', select: 'nombre' }
    ]
  });
  res.json(u.guardados.reverse()); // los más recientes primero
});

// POST /api/usuarios/me/guardados/:id
exports.guardar = ah(async (req, res) => {
  const pub = await Publicacion.findOne({ _id: req.params.id, activo: true });
  if (!pub) return res.status(404).json({ mensaje: 'Publicación no encontrada' });
  await Usuario.updateOne({ _id: req.usuario._id }, { $addToSet: { guardados: pub._id } });
  res.json({ guardado: true });
});

// DELETE /api/usuarios/me/guardados/:id
exports.quitar = ah(async (req, res) => {
  await Usuario.updateOne({ _id: req.usuario._id }, { $pull: { guardados: req.params.id } });
  res.json({ guardado: false });
});


// POST /api/usuarios/me/foto   (multipart, campo "foto")
exports.subirFoto = ah(async (req, res) => {
  if (!req.file) return res.status(400).json({ mensaje: 'Selecciona una imagen' });

  const anterior = req.usuario.fotoUrl;
  const usuario = await Usuario.findByIdAndUpdate(
    req.usuario._id, { fotoUrl: PREFIJO_FOTOS + req.file.filename }, { new: true }
  );
  // Borra la foto anterior si era una subida nuestra
  if (anterior?.startsWith(PREFIJO_FOTOS)) fs.unlink(path.join(DIR, path.basename(anterior)), () => {});
  res.json(usuario);
});

// GET /api/usuarios/buscar?q=
//  Personas activas cuyo nombre, carrera o habilidades coinciden (sin incluirte a ti)
exports.buscar = ah(async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.json([]);

  const rx = new RegExp(escapar(q), 'i');
  const usuarios = await Usuario.find({
    activo: true,
    _id: { $ne: req.usuario._id },
    $or: [{ nombre: rx }, { carrera: rx }, { habilidades: rx }]
  })
    .select('nombre carrera semestre fotoUrl calificacionPromedio totalResenas')
    .sort({ nombre: 1 })
    .limit(8)
    .lean();

  // Cuántas publicaciones activas tiene cada una
  const conteos = await Publicacion.aggregate([
    { $match: { usuarioId: { $in: usuarios.map(u => u._id) }, estado: 'activa', activo: true } },
    { $group: { _id: '$usuarioId', n: { $sum: 1 } } }
  ]);
  const porUsuario = new Map(conteos.map(c => [String(c._id), c.n]));

  res.json(usuarios.map(u => ({ ...u, publicaciones: porUsuario.get(String(u._id)) || 0 })));
});

// ---- ADMIN ----
// GET /api/admin/usuarios
exports.listarUsuarios = ah(async (req, res) => {
  const usuarios = await Usuario.find().sort({ createdAt: -1 });
  res.json(usuarios);
});

// PATCH /api/admin/usuarios/:id/estado   body: { activo: false }
exports.cambiarEstadoUsuario = ah(async (req, res) => {
  const { activo } = req.body;
  if (typeof activo !== 'boolean') return res.status(400).json({ mensaje: '"activo" debe ser booleano' });
  if (req.params.id === String(req.usuario._id)) {
    return res.status(400).json({ mensaje: 'No puedes desactivarte a ti mismo' });
  }
  const usuario = await Usuario.findByIdAndUpdate(req.params.id, { activo }, { new: true });
  if (!usuario) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
  res.json(usuario);
});