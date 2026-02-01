"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AppHeader } from "@/components/layout/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Loader2, Save, RotateCcw, Database, Bell, Shield, Key, Plus, Trash2, Copy, Check, User, LogOut, Clock, AlertCircle, CheckCircle } from "lucide-react";
import { toast } from "sonner";

interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
}

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Auth state
  const [user, setUser] = useState<UserProfile | null>(null);
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // New API key form
  const [newKeyName, setNewKeyName] = useState("");
  const [isCreatingKey, setIsCreatingKey] = useState("");
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);

  // Fetch user profile and API keys
  useEffect(() => {
    fetchUserProfile();
    fetchApiKeys();
  }, []);

  const fetchUserProfile = async () => {
    try {
      const response = await fetch("/api/auth/me");
      if (!response.ok) {
        router.push("/login");
        return;
      }
      const data = await response.json();
      setUser(data.user);
    } catch (err) {
      console.error("Failed to fetch user profile:", err);
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const fetchApiKeys = async () => {
    try {
      const response = await fetch("/api/auth/api-keys");
      const data = await response.json();
      setApiKeys(data.apiKeys || []);
    } catch (err: any) {
      setError(err.message || "Failed to fetch API keys");
    }
  };

  // Create new API key
  const handleCreateApiKey = async () => {
    if (!newKeyName.trim()) {
      setError("Please enter a name for the API key");
      return;
    }

    setIsCreatingKey(newKeyName);
    setError(null);

    try {
      const response = await fetch("/api/auth/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newKeyName,
          scopes: ["read", "write"],
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create API key");
      }

      // Show the generated key
      setGeneratedKey(data.apiKey);
      setSuccess("API key created! Save it now - you won't be able to see it again.");
      setNewKeyName("");

      // Refresh the list
      await fetchApiKeys();

    } catch (err: any) {
      setError(err.message || "Failed to create API key");
    } finally {
      setIsCreatingKey("");
    }
  };

  // Delete API key
  const handleDeleteApiKey = async (keyId: string) => {
    if (!confirm("Are you sure you want to delete this API key?")) return;

    try {
      const response = await fetch(`/api/auth/api-keys/${keyId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete API key");
      }

      setSuccess("API key deleted successfully");
      await fetchApiKeys();

    } catch (err: any) {
      setError(err.message || "Failed to delete API key");
    }
  };

  // Copy API key to clipboard
  const handleCopyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Logout
  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Never";
    return new Date(dateString).toLocaleDateString();
  };

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <AppHeader />
      <main className="container py-8 max-w-6xl">
        <div className="space-y-8">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Settings</h1>
              <p className="text-muted-foreground mt-1">
                Manage your account, API keys, and application preferences
              </p>
            </div>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="api-keys" className="w-full">
            <TabsList className="mb-6">
              <TabsTrigger value="profile" className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Profile
              </TabsTrigger>
              <TabsTrigger value="api-keys" className="flex items-center gap-2">
                <Key className="h-4 w-4" />
                API Keys
              </TabsTrigger>
              <TabsTrigger value="general" className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                General
              </TabsTrigger>
            </TabsList>

            {/* Profile Tab */}
            <TabsContent value="profile">
              <Card>
                <CardHeader>
                  <CardTitle>User Profile</CardTitle>
                  <CardDescription>Your account information and role</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {user && (
                    <div className="grid grid-cols-2 gap-6">
                      <div>
                        <Label className="text-slate-500">Name</Label>
                        <p className="text-lg font-medium text-slate-900 dark:text-slate-100 mt-1">
                          {user.name || "Not set"}
                        </p>
                      </div>
                      <div>
                        <Label className="text-slate-500">Email</Label>
                        <p className="text-lg font-medium text-slate-900 dark:text-slate-100 mt-1">
                          {user.email}
                        </p>
                      </div>
                      <div>
                        <Label className="text-slate-500">Role</Label>
                        <div className="mt-1">
                          <Badge
                            variant={user.role === "ADMIN" ? "default" : "secondary"}
                            className={user.role === "ADMIN" ? "bg-gradient-to-r from-blue-600 to-indigo-600" : ""}
                          >
                            {user.role}
                          </Badge>
                        </div>
                      </div>
                      <div>
                        <Label className="text-slate-500">Member Since</Label>
                        <p className="text-lg font-medium text-slate-900 dark:text-slate-100 mt-1">
                          {formatDate(user.createdAt)}
                        </p>
                      </div>
                    </div>
                  )}

                  <Alert className="mt-6">
                    <Shield className="h-4 w-4" />
                    <AlertDescription>
                      Your account has <strong>{user?.role.toLowerCase() || "user"}</strong> permissions.
                      {user?.role === "ADMIN" && " You can manage all pipelines, connections, and settings."}
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </TabsContent>

            {/* API Keys Tab */}
            <TabsContent value="api-keys" className="space-y-6">
              {/* Create New API Key */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Plus className="h-5 w-5" />
                    Create API Key
                  </CardTitle>
                  <CardDescription>
                    Generate a new API key for programmatic access to Mapstash
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2">
                    <Input
                      placeholder="e.g., Production Key, Development Key"
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleCreateApiKey()}
                      disabled={isCreatingKey !== ""}
                    />
                    <Button
                      onClick={handleCreateApiKey}
                      disabled={isCreatingKey !== ""}
                      className="bg-gradient-to-r from-blue-600 to-indigo-600"
                    >
                      {isCreatingKey === newKeyName ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        <>
                          <Key className="mr-2 h-4 w-4" />
                          Generate Key
                        </>
                      )}
                    </Button>
                  </div>

                  {/* Generated Key Display */}
                  {generatedKey && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-4 p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg"
                    >
                      <p className="text-sm font-semibold text-amber-900 dark:text-amber-100 mb-2">
                        🔑 Your API Key - Save it now!
                      </p>
                      <div className="flex items-center gap-2 p-3 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-700">
                        <code className="flex-1 text-sm font-mono text-slate-900 dark:text-slate-100 break-all">
                          {generatedKey}
                        </code>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleCopyKey(generatedKey)}
                        >
                          {copiedKey === generatedKey ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                      <p className="text-xs text-amber-700 dark:text-amber-300 mt-2">
                        ⚠️ You won't be able to see this key again. Make sure to save it securely.
                      </p>
                    </motion.div>
                  )}
                </CardContent>
              </Card>

              {/* Existing API Keys */}
              <Card>
                <CardHeader>
                  <CardTitle>Your API Keys</CardTitle>
                  <CardDescription>
                    Manage your API keys for programmatic access
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {apiKeys.length === 0 ? (
                    <div className="text-center py-8">
                      <Key className="h-12 w-12 text-slate-400 mx-auto mb-4" />
                      <p className="text-slate-600 dark:text-slate-400">
                        No API keys yet. Create one to get started!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {apiKeys.map((apiKey) => (
                        <motion.div
                          key={apiKey.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h4 className="font-semibold text-slate-900 dark:text-slate-100">
                                  {apiKey.name}
                                </h4>
                                {apiKey.isActive ? (
                                  <Badge variant="default" className="text-xs bg-green-600">
                                    Active
                                  </Badge>
                                ) : (
                                  <Badge variant="secondary" className="text-xs">
                                    Inactive
                                  </Badge>
                                )}
                              </div>
                              <div className="space-y-1 text-sm text-slate-600 dark:text-slate-400">
                                <p className="font-mono text-xs bg-slate-900 dark:bg-slate-950 text-green-400 inline-block px-2 py-1 rounded">
                                  {apiKey.keyPrefix}...
                                </p>
                                <p className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  Last used: {formatDate(apiKey.lastUsedAt)}
                                </p>
                                <p>Created: {formatDate(apiKey.createdAt)}</p>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteApiKey(apiKey.id)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          <div className="mt-3 flex gap-1">
                            {apiKey.scopes.map((scope) => (
                              <Badge key={scope} variant="outline" className="text-xs">
                                {scope}
                              </Badge>
                            ))}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Usage Instructions */}
              <Card>
                <CardHeader>
                  <CardTitle>How to Use API Keys</CardTitle>
                  <CardDescription>
                    Use your API key for programmatic access via curl/Postman
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                      In your API requests:
                    </p>
                    <div className="p-4 bg-slate-900 dark:bg-slate-950 rounded-lg overflow-x-auto">
                      <code className="text-sm text-green-400">
                        Authorization: Bearer mapstk_your_key_here
                      </code>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                      Example request:
                    </p>
                    <div className="p-4 bg-slate-900 dark:bg-slate-950 rounded-lg overflow-x-auto">
                      <pre className="text-sm text-slate-100">
{`# Get all pipelines
curl -X GET http://localhost:3000/api/pipelines \\
  -H "Authorization: Bearer mapstk_your_key_here"

# Run a pipeline
curl -X POST http://localhost:3000/api/pipelines/id/run \\
  -H "Authorization: Bearer mapstk_your_key_here"`}
                      </pre>
                    </div>
                  </div>

                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Important:</strong> Keep your API keys secret! Don't commit them to git or share them publicly.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </TabsContent>

            {/* General Settings Tab */}
            <TabsContent value="general">
              <div className="space-y-6">
                {/* Application Settings */}
                <Card>
                  <CardHeader>
                    <CardTitle>General Settings</CardTitle>
                    <CardDescription>
                      Basic application configuration
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="appName">Application Name</Label>
                      <Input id="appName" defaultValue="Mapstash" placeholder="Mapstash" />
                      <p className="text-sm text-muted-foreground">
                        The name displayed in the header and title
                      </p>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Enable Pipeline Scheduling</Label>
                        <p className="text-sm text-muted-foreground">
                          Allow pipelines to run on a schedule
                        </p>
                      </div>
                      <Switch defaultChecked />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>

      {/* Success/Error Messages */}
      {success && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed bottom-4 right-4 z-50"
        >
          <Alert className="border-green-500 text-green-700 bg-green-50 dark:bg-green-950/30 dark:text-green-400">
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        </motion.div>
      )}

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed bottom-4 right-4 z-50"
        >
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </motion.div>
      )}
    </div>
  );
}
