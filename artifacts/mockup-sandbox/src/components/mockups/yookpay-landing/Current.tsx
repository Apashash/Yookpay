import "./_group.css";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  ChevronRight,
  Bitcoin,
  Globe,
  Moon,
  Phone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  TrendingUp,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

function Link({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return <a href={href} className={className}>{children}</a>;
}

function YookPayLogo({ size = "md", className = "" }: { size?: "sm" | "md"; className?: string }) {
  const sizes = size === "sm"
    ? { img: "h-7 w-7", text: "text-lg" }
    : { img: "h-9 w-9", text: "text-xl" };
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span
        role="img"
        aria-label="Logo YookPay"
        data-testid="logo-yookpay"
        className={`${sizes.img} relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[28%] bg-primary ring-1 ring-inset ring-black/5 dark:ring-white/10`}
      >
        <span
          aria-hidden="true"
          className="h-[80%] w-[80%] bg-primary-foreground"
          style={{
            maskImage: 'url("/__mockup/images/yookpay-logo.png")',
            WebkitMaskImage: 'url("/__mockup/images/yookpay-logo.png")',
            maskSize: "contain",
            WebkitMaskSize: "contain",
            maskPosition: "center",
            WebkitMaskPosition: "center",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
          }}
        />
      </span>
      <span className={`${sizes.text} font-semibold tracking-tight text-foreground select-none`}>YookPay</span>
    </div>
  );
}

function IconTile({
  icon: Icon,
  size = "md",
  tone: _tone = "accent",
  className = "",
}: {
  icon: LucideIcon;
  size?: "md" | "lg";
  tone?: "accent";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center bg-primary text-primary-foreground ${
        size === "lg" ? "h-11 w-11 rounded-xl [&>svg]:h-6 [&>svg]:w-6" : "h-9 w-9 rounded-[10px] [&>svg]:h-5 [&>svg]:w-5"
      } ${className}`}
    >
      <Icon focusable="false" />
    </span>
  );
}

function ThemeToggle({ isDark, onToggle }: { isDark: boolean; onToggle: () => void }) {
  const Icon = isDark ? Sun : Moon;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onToggle}
      aria-label={isDark ? "Activer le thème clair" : "Activer le thème sombre"}
      title={isDark ? "Thème clair" : "Thème sombre"}
      data-testid="button-theme-toggle"
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
    </Button>
  );
}

function SupportFloat() {
  // The real component only appears when the support-links API returns configured channels.
  return null;
}

function loadSupportLinks(): SupportLinks | undefined {
  // API stub: the real page hides support controls until channels are configured.
  return undefined;
}

interface SupportLinks {
  whatsapp_url: string;
  facebook_url: string;
  telegram_url: string;
  phone_url: string;
}

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);
const TelegramIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" xmlns="http://www.w3.org/2000/svg">
    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
  </svg>
);
const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" xmlns="http://www.w3.org/2000/svg">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
  </svg>
);

const OPERATORS = [
  { name: "Orange Money", flag: "🇨🇮🇸🇳🇧🇫", color: "bg-orange-500" },
  { name: "MTN MoMo",     flag: "🇨🇮🇨🇲",     color: "bg-yellow-400" },
  { name: "Wave",         flag: "🇸🇳🇨🇮",     color: "bg-blue-500" },
  { name: "Moov Money",   flag: "🇨🇮🇧🇫",     color: "bg-green-500" },
  { name: "Free Money",   flag: "🇸🇳",         color: "bg-red-500" },
  { name: "USDT (TRC-20)",flag: "🌐",           color: "bg-emerald-400" },
];

const COUNTRIES = [
  { name: "Côte d'Ivoire", flag: "🇨🇮", currency: "XOF" },
  { name: "Sénégal",       flag: "🇸🇳", currency: "XOF" },
  { name: "Cameroun",      flag: "🇨🇲", currency: "XAF" },
  { name: "Burkina Faso",  flag: "🇧🇫", currency: "XOF" },
  { name: "Bénin",         flag: "🇧🇯", currency: "XOF" },
  { name: "Mali",          flag: "🇲🇱", currency: "XOF" },
  { name: "Togo",          flag: "🇹🇬", currency: "XOF" },
  { name: "Congo RDC",     flag: "🇨🇩", currency: "CDF" },
];

const FEATURES = [
  {
    icon: Smartphone,
    title: "Comptes Mobile Money",
    desc: "Gérez vos comptes Orange, MTN, Wave, Moov et Free depuis une seule plateforme.",
    color: "text-primary-ink",
    bg: "bg-primary/10",
  },
  {
    icon: Globe,
    title: "Paiements multidevises",
    desc: "XAF, XOF, CDF et USDT. Convertissez instantanément entre devises africaines et crypto.",
    color: "text-primary-ink",
    bg: "bg-primary/10",
  },
  {
    icon: Zap,
    title: "Suivi des transactions",
    desc: "Dépôts et retraits traités en moins de 5 minutes. Notifications en temps réel.",
    color: "text-primary-ink",
    bg: "bg-primary/10",
  },
  {
    icon: ShieldCheck,
    title: "Sécurité et conformité",
    desc: "Vérification KYC, chiffrement de bout en bout, et conformité aux réglementations locales.",
    color: "text-primary-ink",
    bg: "bg-primary/10",
  },
  {
    icon: RefreshCw,
    title: "Conversion de devises",
    desc: "Taux de change compétitifs mis à jour en temps réel. Convertissez USDT ↔ XOF/XAF/CDF facilement.",
    color: "text-primary-ink",
    bg: "bg-primary/10",
  },
  {
    icon: Bitcoin,
    title: "Dépôts et retraits USDT",
    desc: "Déposez et retirez en USDT via TRC-20. Passerelle entre crypto et mobile money.",
    color: "text-primary-ink",
    bg: "bg-primary/10",
  },
];

const STATS = [
  { value: "8",    label: "Pays couverts",      icon: Globe },
  { value: "6+",   label: "Opérateurs intégrés", icon: Smartphone },
  { value: "< 5m", label: "Délai de traitement", icon: Zap },
  { value: "24/7", label: "Disponibilité",       icon: TrendingUp },
];

export function Current() {
  const [isDark, setIsDark] = useState(false);
  const userLoginUrl = "/login";
  const userRegisterUrl = "/register";
  // The support-links API is intentionally stubbed as unconfigured in this isolated preview.
  const supportLinks = loadSupportLinks();

  const contactChannels = [
    { key: "whatsapp_url" as const, label: "WhatsApp", icon: WhatsAppIcon, color: "bg-[#25D366] hover:bg-[#1ebe5c] text-white" },
    { key: "telegram_url" as const, label: "Telegram", icon: TelegramIcon, color: "bg-[#229ED9] hover:bg-[#1a8fc4] text-white" },
    { key: "facebook_url" as const, label: "Facebook", icon: FacebookIcon, color: "bg-[#1877F2] hover:bg-[#1467d6] text-white" },
    { key: "phone_url"    as const, label: "Service client", icon: null,         color: "bg-amber-500 hover:bg-amber-400 text-white" },
  ].filter((c) => supportLinks?.[c.key]?.trim());

  return (
    <div className={`yookpay-current min-h-screen bg-background text-foreground ${isDark ? "dark" : ""}`}>
      {/* ── Navbar ── */}
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <YookPayLogo size="sm" className="sm:hidden" />
          <YookPayLogo size="md" className="hidden sm:flex" />
          <nav className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#fonctionnalites" className="hover:text-foreground transition-colors">Fonctionnalités</a>
            <a href="#pays"           className="hover:text-foreground transition-colors">Pays</a>
            <a href="#operateurs"     className="hover:text-foreground transition-colors">Opérateurs</a>
            <Link href="/docs" className="hover:text-foreground transition-colors">API</Link>
          </nav>
          <div className="flex items-center gap-1 sm:gap-3">
            <ThemeToggle isDark={isDark} onToggle={() => setIsDark((current) => !current)} />
            <a href={userLoginUrl}>
              <Button variant="ghost" size="sm" className="px-2 sm:px-3">Connexion</Button>
            </a>
            <a href={userRegisterUrl}>
              <Button size="sm" className="font-semibold px-2.5 sm:px-3">
                <span className="sm:hidden">Inscription</span>
                <span className="hidden sm:inline">Créer un compte</span>
              </Button>
            </a>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden pt-20 pb-32 px-4">
        {/* background glow */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full bg-primary/15 blur-3xl" />
                  </div>

        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary-ink text-sm font-medium mb-8">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            Plateforme de paiement africaine
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-tight mb-6 leading-tight">
            Les paiements{" "}
            <span className="px-1.5 rounded-lg bg-primary-soft [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
              Mobile Money et USDT
            </span>
            {" "}en Afrique
          </h1>

          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            Effectuez des dépôts, des retraits et des conversions depuis YookPay.
            L’application prend en charge Orange Money, MTN MoMo, Wave, Moov et USDT.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a href={userRegisterUrl}>
              <Button size="lg" className="font-semibold text-base px-8 h-12 gap-2">
                Ouvrir un compte gratuit
                <ArrowRight className="w-4 h-4" />
              </Button>
            </a>
            <a href={userLoginUrl}>
              <Button size="lg" variant="outline" className="h-12 px-8 text-base gap-2">
                Se connecter
                <ChevronRight className="w-4 h-4" />
              </Button>
            </a>
          </div>
        </div>

        {/* Stats row */}
        <div className="max-w-4xl mx-auto mt-20 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {STATS.map(({ value, label, icon: Icon }) => (
            <div key={label} className="rounded-2xl bg-card border border-border p-5 text-center">
              <IconTile icon={Icon} size="md" tone="accent" className="mx-auto mb-3 flex" />
              <div className="text-2xl font-semibold text-foreground">{value}</div>
              <div className="text-xs text-muted-foreground mt-1">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section id="fonctionnalites" className="py-24 px-4 bg-card/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-semibold mb-4">
              Fonctionnalités
            </h2>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              Dépôts, retraits et conversions avec les opérateurs disponibles dans les pays couverts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl bg-card border border-border p-6 hover:border-primary/60 transition-colors group">
                <IconTile icon={Icon} size="lg" tone="accent" className="mb-4" />
                <h3 className="font-bold text-foreground mb-2">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Countries ── */}
      <section id="pays" className="py-24 px-4">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-semibold mb-4">Disponible dans 8 pays</h2>
          <p className="text-muted-foreground text-lg mb-12">
            XOF, XAF, CDF et USDT, les devises utilisées dans plusieurs pays africains.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {COUNTRIES.map(({ name, flag, currency }) => (
              <div key={name} className="rounded-2xl bg-card border border-border p-5 flex flex-col items-center gap-2 hover:border-primary/60 transition-colors">
                <span className="text-4xl">{flag}</span>
                <span className="font-semibold text-sm text-foreground text-center">{name}</span>
                <span className="text-xs text-muted-foreground font-mono">{currency}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Operators ── */}
      <section id="operateurs" className="py-24 px-4 bg-card/30">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-semibold mb-4">Opérateurs supportés</h2>
          <p className="text-muted-foreground text-lg mb-12">
            Consultez les opérateurs Mobile Money disponibles dans les pays couverts.
          </p>

          <div className="flex flex-wrap justify-center gap-4">
            {OPERATORS.map(({ name, flag, color }) => (
              <div key={name} className="flex items-center gap-3 px-5 py-3 rounded-full bg-card border border-border hover:border-primary/60 transition-colors">
                <span className="text-xl">{flag}</span>
                <span className="font-medium text-sm">{name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Banner ── */}
      <section className="py-24 px-4">
        <div className="max-w-3xl mx-auto relative overflow-hidden rounded-3xl bg-foreground text-background border border-border p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-6">
            <Users className="w-6 h-6" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-semibold mb-4">
            Créez votre compte YookPay
          </h2>
          <p className="text-background/70 text-lg mb-8 max-w-xl mx-auto">
            L’inscription est gratuite. Utilisez votre compte pour envoyer et recevoir de l’argent via YookPay.
          </p>
          <a href={userRegisterUrl}>
            <Button size="lg" className="font-semibold text-base px-10 h-12 gap-2">
              Créer mon compte gratuitement
              <ArrowRight className="w-4 h-4" />
            </Button>
          </a>
        </div>
      </section>

      {/* ── Contact / Support ── */}
      {contactChannels.length > 0 && (
        <section className="py-16 px-4 bg-muted/30">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-2xl sm:text-3xl font-semibold mb-3">Besoin d'aide ?</h2>
            <p className="text-muted-foreground mb-8">
              Notre équipe est disponible 24h/24 pour répondre à vos questions.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {contactChannels.map(({ key, label, icon: Icon, color }) => (
                <a
                  key={key}
                  href={supportLinks![key]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center gap-2.5 px-5 py-3 rounded-full font-semibold text-sm transition-all ${color}`}
                >
                  {Icon ? <Icon /> : <Phone className="w-5 h-5" />}
                  {label}
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Footer ── */}
      <footer className="border-t border-border py-10 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <YookPayLogo size="sm" />
          <p className="text-sm text-muted-foreground text-center">
            © {new Date().getFullYear()} YookPay. Tous droits réservés.
          </p>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <Link href="/docs"     className="hover:text-foreground transition-colors">Documentation API</Link>
            <a href={userLoginUrl} className="hover:text-foreground transition-colors">Connexion</a>
            <a href={userRegisterUrl} className="hover:text-foreground transition-colors">Inscription</a>
          </div>
        </div>
      </footer>

      <SupportFloat />
    </div>
  );
}
