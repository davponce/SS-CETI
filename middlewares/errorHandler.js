exports.notFound = (req, res) => {
  res.status(404).json({ mensaje: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
};

exports.errorHandler = (err, req, res, next) => {
  if (err.name === 'ValidationError') {
    return res.status(400).json({ mensaje: 'Datos inválidos', errores: Object.values(err.errors).map(e => e.message) });
  }
  if (err.code === 11000) {
    return res.status(409).json({ mensaje: `Ya existe un registro con ese ${Object.keys(err.keyValue)[0]}` });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ mensaje: 'Dato con formato inválido' });
  }
  console.error(err);
  res.status(err.status || 500).json({ mensaje: err.message || 'Error interno del servidor' });
};