require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const conectarDB = require('./config/db');
const rutas = require('./routes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const Conversacion = require('./models/Conversacion');
const http = require('http');
const { UPLOADS_ROOT } = require('./config/uploads');
const sockets = require('./sockets');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Frontend (Vista)
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'index.html'));
});
app.get('/registro', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'registro.html'));
});
app.use('/ceti-servicios/views', express.static(path.join(__dirname, 'views')));
app.use('/ceti-servicios/img', express.static(path.join(__dirname, 'img')));
app.use('/ceti-servicios/uploads', express.static(UPLOADS_ROOT, {
  setHeaders: (res, ruta) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Los documentos adjuntos se descargan, no se ejecutan en el navegador
    if (ruta.includes(`${path.sep}archivos${path.sep}`)) res.setHeader('Content-Disposition', 'attachment');
  }
}));

// API
app.use('/api', rutas);

app.use(notFound);
app.use(errorHandler);

const servidor = http.createServer(app);
sockets.iniciar(servidor);  
const PORT = process.env.PORT || 3000;
conectarDB().then(async () => {
  // Los chats directos ya no exigen solicitud: actualiza el índice único de solicitudId (ahora "sparse")
  try { await Conversacion.syncIndexes(); } catch (e) { console.error('No se pudieron sincronizar los índices de Conversacion:', e.message); }
    servidor.listen(PORT, () => console.log(` Servidor en http://localhost:${PORT}`));
});