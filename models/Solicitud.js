const mongoose = require('mongoose');

const solicitudSchema = new mongoose.Schema({
  publicacionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Publicacion', required: true },
  solicitanteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  oferenteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  mensaje: { type: String, trim: true, maxlength: 500, default: '' },
  fechaPropuesta: { type: String, default: '' }, // "2026-11-20"
  horaPropuesta: { type: String, default: '' },  // "15:00"
  estado: { type: String, enum: ['pendiente', 'aceptada', 'rechazada', 'completada'], default: 'pendiente' }
}, { timestamps: true });

solicitudSchema.index({ solicitanteId: 1, createdAt: -1 });
solicitudSchema.index({ oferenteId: 1, createdAt: -1 });

module.exports = mongoose.model('Solicitud', solicitudSchema);