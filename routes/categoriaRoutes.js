const router = require('express').Router();
const c = require('../controllers/categoriaController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');

router.get('/', c.listar);
router.post('/', verificarToken, soloAdmin, c.crear);
router.put('/:id', verificarToken, soloAdmin, validarId, c.actualizar);

module.exports = router;