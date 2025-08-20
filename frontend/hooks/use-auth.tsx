"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"

interface User {
  id: string
  email: string
  nip: string
  role: "client" | "accountant"
  companyName?: string
}

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (
    email: string,
    nip: string,
    password: string,
  ) => Promise<{ success: boolean; message: string; userId?: string }>
  verifyOTP: (userId: string, otp: string) => Promise<{ success: boolean; message: string }>
  logout: () => Promise<void>
  refreshToken: () => Promise<boolean>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem("accessToken")
    if (token) {
      fetch(`${API_BASE_URL}/api/user/profile`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
        .then((response) => {
          if (response.ok) {
            return response.json()
          }
          throw new Error("Invalid token")
        })
        .then((data) => {
          setUser({
            id: data.user.id,
            email: data.user.email,
            nip: data.user.nip,
            role: data.user.role,
            companyName: data.user.company_name,
          })
        })
        .catch(async () => {
          const refreshed = await refreshTokenInternal()
          if (!refreshed) {
            localStorage.removeItem("accessToken")
            localStorage.removeItem("refreshToken")
          }
        })
        .finally(() => {
          setLoading(false)
        })
    } else {
      setLoading(false)
    }
  }, [])

  const login = async (email: string, nip: string, password: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, nip, password }),
      })

      const data = await response.json()

      if (response.ok) {
        return {
          success: true,
          message: data.message,
          userId: data.userId,
        }
      } else {
        return {
          success: false,
          message: data.error || "Błąd logowania",
        }
      }
    } catch (error) {
      return {
        success: false,
        message: "Błąd połączenia z serwerem",
      }
    }
  }

  const verifyOTP = async (userId: string, otp: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/verify-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId, otp }),
      })

      const data = await response.json()

      if (response.ok) {
        localStorage.setItem("accessToken", data.accessToken)
        localStorage.setItem("refreshToken", data.refreshToken)
        setUser(data.user)
        return {
          success: true,
          message: "Logowanie pomyślne",
        }
      } else {
        return {
          success: false,
          message: data.error || "Nieprawidłowy kod OTP",
        }
      }
    } catch (error) {
      return {
        success: false,
        message: "Błąd połączenia z serwerem",
      }
    }
  }

  const logout = async () => {
    try {
      const token = localStorage.getItem("accessToken")
      if (token) {
        await fetch(`${API_BASE_URL}/api/auth/logout`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
      }
    } catch (error) {
      console.error("Logout error:", error)
    } finally {
      localStorage.removeItem("accessToken")
      localStorage.removeItem("refreshToken")
      setUser(null)
      window.location.href = "/auth/login"
    }
  }

  const refreshTokenInternal = async (): Promise<boolean> => {
    try {
      const refreshToken = localStorage.getItem("refreshToken")
      if (!refreshToken) return false

      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refreshToken }),
      })

      if (response.ok) {
        const data = await response.json()
        localStorage.setItem("accessToken", data.accessToken)
        localStorage.setItem("refreshToken", data.refreshToken)
        return true
      }
      return false
    } catch (error) {
      return false
    }
  }

  const refreshToken = async (): Promise<boolean> => {
    return refreshTokenInternal()
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, verifyOTP, logout, refreshToken }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
