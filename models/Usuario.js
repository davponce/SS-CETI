const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema({
  noRegistro: { type: String, required: [true, 'La matrícula es obligatoria'], unique: true, trim: true },
  nombre: { type: String, required: [true, 'El nombre es obligatorio'], trim: true, maxlength: 100 },
  correo: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false }, // hash bcrypt
  rol: { type: String, enum: ['estudiante', 'admin'], default: 'estudiante' },
  carrera: { type: String, trim: true, default: '' },
  semestre: { type: Number, min: 1, max: 12 },
  descripcion: { type: String, maxlength: 500, default: '' },
  habilidades: { type: [String], default: [] },
  contacto: { type: String, trim: true, default: '' },
  fotoUrl: { type: String, default: '' },
  calificacionPromedio: { type: Number, default: 0 },
  totalResenas: { type: Number, default: 0 },
  verificado: { type: Boolean, default: false },
  activo: { type: Boolean, default: true },
  guardados: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Publicacion' }],
  siguiendo: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' }], index: true },
  siguiendoDesde: { type: Map, of: Date, default: {} }, 
  notifVistas: { type: Date, default: null }           
}, { timestamps: true });

module.exports = mongoose.model('Usuario', usuarioSchema);