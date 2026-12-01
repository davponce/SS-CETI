const multer = require('multer');
const path = require('path');
const fs = require('fs');

const { UPLOADS_ROOT } = require('../config/uploads');

const DIR = path.join(UPLOADS_ROOT, 'fotos');
fs.mkdirSync(DIR, { recursive: true });

// La extensión sale de nuestro mapa, nunca del nombre que manda el cliente
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const upload = multer({
  storage: multer.diskStorage({
    destination: DIR,
    filename: (req, file, cb) => cb(null, `${req.usuario._id}-${Date.now()}${EXT[file.mimetype]}`)
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (EXT[file.mimetype] ? cb(null, true) : cb(new Error('FORMATO')))
}).single('foto');

module.exports = (req, res, next) => {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ mensaje: 'La foto no debe pasar de 2 MB' });
    if (err.message === 'FORMATO') return res.status(400).json({ mensaje: 'Solo se permiten imágenes JPG, PNG o WebP' });
    console.error(err);
    res.status(400).json({ mensaje: 'No se pudo subir la foto' });
  });
};
module.exports.DIR = DIR;