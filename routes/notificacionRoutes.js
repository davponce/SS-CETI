const router = require('express').Router();
const c = require('../controllers/notificacionController');
const { verificarToken } = require('../middlewares/auth');

router.use(verificarToken);
router.get('/', c.listar);
router.post('/vistas', c.marcarVistas);
router.get('/pulso', c.pulso);

module.exports = router;