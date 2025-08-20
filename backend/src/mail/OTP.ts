import config from "../config";
import { transporter } from './transporter'


export async function sendOTPEmail(email: string, otp: string) {
  const mailOptions = {
    from: config.SMTP_USER,
    to: email,
    subject: "Kod weryfikacyjny OTP",
    html: `
      <h2>Kod weryfikacyjny</h2>
      <p>Twój kod OTP to: <strong>${otp}</strong></p>
      <p>Kod jest ważny przez 10 minut.</p>
      <p>Jeśli to nie Ty próbujesz się zalogować, zignoruj tę wiadomość.</p>
    `
  }

  await transporter.sendMail(mailOptions);
}