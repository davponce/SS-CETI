const router = require('express').Router();
const usuarios = require('../controllers/usuarioController');
const publicaciones = require('../controllers/publicacionController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');

router.use(verificarToken, soloAdmin);
router.get('/usuarios', usuarios.listarUsuarios);
router.patch('/usuarios/:id/estado', validarId, usuarios.cambiarEstadoUsuario);
router.patch('/publicaciones/:id/estado', validarId, publicaciones.adminCambiarEstado);

module.exports = router;