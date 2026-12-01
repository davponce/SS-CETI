require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const Usuario = require('./models/Usuario');
const Categoria = require('./models/Categoria');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const cats = ['Matemáticas', 'Programación', 'Diseño gráfico', 'Idiomas', 'Fotografía', 'Otros'];
  for (const nombre of cats) {
    await Categoria.updateOne({ nombre }, { $setOnInsert: { nombre, descripcion: nombre } }, { upsert: true });
  }

  const correo = `admin@${process.env.ALLOWED_EMAIL_DOMAIN}`;
  if (!(await Usuario.findOne({ correo }))) {
    await Usuario.create({
      noRegistro: '00000000',
      nombre: 'Administrador',
      correo,
      password: await bcrypt.hash('Admin12345', 10),
      rol: 'admin',
      verificado: true
    });
    console.log(`Admin creado: ${correo} / Admin12345`);
  }
  console.log('Seed listo');
  process.exit(0);
})();