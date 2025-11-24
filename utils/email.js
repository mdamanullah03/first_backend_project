const nodemailer = require('nodemailer');

let transporter;

function isConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.FROM_EMAIL);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER && process.env.SMTP_PASS
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
    });
  }

  return transporter;
}

async function sendEmail(to, subject, text, html) {
  if (!isConfigured()) {
    console.warn('Email not sent: SMTP_HOST, SMTP_PORT or FROM_EMAIL is not configured');
    return;
  }

  if (!to) {
    console.warn('Email not sent: missing recipient address');
    return;
  }

  const transporterInstance = getTransporter();

  const mailOptions = {
    from: process.env.FROM_EMAIL,
    to,
    subject,
    text,
    html: html || text,
  };

  await transporterInstance.sendMail(mailOptions);
}

async function sendAdminEmail(subject, text, html) {
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!adminEmail) {
    console.warn('Admin email not sent: ADMIN_EMAIL is not configured');
    return;
  }

  await sendEmail(adminEmail, subject, text, html);
}

module.exports = {
  sendEmail,
  sendAdminEmail,
};
