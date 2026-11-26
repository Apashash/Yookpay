import {
  ArrowRight,
  ArrowUpRight,
  Bitcoin,
  Check,
  Globe2,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useState } from "react";

const operators = [
  { name: "Orange Money", regions: "CI · SN · BF" },
  { name: "MTN MoMo", regions: "CI · CM" },
  { name: "Wave", regions: "SN · CI" },
  { name: "Moov Money", regions: "CI · BF" },
  { name: "Free Money", regions: "SN" },
  { name: "USDT", regions: "TRC-20" },
];

const countries = [
  { name: "Côte d’Ivoire", code: "CI", currency: "XOF" },
  { name: "Sénégal", code: "SN", currency: "XOF" },
  { name: "Cameroun", code: "CM", currency: "XAF" },
  { name: "Burkina Faso", code: "BF", currency: "XOF" },
  { name: "Bénin", code: "BJ", currency: "XOF" },
  { name: "Mali", code: "ML", currency: "XOF" },
  { name: "Togo", code: "TG", currency: "XOF" },
  { name: "Congo RDC", code: "CD", currency: "CDF" },
];

const features = [
  {
    icon: Smartphone,
    number: "01",
    title: "Comptes Mobile Money",
    desc: "Gérez vos comptes Orange, MTN, Wave, Moov et Free depuis une seule plateforme.",
  },
  {
    icon: Globe2,
    number: "02",
    title: "Paiements multidevises",
    desc: "XAF, XOF, CDF et USDT. Convertissez instantanément entre devises africaines et crypto.",
  },
  {
    icon: Zap,
    number: "03",
    title: "Suivi des transactions",
    desc: "Dépôts et retraits traités en moins de 5 minutes. Notifications en temps réel.",
  },
  {
    icon: ShieldCheck,
    number: "04",
    title: "Sécurité et conformité",
    desc: "Vérification KYC, chiffrement de bout en bout, et conformité aux réglementations locales.",
  },
  {
    icon: RefreshCw,
    number: "05",
    title: "Conversion de devises",
    desc: "Taux de change compétitifs mis à jour en temps réel. Convertissez USDT ↔ XOF/XAF/CDF facilement.",
  },
  {
    icon: Bitcoin,
    number: "06",
    title: "Dépôts et retraits USDT",
    desc: "Déposez et retirez en USDT via TRC-20. Passerelle entre crypto et mobile money.",
  },
];

const stats = [
  { value: "8", label: "Pays couverts", icon: Globe2 },
  { value: "6+", label: "Opérateurs intégrés", icon: Smartphone },
  { value: "< 5m", label: "Délai de traitement", icon: Zap },
  { value: "24/7", label: "Disponibilité", icon: TrendingUp },
];

function YookPayMark() {
  return (
    <span className="yp-mark" aria-hidden="true">
      <span className="yp-mark-glyph" />
    </span>
  );
}

export function PaydunyaInspired() {
  const [isDark, setIsDark] = useState(false);
  return (
    <main className={`yp-ref ${isDark ? "dark" : ""}`}>
      <style>{`
        .yp-ref {
          --ink: hsl(0 0% 9%);
          --muted: hsl(0 0% 42%);
          --paper: hsl(60 9% 96%);
          --surface: hsl(60 20% 99%);
          --surface-muted: hsl(60 6% 94%);
          --line: hsl(60 5% 89%);
          --lime: hsl(74 72% 74%);
          --lime-ink: hsl(76 62% 30%);
          --lime-soft: hsl(74 70% 90%);
          --panel: hsl(0 0% 9%);
          --panel-muted: hsl(0 0% 16%);
          color: var(--ink);
          background: var(--paper);
          font-family: Poppins, sans-serif;
          min-height: 100dvh;
          overflow: hidden;
        }
        .yp-ref.dark {
          --ink: hsl(60 10% 96%);
          --muted: hsl(0 0% 64%);
          --paper: hsl(0 0% 4%);
          --surface: hsl(0 0% 9%);
          --surface-muted: hsl(0 0% 13%);
          --line: hsl(0 0% 17%);
          --lime-soft: hsl(74 25% 15%);
          --panel: hsl(0 0% 7%);
          --panel-muted: hsl(0 0% 13%);
        }
        .yp-ref * { box-sizing: border-box; }
        .yp-ref a { color: inherit; text-decoration: none; }
        .yp-ref a:focus-visible, .yp-ref button:focus-visible { outline: 3px solid var(--lime-ink); outline-offset: 4px; border-radius: 6px; }
        .yp-nav {
          height: 76px; padding: 0 clamp(20px, 6vw, 88px); display: flex; align-items: center;
          justify-content: space-between; gap: 24px; background: var(--paper); position: relative; z-index: 4;
          border-bottom: 1px solid var(--line);
        }
        .yp-brand { display: flex; align-items: center; gap: 10px; font-size: 21px; font-weight: 700; letter-spacing: -.8px; }
        .yp-mark { width:35px; height:35px; display:inline-flex; align-items:center; justify-content:center; flex:none; border:1px solid hsl(0 0% 0% / .05); border-radius:28%; background:var(--lime); }
        .yp-mark-glyph { width:80%; height:80%; background:hsl(0 0% 9%); -webkit-mask-image:url("/__mockup/images/yookpay-logo.png"); mask-image:url("/__mockup/images/yookpay-logo.png"); -webkit-mask-size:contain; mask-size:contain; -webkit-mask-position:center; mask-position:center; -webkit-mask-repeat:no-repeat; mask-repeat:no-repeat; }
        .yp-navlinks { display: flex; align-items: center; gap: clamp(18px, 3vw, 42px); color: var(--muted); font-size: 13px; font-weight: 500; }
        .yp-navlinks a:hover, .yp-footer a:hover { color: var(--lime-ink); }
        .yp-actions { display: flex; align-items: center; gap: 10px; font-size: 13px; font-weight: 600; }
        .yp-mobile-register { display: none; }
        .yp-desktop-register { display: inline; }
        .yp-login { padding: 11px 14px; }
        .yp-theme-toggle { width:36px; height:36px; display:grid; place-items:center; border:1px solid var(--line); border-radius:50%; background:var(--surface); color:var(--ink); cursor:pointer; }
        .yp-theme-toggle svg { width:16px; height:16px; }
        .yp-cta { display: inline-flex; align-items: center; justify-content: center; gap: 10px; padding: 13px 19px; border-radius: 8px; background: var(--lime); color: hsl(0 0% 9%) !important; font-weight: 700; transition: transform .2s ease, background .2s ease; }
        .yp-cta:hover { transform: translateY(-2px); background: hsl(74 72% 68%); }
        .yp-cta svg, .yp-outline svg { width: 16px; height: 16px; }
        .yp-hero {
          min-height: 636px; position: relative; isolation: isolate; overflow: hidden; color: var(--ink);
          padding: 94px clamp(22px, 8.2vw, 132px) 105px;
          background: radial-gradient(ellipse at 74% 40%, var(--lime-soft), transparent 39%), var(--paper);
        }
        .yp-hero:before {
          content:""; position:absolute; right:-145px; top:50px; width:510px; height:510px; z-index:-1;
          border:1px solid hsl(74 62% 75% / .34); border-radius:50%;
          box-shadow:0 0 0 35px hsl(74 62% 75% / .08), 0 0 0 72px hsl(74 62% 75% / .05);
          pointer-events:none;
        }
        .yp-hero-inner { max-width: 1190px; margin: 0 auto; display: grid; grid-template-columns: 1.05fr .95fr; align-items: center; gap: 42px; }
        .yp-kicker { display: inline-flex; align-items: center; gap: 10px; padding: 7px 13px 7px 8px; border: 1px solid var(--line); border-radius: 99px; background: var(--surface); color: var(--muted); font-size: 12px; font-weight: 500; margin-bottom: 27px; }
        .yp-kicker b { background: var(--lime); color: hsl(0 0% 9%); border-radius: 99px; font-size: 10px; letter-spacing: .08em; padding: 5px 9px; }
        .yp-headline { max-width: 690px; font-size: clamp(39px, 5.1vw, 68px); line-height: 1.13; letter-spacing: -2.9px; font-weight: 700; margin: 0 0 20px; }
        .yp-headline em { color: var(--lime-ink); font-style: normal; }
        .yp-hero-copy { color: var(--muted); max-width: 555px; font-size: 16px; line-height: 1.85; margin: 0 0 28px; }
        .yp-hero-buttons { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        .yp-hero .yp-cta { padding: 15px 20px; }
        .yp-outline { display: inline-flex; align-items: center; gap: 8px; min-height: 49px; padding: 0 17px; border: 1px solid var(--line); border-radius: 8px; color:var(--ink); font-size: 13px; font-weight: 600; transition: background .2s ease, border-color .2s ease; }
        .yp-outline:hover { background: var(--surface-muted); border-color: var(--muted); }
        .yp-hero-note { margin-top: 19px; color: var(--muted); font-size: 11px; }
        .yp-art { position: relative; min-height: 390px; display: grid; place-items: center; animation: yp-arrive .8s .1s both; }
        .yp-orbit { position: absolute; width: min(32vw, 390px); aspect-ratio: 1; border: 1px solid hsl(74 62% 60% / .3); border-radius: 50%; }
        .yp-orbit:before, .yp-orbit:after { content:""; position:absolute; border: 1px solid hsl(74 62% 60% / .22); border-radius:50%; inset: 28px; }
        .yp-orbit:after { inset: 60px; }
        .yp-transfer-card { position: relative; width: min(100%, 380px); padding: 23px; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); box-shadow: 0 28px 75px rgba(0,0,0,.11); }
        .yp-card-top { display:flex; align-items:center; justify-content:space-between; color:var(--muted); font-size:11px; }
        .yp-card-label { display:flex; align-items:center; gap:8px; }
        .yp-card-label .yp-mark { width:23px; height:23px; border-radius:7px; }
        .yp-live { color:var(--lime-ink); font-size:10px; letter-spacing:.06em; }
        .yp-amount { margin: 26px 0 5px; font-size:31px; font-weight:650; letter-spacing:-1.3px; }
        .yp-subamount { color:var(--muted); font-size:11px; }
        .yp-divider { border-top: 1px solid var(--line); margin:20px 0; }
        .yp-flow { display:grid; grid-template-columns:1fr 36px 1fr; gap:8px; align-items:center; }
        .yp-flow-box { padding:12px 11px; border-radius:10px; background:var(--surface-muted); }
        .yp-flow-label { color:var(--muted); font-size:10px; margin-bottom:8px; }
        .yp-flow-value { color:var(--ink); font-size:13px; font-weight:600; }
        .yp-flow-arrow { width:31px; height:31px; border-radius:50%; display:grid; place-items:center; background:var(--lime); color:hsl(0 0% 9%); }
        .yp-flow-arrow svg { width:15px; height:15px; }
        .yp-card-bottom { display:flex; justify-content:space-between; align-items:center; margin-top:17px; color:var(--muted); font-size:10px; }
        .yp-check { display:flex; align-items:center; gap:6px; color:var(--lime-ink); }
        .yp-check svg { width:13px; height:13px; }
        .yp-float { position:absolute; padding:12px 15px; border:1px solid var(--line); border-radius:12px; background:var(--surface); color:var(--ink); font-size:11px; box-shadow:0 14px 35px rgba(0,0,0,.09); animation: yp-float 5s ease-in-out infinite; }
        .yp-float span { display:block; color:var(--muted); font-size:9px; margin-bottom:4px; }
        .yp-float.a { left:0; top:43px; }
        .yp-float.b { right:-3px; bottom:32px; animation-delay:-2s; }
        .yp-stats { display:grid; grid-template-columns:repeat(4,1fr); max-width:1040px; margin:-44px auto 0; position:relative; z-index:2; padding:0 20px; }
        .yp-stat { min-height:95px; display:flex; align-items:center; gap:14px; background:var(--surface); border:1px solid var(--line); border-right:0; padding:19px 22px; box-shadow:0 12px 28px rgba(0,0,0,.045); }
        .yp-stat:first-child { border-radius:13px 0 0 13px; }
        .yp-stat:last-child { border-right:1px solid var(--line); border-radius:0 13px 13px 0; }
        .yp-stat-icon { width:38px; height:38px; display:grid; place-items:center; border-radius:11px; background:var(--lime-soft); color:var(--lime-ink); flex:none; }
        .yp-stat-icon svg { width:18px; height:18px; }
        .yp-stat strong { display:block; color:var(--ink); font-size:21px; line-height:1.2; font-weight:700; letter-spacing:-.6px; }
        .yp-stat small { display:block; color:var(--muted); font-size:10px; margin-top:4px; }
        .yp-section { padding: 112px 24px; }
        .yp-wrap { max-width:1100px; margin:0 auto; }
        .yp-section-head { max-width:670px; margin-bottom:47px; }
        .yp-eyebrow { display:flex; align-items:center; gap:9px; color:var(--lime-ink); text-transform:uppercase; letter-spacing:.13em; font-size:10px; font-weight:700; margin-bottom:14px; }
        .yp-eyebrow:before { content:""; width:22px; height:2px; background:var(--lime); }
        .yp-title { margin:0; font-size:clamp(30px,4vw,45px); line-height:1.2; letter-spacing:-1.7px; font-weight:700; color:var(--ink); }
        .yp-intro { color:var(--muted); font-size:14px; line-height:1.8; margin:14px 0 0; max-width:610px; }
        .yp-feature-layout { display:grid; grid-template-columns:.72fr 1.28fr; gap:64px; align-items:start; }
        .yp-feature-aside { position:sticky; top:95px; padding:27px; border:1px solid var(--line); border-radius:15px; color:var(--ink); background:var(--surface); overflow:hidden; }
        .yp-feature-aside:after { content:""; position:absolute; width:180px; height:180px; right:-80px; bottom:-90px; border:1px solid hsl(74 62% 60% / .32); border-radius:50%; box-shadow:0 0 0 24px hsl(74 62% 60% / .06),0 0 0 48px hsl(74 62% 60% / .04); }
        .yp-aside-icon { display:grid; place-items:center; width:43px; height:43px; border-radius:12px; color:hsl(0 0% 9%); background:var(--lime); margin-bottom:27px; }
        .yp-aside-icon svg { width:21px; height:21px; }
        .yp-feature-aside h3 { font-size:21px; line-height:1.35; letter-spacing:-.5px; margin:0 0 10px; }
        .yp-feature-aside p { color:var(--muted); font-size:12px; line-height:1.8; margin:0; }
        .yp-aside-link { position:relative; z-index:1; display:inline-flex; align-items:center; gap:8px; margin-top:29px; color:var(--lime-ink) !important; font-size:12px; font-weight:600; }
        .yp-aside-link svg { width:15px; height:15px; }
        .yp-feature-list { display:grid; grid-template-columns:1fr 1fr; border-top:1px solid var(--line); }
        .yp-feature { min-height:205px; padding:24px 22px 25px 0; border-bottom:1px solid var(--line); }
        .yp-feature:nth-child(odd) { padding-right:29px; }
        .yp-feature:nth-child(even) { padding-left:26px; border-left:1px solid var(--line); }
        .yp-feature-top { display:flex; justify-content:space-between; align-items:center; margin-bottom:23px; }
        .yp-feature-icon { width:37px; height:37px; border-radius:10px; display:grid; place-items:center; color:var(--lime-ink); background:var(--lime-soft); }
        .yp-feature-icon svg { width:18px; height:18px; }
        .yp-feature-num { color:var(--muted); font-family:monospace; font-size:10px; }
        .yp-feature h3 { margin:0 0 8px; font-size:14px; font-weight:650; letter-spacing:-.2px; }
        .yp-feature p { color:var(--muted); font-size:11px; line-height:1.75; margin:0; }
        .yp-network { background:var(--surface-muted); padding:94px 24px; position:relative; }
        .yp-network-grid { display:grid; grid-template-columns:.82fr 1.18fr; gap:70px; align-items:center; }
        .yp-country-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
        .yp-country { display:flex; align-items:center; gap:13px; min-height:68px; padding:12px 14px; border:1px solid var(--line); border-radius:11px; background:var(--surface); transition:transform .2s ease, border-color .2s ease; }
        .yp-country:hover { transform:translateY(-2px); border-color:var(--lime); }
        .yp-country-code { flex:none; width:34px; height:34px; border-radius:9px; display:grid; place-items:center; background:var(--lime-soft); color:var(--lime-ink); font-size:10px; font-weight:700; letter-spacing:.04em; }
        .yp-country-name { font-size:11px; font-weight:600; }
        .yp-currency { color:var(--muted); font-size:9px; margin-top:3px; letter-spacing:.06em; }
        .yp-country-name, .yp-currency, .yp-operator-name, .yp-operator-regions { display:block; }
        .yp-operators { padding:94px 24px 100px; }
        .yp-operator-head { display:flex; justify-content:space-between; align-items:end; gap:35px; margin-bottom:36px; }
        .yp-operator-head .yp-section-head { margin:0; }
        .yp-operator-note { max-width:245px; color:var(--muted); font-size:11px; line-height:1.7; margin:0 0 4px; }
        .yp-operator-grid { display:grid; grid-template-columns:repeat(3,1fr); border-top:1px solid var(--line); border-left:1px solid var(--line); }
        .yp-operator { display:flex; align-items:center; gap:14px; min-height:93px; padding:18px; border-right:1px solid var(--line); border-bottom:1px solid var(--line); background:var(--surface); transition:background .2s ease; }
        .yp-operator:hover { background:var(--surface-muted); }
        .yp-operator-mark { width:39px; height:39px; display:grid; place-items:center; border-radius:12px; color:var(--ink); background:var(--lime-soft); font-size:10px; font-weight:700; letter-spacing:-.4px; }
        .yp-operator-name { font-size:12px; font-weight:650; }
        .yp-operator-regions { color:var(--muted); font-size:9px; margin-top:4px; letter-spacing:.06em; }
        .yp-cta-band { padding:30px 24px 105px; }
        .yp-cta-panel { max-width:1100px; margin:0 auto; min-height:270px; position:relative; overflow:hidden; display:flex; align-items:center; justify-content:space-between; gap:25px; padding:51px clamp(27px,6vw,76px); border-radius:17px; color:hsl(60 10% 96%); background:var(--panel); }
        .yp-cta-panel:before { content:""; position:absolute; right:18%; top:-210px; width:430px; height:430px; border:1px solid hsl(74 62% 60% / .22); border-radius:50%; box-shadow:0 0 0 35px hsl(74 62% 60% / .045),0 0 0 70px hsl(74 62% 60% / .035); }
        .yp-cta-copy { position:relative; max-width:630px; }
        .yp-cta-copy .yp-eyebrow { color:var(--lime); }
        .yp-cta-copy h2 { max-width:580px; margin:0; font-size:clamp(28px,3.6vw,42px); letter-spacing:-1.5px; line-height:1.2; }
        .yp-cta-copy p { max-width:530px; color:hsl(0 0% 75%); margin:13px 0 0; font-size:12px; line-height:1.8; }
        .yp-cta-panel > .yp-cta { position:relative; flex:none; }
        .yp-footer { min-height:105px; display:flex; align-items:center; justify-content:space-between; gap:22px; padding:24px clamp(20px,6vw,88px); border-top:1px solid var(--line); }
        .yp-footer .yp-brand { font-size:17px; }
        .yp-footer .yp-brand .yp-mark { width:29px; height:29px; border-radius:8px; }
        .yp-copyright { color:var(--muted); font-size:10px; text-align:center; }
        .yp-footer-links { display:flex; align-items:center; gap:21px; color:var(--muted); font-size:10px; }
        @keyframes yp-arrive { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        @keyframes yp-float { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-7px); } }
        @media (prefers-reduced-motion: reduce) {
          .yp-ref *, .yp-ref *:before, .yp-ref *:after { scroll-behavior:auto !important; animation-duration:.01ms !important; animation-iteration-count:1 !important; transition-duration:.01ms !important; }
        }
        @media (max-width: 850px) {
          .yp-nav { height:68px; }
          .yp-navlinks { gap:15px; }
          .yp-hero { padding-top:76px; padding-bottom:82px; }
          .yp-hero-inner { grid-template-columns:1fr; }
          .yp-hero-copy-wrap { max-width:670px; }
          .yp-art { min-height:345px; max-width:520px; width:100%; margin:0 auto; }
          .yp-orbit { width:310px; }
          .yp-feature-layout, .yp-network-grid { grid-template-columns:1fr; gap:32px; }
          .yp-feature-aside { position:relative; top:auto; }
          .yp-network-grid > div:first-child { max-width:620px; }
        }
        @media (max-width: 620px) {
          .yp-nav { padding:0 16px; gap:9px; }
          .yp-brand { font-size:18px; gap:7px; }
          .yp-brand .yp-mark { width:31px; height:31px; }
          .yp-navlinks { display:none; }
          .yp-actions { gap:2px; font-size:11px; }
          .yp-mobile-register { display:inline; }
          .yp-desktop-register { display:none; }
          .yp-login { padding:10px 9px; }
          .yp-actions .yp-cta { padding:11px 12px; }
          .yp-hero { padding:66px 21px 75px; }
          .yp-headline { font-size:clamp(39px,11vw,54px); letter-spacing:-2px; }
          .yp-hero-copy { font-size:13px; }
          .yp-hero-buttons { align-items:stretch; }
          .yp-hero-buttons > a { flex:1; }
          .yp-hero-buttons .yp-cta, .yp-outline { width:100%; justify-content:center; padding-left:12px; padding-right:12px; font-size:11px; }
          .yp-art { min-height:300px; }
          .yp-orbit { width:270px; }
          .yp-transfer-card { padding:17px; }
          .yp-float.a { left:-5px; top:17px; }
          .yp-float.b { right:-6px; bottom:12px; }
          .yp-stats { grid-template-columns:1fr 1fr; gap:0; padding:0 16px; margin-top:-31px; }
          .yp-stat { min-height:79px; padding:13px; gap:10px; border-right:1px solid var(--line); }
          .yp-stat:first-child { border-radius:12px 0 0 0; }
          .yp-stat:nth-child(2) { border-radius:0 12px 0 0; }
          .yp-stat:nth-child(3) { border-radius:0 0 0 12px; border-top:0; }
          .yp-stat:last-child { border-radius:0 0 12px 0; border-top:0; }
          .yp-stat-icon { width:32px; height:32px; }
          .yp-stat strong { font-size:18px; }
          .yp-stat small { font-size:9px; }
          .yp-section { padding:78px 21px; }
          .yp-section-head { margin-bottom:31px; }
          .yp-title { font-size:32px; letter-spacing:-1.2px; }
          .yp-intro { font-size:12px; }
          .yp-feature-layout { gap:23px; }
          .yp-feature-list { grid-template-columns:1fr; }
          .yp-feature, .yp-feature:nth-child(odd), .yp-feature:nth-child(even) { min-height:auto; padding:19px 0; border-left:0; }
          .yp-feature-top { margin-bottom:13px; }
          .yp-feature h3 { font-size:13px; }
          .yp-feature p { font-size:11px; }
          .yp-network { padding:76px 21px; }
          .yp-country-grid { gap:8px; }
          .yp-country { min-height:63px; padding:10px 8px; gap:8px; }
          .yp-country-code { width:30px; height:30px; }
          .yp-country-name { font-size:10px; }
          .yp-operators { padding:76px 21px 78px; }
          .yp-operator-head { display:block; }
          .yp-operator-note { margin-top:16px; max-width:400px; }
          .yp-operator-grid { grid-template-columns:1fr 1fr; }
          .yp-operator { min-height:77px; gap:9px; padding:11px 9px; }
          .yp-operator-mark { width:34px; height:34px; border-radius:10px; font-size:9px; }
          .yp-operator-name { font-size:10px; }
          .yp-operator-regions { font-size:8px; }
          .yp-cta-band { padding:9px 16px 70px; }
          .yp-cta-panel { min-height:300px; display:block; padding:32px 25px; border-radius:14px; }
          .yp-cta-copy h2 { font-size:31px; letter-spacing:-1.1px; }
          .yp-cta-copy p { font-size:11px; }
          .yp-cta-panel > .yp-cta { margin-top:23px; }
          .yp-footer { flex-direction:column; padding:25px 16px; gap:15px; }
          .yp-footer-links { gap:15px; flex-wrap:wrap; justify-content:center; }
        }
      `}</style>

      <header className="yp-nav">
        <a className="yp-brand" href="#accueil" aria-label="YookPay, accueil">
          <YookPayMark />
          <span>YookPay</span>
        </a>
        <nav className="yp-navlinks" aria-label="Navigation principale">
          <a href="#fonctionnalites">Fonctionnalités</a>
          <a href="#pays">Pays</a>
          <a href="#operateurs">Opérateurs</a>
          <a href="/docs">API</a>
        </nav>
        <div className="yp-actions">
          <button
            className="yp-theme-toggle"
            type="button"
            onClick={() => setIsDark((current) => !current)}
            aria-label={isDark ? "Activer le thème clair" : "Activer le thème sombre"}
            title={isDark ? "Thème clair" : "Thème sombre"}
          >
            {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </button>
          <a className="yp-login" href="/login">Connexion</a>
          <a className="yp-cta" href="/register">
            <span className="yp-mobile-register">Inscription</span>
            <span className="yp-desktop-register">Créer un compte</span>
          </a>
        </div>
      </header>

      <section className="yp-hero" id="accueil">
        <div className="yp-hero-inner">
          <div className="yp-hero-copy-wrap">
            <div className="yp-kicker"><b>YOOKPAY</b><span>Plateforme de paiement africaine</span></div>
            <h1 className="yp-headline">Les paiements <em>Mobile Money et USDT</em> en Afrique.</h1>
            <p className="yp-hero-copy">
              Effectuez des dépôts, des retraits et des conversions depuis YookPay.
              L’application prend en charge Orange Money, MTN MoMo, Wave, Moov et USDT.
            </p>
            <div className="yp-hero-buttons">
              <a className="yp-cta" href="/register">Ouvrir un compte gratuit <ArrowRight aria-hidden="true" /></a>
              <a className="yp-outline" href="/login">Se connecter <ArrowRight aria-hidden="true" /></a>
            </div>
            <div className="yp-hero-note">XOF · XAF · CDF · USDT <span aria-hidden="true">/</span> Un seul espace pour vos opérations</div>
          </div>
          <div className="yp-art" aria-label="Illustration des transferts entre devises et réseaux">
            <div className="yp-orbit" aria-hidden="true" />
            <div className="yp-float a"><span>RÉSEAUX LOCAUX</span>Mobile Money</div>
            <div className="yp-float b"><span>DEVISES</span>XOF · XAF · CDF</div>
            <div className="yp-transfer-card">
              <div className="yp-card-top">
                <div className="yp-card-label"><YookPayMark /><span>Votre espace YookPay</span></div>
                <span className="yp-live">MULTIDEVISE</span>
              </div>
              <div className="yp-amount">Argent en mouvement.</div>
              <div className="yp-subamount">Une plateforme, plusieurs réseaux locaux.</div>
              <div className="yp-divider" />
              <div className="yp-flow">
                <div className="yp-flow-box"><div className="yp-flow-label">DÉPART</div><div className="yp-flow-value">Mobile Money</div></div>
                <div className="yp-flow-arrow"><ArrowRight aria-hidden="true" /></div>
                <div className="yp-flow-box"><div className="yp-flow-label">ARRIVÉE</div><div className="yp-flow-value">XOF · XAF · USDT</div></div>
              </div>
              <div className="yp-card-bottom"><span>Orange · MTN · Wave · Moov</span><span className="yp-check"><Check aria-hidden="true" /> Réseaux disponibles</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="yp-stats" aria-label="YookPay en chiffres">
        {stats.map(({ value, label, icon: Icon }) => (
          <div className="yp-stat" key={label}>
            <span className="yp-stat-icon"><Icon aria-hidden="true" /></span>
            <span><strong>{value}</strong><small>{label}</small></span>
          </div>
        ))}
      </section>

      <section className="yp-section" id="fonctionnalites">
        <div className="yp-wrap">
          <div className="yp-feature-layout">
            <div>
              <div className="yp-section-head">
                <div className="yp-eyebrow">Ce que vous pouvez faire</div>
                <h2 className="yp-title">Un seul espace.<br />Plus de possibilités.</h2>
                <p className="yp-intro">Dépôts, retraits et conversions avec les opérateurs disponibles dans les pays couverts.</p>
              </div>
              <aside className="yp-feature-aside">
                <div className="yp-aside-icon"><ArrowUpRight aria-hidden="true" /></div>
                <h3>Les paiements, à votre rythme.</h3>
                <p>Retrouvez les fonctionnalités YookPay pensées pour vos opérations Mobile Money et multidevises.</p>
                <a className="yp-aside-link" href="/docs">Découvrir l’API <ArrowRight aria-hidden="true" /></a>
              </aside>
            </div>
            <div className="yp-feature-list">
              {features.map(({ icon: Icon, title, desc, number }) => (
                <article className="yp-feature" key={title}>
                  <div className="yp-feature-top">
                    <span className="yp-feature-icon"><Icon aria-hidden="true" /></span>
                    <span className="yp-feature-num">{number}</span>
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
          <div>
            <div className="yp-eyebrow">Présent dans la région</div>
            <h2 className="yp-title">Un réseau qui parle local.</h2>
            <p className="yp-intro">XOF, XAF, CDF et USDT, les devises utilisées dans plusieurs pays africains.</p>
          </div>
          <div className="yp-country-grid">
            {countries.map(({ name, code, currency }) => (
              <article className="yp-country" key={name}>
                <span className="yp-country-code" aria-hidden="true">{code}</span>
                <span><span className="yp-country-name">{name}</span><span className="yp-currency">{currency}</span></span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="yp-operators" id="operateurs">
        <div className="yp-wrap">
          <div className="yp-operator-head">
            <div className="yp-section-head">
              <div className="yp-eyebrow">À travers les réseaux</div>
              <h2 className="yp-title">Vos opérateurs, réunis.</h2>
              <p className="yp-intro">Consultez les opérateurs Mobile Money disponibles dans les pays couverts.</p>
            </div>
            <p className="yp-operator-note">Les codes indiquent les pays associés à chaque opérateur.</p>
          </div>
          <div className="yp-operator-grid">
            {operators.map(({ name, regions }) => (
              <article className="yp-operator" key={name}>
                <span className="yp-operator-mark" aria-hidden="true">{name === "USDT" ? "₮" : name.split(" ").map((word) => word[0]).join("").slice(0, 2).toUpperCase()}</span>
                <span><span className="yp-operator-name">{name}{name === "USDT" ? " (TRC-20)" : ""}</span><span className="yp-operator-regions">{regions}</span></span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="yp-cta-band">
        <div className="yp-cta-panel">
          <div className="yp-cta-copy">
            <div className="yp-eyebrow">À vous de jouer</div>
            <h2>Créez votre compte YookPay.</h2>
            <p>L’inscription est gratuite. Utilisez votre compte pour envoyer et recevoir de l’argent via YookPay.</p>
          </div>
          <a className="yp-cta" href="/register">Créer mon compte gratuitement <ArrowRight aria-hidden="true" /></a>
        </div>
      </section>

      <footer className="yp-footer">
        <a className="yp-brand" href="#accueil" aria-label="YookPay, retour en haut">
          <YookPayMark /><span>YookPay</span>
        </a>
        <span className="yp-copyright">© {new Date().getFullYear()} YookPay. Tous droits réservés.</span>
        <nav className="yp-footer-links" aria-label="Liens de pied de page">
          <a href="/docs">Documentation API</a>
          <a href="/login">Connexion</a>
          <a href="/register">Inscription</a>
        </nav>
      </footer>
    </main>
  );
}
