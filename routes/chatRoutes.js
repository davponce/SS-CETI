const router = require('express').Router();
const c = require('../controllers/chatController');
const { verificarToken } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');

router.use(verificarToken);
router.get('/', c.misConversaciones);
router.post('/directa/:id', validarId, c.directa);
router.get('/:id/mensajes', validarId, c.mensajes);
router.post('/:id/mensajes', validarId, c.enviar);

module.exports = router;