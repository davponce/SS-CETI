const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const { UPLOADS_ROOT } = require('../config/uploads');

const RAIZ = UPLOADS_ROOT;
const DIR_IMAGENES = path.join(RAIZ, 'publicaciones');
const DIR_ARCHIVOS = path.join(RAIZ, 'archivos');
fs.mkdirSync(DIR_IMAGENES, { recursive: true });
fs.mkdirSync(DIR_ARCHIVOS, { recursive: true });

const PREFIJO = '/ceti-servicios/uploads/';
const MAX_IMAGENES = 4;
const MAX_ARCHIVOS = 3;
const MAX_MB_IMAGEN = 3;
const MAX_MB_ARCHIVO = 5;

// La extensión sale de estos mapas, nunca del nombre que manda el cliente
const EXT_IMAGEN = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const EXT_ARCHIVO = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'text/plain': '.txt'
};
const EXTENSIONES_ARCHIVO = new Set(Object.values(EXT_ARCHIVO));

// Algunos navegadores mandan "application/octet-stream" o vacío: en ese caso se mira la extensión
function extensionDe(file) {
  const mapa = file.fieldname === 'imagenes' ? EXT_IMAGEN : EXT_ARCHIVO;
  if (mapa[file.mimetype]) return mapa[file.mimetype];
  const generico = !file.mimetype || file.mimetype === 'application/octet-stream';
  if (generico && file.fieldname === 'archivos') {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (EXTENSIONES_ARCHIVO.has(ext)) return ext;
  }
  return null;
}

// Comprueba que el contenido realmente corresponda a la extensión
function firmaValida(ext, buf) {
  const empieza = (...bytes) => bytes.every((b, i) => buf[i] === b);
  switch (ext) {
    case '.jpg': return empieza(0xff, 0xd8, 0xff);
    case '.png': return empieza(0x89, 0x50, 0x4e, 0x47);
    case '.webp': return buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
    case '.pdf': return buf.slice(0, 5).toString() === '%PDF-';
    case '.docx': case '.xlsx': case '.pptx': return empieza(0x50, 0x4b);
    case '.doc': case '.xls': case '.ppt': return empieza(0xd0, 0xcf, 0x11, 0xe0);
    case '.txt': return !buf.includes(0);
    default: return false;
  }
}

function leerInicio(ruta) {
  const fd = fs.openSync(ruta, 'r');
  try {
    const buf = Buffer.alloc(1024);
    const n = fs.readSync(fd, buf, 0, 1024, 0);
    return buf.slice(0, n);
  } finally {
    fs.closeSync(fd);
  }
}

// Si el navegador mandó el nombre en latin1 (UTF-8 mal leído), lo recompone
function nombreLimpio(original) {
  let n = String(original || 'archivo');
  const recompuesto = Buffer.from(n, 'latin1').toString('utf8');
  if (!recompuesto.includes('\uFFFD')) n = recompuesto;
  n = path.basename(n.replace(/\\/g, '/')).replace(/[\u0000-\u001f<>:"|?*]/g, '').trim();
  return (n || 'archivo').slice(0, 100);
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, file.fieldname === 'imagenes' ? DIR_IMAGENES : DIR_ARCHIVOS),
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + extensionDe(file))
  }),
  defParamCharset: 'utf8',
  limits: { fileSize: MAX_MB_ARCHIVO * 1024 * 1024, files: MAX_IMAGENES + MAX_ARCHIVOS },
  fileFilter: (req, file, cb) => {
    if (!['imagenes', 'archivos'].includes(file.fieldname)) return cb(new Error('CAMPO'));
    if (!extensionDe(file)) return cb(new Error(file.fieldname === 'imagenes' ? 'FORMATO_IMAGEN' : 'FORMATO_ARCHIVO'));
    cb(null, true);
  }
}).fields([
  { name: 'imagenes', maxCount: MAX_IMAGENES },
  { name: 'archivos', maxCount: MAX_ARCHIVOS }
]);

// Convierte un archivo guardado en su URL pública
const urlDe = (file) => PREFIJO + (file.fieldname === 'imagenes' ? 'publicaciones/' : 'archivos/') + file.filename;

// Borra del disco los archivos a partir de sus URLs (ignora lo que no sea nuestro)
function borrarPorUrl(urls = []) {
  urls.forEach((u) => {
    if (typeof u !== 'string' || !u.startsWith(PREFIJO)) return;
    const rel = u.slice(PREFIJO.length); // "publicaciones/xxx.jpg"
    const [carpeta, nombre] = rel.split('/');
    if (!['publicaciones', 'archivos'].includes(carpeta) || !nombre || nombre !== path.basename(nombre)) return;
    fs.unlink(path.join(RAIZ, carpeta, nombre), () => {});
  });
}

const todos = (req) => Object.values(req.files || {}).flat();

function rechazar(req, res, mensaje) {
  todos(req).forEach((f) => fs.unlink(f.path, () => {}));
  req.files = {};
  return res.status(400).json({ mensaje });
}

module.exports = (req, res, next) => {
  upload(req, res, (err) => {
    if (err) {
      todos(req).forEach((f) => fs.unlink(f.path, () => {}));
      if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ mensaje: `Los archivos no deben pasar de ${MAX_MB_ARCHIVO} MB` });
      if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({ mensaje: `Máximo ${MAX_IMAGENES} imágenes y ${MAX_ARCHIVOS} archivos` });
      }
      if (err.message === 'FORMATO_IMAGEN') return res.status(400).json({ mensaje: 'Las imágenes deben ser JPG, PNG o WebP' });
      if (err.message === 'FORMATO_ARCHIVO') return res.status(400).json({ mensaje: 'Archivos permitidos: PDF, Word, Excel, PowerPoint o TXT' });
      console.error(err);
      return res.status(400).json({ mensaje: 'No se pudieron subir los archivos' });
    }

    for (const f of todos(req)) {
      const ext = path.extname(f.filename);
      if (f.fieldname === 'imagenes' && f.size > MAX_MB_IMAGEN * 1024 * 1024) {
        return rechazar(req, res, `Cada imagen debe pesar menos de ${MAX_MB_IMAGEN} MB`);
      }
      if (!firmaValida(ext, leerInicio(f.path))) {
        return rechazar(req, res, `"${nombreLimpio(f.originalname)}" no es un archivo válido`);
      }
    }
    next();
  });
};

Object.assign(module.exports, { urlDe, borrarPorUrl, nombreLimpio, todos, DIR_IMAGENES, DIR_ARCHIVOS });