const router = require('express').Router();
const c = require('../controllers/usuarioController');
const { verificarToken } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');
const subirFoto = require('../middlewares/subirFoto');

router.use(verificarToken);
router.get('/me', c.miPerfil);
router.get('/me/guardados', c.guardados);
router.get('/buscar', c.buscar);
router.post('/me/guardados/:id', validarId, c.guardar);
router.delete('/me/guardados/:id', validarId, c.quitar);
router.put('/me', c.actualizarPerfil);
router.post('/me/foto', subirFoto, c.subirFoto);
router.get('/vendedores', c.vendedores);
router.get('/:id', validarId, c.verUsuario);
router.get('/:id/conexiones', validarId, c.conexiones);
router.get('/:id/portafolio', validarId, c.portafolio);
router.post('/:id/seguir', validarId, c.seguir);
router.delete('/:id/seguir', validarId, c.dejarDeSeguir);

module.exports = router;