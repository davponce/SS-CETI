const mongoose = require('mongoose');

const conversacionSchema = new mongoose.Schema({
  solicitudId: { type: mongoose.Schema.Types.ObjectId, ref: 'Solicitud', unique: true, sparse: true }, // solo en chats de una reserva
  publicacionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Publicacion' },
  parejaKey: { type: String, unique: true, sparse: true }, // chat directo: "idA_idB" (ids ordenados)
  participantes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' }],
  ultimoMensaje: {
    texto: String,
    autorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    fecha: Date
  },
  noLeidos: { type: Map, of: Number, default: {} }, // { "<idUsuario>": 3 }
  estado: { type: String, enum: ['activa', 'cerrada'], default: 'activa' }
}, { timestamps: true });

conversacionSchema.index({ participantes: 1, updatedAt: -1 });

module.exports = mongoose.model('Conversacion', conversacionSchema);