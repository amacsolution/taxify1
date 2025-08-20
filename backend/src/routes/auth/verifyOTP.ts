import { Request, Response } from "express";
import { hashOTP } from "../../controllers";
import jwt from 'jsonwebtoken'
import supabase from "../../controllers/supabase";
import config from '../../config'
import crypto from 'crypto'

export default async function verifyOTP(res: Response, req: Request){
  try {
    const { userId, otp } = req.body

    if ( !userId || !otp ){
      res.status(400).json({
        error: 'User id i kod otp są wymagane'
      })
      return;
    }

    const otpHash = hashOTP(otp)

    const { data: otpCode, error: otpError } = await supabase
      .from('otp_codes')
      .select('*')
      .eq('user_id', userId)
      .eq('code_hash', otpHash)
      .gt('expires_at', new Date().toISOString())
      .is('used_at', null)
      .single();

    if (otpError || !otpCode){
      res.status(401).json({
        error: 'Nieprawidłowy lub wygasły kod OTP'
      })
      return;
    }

    await supabase
      .from('otp_codes')
      .update({ used_at: new Date().toISOString() })
      .eq('id', otpCode.id);

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, nip, role, company_name')
      .eq('id', userId)
      .single();

    if(userError){
      throw userError
    };

    const accessToken = jwt.sign({
      userId: user.id,
      email: user.email,
      role: user.role,
      nip: user.nip
    }, 
    config.JWT_SECRET, 
    {
      expiresIn: '1d'
    });

    const refreshToken = jwt.sign({
      userId: user.id 
    }, 
    config.JWT_SECRET , 
    {
      expiresIn: '7d'
    });

    await supabase.from('refresh_tokens').insert({
      user_id: user.id,
      token_hash: crypto.createHash('sha256').update(refreshToken).digest('hex'),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    })

    await supabase.from('audit_logs').insert({
      user_id: user.id,
      action: 'login_success',
      details: 'OTP verified successfully',
      ip_address: req.ip
    })

    res.json({
      accessToken,
      refreshToken,
      user: {
        ...user
      },
    })

  } catch (err) {
    console.error('OTP verification error', err);
    res.status(500).json({
      error: 'Internal Error'
    });
  }
}