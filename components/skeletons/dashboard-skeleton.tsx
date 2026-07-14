import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-black">
      <header className="sticky top-0 z-50 border-b border-border bg-black/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 animate-pulse items-center justify-center bg-chrome/20" />
            <div className="space-y-2">
              <div className="h-5 w-28 animate-pulse bg-muted/50" />
              <div className="h-3 w-36 animate-pulse bg-muted/30" />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 md:flex">
              <div className="h-4 w-4 animate-pulse bg-muted/30" />
              <div className="h-4 w-32 animate-pulse bg-muted/30" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 animate-pulse status-dot bg-muted/50" />
              <div className="h-4 w-12 animate-pulse bg-muted/30" />
            </div>
            <div className="h-10 w-10 animate-pulse bg-muted/30" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="border-border bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-pulse bg-muted/30" />
                  <div className="h-3 w-16 animate-pulse bg-muted/50" />
                </div>
                <div className="mt-2 h-7 w-20 animate-pulse bg-muted/50" />
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-6 border-border bg-card/50">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 animate-pulse bg-muted/50" />
                <div className="h-5 w-36 animate-pulse bg-muted/50" />
              </div>
              <div className="h-9 w-32 animate-pulse bg-muted/30" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-6 grid gap-4 md:grid-cols-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="border border-border bg-background/50 p-4">
                  <div className="h-3 w-20 animate-pulse bg-muted/50" />
                  <div className="mt-2 h-8 w-24 animate-pulse bg-muted/50" />
                </div>
              ))}
            </div>
            <div className="h-64 w-full animate-pulse bg-muted/20" />
          </CardContent>
        </Card>

        <Card className="mt-6 border-border bg-card/50">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 animate-pulse bg-muted/50" />
              <div className="h-5 w-32 animate-pulse bg-muted/50" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-48 w-full animate-pulse bg-muted/20" />
          </CardContent>
        </Card>

        <div className="mt-8">
          <div className="mb-6 flex items-center justify-between pb-3 border-b border-chrome/20">
            <div className="h-7 w-40 animate-pulse bg-muted/50" />
            <div className="h-8 w-32 animate-pulse bg-muted/30" />
          </div>
          <div className="grid gap-6">
            {[...Array(2)].map((_, i) => (
              <Card key={i} className="border-border bg-card/50">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-4 w-16 animate-pulse bg-muted/50" />
                      <div className="h-5 w-12 animate-pulse bg-muted/30" />
                    </div>
                    <div className="h-8 w-8 animate-pulse bg-muted/30" />
                  </div>
                  <div className="mt-4 h-9 w-32 animate-pulse bg-muted/50" />
                  <div className="mt-4 h-[300px] w-full animate-pulse bg-muted/20" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <Card className="mt-8 border-border bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 animate-pulse bg-muted/50" />
              <div className="h-5 w-28 animate-pulse bg-muted/50" />
            </div>
            <div className="h-8 w-20 animate-pulse bg-muted/30" />
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-4">
                    <div className="h-5 w-16 animate-pulse bg-muted/30" />
                    <div className="h-4 w-12 animate-pulse bg-muted/50" />
                  </div>
                  <div className="flex items-center gap-8">
                    <div className="h-4 w-20 animate-pulse bg-muted/30" />
                    <div className="h-4 w-16 animate-pulse bg-muted/30" />
                    <div className="h-4 w-24 animate-pulse bg-muted/30" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
