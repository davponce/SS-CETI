const router = require('express').Router();
const c = require('../controllers/authController');
const { verificarToken } = require('../middlewares/auth');

router.post('/registro', c.registrar);
router.get('/verificar/:token', c.verificarCorreo);
router.post('/reenviar-verificacion', c.reenviarVerificacion);
router.post('/login', c.login);
router.post('/logout', verificarToken, c.logout);
router.post('/solicitar-accion', verificarToken, c.solicitarAccion);
router.post('/accion', c.ejecutarAccion);

module.exports = router;