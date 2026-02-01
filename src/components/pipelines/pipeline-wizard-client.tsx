"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { PipelineWizard } from "./pipeline-wizard";
import { Card, CardContent } from "@/components/ui/card";

interface Connection {
  id: string;
  name: string;
  type: string;
}

export function PipelineWizardClient() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchConnections = async () => {
      try {
        const response = await fetch("/api/connections");
        if (response.ok) {
          const data = await response.json();
          setConnections(data);
        }
      } catch (error) {
        console.error("Failed to fetch connections:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchConnections();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen">
        <Card>
          <CardContent className="flex items-center justify-center py-16">
            <div className="text-center">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-4" />
              <p className="text-sm text-muted-foreground">Loading connections...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <PipelineWizard connections={connections} />;
}
