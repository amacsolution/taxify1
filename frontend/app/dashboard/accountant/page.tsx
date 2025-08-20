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
import { FileText, Users, LogOut, Download, Search } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"

interface ClientInvoice {
  id: string
  originalFilename: string
  uploadedAt: string
  sizeBytes: number
  client: {
    email: string
    nip: string
  }
}

interface ClientConnection {
  id: string
  client: {
    email: string
    nip: string
  }
  status: "pending" | "active" | "revoked"
  createdAt: string
}

export default function AccountantDashboard() {
  const { user, logout } = useAuth()
  const [invoices, setInvoices] = useState<ClientInvoice[]>([])
  const [connections, setConnections] = useState<ClientConnection[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [requestEmail, setRequestEmail] = useState("")
  const [searchTerm, setSearchTerm] = useState("")

  useEffect(() => {
    fetchInvoices()
    fetchConnections()
  }, [])

  const fetchInvoices = async () => {
    try {
      const response = await fetch("/api/accountant/invoices", {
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
      const response = await fetch("/api/accountant/connections", {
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

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      const response = await fetch("/api/connections/request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({ clientEmail: requestEmail }),
      })

      if (!response.ok) {
        throw new Error("Failed to send access request")
      }

      setRequestEmail("")
      await fetchConnections()
    } catch (err) {
      setError("Failed to request access")
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadInvoice = async (invoiceId: string, filename: string) => {
    try {
      const response = await fetch(`/api/invoices/${invoiceId}/download`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      })

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = filename
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      }
    } catch (err) {
      setError("Failed to download invoice")
    }
  }

  const formatFileSize = (bytes: number) => {
    const sizes = ["Bytes", "KB", "MB", "GB"]
    if (bytes === 0) return "0 Bytes"
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + " " + sizes[i]
  }

  const filteredInvoices = invoices.filter(
    (invoice) =>
      invoice.originalFilename.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.client.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.client.nip.includes(searchTerm),
  )

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-2xl font-bold text-gray-900">Accountant Dashboard</h1>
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
              Client Invoices
            </TabsTrigger>
            <TabsTrigger value="clients">
              <Users className="h-4 w-4 mr-2" />
              Clients
            </TabsTrigger>
          </TabsList>

          <TabsContent value="invoices" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Search Invoices</CardTitle>
                <CardDescription>Search through all accessible client invoices</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search by filename, client email, or NIP..."
                    className="pl-10"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Client Invoices</CardTitle>
                <CardDescription>Invoices from clients you have access to</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {filteredInvoices.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">
                      {searchTerm ? "No invoices match your search" : "No invoices available"}
                    </p>
                  ) : (
                    filteredInvoices.map((invoice) => (
                      <div key={invoice.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="flex items-center space-x-3">
                          <FileText className="h-8 w-8 text-blue-500" />
                          <div>
                            <p className="font-medium">{invoice.originalFilename}</p>
                            <p className="text-sm text-gray-500">
                              Client: {invoice.client.email} (NIP: {invoice.client.nip})
                            </p>
                            <p className="text-sm text-gray-500">
                              {formatFileSize(invoice.sizeBytes)} • {new Date(invoice.uploadedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadInvoice(invoice.id, invoice.originalFilename)}
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Download
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="clients" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Request Client Access</CardTitle>
                <CardDescription>Send a request to a client for access to their invoices</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRequestAccess} className="space-y-4">
                  <div>
                    <Label htmlFor="client-email">Client Email</Label>
                    <Input
                      id="client-email"
                      type="email"
                      placeholder="client@example.com"
                      value={requestEmail}
                      onChange={(e) => setRequestEmail(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" disabled={loading}>
                    Send Access Request
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Client Connections</CardTitle>
                <CardDescription>Your connections with clients</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {connections.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">No client connections yet</p>
                  ) : (
                    connections.map((connection) => (
                      <div key={connection.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <p className="font-medium">{connection.client.email}</p>
                          <p className="text-sm text-gray-500">NIP: {connection.client.nip}</p>
                          <p className="text-sm text-gray-500">
                            Connected: {new Date(connection.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge variant={connection.status === "active" ? "default" : "secondary"}>
                          {connection.status}
                        </Badge>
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
