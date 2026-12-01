const Categoria = require('../models/Categoria');
const ah = require('../middlewares/asyncHandler');

// GET /api/categorias
exports.listar = ah(async (req, res) => {
  res.json(await Categoria.find({ activo: true }).sort({ nombre: 1 }));
});

// POST /api/categorias  (admin)
exports.crear = ah(async (req, res) => {
  const { nombre, descripcion } = req.body;
  if (!nombre) return res.status(400).json({ mensaje: 'El nombre es obligatorio' });
  res.status(201).json(await Categoria.create({ nombre, descripcion }));
});

// PUT /api/categorias/:id  (admin; también sirve para activar/desactivar)
exports.actualizar = ah(async (req, res) => {
  const { nombre, descripcion, activo } = req.body;
  const cat = await Categoria.findByIdAndUpdate(req.params.id, { nombre, descripcion, activo }, { new: true, runValidators: true });
  if (!cat) return res.status(404).json({ mensaje: 'Categoría no encontrada' });
  res.json(cat);
});