"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, CheckCircle2, XCircle, Database } from "lucide-react";
import { DbType } from "@prisma/client";

interface ConnectionFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

type TestStatus = "idle" | "testing" | "success" | "error";

export function ConnectionForm({ onSuccess, onCancel }: ConnectionFormProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<DbType>("POSTGRESQL");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("5432");
  const [database, setDatabase] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [sslEnabled, setSslEnabled] = useState(false);
  const [testStatus, setTestStatus] = useState<TestStatus>("idle");
  const [testMessage, setTestMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Update default port based on database type
  const updatePortForType = (dbType: DbType) => {
    setType(dbType);
    switch (dbType) {
      case "MYSQL":
        setPort("3306");
        break;
      case "POSTGRESQL":
        setPort("5432");
        break;
      case "MSSQL":
        setPort("1433");
        break;
    }
  };

  // Test connection
  const handleTestConnection = async () => {
    setTestStatus("testing");
    setTestMessage("");

    try {
      const response = await fetch("/api/connections/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          host,
          port: parseInt(port),
          database,
          username,
          password,
          sslEnabled,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setTestStatus("success");
        setTestMessage(data.message || "Connection successful!");
      } else {
        setTestStatus("error");
        setTestMessage(data.error || "Connection failed");
      }
    } catch (error) {
      setTestStatus("error");
      setTestMessage("Failed to test connection. Please try again.");
    }
  };

  // Save connection
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type,
          host,
          port: parseInt(port),
          database,
          username,
          password,
          sslEnabled,
        }),
      });

      if (response.ok) {
        onSuccess?.();
      } else {
        const data = await response.json();
        alert(data.error || "Failed to save connection");
      }
    } catch (error) {
      alert("Failed to save connection. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="h-5 w-5" />
          Add Database Connection
        </CardTitle>
        <CardDescription>
          Connect to your MySQL, PostgreSQL, or SQL Server database
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Connection Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Connection Name</Label>
            <Input
              id="name"
              placeholder="e.g., Production MySQL"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          {/* Database Type */}
          <div className="space-y-2">
            <Label htmlFor="type">Database Type</Label>
            <Select value={type} onValueChange={updatePortForType}>
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="POSTGRESQL">PostgreSQL</SelectItem>
                <SelectItem value="MYSQL">MySQL</SelectItem>
                <SelectItem value="MSSQL">SQL Server</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Host */}
          <div className="space-y-2">
            <Label htmlFor="host">Host</Label>
            <Input
              id="host"
              placeholder="localhost or 192.168.1.100"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              required
            />
          </div>

          {/* Port */}
          <div className="space-y-2">
            <Label htmlFor="port">Port</Label>
            <Input
              id="port"
              type="number"
              value={port}
              onChange={(e) => setPort(e.target.value)}
              required
            />
          </div>

          {/* Database Name */}
          <div className="space-y-2">
            <Label htmlFor="database">Database Name</Label>
            <Input
              id="database"
              placeholder="e.g., mydb"
              value={database}
              onChange={(e) => setDatabase(e.target.value)}
              required
            />
          </div>

          {/* Username */}
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              placeholder="e.g., postgres"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          {/* Password */}
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {/* SSL */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="ssl"
              checked={sslEnabled}
              onCheckedChange={(checked) => setSslEnabled(checked as boolean)}
            />
            <Label htmlFor="ssl" className="cursor-pointer">
              Enable SSL/TLS
            </Label>
          </div>

          {/* Test Connection Button */}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleTestConnection}
              disabled={testStatus === "testing" || !host || !database || !username || !password}
            >
              {testStatus === "testing" && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Test Connection
            </Button>

            {testStatus === "success" && (
              <span className="flex items-center gap-1 text-sm text-green-600">
                <CheckCircle2 className="h-4 w-4" />
                {testMessage}
              </span>
            )}
            {testStatus === "error" && (
              <span className="flex items-center gap-1 text-sm text-red-600">
                <XCircle className="h-4 w-4" />
                {testMessage}
              </span>
            )}
          </div>

          {/* Submit Buttons */}
          <div className="flex gap-3 pt-4">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Connection
            </Button>
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
