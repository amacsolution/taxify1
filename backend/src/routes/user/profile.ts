import { Request, Response } from 'express'
import supabase from '../../controllers/supabase'

export async function getUserProfile(req: Request, res : Response){
  try {
    const userId = req.user?.userId
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, nip, role, company_name, created_at')
      .eq('id', userId)
      .single()

    if (userError){
      throw userError
    }

    if(!user){
      res.status(404).json({ error: 'User not found' })
    }

    res.json({ user })

  } catch (err) {
    console.error("Profile error:", err)
    res.status(500).json({ error: "Błąd serwera" })
  }
}