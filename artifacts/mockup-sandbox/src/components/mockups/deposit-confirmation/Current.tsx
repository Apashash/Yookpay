import "./_group.css";
import { Clock, ExternalLink, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const radius = 52;
const circumference = 2 * Math.PI * radius;
const secondsLeft = 342;
const dashOffset = circumference * (1 - secondsLeft / (8 * 60));

export function Current() {
  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 sm:py-8">
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-500" />
              Confirmation en attente
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="my-2 flex flex-col items-center gap-1">
              <svg width="140" height="140" viewBox="0 0 140 140" aria-label="Temps restant : 5 minutes 42">
                <circle cx="70" cy="70" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="8" />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="8"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  transform="rotate(-90 70 70)"
                />
                <text x="70" y="66" textAnchor="middle" fontSize="22" fontWeight="bold" fill="currentColor">
                  05:42
                </text>
                <text x="70" y="84" textAnchor="middle" fontSize="10" fill="#9ca3af">restantes</text>
              </svg>
            </div>

            <Alert className="border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20">
              <Info className="h-4 w-4 text-emerald-600" />
              <AlertTitle className="text-sm text-emerald-700 dark:text-emerald-300">
                Vous pouvez quitter cette page
              </AlertTitle>
              <AlertDescription className="mt-0.5 text-xs text-emerald-600 dark:text-emerald-400">
                Votre paiement continuera d&apos;être traité en arrière-plan. Consultez vos transactions pour suivre l&apos;état.
              </AlertDescription>
            </Alert>

            <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20">
              <Info className="h-4 w-4 text-amber-600" />
              <AlertTitle className="text-amber-700 dark:text-amber-300">
                Confirmation Mobile Money requise
              </AlertTitle>
              <AlertDescription className="text-amber-600 dark:text-amber-400">
                Vous allez recevoir une invitation SMS ou USSD de votre opérateur. Confirmez pour finaliser le dépôt.
              </AlertDescription>
            </Alert>

            <div className="rounded-lg bg-muted p-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Statut</span>
                <span className="font-medium text-amber-600">En attente</span>
              </div>
              <div className="mt-2 flex justify-between text-sm">
                <span className="text-muted-foreground">Opérateur</span>
                <span className="font-medium">Orange Money</span>
              </div>
              <div className="mt-2 flex justify-between text-sm">
                <span className="text-muted-foreground">Montant</span>
                <span className="font-medium">25 000 XAF</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Button variant="outline" className="w-full" type="button">Retour au dashboard</Button>
              <Button variant="outline" className="w-full" type="button">
                <ExternalLink className="mr-2 h-4 w-4" />
                Voir mes transactions
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
