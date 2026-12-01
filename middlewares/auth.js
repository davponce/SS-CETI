const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');

exports.verificarToken = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ mensaje: 'Token requerido' });
    }
    const payload = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    if (payload.proposito) return res.status(401).json({ mensaje: 'Token inválido' });

    const usuario = await Usuario.findById(payload.id);
    if (!usuario || !usuario.activo) {
      return res.status(401).json({ mensaje: 'Usuario no válido o desactivado' });
    }
    req.usuario = usuario;
    next();
  } catch {
    res.status(401).json({ mensaje: 'Token inválido o expirado' });
  }
};

exports.soloAdmin = (req, res, next) => {
  if (req.usuario?.rol !== 'admin') {
    return res.status(403).json({ mensaje: 'Acceso solo para administradores' });
  }
  next();
};