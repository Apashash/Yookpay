import { Link } from "wouter";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { ArrowRight, Check, Menu, Pause, Phone, Play, X } from "lucide-react";
import { YookPayLogo } from "@/components/yookpay-logo";
import { SupportFloat } from "@/components/support-float";
import { ThemeToggle } from "@/components/theme-toggle";
import { OperatorLogo } from "@/components/operator-logo";
import { YookProductIcon, type YookProductIconName } from "@/components/yook-product-icons";
import { YookFeatureIcon, type YookFeatureIconName } from "@/components/yook-feature-icons";
import { OPERATOR_SHOWCASE } from "@/lib/operator-showcase";
import {
  ConversionIcon as Conversion,
  GlobeIcon as Globe,
  MobileIcon as Smartphone,
  ProvidersIcon as Network,
} from "@/components/product-icons";
import { getCountry } from "@/lib/countries";
import { getSurfaceUrl } from "@/lib/domains";
import "./landing.css";

interface SupportLinks {
  whatsapp_url: string;
  facebook_url: string;
  telegram_url: string;
  phone_url: string;
}

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

const TelegramIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  </svg>
);

const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

function getLandingCountryMetadata(code: string) {
  const country = getCountry(code);
  if (!country) {
    throw new Error(`Missing YookPay country metadata for ${code}`);
  }
  return country;
}

const COUNTRIES = [
  { name: "Côte d’Ivoire", code: "CI" },
  { name: "Sénégal", code: "SN" },
  { name: "Cameroun", code: "CM" },
  { name: "Burkina Faso", code: "BF" },
  { name: "Bénin", code: "BJ" },
  { name: "Mali", code: "ML" },
  { name: "Togo", code: "TG" },
  { name: "Congo RDC", code: "CD" },
].map((country) => {
  const metadata = getLandingCountryMetadata(country.code);
  return { ...country, currency: metadata.currency, flag: metadata.flag };
});

const OPERATORS: { name: string; code: string; note?: string }[] = [
  { name: "Free Money", code: "FREE", note: "Sénégal" },
  { name: "USDT (TRC20)", code: "CRYPTO", note: "Réseau blockchain" },
];

type LandingFeature = {
  product?: YookProductIconName;
  brandIcon?: YookFeatureIconName;
  title: string;
  desc: string;
};

const FEATURES: LandingFeature[] = [
  {
    product: "yook-in",
    title: "Yook In Encaissements",
    desc: "Recevez des paiements via les moyens répertoriés et disponibles pour le pays concerné.",
  },
  {
    product: "yook-out",
    title: "Yook Out Décaissements",
    desc: "Envoyez des fonds vers les moyens de paiement pris en charge, selon leur disponibilité.",
  },
  {
    brandIcon: "operations",
    title: "Suivi des opérations",
    desc: "Consultez les statuts et l’historique de vos opérations depuis votre espace YookPay.",
  },
  {
    brandIcon: "verification",
    title: "Vérification du compte",
    desc: "L’accès aux services dépend des contrôles et des conditions d’éligibilité applicables.",
  },
  {
    product: "yookswap",
    title: "YookSwap Conversion",
    desc: "Demandez un devis pour échanger entre un portefeuille local et USDT lorsque le parcours est disponible.",
  },
  {
    product: "yooklink",
    title: "YookLink et YookPage",
    desc: "Créez un lien avec la fonction YookLink ; YookPage est la page hébergée ouverte par ce lien.",
  },
];

const STATS = [
  { value: "19", label: "Pays au catalogue", icon: Globe, tone: "countries" },
  { value: "48", label: "Couples pays / réseau", icon: Smartphone, tone: "routes" },
  { value: "19", label: "Réseaux répertoriés", icon: Network, tone: "networks" },
  { value: "9", label: "Devises locales", icon: Conversion, tone: "currencies" },
];

export default function Landing() {
  const pageRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const operatorCarouselRef = useRef<HTMLDivElement>(null);
  const operatorInteractionRef = useRef(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [countryCarouselPaused, setCountryCarouselPaused] = useState(false);
  const [operatorCarouselPaused, setOperatorCarouselPaused] = useState(false);

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;

    const revealTargets = Array.from(page.querySelectorAll<HTMLElement>("[data-yp-reveal]"));
    const staggerGroups = page.querySelectorAll<HTMLElement>("[data-yp-stagger]");
    staggerGroups.forEach((group) => {
      Array.from(group.children).forEach((child, index) => {
        if (!(child instanceof HTMLElement) || !child.hasAttribute("data-yp-reveal")) return;
        child.style.setProperty("--yp-reveal-delay", `${Math.min(index, 6) * 75}ms`);
      });
    });

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || !("IntersectionObserver" in window)) return;

    page.classList.add("yp-motion-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("yp-is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -36px 0px" },
    );
    revealTargets.forEach((target) => observer.observe(target));

    return () => {
      observer.disconnect();
      page.classList.remove("yp-motion-ready");
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
        setMobileMenuOpen(false);
      }
    };
    const closeOnDesktopResize = () => {
      if (window.innerWidth > 850) setMobileMenuOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", closeOnDesktopResize);
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", closeOnDesktopResize);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const carousel = operatorCarouselRef.current;
    if (!carousel || operatorCarouselPaused) return;

    const advance = () => {
      if (
        window.innerWidth > 620 ||
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
        operatorInteractionRef.current ||
        carousel.matches(":hover") ||
        carousel.matches(":focus-within")
      ) {
        return;
      }

      const pageWidth = carousel.clientWidth;
      const bounds = carousel.getBoundingClientRect();
      if (!pageWidth || bounds.bottom < 0 || bounds.top > window.innerHeight) return;

      const nextPosition = carousel.scrollLeft + pageWidth;
      const lastPage = carousel.scrollWidth - pageWidth;
      carousel.scrollTo({
        left: nextPosition >= lastPage - 8 ? 0 : nextPosition,
        behavior: "smooth",
      });
    };

    const interval = window.setInterval(advance, 5000);
    return () => window.clearInterval(interval);
  }, [operatorCarouselPaused]);

  const userLoginUrl = getSurfaceUrl(
    "user",
    "/login",
    window.location.hostname,
    window.location.origin,
  );
  const userRegisterUrl = getSurfaceUrl(
    "user",
    "/register",
    window.location.hostname,
    window.location.origin,
  );

  const { data: supportLinks } = useQuery<SupportLinks>({
    queryKey: ["support-links"],
    queryFn: () => customFetch<SupportLinks>("/api/support-links"),
    staleTime: 5 * 60_000,
  });

  const contactChannels = [
    { key: "whatsapp_url" as const, label: "WhatsApp", icon: WhatsAppIcon, tone: "whatsapp" },
    { key: "telegram_url" as const, label: "Telegram", icon: TelegramIcon, tone: "telegram" },
    { key: "facebook_url" as const, label: "Facebook", icon: FacebookIcon, tone: "facebook" },
    { key: "phone_url" as const, label: "Service client", icon: Phone, tone: "phone" },
  ].filter((channel) => supportLinks?.[channel.key]?.trim());
  const operatorCards = [
    ...OPERATOR_SHOWCASE.map((operator) => (
      <article className="yp-operator yp-operator--artwork" key={`showcase-${operator.id}`} data-yp-reveal>
        <img
          src={operator.image}
          alt={`${operator.name} ${operator.region}`}
          width={operator.width}
          height={operator.height}
          loading="lazy"
          decoding="async"
          data-testid={`img-operator-${operator.id}`}
        />
      </article>
    )),
    ...OPERATORS.map((operator) => (
      <article className="yp-operator yp-operator--current" key={`current-${operator.code}`} data-yp-reveal>
        <OperatorLogo
          operator={operator.code}
          label={operator.name}
          size="md"
          className="yp-operator-current-logo"
        />
        <span className="yp-operator-current-copy">
          <strong className="yp-operator-current-name">{operator.name}</strong>
          {operator.note && <span className="yp-operator-region-label">{operator.note}</span>}
        </span>
      </article>
    )),
  ];
  const operatorSlides = Array.from(
    { length: Math.ceil(operatorCards.length / 4) },
    (_, index) => operatorCards.slice(index * 4, index * 4 + 4),
  );
  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <main className="yp-ref" ref={pageRef}>
      <header className="yp-nav" ref={headerRef}>
        <a className="yp-brand" href="/" aria-label="YookPay, accueil">
          <YookPayLogo size="sm" className="yp-brand-symbol" showText={false} />
          <span>YookPay</span>
        </a>

        <nav className="yp-navlinks" aria-label="Navigation principale">
          <a href="#fonctionnalites">Fonctionnalités</a>
          <a href="#pays">Pays</a>
          <a href="#operateurs">Opérateurs</a>
          <Link href="/docs">API</Link>
        </nav>

        <div className="yp-actions">
          <ThemeToggle className="yp-theme-toggle" />
          <a className="yp-login" href={userLoginUrl}>Connexion</a>
          <a className="yp-cta" href={userRegisterUrl}>
            <span className="yp-mobile-register">Inscription</span>
            <span className="yp-desktop-register">Créer un compte</span>
          </a>
          <button
            type="button"
            className="yp-mobile-menu-toggle"
            aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="yp-mobile-menu"
            data-testid="button-mobile-nav-toggle"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
        <nav
          id="yp-mobile-menu"
          className="yp-mobile-menu"
          aria-label="Navigation mobile"
          hidden={!mobileMenuOpen}
        >
          <a href="#fonctionnalites" data-testid="link-mobile-nav-features" onClick={closeMobileMenu}>
            Fonctionnalités <ArrowRight aria-hidden="true" />
          </a>
          <a href="#pays" data-testid="link-mobile-nav-countries" onClick={closeMobileMenu}>
            Pays <ArrowRight aria-hidden="true" />
          </a>
          <a href="#operateurs" data-testid="link-mobile-nav-operators" onClick={closeMobileMenu}>
            Opérateurs <ArrowRight aria-hidden="true" />
          </a>
          <Link href="/docs" data-testid="link-mobile-nav-api" onClick={closeMobileMenu}>
            API <ArrowRight aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <section className="yp-hero" id="accueil">
        <div className="yp-hero-inner">
          <div className="yp-hero-copy-wrap" data-yp-reveal>
            <div className="yp-kicker">
              <b>YOOKPAY</b>
              <span>Paiements numériques en Afrique</span>
            </div>
            <h1 className="yp-headline">
              Un seul accès. Tout un continent. <em>Vos paiements simplifiés.</em>
            </h1>
            <p className="yp-hero-copy">
              Connectez votre activité aux moyens de paiement répertoriés, pays par pays.
              Gérez vos encaissements, vos décaissements et le suivi des opérations dans un seul espace.
            </p>
            <div className="yp-hero-buttons">
              <a className="yp-cta" href={userRegisterUrl}>
                Commencer avec YookPay <ArrowRight aria-hidden="true" />
              </a>
              <a className="yp-outline" href={userLoginUrl}>
                Se connecter <ArrowRight aria-hidden="true" />
              </a>
            </div>
            <div className="yp-hero-note">
              19 pays au catalogue <span aria-hidden="true">/</span> Moyens disponibles selon le pays
            </div>
          </div>

          <div className="yp-art" aria-label="Illustration des transferts entre devises et réseaux">
            <div className="yp-orbit" aria-hidden="true" />
            <div className="yp-float a"><span>RÉSEAUX LOCAUX</span>Mobile Money</div>
            <div className="yp-float b"><span>DEVISES</span>XOF · XAF · CDF</div>
            <div className="yp-transfer-card">
              <div className="yp-card-top">
                <div className="yp-card-label">
                  <YookPayLogo size="sm" className="yp-brand-symbol" showText={false} />
                  <span>Votre espace YookPay</span>
                </div>
                <span className="yp-live">MULTIDEVISE</span>
              </div>
          <div className="yp-amount">Vos paiements, réunis.</div>
          <div className="yp-subamount">Un espace, des moyens disponibles selon le pays.</div>
              <div className="yp-divider" />
              <div className="yp-flow">
                <div className="yp-flow-box">
                  <div className="yp-flow-label">DÉPART</div>
                  <div className="yp-flow-value">Mobile Money</div>
                </div>
                <div className="yp-flow-arrow"><ArrowRight aria-hidden="true" /></div>
                <div className="yp-flow-box">
                  <div className="yp-flow-label">ARRIVÉE</div>
                  <div className="yp-flow-value">XOF · XAF · USDT</div>
                </div>
              </div>
              <div className="yp-card-bottom">
            <span>Mobile Money · USDT</span>
            <span className="yp-check"><Check aria-hidden="true" /> Catalogue par pays</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="yp-stats" aria-label="YookPay en chiffres" data-yp-stagger>
        {STATS.map(({ value, label, icon: Icon, tone }) => (
          <div className="yp-stat" key={label} data-yp-reveal>
            <span className={`yp-stat-icon yp-stat-icon--${tone}`}><Icon aria-hidden="true" /></span>
            <span><strong>{value}</strong><small>{label}</small></span>
          </div>
        ))}
      </section>

      <section className="yp-section" id="fonctionnalites">
        <div className="yp-wrap">
          <div className="yp-feature-layout">
            <div>
              <div className="yp-section-head" data-yp-reveal>
                <div className="yp-eyebrow">YookPay</div>
                  <h2 className="yp-title">Nos solutions</h2>
                <p className="yp-intro">
                    Encaissements, décaissements, conversion et liens de paiement dans les parcours disponibles.
                </p>
              </div>
              <aside className="yp-feature-aside" data-yp-reveal>
                <YookFeatureIcon kind="complete" compact className="yp-aside-brand-icon" />
                <h3>Une expérience de paiement complète.</h3>
                <p>Retrouvez vos parcours de paiement dans un seul espace YookPay.</p>
                <Link className="yp-aside-link" href="/docs">
                  Découvrir l’API <ArrowRight aria-hidden="true" />
                </Link>
              </aside>
            </div>

            <div className="yp-feature-list" data-yp-stagger>
              {FEATURES.map(({ brandIcon, product, title, desc }, index) => (
                <article className="yp-feature" key={title} data-yp-reveal>
                  <div className="yp-feature-top">
                    {product ? (
                      <YookProductIcon product={product} />
                    ) : brandIcon ? (
                      <YookFeatureIcon kind={brandIcon} />
                    ) : null}
                    <span className="yp-feature-num">{String(index + 1).padStart(2, "0")}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="yp-network" id="pays">
        <div className="yp-wrap yp-network-grid">
          <div data-yp-reveal>
            <div className="yp-eyebrow">Présent dans la région</div>
            <h2 className="yp-title">Quelques pays du catalogue</h2>
            <p className="yp-intro">19 pays sont répertoriés. Voici quelques exemples et leurs devises locales.</p>
            <button
              type="button"
              className="yp-country-toggle"
              aria-label={countryCarouselPaused ? "Reprendre le défilement des pays" : "Mettre le défilement des pays en pause"}
              aria-pressed={countryCarouselPaused}
              onClick={() => setCountryCarouselPaused((paused) => !paused)}
            >
              {countryCarouselPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
              <span>{countryCarouselPaused ? "Reprendre" : "Pause"}</span>
            </button>
          </div>
          <div className="yp-country-grid" role="region" aria-label="Pays du catalogue" tabIndex={0}>
            <div className={`yp-country-track${countryCarouselPaused ? " yp-country-track--paused" : ""}`}>
              {[false, true].map((duplicate) => (
                <div
                  className={`yp-country-set${duplicate ? " yp-country-set--duplicate" : ""}`}
                  data-yp-stagger={duplicate ? undefined : true}
                  aria-hidden={duplicate || undefined}
                  key={duplicate ? "duplicate-countries" : "countries"}
                >
                  {COUNTRIES.map(({ name, currency, flag }) => (
                    <article
                      className="yp-country"
                      key={`${duplicate ? "duplicate-" : ""}${name}`}
                      data-yp-reveal={duplicate ? undefined : true}
                    >
                      <span className="yp-country-flag" aria-hidden="true">{flag}</span>
                      <span>
                        <span className="yp-country-name">{name}</span>
                        <span className="yp-currency">{currency}</span>
                      </span>
                    </article>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="yp-operators" id="operateurs">
        <div className="yp-wrap">
          <div className="yp-operator-head">
            <div className="yp-section-head" data-yp-reveal>
              <div className="yp-eyebrow">À travers les réseaux</div>
                <h2 className="yp-title">Réseaux de paiement en Afrique</h2>
                <p className="yp-intro">Les logos présentent un panorama régional. Leur disponibilité sur YookPay dépend du pays et du catalogue actif.</p>
                <button
                  type="button"
                  className="yp-operator-toggle"
                  aria-label={operatorCarouselPaused ? "Reprendre le défilement des opérateurs" : "Mettre le défilement des opérateurs en pause"}
                  aria-pressed={operatorCarouselPaused}
                  onClick={() => setOperatorCarouselPaused((paused) => !paused)}
                >
                  {operatorCarouselPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
                  <span>{operatorCarouselPaused ? "Reprendre" : "Pause"}</span>
                </button>
            </div>
          </div>
          <div
            className="yp-operator-grid"
            ref={operatorCarouselRef}
            role="region"
            aria-label="Opérateurs de paiement"
            aria-roledescription="carrousel"
            tabIndex={0}
            onPointerDown={(event) => {
              if (event.pointerType === "touch") operatorInteractionRef.current = true;
            }}
            onPointerUp={() => {
              operatorInteractionRef.current = false;
            }}
            onPointerCancel={() => {
              operatorInteractionRef.current = false;
            }}
          >
            <div className="yp-operator-track">
              {operatorSlides.map((slide, index) => (
                <div
                  className="yp-operator-slide"
                  key={`operator-slide-${index}`}
                  data-yp-stagger
                  role="group"
                  aria-roledescription="diapositive"
                  aria-label={`${index + 1} sur ${operatorSlides.length}`}
                >
                  {slide}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="yp-cta-band">
        <div className="yp-cta-panel" data-yp-reveal>
          <div className="yp-cta-copy">
            <div className="yp-eyebrow">À vous de jouer</div>
              <h2>Commencez avec YookPay</h2>
              <p>Créez votre compte pour découvrir les services accessibles après les vérifications applicables.</p>
          </div>
          <a className="yp-cta" href={userRegisterUrl}>
            Créer mon compte <ArrowRight aria-hidden="true" />
          </a>
        </div>
      </section>

      {contactChannels.length > 0 && (
        <section className="yp-contact">
          <div className="yp-contact-inner">
            <div className="yp-section-head" data-yp-reveal>
              <div className="yp-eyebrow">Assistance YookPay</div>
              <h2 className="yp-title">Besoin d’aide ?</h2>
              <p className="yp-intro">
                Consultez les canaux d’assistance ci-dessous pour contacter l’équipe YookPay.
              </p>
            </div>
            <div className="yp-support-links" data-yp-stagger>
              {contactChannels.map(({ key, label, icon: Icon, tone }) => (
                <a
                  key={key}
                  href={supportLinks![key]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`yp-support-link ${tone}`}
                  data-yp-reveal
                >
                  <Icon />
                  {label}
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      <footer className="yp-footer" data-yp-reveal>
        <a className="yp-brand" href="/" aria-label="YookPay, accueil">
          <YookPayLogo size="sm" className="yp-brand-symbol" showText={false} />
          <span>YookPay</span>
        </a>
        <span className="yp-copyright">© {new Date().getFullYear()} YookPay. Tous droits réservés.</span>
        <nav className="yp-footer-links" aria-label="Liens de pied de page">
          <Link href="/docs">Documentation API</Link>
          <Link href="/legal#conditions">Conditions</Link>
          <Link href="/legal#confidentialite">Confidentialité</Link>
          <Link href="/legal#cookies">Cookies</Link>
          <Link href="/legal#mentions-legales">Mentions légales</Link>
          <a href={userLoginUrl}>Connexion</a>
          <a href={userRegisterUrl}>Inscription</a>
        </nav>
      </footer>

      <SupportFloat />
    </main>
  );
}
