const router = require('express').Router();

router.use('/auth', require('./authRoutes'));
router.use('/usuarios', require('./usuarioRoutes'));
router.use('/categorias', require('./categoriaRoutes'));
router.use('/publicaciones', require('./publicacionRoutes'));
router.use('/solicitudes', require('./solicitudRoutes'));
router.use('/resenas', require('./resenaRoutes'));
router.use('/chat', require('./chatRoutes'));
router.use('/admin', require('./adminRoutes'));
router.use('/notificaciones', require('./notificacionRoutes'));

module.exports = router;