import nodemailer from "nodemailer"

const transporter = nodemailer.createTransporter({
  host: process.env.SMTP_HOST,
  port: Number.parseInt(process.env.SMTP_PORT || "587"),
  secure: false,
  auth: process.env.SMTP_USER
    ? {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      }
    : undefined,
})

export async function sendOtpEmail(email: string, otpCode: string) {
  const mailOptions = {
    from: process.env.FROM_EMAIL || "noreply@invoiceapp.com",
    to: email,
    subject: "Your Login Verification Code",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Login Verification Code</h2>
        <p>Your verification code is:</p>
        <div style="background: #f5f5f5; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 5px; margin: 20px 0;">
          ${otpCode}
        </div>
        <p>This code will expire in 5 minutes.</p>
        <p>If you didn't request this code, please ignore this email.</p>
      </div>
    `,
  }

  await transporter.sendMail(mailOptions)
}

export async function sendInvitationEmail(email: string, inviterEmail: string, role: string) {
  const mailOptions = {
    from: process.env.FROM_EMAIL || "noreply@invoiceapp.com",
    to: email,
    subject: `Invitation to connect - Invoice Management System`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>You've been invited to connect</h2>
        <p>${inviterEmail} has invited you to connect on our Invoice Management System.</p>
        <p>Role: ${role}</p>
        <p>Please log in to your account to accept or decline this invitation.</p>
        <a href="${process.env.APP_URL}/auth/login" style="background: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
          Log In
        </a>
      </div>
    `,
  }

  await transporter.sendMail(mailOptions)
}
