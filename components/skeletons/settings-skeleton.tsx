import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function SettingsSkeleton() {
  return (
    <div className="min-h-screen bg-black">
      {/* Header Skeleton */}
      <header className="sticky top-0 z-50 border-b border-border bg-black/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-6 py-4">
          <div className="h-10 w-10 animate-pulse bg-muted/50" />
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 animate-pulse bg-chrome/20" />
            <div className="space-y-2">
              <div className="h-5 w-24 animate-pulse rounded bg-muted/50" />
              <div className="h-3 w-48 animate-pulse rounded bg-muted/30" />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8">
        <div className="space-y-6">
          {/* Bot Settings Card Skeleton */}
          <Card className="border-border bg-card/50">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 animate-pulse rounded bg-muted/50" />
                <div className="h-5 w-24 animate-pulse rounded bg-muted/50" />
              </div>
              <div className="h-4 w-48 animate-pulse rounded bg-muted/30" />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between border border-border bg-background/50 p-4">
                <div className="space-y-2">
                  <div className="h-5 w-20 animate-pulse rounded bg-muted/50" />
                  <div className="h-4 w-64 animate-pulse rounded bg-muted/30" />
                  <div className="h-3 w-32 animate-pulse rounded bg-muted/20" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-4 w-12 animate-pulse rounded bg-muted/50" />
                  <div className="h-6 w-10 animate-pulse bg-muted/30" />
                </div>
              </div>
              <div className="flex items-center justify-between border border-border bg-background/50 p-4">
                <div className="space-y-2">
                  <div className="h-5 w-24 animate-pulse rounded bg-muted/50" />
                  <div className="h-4 w-48 animate-pulse rounded bg-muted/30" />
                </div>
                <div className="h-10 w-28 animate-pulse bg-chrome/20" />
              </div>
            </CardContent>
          </Card>

          {/* Profile Card Skeleton */}
          <Card className="border-border bg-card/50">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 animate-pulse rounded bg-muted/50" />
                <div className="h-5 w-16 animate-pulse rounded bg-muted/50" />
              </div>
              <div className="h-4 w-40 animate-pulse rounded bg-muted/30" />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="h-4 w-12 animate-pulse rounded bg-muted/50" />
                <div className="h-10 w-full animate-pulse bg-muted/30" />
                <div className="h-3 w-36 animate-pulse rounded bg-muted/20" />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <div className="h-4 w-20 animate-pulse rounded bg-muted/50" />
                  <div className="h-10 w-full animate-pulse bg-muted/30" />
                </div>
                <div className="space-y-2">
                  <div className="h-4 w-20 animate-pulse rounded bg-muted/50" />
                  <div className="h-10 w-full animate-pulse bg-muted/30" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Wallet Card Skeleton */}
          <Card className="border-border bg-card/50">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 animate-pulse rounded bg-muted/50" />
                <div className="h-5 w-36 animate-pulse rounded bg-muted/50" />
              </div>
              <div className="h-4 w-56 animate-pulse rounded bg-muted/30" />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="h-20 w-full animate-pulse bg-yellow/10" />
              <div className="space-y-2">
                <div className="h-4 w-28 animate-pulse rounded bg-muted/50" />
                <div className="h-10 w-full animate-pulse bg-muted/30" />
                <div className="h-3 w-52 animate-pulse rounded bg-muted/20" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-24 animate-pulse rounded bg-muted/50" />
                <div className="h-10 w-full animate-pulse bg-muted/30" />
                <div className="h-10 w-full animate-pulse bg-muted/30" />
                <div className="h-3 w-64 animate-pulse rounded bg-muted/20" />
              </div>
            </CardContent>
          </Card>

          {/* Save Button Skeleton */}
          <div className="flex justify-end">
            <div className="h-10 w-32 animate-pulse bg-muted/30" />
          </div>

          {/* Logout Card Skeleton */}
          <Card className="border-border bg-card/50">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 animate-pulse rounded bg-muted/50" />
                <div className="h-5 w-16 animate-pulse rounded bg-muted/50" />
              </div>
              <div className="h-4 w-40 animate-pulse rounded bg-muted/30" />
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between border border-border bg-background/50 p-4">
                <div className="space-y-2">
                  <div className="h-5 w-20 animate-pulse rounded bg-muted/50" />
                  <div className="h-4 w-56 animate-pulse rounded bg-muted/30" />
                </div>
                <div className="h-10 w-24 animate-pulse bg-muted/30" />
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
