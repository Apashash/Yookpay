import { Link } from "wouter";
import { Clock3, ShieldCheck, Wrench } from "lucide-react";
import { YookPayLogo } from "@/components/yookpay-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function Maintenance() {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-lg shadow-sm">
        <CardContent className="flex flex-col items-center px-6 py-10 text-center sm:px-10">
          <YookPayLogo size="lg" />
          <div className="mt-8 flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Wrench className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight">
            Maintenance en cours
          </h1>
          <p className="mt-3 text-muted-foreground">
            YookPay est temporairement indisponible pendant une intervention.
            Vos comptes restent protégés. Veuillez réessayer un peu plus tard.
          </p>

          <div className="mt-6 grid w-full gap-3 rounded-xl bg-muted/50 p-4 text-left text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>Les comptes utilisateurs sont temporairement suspendus.</span>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>Les administrateurs conservent leur accès.</span>
            </div>
          </div>

          <Button asChild className="mt-7 w-full sm:w-auto">
            <Link href="/login">Connexion administrateur</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
