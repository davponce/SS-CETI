const path = require('path');

// Carpeta raíz donde se guardan los archivos subidos (fotos, imágenes y documentos).
// En Render se apunta al disco persistente con UPLOADS_DIR=/var/data/uploads
// En local, si no hay variable, usa ./uploads como siempre.
const UPLOADS_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, '..', 'uploads');

module.exports = { UPLOADS_ROOT };