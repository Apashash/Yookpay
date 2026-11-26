import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { customFetch } from "@workspace/api-client-react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Code2,
  CreditCard,
  ExternalLink,
  Globe2,
  Link2,
  LockKeyhole,
  Menu,
  Phone,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { YookPayLogo } from "@/components/yookpay-logo";
import { SupportFloat } from "@/components/support-float";
import { ThemeToggle } from "@/components/theme-toggle";
import { COUNTRIES, OPERATOR_LABELS } from "@/lib/countries";
import { getSurfaceUrl } from "@/lib/domains";
import "./landing.css";

interface SupportLinks {
  whatsapp_url: string;
  facebook_url: string;
  telegram_url: string;
  phone_url: string;
}

const legalDisclosure =
  "YookPay est une plateforme technologique d'orchestration et d'intégration des paiements exploitée par ASHTECH SARL. Les services de paiement sont fournis et exécutés par des partenaires tiers disposant des autorisations nécessaires dans leurs juridictions respectives. L'accès aux services est soumis aux conditions d'éligibilité, de vérification et de disponibilité applicables.";

const operatorCount = new Set(COUNTRIES.flatMap((country) => country.operators)).size;
const currencyCount = new Set(COUNTRIES.map((country) => country.currency)).size;
const networkPairCount = COUNTRIES.reduce((total, country) => total + country.operators.length, 0);

const solutions = [
  {
    number: "01",
    icon: ArrowDownRight,
    name: "Yook-In",
    title: "Recevoir des paiements",
    body: "Initiez des dépôts et pay-ins avec les réseaux disponibles dans le pays concerné. Suivez leur statut depuis votre espace.",
    tag: "Dépôts · pay-ins",
  },
  {
    number: "02",
    icon: ArrowUpRight,
    name: "Yook-Out",
    title: "Envoyer des fonds",
    body: "Effectuez des retraits et pay-outs vers les moyens de paiement pris en charge, sous réserve de disponibilité et de vérification.",
    tag: "Retraits · pay-outs",
  },
  {
    number: "03",
    icon: RefreshCw,
    name: "YookSwap",
    title: "Échanger entre devises",
    body: "Échangez depuis un portefeuille en devise locale vers USDT, ou d'USDT vers une devise locale. Consultez un devis avant de poursuivre.",
    tag: "Devis en direct",
  },
  {
    number: "04",
    icon: Link2,
    name: "YookInk",
    title: "Partager un lien de paiement",
    body: "Créez et gérez des liens depuis la fonctionnalité existante YookLink. Prix fixe ou montant libre, selon les options disponibles.",
    tag: "YookLink dans votre espace",
  },
  {
    number: "05",
    icon: CreditCard,
    name: "YookPage",
    title: "Une page de paiement hébergée",
    body: "Le lien YookInk ouvre la page hébergée YookPage : le client choisit parmi les moyens autorisés sur ce lien. Ce n'est pas une intégration distincte.",
    tag: "La page du lien",
  },
];

const audiences = [
  ["Marchands", "Encaissez en ligne ou partagez un lien de règlement avec vos clients."],
  ["Entrepreneurs", "Centralisez des opérations de paiement dans un même espace."],
  ["Développeurs", "Connectez vos parcours aux API documentées de YookPay."],
  ["Particuliers éligibles", "Accédez aux fonctions disponibles après inscription et vérification."],
];

const steps = [
  ["01", "Créez votre compte", "Inscrivez-vous avec les informations demandées pour votre profil."],
  ["02", "Complétez les vérifications", "L'accès aux services dépend de l'éligibilité et des vérifications applicables."],
  ["03", "Choisissez votre parcours", "Utilisez votre espace, créez un lien ou consultez la documentation API."],
];

const faqs = [
  {
    q: "YookPay est-il une banque ?",
    a: "Non. YookPay est une plateforme technologique d'orchestration et d'intégration des paiements. Les services de paiement sont fournis et exécutés par des partenaires tiers.",
  },
  {
    q: "YookPay détient-il les fonds des utilisateurs ?",
    a: "YookPay fournit la plateforme technologique. L'exécution du paiement relève des partenaires tiers concernés ; les modalités applicables dépendent du service et de la juridiction.",
  },
  {
    q: "Quels pays et réseaux sont disponibles ?",
    a: "La disponibilité varie selon le pays, le service et le partenaire. Consultez le sélecteur de couverture ci-dessus pour voir les réseaux répertoriés pour chaque pays ; cette liste ne signifie pas que tous les réseaux sont disponibles partout.",
  },
  {
    q: "Puis-je intégrer YookPay à mon application ?",
    a: "La documentation API couvre les pay-ins, les pay-outs et la consultation de statut des paiements par lien. Le suivi de certaines opérations s'effectue par polling ; aucun webhook sortant marchand n'est actuellement proposé.",
  },
  {
    q: "Que désignent YookInk et YookPage ?",
    a: "YookInk est le nom public du lien partageable, géré via la fonctionnalité existante YookLink. YookPage désigne la page hébergée ouverte par ce lien : il s'agit du même parcours, pas d'une intégration supplémentaire.",
  },
  {
    q: "La conversion vers USDT est-elle toujours disponible ?",
    a: "YookSwap présente des devis pour l'échange entre un portefeuille local et USDT via le flux de transfert existant. L'accès dépend des portefeuilles, de l'éligibilité et de la disponibilité réelle.",
  },
];

function WhatsAppMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
    </svg>
  );
}

export default function Landing() {
  const pageRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState("CI");
  const country = COUNTRIES.find((item) => item.code === selectedCountry) ?? COUNTRIES[0];
  const userLoginUrl = getSurfaceUrl("user", "/login", window.location.hostname, window.location.origin);
  const userRegisterUrl = getSurfaceUrl("user", "/register", window.location.hostname, window.location.origin);

  const supportQuery = useQuery<SupportLinks>({
    queryKey: ["support-links"],
    queryFn: () => customFetch<SupportLinks>("/api/support-links"),
    staleTime: 5 * 60_000,
  });
  const supportLinks = supportQuery.data;
  const channels = [
    { key: "whatsapp_url" as const, label: "WhatsApp", icon: WhatsAppMark },
    { key: "telegram_url" as const, label: "Telegram", icon: Globe2 },
    { key: "facebook_url" as const, label: "Facebook", icon: ExternalLink },
    { key: "phone_url" as const, label: "Service client", icon: Phone },
  ].filter((channel) => supportLinks?.[channel.key]?.trim());

  useEffect(() => {
    const page = pageRef.current;
    if (!page || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = Array.from(page.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (!("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("is-visible"));
      return;
    }
    page.classList.add("motion-ready");
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" },
    );
    targets.forEach((target, index) => {
      target.style.setProperty("--reveal-delay", `${Math.min(index % 5, 4) * 55}ms`);
      observer.observe(target);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 850) setMobileMenuOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <main className="yp-ref" ref={pageRef}>
      <header className="yp-nav" ref={headerRef}>
        <a className="yp-brand" href="/" aria-label="YookPay, accueil">
          <YookPayLogo size="sm" className="yp-brand-symbol" showText={false} />
          <span>YookPay</span>
        </a>
        <nav className="yp-navlinks" aria-label="Navigation principale">
          <a href="#solutions">Solutions</a>
          <a href="#couverture">Couverture</a>
          <a href="#integration">API</a>
          <a href="#questions">FAQ</a>
        </nav>
        <div className="yp-actions">
          <ThemeToggle className="yp-theme-toggle" />
          <a className="yp-login" href={userLoginUrl}>Connexion</a>
          <a className="yp-cta yp-nav-cta" href={userRegisterUrl}>Créer un compte <ArrowRight aria-hidden="true" /></a>
          <button
            type="button"
            className="yp-mobile-menu-toggle"
            aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="yp-mobile-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
            data-testid="button-mobile-nav-toggle"
          >
            {mobileMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
        <nav id="yp-mobile-menu" className="yp-mobile-menu" aria-label="Navigation mobile" hidden={!mobileMenuOpen}>
          {[
            ["Solutions", "#solutions"],
            ["Couverture", "#couverture"],
            ["API", "#integration"],
            ["FAQ", "#questions"],
          ].map(([label, href]) => (
            <a key={href} href={href} onClick={closeMobileMenu}>{label}<ArrowRight aria-hidden="true" /></a>
          ))}
          <Link href="/docs" onClick={closeMobileMenu}>Documentation API<ArrowRight aria-hidden="true" /></Link>
        </nav>
      </header>

      <section className="yp-hero" id="accueil">
        <div className="yp-hero-inner">
          <div className="yp-hero-copy" data-reveal>
            <div className="yp-kicker"><span className="yp-kicker-mark" /> PAIEMENTS · AFRIQUE</div>
            <h1>Un seul accès. Tout un continent. <em>Vos paiements simplifiés.</em></h1>
            <p className="yp-hero-lede">
              Une plateforme d'orchestration pour connecter vos opérations aux moyens de paiement disponibles, au pays par pays.
            </p>
            <div className="yp-hero-actions">
              <a className="yp-cta" href={userRegisterUrl}>Ouvrir un compte <ArrowRight aria-hidden="true" /></a>
              <Link className="yp-text-link" href="/docs">Explorer l'API <ArrowUpRight aria-hidden="true" /></Link>
            </div>
            <p className="yp-hero-caption">Pour les entreprises, les créateurs et les personnes éligibles.</p>
          </div>
          <div className="yp-visual" aria-label="Illustration d'un paiement reliant un réseau local à YookPay">
            <div className="yp-visual-topline"><span>UN ESPACE. DES PARCOURS CLAIRS.</span><span>YP / 01</span></div>
            <div className="yp-map-graphic" aria-hidden="true">
              <div className="yp-map-continent">
                <span className="yp-map-node n1" /><span className="yp-map-node n2" />
                <span className="yp-map-node n3" /><span className="yp-map-node n4" />
                <span className="yp-map-node n5" />
              </div>
              <span className="yp-map-route route-one" /><span className="yp-map-route route-two" />
              <div className="yp-map-label label-west">OUEST</div>
              <div className="yp-map-label label-central">CENTRE</div>
              <div className="yp-map-label label-east">EST</div>
            </div>
            <div className="yp-visual-card">
              <div className="yp-visual-card-head">
                <div className="yp-mini-logo"><YookPayLogo size="sm" showText={false} /></div>
                <span>ORCHESTRATION</span>
                <span className="yp-status-dot" aria-label="Exemple de parcours" />
              </div>
              <div className="yp-visual-flow">
                <div><small>RÉSEAU LOCAL</small><strong>Mobile Money</strong></div>
                <span className="yp-flow-connector"><ArrowRight aria-hidden="true" /></span>
                <div><small>ESPACE YOOKPAY</small><strong>Paiement suivi</strong></div>
              </div>
              <div className="yp-visual-foot"><span>Selon les moyens disponibles</span><span><Check aria-hidden="true" /> Parcours guidé</span></div>
            </div>
            <div className="yp-visual-index"><span>CONÇU POUR LES RÉALITÉS LOCALES</span><span>01 — 05</span></div>
          </div>
        </div>
      </section>

      <section className="yp-proof" aria-label="Données de couverture du catalogue">
        <div className="yp-proof-intro"><span>LE CATALOGUE ACTUEL</span><p>Des données par pays, pas de promesse uniforme.</p></div>
        <div className="yp-proof-stat"><strong>{COUNTRIES.length}</strong><span>pays africains<br />répertoriés</span></div>
        <div className="yp-proof-stat"><strong>{networkPairCount}</strong><span>combinaisons pays<br />et réseau</span></div>
        <div className="yp-proof-stat"><strong>{operatorCount}</strong><span>réseaux distincts<br />répertoriés</span></div>
        <div className="yp-proof-stat"><strong>{currencyCount}</strong><span>devises locales<br />dans le catalogue</span></div>
      </section>

      <section className="yp-solutions yp-section" id="solutions">
        <div className="yp-section-intro" data-reveal>
          <div className="yp-eyebrow">Les outils, sans détour</div>
          <h2>Un parcours pour chaque mouvement.</h2>
          <p>Du premier encaissement au suivi des opérations, les fonctions YookPay se retrouvent dans un seul espace.</p>
        </div>
        <div className="yp-solution-list">
          {solutions.map(({ number, icon: Icon, name, title, body, tag }) => (
            <article className="yp-solution" key={name} data-reveal>
              <span className="yp-solution-number">{number}</span>
              <div className="yp-solution-icon"><Icon aria-hidden="true" /></div>
              <div className="yp-solution-copy">
                <div className="yp-solution-name">{name}<span>{tag}</span></div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
              <ArrowUpRight className="yp-solution-arrow" aria-hidden="true" />
            </article>
          ))}
        </div>
        <div className="yp-solutions-foot"><span>YookInk → YookLink → YookPage</span><p>Un lien créé dans l'espace YookLink, partagé avec votre client, puis ouvert sur la page de paiement hébergée.</p></div>
      </section>

      <section className="yp-coverage yp-section" id="couverture">
        <div className="yp-coverage-heading" data-reveal>
          <div>
            <div className="yp-eyebrow">Couverture, en détail</div>
            <h2>Le pays d'abord.<br /><em>Le réseau ensuite.</em></h2>
          </div>
          <p>Choisissez un pays pour voir sa devise et les réseaux répertoriés dans le catalogue. La disponibilité opérationnelle peut varier par service et par partenaire.</p>
        </div>
        <div className="yp-country-explorer" data-reveal>
          <div className="yp-country-picker">
            <label htmlFor="yp-country-select">Sélectionner un pays</label>
            <div className="yp-select-wrap">
              <select id="yp-country-select" value={selectedCountry} onChange={(event) => setSelectedCountry(event.target.value)}>
                {COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.name} · {item.code}</option>)}
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
            <div className="yp-country-total"><Globe2 aria-hidden="true" /> {COUNTRIES.length} pays avec réseaux répertoriés</div>
            <div className="yp-country-list" aria-label="Pays disponibles">
              {COUNTRIES.map((item) => (
                <button
                  type="button"
                  key={item.code}
                  className={`yp-country-choice${item.code === selectedCountry ? " active" : ""}`}
                  aria-pressed={item.code === selectedCountry}
                  onClick={() => setSelectedCountry(item.code)}
                  data-testid={`button-country-${item.code.toLowerCase()}`}
                >
                  <span className="yp-country-code">{item.code}</span><span>{item.name}</span><small>{item.currency}</small>
                </button>
              ))}
            </div>
          </div>
          <div className="yp-country-detail" aria-live="polite">
            <div className="yp-country-detail-top">
              <span className="yp-country-big-flag" aria-hidden="true">{country.code}</span>
              <div><span className="yp-eyebrow">{country.code} · COUVERTURE LOCALE</span><h3>{country.name}</h3></div>
            </div>
            <div className="yp-country-detail-meta"><span>Devise locale</span><strong>{country.currency}</strong></div>
            <div className="yp-networks-heading"><span>Réseaux répertoriés</span><span>{country.operators.length.toString().padStart(2, "0")}</span></div>
            <div className="yp-network-chips">
              {country.operators.map((operator) => (
                <span className="yp-network-chip" key={operator}>{OPERATOR_LABELS[operator] ?? operator}</span>
              ))}
            </div>
            <div className="yp-country-caveat"><ShieldCheck aria-hidden="true" /><p>La liste reflète le catalogue de référence. L'accès à une opération dépend du service, de l'éligibilité et de la disponibilité réelle.</p></div>
            <div className="yp-card-only-note">
              <CreditCard aria-hidden="true" />
              <p>La création de liens répertorie aussi des parcours carte pour le Nigeria, les États-Unis, la France, le Royaume-Uni et le Canada. Le Nigeria figure également au catalogue local ; les moyens visibles dépendent du lien et des pays configurés.</p>
            </div>
          </div>
        </div>
        <div className="yp-coverage-foot">La couverture affichée n'implique pas que tous les réseaux soient disponibles dans chaque pays.</div>
      </section>

      <section className="yp-integration yp-section" id="integration">
        <div className="yp-integration-copy" data-reveal>
          <div className="yp-eyebrow">Pour les équipes produit</div>
          <h2>Intégrez les paiements.<br /><em>Gardez le contrôle du suivi.</em></h2>
          <p>Connectez vos parcours aux API documentées de YookPay. Les opérations prises en charge par l'API marchand couvrent les pay-ins, les pay-outs et le polling des paiements par lien.</p>
          <Link className="yp-cta yp-cta-dark" href="/docs">Lire la documentation API <ArrowRight aria-hidden="true" /></Link>
          <p className="yp-integration-note">Aucun webhook sortant marchand n'est actuellement disponible. Le suivi de statut se fait selon les endpoints documentés.</p>
        </div>
        <div className="yp-code-panel" data-reveal>
          <div className="yp-code-top"><span><Code2 aria-hidden="true" /> SURFACE API</span><span>DOCUMENTATION</span></div>
          <div className="yp-code-row"><span className="yp-code-num">01</span><span className="yp-method">PAY-IN</span><span>Initier une collecte</span><ArrowRight aria-hidden="true" /></div>
          <div className="yp-code-row"><span className="yp-code-num">02</span><span className="yp-method">PAY-OUT</span><span>Initier un versement</span><ArrowRight aria-hidden="true" /></div>
          <div className="yp-code-row"><span className="yp-code-num">03</span><span className="yp-method">POLLING</span><span>Consulter le statut d'un lien</span><ArrowRight aria-hidden="true" /></div>
          <div className="yp-code-bottom"><span>Conçu pour s'intégrer à vos flux existants.</span><span>→</span></div>
        </div>
      </section>

      <section className="yp-audience yp-section">
        <div className="yp-audience-title" data-reveal><div className="yp-eyebrow">Qui l'utilise ?</div><h2>Une même infrastructure.<br /><em>Des réalités différentes.</em></h2></div>
        <div className="yp-audience-grid">
          {audiences.map(([title, body], index) => (
            <article className="yp-audience-item" key={title} data-reveal>
              <span>0{index + 1}</span><h3>{title}</h3><p>{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="yp-onboarding yp-section" id="demarrer">
        <div className="yp-onboarding-intro" data-reveal>
          <div className="yp-eyebrow">Commencer simplement</div>
          <h2>Du compte au premier parcours.</h2>
          <p>Un démarrage guidé, avec des accès adaptés au profil et aux services éligibles.</p>
        </div>
        <div className="yp-steps">
          {steps.map(([num, title, body]) => (
            <article className="yp-step" key={num} data-reveal>
              <span className="yp-step-num">{num}</span><div><h3>{title}</h3><p>{body}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="yp-controls">
        <div className="yp-controls-heading" data-reveal><div className="yp-eyebrow">Accès & sécurité du compte</div><h2>Des contrôles au bon endroit.</h2></div>
        <div className="yp-controls-items">
          <article data-reveal><LockKeyhole aria-hidden="true" /><div><h3>Vérification du profil</h3><p>Les contrôles d'identité applicables conditionnent l'accès aux services.</p></div></article>
          <article data-reveal><ShieldCheck aria-hidden="true" /><div><h3>Accès au compte</h3><p>Des fonctions protégées et des paramètres de compte sont accessibles depuis votre espace.</p></div></article>
          <article data-reveal><Wallet aria-hidden="true" /><div><h3>Opérations consultables</h3><p>Retrouvez vos portefeuilles, opérations et statuts dans les écrans prévus à cet effet.</p></div></article>
        </div>
      </section>

      <section className="yp-faq yp-section" id="questions">
        <div className="yp-faq-intro" data-reveal><div className="yp-eyebrow">Questions fréquentes</div><h2>Des réponses nettes.</h2><p>YookPay est une plateforme technologique. Voici ce que cela signifie concrètement.</p></div>
        <div className="yp-faq-list">
          {faqs.map(({ q, a }, index) => (
            <details className="yp-faq-item" key={q} data-reveal open={index === 0}>
              <summary>{q}<span aria-hidden="true"><ChevronDown /></span></summary><p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="yp-legal-note">
        <div className="yp-legal-mark">YP</div>
        <div><span className="yp-eyebrow">Information institutionnelle</span><p>{legalDisclosure}</p></div>
      </section>

      <section className="yp-final-cta">
        <div className="yp-final-inner" data-reveal>
          <div><span className="yp-eyebrow">Votre prochain mouvement</span><h2>Prêt à commencer ?</h2><p>Créez votre compte, explorez la documentation ou échangez avec l'équipe YookPay.</p></div>
          <div className="yp-final-actions">
            <a className="yp-cta" href={userRegisterUrl}>Créer mon compte <ArrowRight aria-hidden="true" /></a>
            <Link className="yp-outline" href="/docs">Consulter l'API</Link>
          </div>
        </div>
      </section>

      <section className="yp-contact" id="contact">
        <div className="yp-contact-copy"><span className="yp-eyebrow">Une question ?</span><h2>Parlons de votre parcours.</h2><p>Les coordonnées ci-dessous proviennent des canaux d'assistance configurés.</p></div>
        <div className="yp-contact-links">
          {supportQuery.isLoading && <div className="yp-contact-loading" aria-label="Chargement des coordonnées"><span /><span /><span /></div>}
          {supportQuery.isError && <p className="yp-contact-status" role="status">Les coordonnées ne sont pas disponibles pour le moment. Vous pouvez nous écrire depuis l'assistance de la plateforme.</p>}
          {!supportQuery.isLoading && !supportQuery.isError && channels.map(({ key, label, icon: Icon }) => (
            <a key={key} href={supportLinks![key]} target="_blank" rel="noopener noreferrer" className="yp-contact-link">
              <Icon aria-hidden="true" />{label}<ArrowUpRight aria-hidden="true" />
            </a>
          ))}
          {!supportQuery.isLoading && !supportQuery.isError && channels.length === 0 && (
            <p className="yp-contact-status">Les coordonnées publiques ne sont pas configurées actuellement. L'assistance intégrée reste accessible depuis la plateforme.</p>
          )}
        </div>
      </section>

      <footer className="yp-footer">
        <div className="yp-footer-main">
          <a className="yp-brand" href="/" aria-label="YookPay, accueil"><YookPayLogo size="sm" className="yp-brand-symbol" showText={false} /><span>YookPay</span></a>
          <p>La technologie de paiement, reliée aux réalités locales.</p>
          <div className="yp-footer-owner">Exploité par <strong>ASHTECH SARL</strong></div>
        </div>
        <nav className="yp-footer-links" aria-label="Liens de pied de page">
          <a href="#solutions">Solutions</a><a href="#couverture">Couverture</a>
          <Link href="/docs">Documentation API</Link><Link href="/yooklink">YookLink</Link>
          <a href={userLoginUrl}>Connexion</a><a href={userRegisterUrl}>Inscription</a>
          <Link href="/legal#conditions">Conditions d’utilisation</Link>
          <Link href="/legal#confidentialite">Confidentialité</Link>
          <Link href="/legal#cookies">Cookies</Link>
          <Link href="/legal#mentions-legales">Mentions légales</Link>
        </nav>
        <div className="yp-footer-bottom">
          <span>© {new Date().getFullYear()} YookPay. Tous droits réservés.</span>
          <span>Les services sont soumis à l'éligibilité, la vérification et la disponibilité.</span>
        </div>
      </footer>
      <SupportFloat />
    </main>
  );
}
