import { Request, Response } from "express";
import supabase from "../../controllers/supabase";

export async function userLogout( req: Request, res: Response ) {
  try{
    await supabase
      .from("refresh_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("user_id", (req as any).user.userId)
      .is("revoked_at", null)

    await supabase.from("audit_logs").insert({
      user_id: (req as any).user.userId,
      action: "logout",
      details: "User logged out",
      ip_address: req.ip,
    })
  } catch (err) {
    console.error("Logout error:", err)
    res.status(500).json({ error: "Błąd serwera" })
  }

}