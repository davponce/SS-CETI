const mongoose = require('mongoose');

const mensajeSchema = new mongoose.Schema({
  conversacionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversacion', required: true, index: true },
  autorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  texto: { type: String, required: true, trim: true, maxlength: 1000 },
  tipo: { type: String, enum: ['texto', 'sistema'], default: 'texto' },
  leido: { type: Boolean, default: false },
  fechaLectura: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Mensaje', mensajeSchema);