"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Wrench } from "lucide-react";

export default function PlaceholderTool() {
  return (
    <Card>
      <CardContent className="pt-6">
        <Alert>
          <Wrench className="h-4 w-4" />
          <AlertTitle>Tool Under Construction</AlertTitle>
          <AlertDescription>
            This tool is not yet available. Check back soon for updates!
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
