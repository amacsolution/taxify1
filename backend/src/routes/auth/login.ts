import { Response, Request } from 'express'
import bcrypt from 'bcrypt'
import supabase from '../../controllers/supabase';
import { genOTP, hashOTP } from '../../controllers';
import { sendOTPEmail } from '../../mail';

export default async function userLogin(req: Request, res: Response){
  try {
    const { email, nip, password } = req.body;

    if (!email || !nip || !password) {
      res.status(400).json({ message: "Wszystkie pola są wymagane." });
      return;
    }

    const { data : users, error : userError } = await supabase.from('users').select('*').eq('email', email).eq('nip', nip).single();

    if(userError || !users){
      res.status(401).json({
        error: 'Nieprawidłowe dane logowania'
      })
      return;
    }

    const user = users

    const isValidPassword = await bcrypt.compare(password, user.password_hash)

    if(!isValidPassword){
      res.status(401).json({
        error: 'Nieprawidłowe dane logowania'
      })
      return;
    }

    const otp = genOTP()
    const otpHash = hashOTP(otp)
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

    const { error: otpError } = await supabase.from('otp_codes').insert({
      user_id: user.id,
      code_hash: otpHash,
      expires_at: expiresAt
    })

    if (otpError){
      throw otpError
    }

    await sendOTPEmail(email, otp)

    await supabase.from('audit_logs').insert({
      user_id: user.id,
      action: 'login_attempt',
      details: `OTP sent to ${email}`,
      ip_address: req.ip
    })

    res.json({
      message: 'Kod OTP został wysłany na twój email',
      userId: user.id
    })
  } catch (err) {
    console.error('Login error', err);
    res.status(500).json({
      error: 'Internal Error'
    })
  }
}