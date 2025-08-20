"use client"

import { useEffect, useState } from "react"
import { io, type Socket } from "socket.io-client"
import { useAuth } from "./use-auth"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"

export function useWebSocket() {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [connected, setConnected] = useState(false)
  const { user } = useAuth()

  useEffect(() => {
    if (user) {
      const token = localStorage.getItem("accessToken")
      if (token) {
        const newSocket = io(API_BASE_URL, {
          auth: {
            token,
          },
        })

        newSocket.on("connect", () => {
          console.log("[v0] WebSocket connected")
          setConnected(true)
        })

        newSocket.on("disconnect", () => {
          console.log("[v0] WebSocket disconnected")
          setConnected(false)
        })

        newSocket.on("connect_error", (error) => {
          console.error("[v0] WebSocket connection error:", error)
          setConnected(false)
        })

        setSocket(newSocket)

        return () => {
          newSocket.close()
        }
      }
    } else {
      if (socket) {
        socket.close()
        setSocket(null)
        setConnected(false)
      }
    }
  }, [user])

  return { socket, connected }
}
