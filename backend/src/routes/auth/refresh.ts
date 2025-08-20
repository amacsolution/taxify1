import { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import config from '../../config'
import crypto from 'crypto'
import supabase from '../../controllers/supabase'

export async function refreshUserToken(req: Request, res: Response){
  const { refreshToken } = req.body

  if (!refreshToken ){
    res.status(401).json({
      error: 'Refresh token expired'
    })
    return;
  }

  try {

    const decoded = jwt.verify(refreshToken, config.JWT_SECRET) as { userId: string }
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')

    const { data: token, error: tokenError } = await supabase
      .from('refresh_tokens')
      .select('*')
      .eq('user_id', decoded.userId)
      .eq('token_hash', tokenHash)
      .gt('expires_at', new Date().toISOString())
      .is('revoked_at', null)
      .single();

    if (!token || tokenError ){
      res.status(401).json({
        error: 'Invaild refresh token'
      })
      return;
    }

    await supabase.from('refresh_tokens').update({ revoked_at: new Date().toISOString() }).eq('id', token.id)

    const { data: user, error: userError} = await supabase
      .from('users')
      .select('id, email, nip, role, company_name')
      .eq('id', decoded.userId)
      .single();

    if(userError){
      throw userError
    }

    const newAccessToken = jwt.sign({
      userId: user.id,
      email: user.email,
      role: user.role,
      nip: user.nip
    }, 
    config.JWT_SECRET, 
    {
      expiresIn: '1d'
    });

    const newRefreshToken = jwt.sign({
      userId: user.id 
    }, 
    config.JWT_SECRET , 
    {
      expiresIn: '7d'
    });

    await supabase.from('refresh_tokens').insert({
      user_id: user.id,
      token_hash: crypto.createHash('sha256').update(newRefreshToken).digest('hex'),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })

    res.json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken
    })

  } catch (err) {
    console.error("Token refresh error:", err)
    res.status(401).json({ error: "Invalid refresh token" })
  }
}