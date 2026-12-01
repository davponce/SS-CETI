require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const Usuario = require('./models/Usuario');
const Categoria = require('./models/Categoria');

const CATEGORIAS = ['Matemáticas', 'Programación', 'Diseño gráfico', 'Idiomas', 'Fotografía', 'Otros'];

// Uso:
//   ADMIN_EMAIL=tu_correo@ceti.mx npm run seed                       -> si ya te registraste, te convierte en admin
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed                  -> si no existe la cuenta, la crea
// Opcionales: ADMIN_NOMBRE, ADMIN_NO_REGISTRO
(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    for (const nombre of CATEGORIAS) {
      await Categoria.updateOne({ nombre }, { $setOnInsert: { nombre, descripcion: nombre } }, { upsert: true });
    }
    console.log('Categorías listas');

    const correo = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
    if (!correo) {
      console.log('ADMIN_EMAIL no está definido: no se creó ningún administrador.');
    } else {
      const existente = await Usuario.findOne({ correo });
      if (existente) {
        await Usuario.updateOne({ _id: existente._id }, { rol: 'admin', verificado: true, activo: true });
        console.log(`${correo} ya existía: ahora es administrador (su contraseña no se modificó).`);
      } else {
        const password = process.env.ADMIN_PASSWORD || '';
        if (password.length < 8) {
          throw new Error('Para crear la cuenta define ADMIN_PASSWORD (mínimo 8 caracteres).');
        }
        await Usuario.create({
          noRegistro: process.env.ADMIN_NO_REGISTRO || correo.split('@')[0],
          nombre: process.env.ADMIN_NOMBRE || 'Administrador',
          correo,
          password: await bcrypt.hash(password, 10),
          rol: 'admin',
          verificado: true
        });
        console.log(`Administrador creado: ${correo}`);
      }
    }

    // Retira la cuenta de admin por defecto (admin@dominio / Admin12345) de versiones anteriores del seed
    if (process.env.ALLOWED_EMAIL_DOMAIN) {
      const viejo = `admin@${process.env.ALLOWED_EMAIL_DOMAIN}`.toLowerCase();
      if (viejo !== correo) {
        const r = await Usuario.deleteOne({ correo: viejo, noRegistro: '00000000' });
        if (r.deletedCount) console.log(`Se eliminó la cuenta por defecto ${viejo}.`);
      }
    }

    console.log('Seed listo');
    process.exit(0);
  } catch (err) {
    console.error('Error en el seed:', err.message);
    process.exit(1);
  }
})();