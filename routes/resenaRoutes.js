const router = require('express').Router();
const c = require('../controllers/resenaController');
const { verificarToken } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');

router.use(verificarToken);
router.post('/', c.crear);
router.get('/publicacion/:id', validarId, c.porPublicacion);
router.get('/usuario/:id', validarId, c.porUsuario);

module.exports = router;