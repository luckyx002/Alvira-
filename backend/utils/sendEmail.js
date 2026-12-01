const nodemailer = require("nodemailer");

function createTransporter() {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return null;
}

async function sendVerificationEmail(email, userId) {
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const verifyLink = `${clientUrl}/verify-email/${userId}`;
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[Email] Verification link for ${email}: ${verifyLink}`);
    return { mocked: true, verifyLink };
  }

  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: email,
    subject: "Verify your email - AI Agent Chat Application",
    html: `<p>Welcome to AI Agent Chat Application (by Lucky Verma)!</p>
           <p>Please verify your email by clicking <a href="${verifyLink}">here</a>.</p>`,
  });
  return { mocked: false, verifyLink };
}

async function sendPasswordResetEmail(email, resetToken) {
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const resetLink = `${clientUrl}/reset-password/${resetToken}`;
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[Email] Password reset link for ${email}: ${resetLink}`);
    return { mocked: true, resetLink };
  }

  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: email,
    subject: "Password Reset - AI Agent Chat Application",
    html: `<p>Click <a href="${resetLink}">here</a> to reset your password. This link expires in 1 hour.</p>`,
  });
  return { mocked: false, resetLink };
}

module.exports = { sendVerificationEmail, sendPasswordResetEmail };
