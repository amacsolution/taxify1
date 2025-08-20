"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FileText, Users, LogOut, Download, Trash2 } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"

interface Invoice {
  id: string
  originalFilename: string
  uploadedAt: string
  sizeBytes: number
}

interface Connection {
  id: string
  accountant: {
    email: string
    nip: string
  }
  status: "pending" | "active" | "revoked"
  createdAt: string
}

export default function ClientDashboard() {
  const { user, logout } = useAuth()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [connections, setConnections] = useState<Connection[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [inviteEmail, setInviteEmail] = useState("")

  useEffect(() => {
    fetchInvoices()
    fetchConnections()
  }, [])

  const fetchInvoices = async () => {
    try {
      const response = await fetch("/api/invoices", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      })
      if (response.ok) {
        const data = await response.json()
        setInvoices(data)
      }
    } catch (err) {
      console.error("Failed to fetch invoices:", err)
    }
  }

  const fetchConnections = async () => {
    try {
      const response = await fetch("/api/connections", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      })
      if (response.ok) {
        const data = await response.json()
        setConnections(data)
      }
    } catch (err) {
      console.error("Failed to fetch connections:", err)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.type !== "application/pdf") {
      setError("Only PDF files are allowed")
      return
    }

    setLoading(true)
    setError("")

    const formData = new FormData()
    formData.append("invoice", file)

    try {
      const response = await fetch("/api/invoices/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: formData,
      })

      if (!response.ok) {
        throw new Error("Upload failed")
      }

      await fetchInvoices()
      // Reset file input
      e.target.value = ""
    } catch (err) {
      setError("Failed to upload invoice")
    } finally {
      setLoading(false)
    }
  }

  const handleInviteAccountant = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      const response = await fetch("/api/connections/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({ accountantEmail: inviteEmail }),
      })

      if (!response.ok) {
        throw new Error("Failed to send invitation")
      }

      setInviteEmail("")
      await fetchConnections()
    } catch (err) {
      setError("Failed to invite accountant")
    } finally {
      setLoading(false)
    }
  }

  const handleRevokeConnection = async (connectionId: string) => {
    try {
      const response = await fetch(`/api/connections/${connectionId}/revoke`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      })

      if (response.ok) {
        await fetchConnections()
      }
    } catch (err) {
      setError("Failed to revoke connection")
    }
  }

  const formatFileSize = (bytes: number) => {
    const sizes = ["Bytes", "KB", "MB", "GB"]
    if (bytes === 0) return "0 Bytes"
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + " " + sizes[i]
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-2xl font-bold text-gray-900">Client Dashboard</h1>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">Welcome, {user?.email}</span>
              <Button variant="outline" size="sm" onClick={logout}>
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        {error && (
          <Alert className="mb-6" variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue="invoices" className="space-y-6">
          <TabsList>
            <TabsTrigger value="invoices">
              <FileText className="h-4 w-4 mr-2" />
              Invoices
            </TabsTrigger>
            <TabsTrigger value="accountants">
              <Users className="h-4 w-4 mr-2" />
              Accountants
            </TabsTrigger>
          </TabsList>

          <TabsContent value="invoices" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Upload Invoice</CardTitle>
                <CardDescription>Upload PDF invoices to share with your accountant</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="invoice-upload">Select PDF File</Label>
                    <Input
                      id="invoice-upload"
                      type="file"
                      accept=".pdf"
                      onChange={handleFileUpload}
                      disabled={loading}
                      className="mt-1"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Your Invoices</CardTitle>
                <CardDescription>Manage your uploaded invoices</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {invoices.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">No invoices uploaded yet</p>
                  ) : (
                    invoices.map((invoice) => (
                      <div key={invoice.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="flex items-center space-x-3">
                          <FileText className="h-8 w-8 text-blue-500" />
                          <div>
                            <p className="font-medium">{invoice.originalFilename}</p>
                            <p className="text-sm text-gray-500">
                              {formatFileSize(invoice.sizeBytes)} • {new Date(invoice.uploadedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button variant="outline" size="sm">
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button variant="outline" size="sm">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="accountants" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Invite Accountant</CardTitle>
                <CardDescription>Send an invitation to an accountant to access your invoices</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleInviteAccountant} className="space-y-4">
                  <div>
                    <Label htmlFor="accountant-email">Accountant Email</Label>
                    <Input
                      id="accountant-email"
                      type="email"
                      placeholder="accountant@example.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" disabled={loading}>
                    Send Invitation
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Connected Accountants</CardTitle>
                <CardDescription>Manage your accountant connections</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {connections.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">No accountant connections yet</p>
                  ) : (
                    connections.map((connection) => (
                      <div key={connection.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <p className="font-medium">{connection.accountant.email}</p>
                          <p className="text-sm text-gray-500">NIP: {connection.accountant.nip}</p>
                          <p className="text-sm text-gray-500">
                            Connected: {new Date(connection.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge variant={connection.status === "active" ? "default" : "secondary"}>
                            {connection.status}
                          </Badge>
                          {connection.status === "active" && (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleRevokeConnection(connection.id)}
                            >
                              Revoke Access
                            </Button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
