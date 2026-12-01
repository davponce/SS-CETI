const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const ah = require('../middlewares/asyncHandler');
const crypto = require('crypto');
const Publicacion = require('../models/Publicacion');
const { enviarVerificacion, enviarAccion } = require('../config/mailer');

const correoRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const dominioPermitido = (correo) => {
  const dominio = correo.split('@')[1];
  const permitido = process.env.ALLOWED_EMAIL_DOMAIN.toLowerCase();
  return dominio === permitido || dominio.endsWith('.' + permitido);
};

// Genera el token (1 día) y envía el enlace de verificación al correo del usuario
const enviarEnlaceVerificacion = (usuario) => {
  const token = jwt.sign({ id: usuario._id, proposito: 'verificar' }, process.env.JWT_SECRET, { expiresIn: '1d' });
  const enlace = `${process.env.BASE_URL}/api/auth/verificar/${token}`;
  return enviarVerificacion(usuario.correo, usuario.nombre, enlace);
};

// Evita usar el reenvío para llenar de correos un buzón (1 por minuto por correo)
const ultimoReenvio = new Map();

// POST /api/auth/registro
exports.registrar = ah(async (req, res) => {
  let { noRegistro, nombre, correo, password, carrera, semestre } = req.body;

  if (!noRegistro || !nombre || !correo || !password) {
    return res.status(400).json({ mensaje: 'Matrícula, nombre, correo y contraseña son obligatorios' });
  }
  correo = correo.toLowerCase().trim();
  if (!correoRegex.test(correo)) return res.status(400).json({ mensaje: 'Correo inválido' });
  if (!dominioPermitido(correo)) {
    return res.status(403).json({ mensaje: 'Solo se permiten correos institucionales del CETI' });
  }
  if (password.length < 8) {
    return res.status(400).json({ mensaje: 'La contraseña debe tener al menos 8 caracteres' });
  }

  const existe = await Usuario.findOne({ $or: [{ correo }, { noRegistro }] });
  if (existe) return res.status(409).json({ mensaje: 'Ya existe un usuario con esa matrícula o correo' });

  const hash = await bcrypt.hash(password, 10);
  const usuario = await Usuario.create({ noRegistro, nombre, correo, password: hash, carrera, semestre });

  try {
    await enviarEnlaceVerificacion(usuario);
  } catch (err) {
    // Sin correo no hay forma de verificar: se borra el usuario para que pueda reintentar
    await Usuario.findByIdAndDelete(usuario._id);
    console.error('Error al enviar correo:', err.message);
    return res.status(502).json({ mensaje: 'No se pudo enviar el correo de verificación. Intenta de nuevo.' });
  }

  res.status(201).json({
    mensaje: 'Registro exitoso. Te enviamos un enlace de verificación a tu correo institucional.'
  });
});

// GET /api/auth/verificar/:token
exports.verificarCorreo = ah(async (req, res) => {
  let payload;
  try {
    payload = jwt.verify(req.params.token, process.env.JWT_SECRET);
  } catch {
    return res.redirect('/?verificado=0');
  }
  if (payload.proposito !== 'verificar') return res.redirect('/?verificado=0');

  await Usuario.findByIdAndUpdate(payload.id, { verificado: true });
  res.redirect('/?verificado=1');
});

// POST /api/auth/reenviar-verificacion
exports.reenviarVerificacion = ah(async (req, res) => {
  const correo = String(req.body.correo || '').toLowerCase().trim();
  if (!correo) return res.status(400).json({ mensaje: 'El correo es obligatorio' });

  const previo = ultimoReenvio.get(correo);
  if (previo && Date.now() - previo < 60000) {
    return res.status(429).json({ mensaje: 'Espera un minuto antes de pedir otro enlace.' });
  }
  ultimoReenvio.set(correo, Date.now());

  // Misma respuesta exista o no la cuenta, para no revelar quién está registrado
  const usuario = await Usuario.findOne({ correo });
  if (usuario && !usuario.verificado) {
    try {
      await enviarEnlaceVerificacion(usuario);
    } catch (err) {
      console.error('Error al reenviar correo:', err.message);
      return res.status(502).json({ mensaje: 'No se pudo enviar el correo. Intenta de nuevo.' });
    }
  }

  res.json({ mensaje: 'Si el correo está registrado y sin verificar, te enviamos un nuevo enlace.' });
});

// POST /api/auth/login
exports.login = ah(async (req, res) => {
  const { correo, password } = req.body;
  if (!correo || !password) return res.status(400).json({ mensaje: 'Correo y contraseña son obligatorios' });

  const usuario = await Usuario.findOne({ correo: correo.toLowerCase().trim() }).select('+password');
  if (!usuario || !(await bcrypt.compare(password, usuario.password))) {
    return res.status(401).json({ mensaje: 'Credenciales incorrectas' });
  }
  if (!usuario.activo) return res.status(403).json({ mensaje: 'Cuenta desactivada' });
  if (!usuario.verificado) return res.status(403).json({ mensaje: 'Debes verificar tu correo antes de iniciar sesión' });

  const token = jwt.sign({ id: usuario._id, rol: usuario.rol }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || '7d'
  });

  res.json({
    token,
    usuario: { id: usuario._id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol }
  });
});

// POST /api/auth/logout  (JWT es stateless: el cliente borra el token)
exports.logout = (req, res) => {
  res.json({ mensaje: 'Sesión cerrada. Elimina el token en el cliente.' });
};

const ACCIONES = ['cambiar-password', 'desactivar-cuenta'];
const huella = (hash) => crypto.createHash('sha256').update(hash).digest('hex').slice(0, 16);
const ultimaAccion = new Map(); // 1 enlace por minuto por usuario

// POST /api/auth/solicitar-accion   (con sesión)   body: { accion }
exports.solicitarAccion = ah(async (req, res) => {
  const { accion } = req.body;
  if (!ACCIONES.includes(accion)) return res.status(400).json({ mensaje: 'Acción inválida' });

  const id = String(req.usuario._id);
  const previo = ultimaAccion.get(id);
  if (previo && Date.now() - previo < 60000) {
    return res.status(429).json({ mensaje: 'Espera un minuto antes de pedir otro enlace.' });
  }
  ultimaAccion.set(id, Date.now());

  const u = await Usuario.findById(id).select('+password');
  const token = jwt.sign({ id, proposito: accion, pv: huella(u.password) }, process.env.JWT_SECRET, { expiresIn: '30m' });
  const enlace = `${process.env.BASE_URL}/ceti-servicios/views/accion.html#${token}`;

  try {
    await enviarAccion(u.correo, u.nombre, accion, enlace);
  } catch (err) {
    ultimaAccion.delete(id);
    console.error('Error al enviar correo:', err.message);
    return res.status(502).json({ mensaje: 'No se pudo enviar el correo. Intenta de nuevo.' });
  }
  res.json({ mensaje: `Te enviamos un enlace a ${u.correo}. Vence en 30 minutos.` });
});

// POST /api/auth/accion   (pública, la autoriza el token del correo)   body: { token, nueva? }
exports.ejecutarAccion = ah(async (req, res) => {
  const { token, nueva } = req.body;
  const invalido = () => res.status(400).json({ mensaje: 'El enlace es inválido o ya venció. Pide uno nuevo desde Preferencias.' });

  let payload;
  try { payload = jwt.verify(String(token), process.env.JWT_SECRET); } catch { return invalido(); }
  if (!ACCIONES.includes(payload.proposito)) return invalido();

  const u = await Usuario.findById(payload.id).select('+password');
  if (!u || !u.activo || huella(u.password) !== payload.pv) return invalido(); // ya usado

  if (payload.proposito === 'cambiar-password') {
    if (!nueva || nueva.length < 8) return res.status(400).json({ mensaje: 'La contraseña debe tener al menos 8 caracteres' });
    u.password = await bcrypt.hash(nueva, 10);
    await u.save();
    return res.json({ mensaje: 'Contraseña actualizada. Ya puedes iniciar sesión con la nueva.' });
  }

  u.activo = false;
  await u.save();
  await Publicacion.updateMany({ usuarioId: u._id }, { estado: 'pausada' });
  res.json({ mensaje: 'Tu cuenta fue desactivada.' });
});