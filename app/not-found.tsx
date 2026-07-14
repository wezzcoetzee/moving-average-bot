"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const router = useRouter();
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          router.push("/");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-black p-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-chrome/10 via-transparent to-transparent" />

      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="flex h-20 w-20 items-center justify-center bg-chrome/10 border border-chrome/30 mb-8">
          <Bot className="h-10 w-10 text-chrome" />
        </div>

        <h1 className="text-8xl font-display tracking-wider text-chrome mb-4">
          404
        </h1>

        <h2 className="text-2xl font-display tracking-wide text-foreground mb-2">
          Page Not Found
        </h2>

        <p className="text-muted-foreground mb-8 max-w-md">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>

        <p className="text-sm text-muted-foreground mb-6">
          Redirecting to home in{" "}
          <span className="text-chrome font-mono font-bold">{countdown}</span>{" "}
          seconds...
        </p>

        <Button
          onClick={() => router.push("/")}
          className="gap-2 bg-chrome hover:bg-chrome/90 text-black font-display"
        >
          <Home className="h-4 w-4" />
          Go Home Now
        </Button>
      </div>
    </div>
  );
}
