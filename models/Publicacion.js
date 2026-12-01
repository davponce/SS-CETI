const mongoose = require('mongoose');

const disponibilidadSchema = new mongoose.Schema({
  dia: { type: String, enum: ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'], required: true },
  horaInicio: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/, required: true }, // "14:00"
  horaFin: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/, required: true }
}, { _id: false });

const publicacionSchema = new mongoose.Schema({
  usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true, index: true },
  categoriaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Categoria', required: true, index: true },
  tipo: { type: String, enum: ['servicio', 'producto'], required: true },
  titulo: { type: String, required: [true, 'El título es obligatorio'], trim: true, maxlength: 120 },
  descripcion: { type: String, required: [true, 'La descripción es obligatoria'], trim: true, maxlength: 1000 },
  precio: { type: Number, required: true, min: [0, 'El precio no puede ser negativo'] },
  unidadPrecio: { type: String, enum: ['hora', 'proyecto', 'sesion', 'pieza'], default: 'proyecto' },
  disponibilidad: { type: [disponibilidadSchema], default: [] },
  stock: { type: Number, min: 0 },
  imagenes: { type: [String], default: [] },
  archivos: {
    type: [{ nombre: String, url: String, tamano: Number, _id: false }],
    default: []
  },
  calificacionPromedio: { type: Number, default: 0 },
  totalResenas: { type: Number, default: 0 },
  estado: { type: String, enum: ['activa', 'pausada'], default: 'activa' }, // la controla el dueño
  activo: { type: Boolean, default: true }                                   // la controla el admin
}, { timestamps: true });

module.exports = mongoose.model('Publicacion', publicacionSchema);