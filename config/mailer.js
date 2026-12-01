const nodemailer = require('nodemailer');

const puerto = Number(process.env.SMTP_PORT) || 587;

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: puerto,
  secure: puerto === 465,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
});

// Envía el enlace de verificación (solo texto plano, sin HTML con datos del usuario)
exports.enviarVerificacion = async (correo, nombre, enlace) => {
  const info = await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: correo,
    subject: 'Verifica tu cuenta en S&S CETI',
    text:
      `Hola ${nombre},\n\n` +
      `Para activar tu cuenta confirma tu correo en este enlace (vence en 24 horas):\n\n` +
      `${enlace}\n\n` +
      `Si no creaste esta cuenta, ignora este mensaje.`
  });

  // Con una cuenta de prueba de Ethereal imprime la URL para ver el correo
  const vista = nodemailer.getTestMessageUrl(info);
  if (vista) console.log('📧 Vista previa del correo:', vista);
};

exports.enviarAccion = async (correo, nombre, accion, enlace) => {
  const cambiar = accion === 'cambiar-password';
  const info = await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: correo,
    subject: cambiar ? 'Cambia tu contraseña en S&S CETI' : 'Confirma la desactivación de tu cuenta en S&S CETI',
    text:
      `Hola ${nombre},\n\n` +
      `Recibimos una solicitud para ${cambiar ? 'cambiar tu contraseña' : 'desactivar tu cuenta'}. ` +
      `Usa este enlace (vence en 30 minutos y solo funciona una vez):\n\n` +
      `${enlace}\n\n` +
      `Si no fuiste tú, ignora este mensaje: tu cuenta seguirá igual.`
  });

  const vista = nodemailer.getTestMessageUrl(info);
  if (vista) console.log('📧 Vista previa del correo:', vista);
};