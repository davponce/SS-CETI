const router = require('express').Router();
const c = require('../controllers/solicitudController');
const { verificarToken } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');

router.use(verificarToken);
router.post('/', c.crear);
router.get('/enviadas', c.enviadas);
router.get('/recibidas', c.recibidas);
router.patch('/:id/estado', validarId, c.cambiarEstado);

module.exports = router;