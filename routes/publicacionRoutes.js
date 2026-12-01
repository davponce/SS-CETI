const router = require('express').Router();
const c = require('../controllers/publicacionController');
const { verificarToken } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');
const subirAdjuntos = require('../middlewares/subirAdjuntos');

router.use(verificarToken);
router.get('/', c.catalogo);
router.get('/mias', c.mias);          
router.post('/', subirAdjuntos, c.crear);
router.get('/:id', validarId, c.obtener);
router.put('/:id', validarId, c.actualizar);
router.patch('/:id/estado', validarId, c.cambiarEstado);
router.delete('/:id', validarId, c.eliminar);

module.exports = router;