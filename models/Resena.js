const mongoose = require('mongoose');

const resenaSchema = new mongoose.Schema({
  solicitudId: { type: mongoose.Schema.Types.ObjectId, ref: 'Solicitud', required: true, unique: true }, // 1 reseña por solicitud
  publicacionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Publicacion', required: true, index: true },
  autorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  oferenteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true, index: true },
  calificacion: { type: Number, required: true, min: [1, 'Mínimo 1'], max: [5, 'Máximo 5'] },
  comentario: { type: String, trim: true, maxlength: 500, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Resena', resenaSchema);