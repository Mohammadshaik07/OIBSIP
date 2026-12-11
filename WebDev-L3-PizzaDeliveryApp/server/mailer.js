const nodemailer = require("nodemailer");

function createTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    return nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: Number(SMTP_PORT) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }

  return nodemailer.createTransport({
    jsonTransport: true,
  });
}

async function dispatchEmail(store, { to, subject, text, html, category = "system", actionUrl = "" }) {
  const transporter = createTransporter();
  const from = process.env.SMTP_FROM || '"CrustCraft Kitchen" <no-reply@crustcraft.local>';

  await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html: html || `<p>${text}</p>`,
  });

  return store.recordEmail({
    to,
    subject,
    category,
    previewText: text,
    actionUrl,
  });
}

module.exports = {
  dispatchEmail,
};
