"use client";

import { CheckCircle, AlertCircle } from "lucide-react";

interface StatusMessageProps {
  type: "success" | "error";
  message: string;
}

export function StatusMessage({ type, message }: StatusMessageProps) {
  if (type === "success") {
    return (
      <div className="flex items-center gap-2 border border-green/50 bg-green/10 p-3 text-sm text-green">
        <CheckCircle className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
