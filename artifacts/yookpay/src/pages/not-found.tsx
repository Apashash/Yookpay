import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import { ThemeControls } from "@/components/theme-toggle";

export default function NotFound() {
  return (
    <div className="relative min-h-screen w-full flex items-center justify-center bg-background">
      <ThemeControls className="absolute right-4 top-4" />
      <Card className="w-full max-w-md mx-4">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h1 className="text-2xl font-bold text-foreground">Page introuvable</h1>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            L’adresse demandée ne correspond à aucune page.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
