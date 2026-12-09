import { Link } from "wouter";
import { YookPayLogo } from "@/components/yookpay-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowDownToLine, ArrowUpFromLine, Copy, Check,
  Key, Shield, Zap, Globe, AlertTriangle, CheckCircle2,
  Clock, Info, ChevronRight, Terminal, HelpCircle,
  BookOpen, Lock, CircleDot, ArrowRight, LogIn,
  Smartphone, Link2, Bell, ExternalLink, RefreshCw, Search,
  ChevronDown, Folder, Menu, X, FileText,
} from "lucide-react";
import { ThemeControls } from "@/components/theme-toggle";
import { YOOKPAY_API_ORIGIN } from "@/lib/domains";

/* ═══════════════════════════════════════════════════════════
   PRIMITIVES
═══════════════════════════════════════════════════════════ */

function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return { copied, copy };
}

function CopyButton({ text, className = "" }: { text: string; className?: string }) {
  const { copied, copy } = useCopy(text);
  return (
    <button type="button" onClick={copy} aria-label={copied ? "Code copié" : "Copier le code"} title={copied ? "Code copié" : "Copier le code"} className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] transition-colors ${copied ? "text-green-400" : "text-white/60 hover:text-white"} ${className}`}>
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? "Copié" : "Copier"}</span>
    </button>
  );
}

function CodeBlock({ code, lang = "bash", title }: { code: string; lang?: string; title?: string }) {
  return (
    <div className="api-docs-code rounded-lg bg-neutral-950 text-neutral-100 border border-border overflow-hidden text-[13px] font-mono">
      <div className="flex items-center justify-between px-4 py-2 border-b border-neutral-800 bg-neutral-900">
        <div className="flex items-center gap-2">
          <div className="flex gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500/60" /><span className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" /><span className="w-2.5 h-2.5 rounded-full bg-green-500/60" /></div>
          <span className="text-white/55 text-xs ml-1">{title || lang}</span>
        </div>
        <CopyButton text={code} />
      </div>
      <pre className="p-4 overflow-x-auto leading-relaxed text-white/80 whitespace-pre"><code>{code}</code></pre>
    </div>
  );
}

/* Inline code badge */
function IC({ children }: { children: React.ReactNode }) {
  return <code className="font-mono text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded text-[12px]">{children}</code>;
}

function Callout({ type, children }: { type: "info" | "warn" | "ok" | "err"; children: React.ReactNode }) {
  const m = {
    info: { border: "border-blue-500/30",   bg: "bg-blue-500/5",   icon: <Info        className="h-4 w-4 shrink-0 mt-0.5 text-blue-400" />   },
    warn: { border: "border-amber-500/30",  bg: "bg-amber-500/5",  icon: <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" /> },
    ok:   { border: "border-green-500/30",  bg: "bg-green-500/5",  icon: <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-green-400" />  },
    err:  { border: "border-red-500/30",    bg: "bg-red-500/5",    icon: <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />   },
  }[type];
  return (
    <div className={`flex gap-3 rounded-lg border p-4 text-sm leading-relaxed text-white/70 ${m.border} ${m.bg}`}>
      {m.icon}<div>{children}</div>
    </div>
  );
}

/* ─── Postman-style endpoint header ─────────────────────── */
function EndpointHeader({ method, path, title, color }: { method: string; path: string; title: string; color: "blue" | "purple" }) {
  const colors = {
    blue:   { badge: "bg-blue-600",   surface: "bg-blue-600/10", border: "border-blue-500/30" },
    purple: { badge: "bg-purple-600", surface: "bg-purple-600/10", border: "border-purple-500/30" },
  }[color];
  return (
    <div className={`rounded-xl border ${colors.border} overflow-hidden`}>
      <div className={`${colors.surface} px-5 py-4 border-b ${colors.border} flex flex-wrap items-center gap-3`}>
        <Badge className={`${colors.badge} text-neutral-50 font-bold text-xs tracking-wide px-2.5 shrink-0`}>{method}</Badge>
        <code className="font-mono text-white/80 text-sm flex-1 min-w-0 break-all">/api/merchant/v1/{path}</code>
      </div>
      <div className="px-5 py-3 bg-white/[0.01]">
        <p className="text-white/50 text-sm">{title}</p>
      </div>
    </div>
  );
}

/* ─── Two-column request/response layout ─── */
function ReqRes({ request, response }: { request: React.ReactNode; response: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-white/30 uppercase tracking-widest">Corps de la requête</p>
        {request}
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold text-white/30 uppercase tracking-widest">Réponse : 201 Created</p>
        {response}
      </div>
    </div>
  );
}

/* ─── Parameter / field tables ─── */
function ParamTable({ rows }: { rows: { name: string; type: string; req?: boolean; desc: string; ex?: string }[] }) {
  return (
    <div className="rounded-lg border border-white/10 overflow-hidden overflow-x-auto">
      <table className="w-full text-xs min-w-[500px]">
        <thead className="bg-white/[0.04] border-b border-white/10">
          <tr>
            {["Champ", "Type", "", "Description / Valeurs acceptées"].map(h => (
              <th key={h} className="text-left px-4 py-2.5 text-white/40 font-semibold tracking-wide">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.name} className="border-b border-white/5 hover:bg-white/[0.015] align-top">
              <td className="px-4 py-3"><IC>{r.name}</IC></td>
              <td className="px-4 py-3 text-white/40 whitespace-nowrap font-mono">{r.type}</td>
              <td className="px-4 py-3 whitespace-nowrap">{r.req ? <span className="text-red-400 font-medium">requis</span> : <span className="text-white/25">optionnel</span>}</td>
              <td className="px-4 py-3 text-white/55 leading-relaxed">
                {r.desc}
                {r.ex && <> Exemple : <span className="font-mono text-emerald-400">{r.ex}</span></>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RespTable({ rows }: { rows: { name: string; type: string; desc: string }[] }) {
  return (
    <div className="rounded-lg border border-white/10 overflow-hidden overflow-x-auto">
      <table className="w-full text-xs min-w-[440px]">
        <thead className="bg-white/[0.04] border-b border-white/10">
          <tr>
            {["Champ retourné", "Type", "Description"].map(h => (
              <th key={h} className="text-left px-4 py-2.5 text-white/40 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.name} className="border-b border-white/5 hover:bg-white/[0.015] align-top">
              <td className="px-4 py-3"><code className="font-mono text-emerald-300 text-[11px]">{r.name}</code></td>
              <td className="px-4 py-3 font-mono text-white/35 text-[11px] whitespace-nowrap">{r.type}</td>
              <td className="px-4 py-3 text-white/55 leading-relaxed">{r.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Section wrapper ─── */
function Section({ id, children }: { id: string; children: React.ReactNode }) {
  return <section id={id} className="scroll-mt-24 space-y-6">{children}</section>;
}
function SectionHeading({ icon: Icon, label, color = "text-white" }: { icon: React.ComponentType<{ className?: string }>; label: string; color?: string }) {
  return (
    <div className="flex items-center gap-3 mb-1">
      <Icon className={`h-5 w-5 shrink-0 ${color}`} />
      <h2 className="text-2xl font-extrabold">{label}</h2>
    </div>
  );
}
function SubHeading({ id, label }: { id: string; label: string }) {
  return <h3 id={id} className="text-base font-bold text-white/80 mt-10 mb-3 scroll-mt-24 border-b border-white/5 pb-2">{label}</h3>;
}

type DocsNavLink = { href: string; label: string; method?: "GET" | "POST" };
type DocsNavGroup = { id: string; label: string; links: DocsNavLink[] };

const DOCS_NAV_GROUPS: DocsNavGroup[] = [
  { id: "start", label: "Démarrage", links: [
    { href: "#quickstart", label: "Démarrage rapide" },
    { href: "#auth", label: "Authentification" },
    { href: "#format", label: "Format & règles" },
  ]},
  { id: "payin-group", label: "PayIn · dépôts", links: [
    { href: "#payin", label: "/payin", method: "POST" },
    { href: "#payin-params", label: "Paramètres" },
    { href: "#payin-response", label: "Réponse" },
    { href: "#payin-code", label: "Exemples de code" },
    { href: "#flows", label: "Flows de paiement" },
    { href: "#flows-standard", label: "USSD Standard" },
    { href: "#flows-otp", label: "OTP Orange Money" },
    { href: "#flows-wave", label: "Wave Redirect" },
  ]},
  { id: "payout-group", label: "Payout · retraits", links: [
    { href: "#payout", label: "/payout", method: "POST" },
    { href: "#payout-fearbearer", label: "feeBearer" },
    { href: "#payout-params", label: "Paramètres" },
    { href: "#payout-response", label: "Réponse" },
    { href: "#payout-code", label: "Exemples de code" },
  ]},
  { id: "transactions-group", label: "Transactions", links: [
    { href: "#tx-get", label: "/transaction/{ref}", method: "GET" },
    { href: "#tx-get-resp", label: "Réponse" },
    { href: "#tx-get-code", label: "Exemples de code" },
    { href: "#notifications", label: "Callbacks marchands" },
    { href: "#notif-ipn-payload", label: "Payload webhook" },
    { href: "#notif-how", label: "Surveiller les transactions" },
    { href: "#statuses", label: "Statuts" },
  ]},
  { id: "links-group", label: "Liens de paiement", links: [
    { href: "#payment-links", label: "Présentation" },
    { href: "#pl-create", label: "Créer un lien" },
    { href: "#pl-pay", label: "Endpoint public", method: "POST" },
    { href: "#pl-poll", label: "Polling statut", method: "GET" },
  ]},
  { id: "reference-group", label: "Référence", links: [
    { href: "#errors", label: "Codes d'erreur" },
    { href: "#countries", label: "Pays & opérateurs" },
    { href: "#security", label: "Sécurité" },
    { href: "#faq", label: "FAQ" },
  ]},
];

function DocsSidebar({ onNavigate, mobile = false }: { onNavigate?: () => void; mobile?: boolean }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    start: true, "payin-group": true, "payout-group": true, "transactions-group": true,
    "links-group": false, "reference-group": false,
  });
  return (
    <nav aria-label="Navigation des sections de documentation" className={`docs-sidebar ${mobile ? "docs-sidebar-mobile" : ""}`}>
      <div className="docs-sidebar-heading">
        <span>Documentation API</span><span className="docs-version">v1</span>
      </div>
      <a href="#intro" onClick={onNavigate} className="docs-tree-intro">Introduction</a>
      <div className="docs-tree">
        {DOCS_NAV_GROUPS.map((group) => (
          <div className="docs-tree-group" key={group.id}>
            <button
              type="button"
              className="docs-tree-group-button"
              aria-expanded={!!expanded[group.id]}
              aria-controls={`docs-tree-${group.id}`}
              onClick={() => setExpanded((previous) => ({ ...previous, [group.id]: !previous[group.id] }))}
            >
              <ChevronDown className={`docs-chevron ${expanded[group.id] ? "is-open" : ""}`} aria-hidden="true" />
              <Folder className="docs-folder" aria-hidden="true" />
              <span>{group.label}</span>
            </button>
            <div id={`docs-tree-${group.id}`} className="docs-tree-children" hidden={!expanded[group.id]}>
              {group.links.map((link) => (
                <a href={link.href} key={link.href} onClick={onNavigate} className="docs-tree-link">
                  {link.method ? <span className={`docs-method docs-method-${link.method.toLowerCase()}`}>{link.method}</span> : <FileText className="docs-leaf-icon" aria-hidden="true" />}
                  <span>{link.label}</span>
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}

/* ─── Language tabs ─── */
function LangTabs({ tabs, active, onChange }: { tabs: { id: string; label: string }[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="flex gap-1.5 flex-wrap">
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-all border ${active === t.id ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40" : "border-white/10 text-white/40 hover:text-white/70 hover:border-white/20"}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* ─── Divider with label ─── */
function Divider({ label, icon: Icon, color }: { label: string; icon: React.ComponentType<{ className?: string }>; color: string }) {
  return (
    <div className="flex items-center gap-4 py-2">
      <div className={`flex-1 h-px ${color.replace("text-", "bg-").replace("400", "400/20")}`} />
      <div className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-bold ${color} border-current/30 bg-current/5`}
        style={{ background: "rgba(99,102,241,0.07)" }}>
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <div className={`flex-1 h-px ${color.replace("text-", "bg-").replace("400", "400/20")}`} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   CODE SAMPLES
═══════════════════════════════════════════════════════════ */

const BASE = YOOKPAY_API_ORIGIN;

const PAYIN_BODY = `{
  "user_id":  99,                       // ID de votre compte marchand YookPay
  "country":  "CM",
  "operator": "MTN",
  "phone":    "237687194830",
  "amount":   5000,
  "name":     "Jane Doe",              // requis si AccountPe est sélectionné
  "email":    "jane@example.com",      // optionnel
  "metadata": { "orderId": "CMD-42" }  // optionnel
}`;

const PAYIN_RESP = `// HTTP 201 Created
{
  "success":           true,
  "reference":         "YPY-M9X1A2-K7TQ",  // ← à stocker
  "providerReference": "TXN-20240516-001",
  "status":            "PENDING",
  "flow":              "STANDARD",           // flux sélectionné selon la route active
  "provider":          "PIXPAY",
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "feeRate":           0.015,
  "currency":          "XAF",
  "transactionId":     412
}`;

const PAYOUT_BODY = `{
  "user_id":   99,                      // ID de votre compte marchand YookPay
  "country":   "CM",
  "operator":  "MTN",
  "phone":     "237687194830",
  "beneficiaryName": "Jane Doe", // requis si AccountPe est sélectionné pour le retrait
  "amount":    5000,
  "feeBearer": "SENDER",       // "SENDER" (défaut) | "RECIPIENT"
  "metadata":  { "orderId": "REMBOURSEMENT-42" } // optionnel
}`;

const PAYOUT_RESP = `// HTTP 201 Created  (feeBearer: "SENDER")
{
  "success":           true,
  "reference":         "YPY-M9X1A2-K8PL",
  "providerReference": "TXN-20240516-002",
  "status":            "PENDING",
  "provider":          "PIXPAY",
  "amount":            5075,   // débité wallet (amount + feeAmount)
  "phoneReceives":     5000,   // reçu sur le téléphone
  "feeAmount":         75,
  "feeRate":           0.015,
  "currency":          "XAF",
  "transactionId":     413
}`;

const TX_GET_RESP = `// HTTP 200 OK
{
  "success":           true,
  "id":                412,
  "reference":         "YPY-M9X1A2-K7TQ",
  "providerReference": "TXN-20240516-001",
  "status":            "SUCCESS",           // PENDING | SUCCESS | FAILED | EXPIRED
  "type":              "DEPOSIT",           // DEPOSIT | WITHDRAWAL
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "feeRate":           0.015,
  "currency":          "XAF",
  "country":           "CM",
  "operator":          "MTN",
  "phone":             "237687194830",
  "metadata":          { "orderId": "CMD-42" },
  "createdAt":         "2024-05-16T10:23:00.000Z",
  "updatedAt":         "2024-05-16T10:23:47.000Z"
}`;

const TX_GET_404 = `// HTTP 404 : référence inconnue ou appartenant à un autre compte
{
  "error":   "NotFound",
  "message": "Transaction YPY-XXXXXX-XXXX introuvable ou n'appartient pas à ce compte."
}`;

const ERROR_BODY = `// Toutes les erreurs ont ce format
{
  "error":   "InsufficientFunds",       // code machine
  "message": "Solde insuffisant (...)"  // message lisible
}`;

const CURL_PAYIN = `curl -X POST ${BASE}/api/merchant/v1/payin \\
  -H "x-api-key: YKP_IN_votre_cle" \\
  -H "Content-Type: application/json" \\
  -d '{
    "user_id": 99,
    "country": "CM", "operator": "MTN",
    "phone": "237687194830", "amount": 5000,
    "name": "Jane Doe", "email": "jane@example.com"
  }'`;

const NODE_PAYIN = `// npm install node-fetch  (ou fetch natif Node 18+)
const res = await fetch("${BASE}/api/merchant/v1/payin", {
  method: "POST",
  headers: {
    "x-api-key":    process.env.YOOKPAY_PAYIN_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    user_id: 99, // ID de votre compte marchand YookPay
    country: "CM", operator: "MTN",
    phone: "237687194830", amount: 5000,
    name: "Jane Doe", email: "jane@example.com",
    metadata: { orderId: "CMD-42" },
  }),
});

if (!res.ok) {
  const { error, message } = await res.json();
  throw new Error(\`[\${error}] \${message}\`);
}

const { reference, status, netAmount } = await res.json();
// ⚠ Stockez "reference" en base de données immédiatement
console.log(reference, status, netAmount);`;

const PYTHON_PAYIN = `import os, requests

r = requests.post(
    "${BASE}/api/merchant/v1/payin",
    headers={
        "x-api-key":    os.environ["YOOKPAY_PAYIN_KEY"],
        "Content-Type": "application/json",
    },
    json={
        "user_id": 99,
        "country": "CM", "operator": "MTN",
        "phone": "237687194830", "amount": 5000,
        "name": "Jane Doe", "email": "jane@example.com",
    },
)
r.raise_for_status()
data = r.json()
print(data["reference"], data["status"], data["netAmount"])`;

const PHP_PAYIN = `<?php
$ch = curl_init("${BASE}/api/merchant/v1/payin");
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_HTTPHEADER     => [
        "x-api-key: " . getenv("YOOKPAY_PAYIN_KEY"),
        "Content-Type: application/json",
    ],
    CURLOPT_POSTFIELDS => json_encode([
        "user_id" => 99,
        "country" => "CM", "operator" => "MTN",
        "phone"   => "237687194830", "amount" => 5000,
        "name"    => "Jane Doe", "email" => "jane@example.com",
    ]),
]);
$body = json_decode(curl_exec($ch), true);
curl_close($ch);
echo $body["reference"] . " : " . $body["status"];`;

const PAYIN_BODY_OTP = `// Orange Money (CM, CI, SN, BF, BJ, ML, TG…)
// Le client compose *#144*82# sur son téléphone, puis vous transmet le code
{
  "user_id":  99,
  "country":  "CI",
  "operator": "ORANGE",
  "phone":    "2250701234568",
  "amount":   5000,
  "omOtp":    "123456",
  "metadata": { "orderId": "CMD-42" }
}`;

const AFRIBAPAY_OTP_REQUEST = `{
  "country":  "BF",
  "operator": "WLIGDICASH",
  "phone":    "22670123456",
  "amount":   5000
}`;

const AFRIBAPAY_OTP_NODE = `// Étape 1 : demander le code Afribapay Wallet LigdiCash
const otpResponse = await fetch("${BASE}/api/merchant/v1/afribapay/otp", {
  method: "POST",
  headers: {
    "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    user_id: 99,
    country: "BF", operator: "WLIGDICASH",
    phone: "22670123456", amount: 5000,
  }),
});
if (!otpResponse.ok) throw new Error("OTP request failed");

// Étape 2 : le client saisit le code reçu dans le champ omOtp
const payment = await fetch("${BASE}/api/merchant/v1/payin", {
  method: "POST",
  headers: {
    "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    country: "BF", operator: "WLIGDICASH",
    phone: "22670123456", amount: 5000,
    omOtp: "CODE_SAISI_PAR_LE_CLIENT",
  }),
});`;

const PAYIN_BODY_WAVE = `// Wave (Côte d'Ivoire ou Sénégal)
// Sans omOtp, l'API retourne un smsLink à ouvrir dans l'app Wave.
{
  "user_id":  99,
  "country":  "CI",
  "operator": "WAVE",
  "phone":    "2250701234567",
  "amount":   5000,
  "metadata": { "orderId": "CMD-42" }
}`;

const PAYIN_RESP_WAVE = `// HTTP 201 Created : la réponse contient flow et smsLink.
{
  "success":           true,
  "reference":         "YPY-W4A2B1-K9PQ",
  "providerReference": "PIX-00123456",
  "status":            "PENDING",
  "flow":              "WAVE",
  "smsLink":           "https://wave.com/pay/xxxxxxxxxxxxxxxx",
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "currency":          "XOF",
  "transactionId":     415
}`;

const PAYIN_RESP_STANDARD = `// HTTP 201 Created : exemple MTN, AIRTEL et MOOV (USSD push).
{
  "success":           true,
  "reference":         "YPY-M9X1A2-K7TQ",
  "providerReference": "PIX-00109876",
  "status":            "PENDING",
  "flow":              "STANDARD",
  "smsLink":           null,
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "currency":          "XAF",
  "transactionId":     412
}`;

const NODE_PAYIN_OTP = `// Étape 1 : demandez le code OTP à votre client
// (ex: dans un formulaire ou par saisie dans votre app)
const userOtp = "123456"; // saisi par l'utilisateur

// Étape 2 : appelez l'API avec omOtp
const res = await fetch("${BASE}/api/merchant/v1/payin", {
  method: "POST",
  headers: {
    "x-api-key":    process.env.YOOKPAY_PAYIN_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    user_id: 99,
    country: "CI", operator: "ORANGE",
    phone: "2250701234568", amount: 5000,
    omOtp: userOtp,                // si la route active exige un OTP
    metadata: { orderId: "CMD-42" },
  }),
});
const { reference, flow } = await res.json();
console.log(reference, flow); // "YPY-…", "OTP"`;

const NODE_PAYIN_WAVE = `const res = await fetch("${BASE}/api/merchant/v1/payin", {
  method: "POST",
  headers: {
    "x-api-key":    process.env.YOOKPAY_PAYIN_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    user_id: 99,
    country: "CI", operator: "WAVE",
    phone: "2250701234567", amount: 5000,
  }),
});
const { reference, flow, smsLink } = await res.json();

if (flow === "WAVE" && smsLink) {
  // Redirigez l'utilisateur ou affichez le lien
  // Ex. React Native: Linking.openURL(smsLink)
  // Ex. Web: window.location.href = smsLink
  console.log("Redirect to:", smsLink);
}`;

const MERCHANT_WEBHOOK = `// POST envoyé par YookPay après une mise à jour de statut
{
  "event": "transaction.status_update",
  "sentAt": "2026-12-08T10:23:47.000Z",
  "data": {
    "reference": "YPY-M9X1A2-K7TQ",
    "status": "SUCCESS",
    "type": "DEPOSIT",
    "amount": "5000",
    "netAmount": "4925",
    "fee": "75",
    "currency": "XAF",
    "country": "CM",
    "operator": "MTN",
    "phone": "237687194830",
    "createdAt": "2026-12-08T10:22:00.000Z",
    "updatedAt": "2026-12-08T10:23:47.000Z"
  }
}

// En-têtes : X-YookPay-Event et X-YookPay-Signature: sha256=<HMAC-SHA256>`;

const PL_PAY_BODY = `// POST /api/payment-links/public/{token}/pay
// Appelé depuis la page de paiement par le client final
{
  "amount":    5000,
  "country":   "CM",
  "operator":  "MTN",
  "phone":     "237687194830",
  "customerName": "Jane Doe",
  "email":     "jane@example.com",
  "feeBearer": "RECIPIENT"
}

// Pour une route Afribapay Wallet LigdiCash qui demande l'OTP :
{
  "amount":    5000,
  "country":   "BF",
  "operator":  "WLIGDICASH",
  "phone":     "22670123456",
  "customerName": "Jane Doe",
  "email":     "jane@example.com",
  "omOtp":     "123456",
  "feeBearer": "RECIPIENT"
}`;

const PL_PAY_RESP = `// HTTP 201 Created
{
  "transaction": {
    "id":       412,
    "amount":   5000,
    "currency": "XAF",
    "status":   "PENDING"
  },
  "flow":    "STANDARD",   // STANDARD | OTP | WAVE | QMONEY | SOFTPAY
  "smsLink": null,         // URL Wave si flow = "WAVE", sinon null
  "actionLinks": [],       // Liens de l'opérateur pour SoftPay, si requis
  "qrCodeDataUrl": null,   // QR code base64 pour SoftPay, si fourni
  "pending": true,
  "message": "Votre paiement est en cours de traitement."
}`;

const PL_POLL_RESP = `// GET /api/payment-links/public/tx/{transactionId}
// En-tête : X-Payment-Link-Token: {paymentLinkToken}
// Appelez toutes les 5 secondes jusqu'à status ≠ PENDING
{
  "status":   "SUCCESS",   // PENDING | SUCCESS | FAILED | EXPIRED
  "amount":   5000,
  "currency": "XAF",
  "failureReason": null
}`;

const CURL_PAYOUT = `curl -X POST ${BASE}/api/merchant/v1/payout \\
  -H "x-api-key: YKP_OUT_votre_cle" \\
  -H "Content-Type: application/json" \\
  -d '{
    "user_id": 99,
    "country": "CM", "operator": "MTN",
    "phone": "237687194830", "beneficiaryName": "Jane Doe", "amount": 5000,
    "feeBearer": "SENDER"
  }'`;

const NODE_PAYOUT = `const res = await fetch("${BASE}/api/merchant/v1/payout", {
  method: "POST",
  headers: {
    "x-api-key":    process.env.YOOKPAY_PAYOUT_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    user_id: 99, // ID de votre compte marchand YookPay
    country: "CM", operator: "MTN",
    phone: "237687194830", amount: 5000,
    beneficiaryName: "Jane Doe", // requis si AccountPe est le fournisseur choisi
    feeBearer: "SENDER",
    metadata: { userId: 99 },
  }),
});

if (!res.ok) {
  const { error, message } = await res.json();
  // Cas clé : "InsufficientFunds" → rechargez votre wallet
  throw new Error(\`[\${error}] \${message}\`);
}

const { reference, phoneReceives, amount } = await res.json();
console.log(\`Envoyé: \${phoneReceives} XAF | Débité wallet: \${amount} XAF\`);`;

/* ═══════════════════════════════════════════════════════════
   COUNTRIES DATA (exact from feeService.ts)
═══════════════════════════════════════════════════════════ */

const COUNTRIES = [
  // XAF
  { flag: "🇨🇲", name: "Cameroun",          code: "CM", zone: "XAF", currency: "Franc CFA (BEAC)",  dial: "+237", operators: ["MTN", "ORANGE"] },
  { flag: "🇨🇬", name: "Congo-Brazzaville", code: "CG", zone: "XAF", currency: "Franc CFA (BEAC)",  dial: "+242", operators: ["MTN", "AIRTEL"] },
  { flag: "🇬🇦", name: "Gabon",             code: "GA", zone: "XAF", currency: "Franc CFA (BEAC)",  dial: "+241", operators: ["AIRTEL", "MTN"] },
  { flag: "🇬🇭", name: "Ghana",              code: "GH", zone: "GHS", currency: "Cedi ghanéen",     dial: "+233", operators: ["MTN", "AIRTEL", "VODAFONE"] },
  { flag: "🇰🇪", name: "Kenya",              code: "KE", zone: "KES", currency: "Shilling kényan",  dial: "+254", operators: ["AIRTEL", "MPESA", "TKASH"] },
  { flag: "🇳🇬", name: "Nigeria",            code: "NG", zone: "NGN", currency: "Naira nigérian",   dial: "+234", operators: ["BANK_TRANSFER"] },
  { flag: "🇷🇼", name: "Rwanda",             code: "RW", zone: "RWF", currency: "Franc rwandais",  dial: "+250", operators: ["MTN", "AIRTEL"] },
  { flag: "🇹🇿", name: "Tanzanie",            code: "TZ", zone: "TZS", currency: "Shilling tanzanien", dial: "+255", operators: ["AIRTEL", "MPESA", "TTCL", "TIGO_PESA", "EZY_PESA", "HALO_PESA"] },
  { flag: "🇺🇬", name: "Ouganda",             code: "UG", zone: "UGX", currency: "Shilling ougandais", dial: "+256", operators: ["MTN", "AIRTEL"] },
  // XOF
  { flag: "🇨🇮", name: "Côte d'Ivoire",     code: "CI", zone: "XOF", currency: "Franc CFA (BCEAO)", dial: "+225", operators: ["MTN", "ORANGE", "MOOV", "WAVE"] },
  { flag: "🇸🇳", name: "Sénégal",           code: "SN", zone: "XOF", currency: "Franc CFA (BCEAO)", dial: "+221", operators: ["ORANGE", "FREE", "WAVE"] },
  { flag: "🇧🇫", name: "Burkina Faso",      code: "BF", zone: "XOF", currency: "Franc CFA (BCEAO)", dial: "+226", operators: ["ORANGE", "MOOV"] },
  { flag: "🇧🇯", name: "Bénin",             code: "BJ", zone: "XOF", currency: "Franc CFA (BCEAO)", dial: "+229", operators: ["MTN", "MOOV"] },
  { flag: "🇬🇲", name: "Gambie",            code: "GM", zone: "GMD", currency: "Dalasi gambien",   dial: "+220", operators: ["AFRICELL", "QMONEY"] },
  { flag: "🇬🇳", name: "Guinée-Conakry",   code: "GN", zone: "GNF", currency: "Franc guinéen",    dial: "+224", operators: ["MTN", "ORANGE", "CELLCOM"] },
  { flag: "🇲🇱", name: "Mali",              code: "ML", zone: "XOF", currency: "Franc CFA (BCEAO)", dial: "+223", operators: ["ORANGE", "MOOV"] },
  { flag: "🇳🇪", name: "Niger",              code: "NE", zone: "XOF", currency: "Franc CFA (BCEAO)", dial: "+227", operators: ["AIRTEL"] },
  { flag: "🇹🇬", name: "Togo",              code: "TG", zone: "XOF", currency: "Franc CFA (BCEAO)", dial: "+228", operators: ["TOGOCEL", "MOOV"] },
  // CDF
  { flag: "🇨🇩", name: "Congo RDC",         code: "CD", zone: "CDF", currency: "Franc congolais",   dial: "+243", operators: ["VODACOM", "AIRTEL", "ORANGE", "AFRICELL"] },
];

/* ═══════════════════════════════════════════════════════════
   OPERATOR EXAMPLES DATA
═══════════════════════════════════════════════════════════ */

type OpExample = {
  operator: string;
  flow: "STANDARD" | "OTP" | "WAVE" | "QMONEY";
  phone?: string;
  amount: number;
  omOtp?: string;
  note?: string;
};
type CountryOpExample = { flag: string; country: string; name: string; zone: string; examples: OpExample[] };

const COUNTRY_OP_EXAMPLES: CountryOpExample[] = [
  { flag: "🇨🇲", country: "CM", name: "Cameroun",          zone: "XAF", examples: [
    { operator: "MTN",    flow: "STANDARD", phone: "237671234567", amount: 5000 },
    { operator: "ORANGE", flow: "STANDARD", phone: "237698765432", amount: 5000, note: "Au Cameroun, Orange utilise le flux STANDARD sans OTP." },
  ]},
  { flag: "🇨🇬", country: "CG", name: "Congo-Brazzaville", zone: "XAF", examples: [
    { operator: "MTN",    flow: "STANDARD", phone: "242061234567", amount: 5000 },
    { operator: "AIRTEL", flow: "STANDARD", phone: "242055678901", amount: 5000 },
  ]},
  { flag: "🇬🇦", country: "GA", name: "Gabon",             zone: "XAF", examples: [
    { operator: "AIRTEL", flow: "STANDARD", phone: "241074123456", amount: 5000 },
    { operator: "MTN",    flow: "STANDARD", phone: "241065987654", amount: 5000 },
  ]},
  { flag: "🇬🇭", country: "GH", name: "Ghana", zone: "GHS", examples: [
    { operator: "MTN", flow: "STANDARD", phone: "233241234567", amount: 50 },
    { operator: "AIRTEL", flow: "STANDARD", phone: "233271234567", amount: 50 },
    { operator: "VODAFONE", flow: "STANDARD", phone: "233201234567", amount: 50 },
  ]},
  { flag: "🇰🇪", country: "KE", name: "Kenya", zone: "KES", examples: [
    { operator: "AIRTEL", flow: "STANDARD", phone: "254701234567", amount: 100 },
    { operator: "MPESA", flow: "STANDARD", phone: "254712345678", amount: 100 },
    { operator: "TKASH", flow: "STANDARD", phone: "254722345678", amount: 100 },
  ]},
  { flag: "🇨🇮", country: "CI", name: "Côte d'Ivoire",     zone: "XOF", examples: [
    { operator: "MTN",    flow: "STANDARD", phone: "2250701234567", amount: 1000 },
    { operator: "ORANGE", flow: "OTP",      phone: "2250701234568", amount: 1000, omOtp: "391847", note: "Code OTP requis. Le client compose *#144*82#." },
    { operator: "MOOV",   flow: "STANDARD", phone: "2250101234567", amount: 1000 },
    { operator: "WAVE",   flow: "WAVE",     phone: "2250701234569", amount: 1000, note: "smsLink retourné dans la réponse → rediriger l'utilisateur vers ce lien." },
  ]},
  { flag: "🇸🇳", country: "SN", name: "Sénégal",           zone: "XOF", examples: [
    { operator: "ORANGE", flow: "OTP",      phone: "221771234567", amount: 2000, omOtp: "582913", note: "Code OTP requis. Le client compose *#144*82#." },
    { operator: "FREE",   flow: "STANDARD", phone: "221761234567", amount: 2000 },
    { operator: "WAVE",   flow: "WAVE",     phone: "221781234567", amount: 2000, note: "smsLink retourné dans la réponse → rediriger l'utilisateur vers ce lien." },
  ]},
  { flag: "🇧🇫", country: "BF", name: "Burkina Faso",      zone: "XOF", examples: [
    { operator: "ORANGE", flow: "OTP",      phone: "22670123456", amount: 2000, omOtp: "471829", note: "Code OTP requis. Le client compose *#144*82#." },
    { operator: "MOOV",   flow: "STANDARD", phone: "22675123456", amount: 2000 },
  ]},
  { flag: "🇧🇯", country: "BJ", name: "Bénin",             zone: "XOF", examples: [
    { operator: "MTN",  flow: "STANDARD", phone: "22997123456", amount: 1000 },
    { operator: "MOOV", flow: "STANDARD", phone: "22995123456", amount: 1000 },
  ]},
  { flag: "🇬🇲", country: "GM", name: "Gambie",            zone: "GMD", examples: [
    { operator: "AFRICELL", flow: "STANDARD", phone: "2207012345", amount: 500 },
    { operator: "QMONEY",   flow: "QMONEY",   phone: "2206012345", amount: 500, note: "Un code OTP QMoney est envoyé au client pour confirmer le paiement." },
  ]},
  { flag: "🇳🇪", country: "NE", name: "Niger", zone: "XOF", examples: [
    { operator: "AIRTEL", flow: "STANDARD", phone: "22790123456", amount: 500 },
  ]},
  { flag: "🇳🇬", country: "NG", name: "Nigeria", zone: "NGN", examples: [
    { operator: "BANK_TRANSFER", flow: "STANDARD", amount: 1000, note: "AccountPe retourne paymentLink : redirigez le payeur vers cette page sécurisée." },
  ]},
  { flag: "🇷🇼", country: "RW", name: "Rwanda", zone: "RWF", examples: [
    { operator: "MTN", flow: "STANDARD", phone: "250781234567", amount: 500 },
    { operator: "AIRTEL", flow: "STANDARD", phone: "250731234567", amount: 500 },
  ]},
  { flag: "🇬🇳", country: "GN", name: "Guinée-Conakry",   zone: "GNF", examples: [
    { operator: "MTN",     flow: "STANDARD", phone: "224621234567", amount: 10000 },
    { operator: "ORANGE",  flow: "OTP",      phone: "224622345678", amount: 10000, omOtp: "738291", note: "Code OTP requis. Le client compose *#144*82#." },
    { operator: "CELLCOM", flow: "STANDARD", phone: "224631234567", amount: 10000 },
  ]},
  { flag: "🇲🇱", country: "ML", name: "Mali",              zone: "XOF", examples: [
    { operator: "ORANGE", flow: "OTP",      phone: "22376123456", amount: 2000, omOtp: "192847", note: "Code OTP requis. Le client compose *#144*82#." },
    { operator: "MOOV",   flow: "STANDARD", phone: "22366123456", amount: 2000 },
  ]},
  { flag: "🇹🇬", country: "TG", name: "Togo",              zone: "XOF", examples: [
    { operator: "TOGOCEL", flow: "STANDARD", phone: "22890123456", amount: 1000 },
    { operator: "MOOV",    flow: "STANDARD", phone: "22891123456", amount: 1000 },
  ]},
  { flag: "🇹🇿", country: "TZ", name: "Tanzanie", zone: "TZS", examples: [
    { operator: "AIRTEL", flow: "STANDARD", phone: "255681234567", amount: 1000 },
    { operator: "MPESA", flow: "STANDARD", phone: "255741234567", amount: 1000 },
    { operator: "TTCL", flow: "STANDARD", phone: "255711234567", amount: 1000 },
    { operator: "TIGO_PESA", flow: "STANDARD", phone: "255651234567", amount: 1000 },
    { operator: "EZY_PESA", flow: "STANDARD", phone: "255621234567", amount: 1000 },
    { operator: "HALO_PESA", flow: "STANDARD", phone: "255621234568", amount: 1000 },
  ]},
  { flag: "🇺🇬", country: "UG", name: "Ouganda", zone: "UGX", examples: [
    { operator: "MTN", flow: "STANDARD", phone: "256771234567", amount: 1000 },
    { operator: "AIRTEL", flow: "STANDARD", phone: "256701234567", amount: 1000 },
  ]},
  { flag: "🇨🇩", country: "CD", name: "Congo RDC",         zone: "CDF", examples: [
    { operator: "VODACOM",  flow: "STANDARD", phone: "243812345678", amount: 5000 },
    { operator: "AIRTEL",   flow: "STANDARD", phone: "243991234567", amount: 5000 },
    { operator: "ORANGE",   flow: "OTP",       phone: "243843456789", amount: 5000, omOtp: "629183", note: "Code OTP requis. Le client compose *#144*82#." },
    { operator: "AFRICELL", flow: "STANDARD", phone: "243851234567", amount: 5000 },
  ]},
];

function buildPayinJson(country: string, ex: OpExample): string {
  const lines = [
    `{`,
    `  "user_id": 99,`,
    `  "country":  "${country}",`,
    `  "operator": "${ex.operator}",`,
    ...(ex.phone ? [`  "phone":    "${ex.phone}",`] : []),
    `  "amount":   ${ex.amount}${ex.omOtp ? "," : ""}`,
    ...(ex.omOtp ? [`  "omOtp":   "${ex.omOtp}"  // code OTP à 6 chiffres`] : []),
    `}`,
  ];
  return lines.join("\n");
}

const FLOW_STYLE: Record<string, { label: string; cls: string }> = {
  STANDARD: { label: "STANDARD", cls: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" },
  OTP:      { label: "OTP",      cls: "bg-orange-500/15 text-orange-300 border-orange-500/30" },
  WAVE:     { label: "WAVE",     cls: "bg-blue-500/15 text-blue-300 border-blue-500/30" },
  QMONEY:   { label: "QMONEY",   cls: "bg-purple-500/15 text-purple-300 border-purple-500/30" },
};

/* ═══════════════════════════════════════════════════════════
   PAGE
═══════════════════════════════════════════════════════════ */

export default function Docs() {
  const [payinLang, setPayinLang]   = useState("curl");
  const [payoutLang, setPayoutLang] = useState("curl");
  const [exampleCountry, setExampleCountry] = useState("CM");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileCloseButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileNavOpen) return;
    mobileCloseButtonRef.current?.focus();
    const handleDrawerKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const drawer = document.getElementById("docs-mobile-navigation");
      const focusable = drawer?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleDrawerKeys);
    return () => {
      window.removeEventListener("keydown", handleDrawerKeys);
      mobileMenuButtonRef.current?.focus();
    };
  }, [mobileNavOpen]);

  const payinCode: Record<string, string>  = { curl: CURL_PAYIN, node: NODE_PAYIN, python: PYTHON_PAYIN, php: PHP_PAYIN };
  const payoutCode: Record<string, string> = { curl: CURL_PAYOUT, node: NODE_PAYOUT };

  const xafCountries = COUNTRIES.filter(c => c.zone === "XAF");
  const xofCountries = COUNTRIES.filter(c => c.zone === "XOF");
  const cdfCountries = COUNTRIES.filter(c => c.zone === "CDF");
  const otherCurrencyCountries = COUNTRIES.filter(c => !["XAF", "XOF", "CDF"].includes(c.zone));

  return (
    <div className="api-docs min-h-screen bg-background text-foreground font-sans">

      {/* ── TOP NAV ── */}
      <header className="docs-header sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-8 h-[62px] flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              ref={mobileMenuButtonRef}
              className="docs-menu-button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Ouvrir la navigation"
              aria-expanded={mobileNavOpen}
              aria-controls="docs-mobile-navigation"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <Link href="/" className="hidden sm:block">
              <span className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded hover:bg-muted inline-flex">
                <ArrowLeft className="h-4 w-4" />
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-3">
              <YookPayLogo size="sm" className="h-7" showText={false} />
              <span className="hidden text-lg font-semibold tracking-tight text-foreground sm:inline">
                YookPay
              </span>
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 docs-brand-chip rounded text-xs font-semibold">
                <BookOpen className="h-3 w-3" /> API Docs v1
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <ThemeControls />
            <Link href="/login" aria-label="Connexion">
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground text-xs h-8 px-2 sm:px-3">
                <LogIn className="hidden h-4 w-4 max-[379px]:inline" aria-hidden="true" />
                <span className="max-[379px]:hidden">Connexion</span>
              </Button>
            </Link>
            <Link href="/register"><Button size="sm" className="h-8 text-xs px-2 sm:px-3"><span className="sm:hidden">Inscription</span><span className="hidden sm:inline">Créer un compte</span></Button></Link>
          </div>
        </div>
      </header>

      {mobileNavOpen && (
        <div className="docs-drawer-layer" onClick={() => setMobileNavOpen(false)}>
          <aside
            id="docs-mobile-navigation"
            className="docs-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation de la documentation"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="docs-drawer-top">
              <YookPayLogo size="sm" />
              <button ref={mobileCloseButtonRef} type="button" className="docs-close-button" aria-label="Fermer la navigation" onClick={() => setMobileNavOpen(false)}>
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <DocsSidebar mobile onNavigate={() => setMobileNavOpen(false)} />
          </aside>
        </div>
      )}

      <div className="docs-layout max-w-[1400px] mx-auto px-4 sm:px-8 flex gap-8 py-8 sm:py-10">

        {/* ── LEFT NAV ── */}
        <aside className="docs-desktop-sidebar">
          <DocsSidebar />
        </aside>

        {/* ── MAIN CONTENT ── */}
        <main className="flex-1 min-w-0 space-y-16">

          {/* ═══ INTRODUCTION ═══ */}
          <Section id="intro">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-3 py-1 rounded-full">
                <BookOpen className="h-3.5 w-3.5" /> Documentation de l'API marchande YookPay v1
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight">Guide d'intégration</h1>
              <p className="text-lg text-white/55 leading-relaxed max-w-2xl">
                Créez des paiements et des retraits Mobile Money depuis votre serveur. Cette page décrit les requêtes, les réponses et le suivi des transactions.
              </p>
            </div>

            <Callout type="warn">
              <strong>Changement requis :</strong> <IC>user_id</IC> est maintenant obligatoire dans les corps PayIn et Payout v1. Il doit être l’identifiant numérique de votre compte YookPay et correspondre au propriétaire de la clé utilisée. Les intégrations existantes sans ce champ doivent être mises à jour avant leur prochain appel.
            </Callout>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { icon: Zap, title: "Création d'une transaction", desc: "La réponse contient sa référence et son statut PENDING." },
                { icon: Globe, title: "Routes configurées", desc: "Disponibilité déterminée par le pays, l'opérateur et le fournisseur actif" },
                { icon: Shield, title: "HTTPS · SHA-256", desc: "Clés hachées, jamais stockées en clair" },
              ].map(f => (
                <div key={f.title} className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/15 text-primary-ink">
                    <f.icon className="h-4 w-4" />
                  </span>
                  <p className="font-bold text-sm">{f.title}</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-4">
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 flex items-center gap-3 flex-1 min-w-[280px]">
                <Terminal className="h-4 w-4 text-white/30 shrink-0" />
                <div className="text-sm">
                  <span className="text-white/35">Base URL</span>
                  <div className="font-mono text-indigo-300 text-xs mt-0.5 break-all">{BASE}</div>
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 flex items-center gap-3">
                <Lock className="h-4 w-4 text-white/30 shrink-0" />
                <div className="text-sm">
                  <span className="text-white/35">Authentification</span>
                  <div className="font-mono text-yellow-300 text-xs mt-0.5">x-api-key</div>
                </div>
              </div>
            </div>
          </Section>

          {/* ═══ QUICKSTART ═══ */}
          <Section id="quickstart">
            <SectionHeading icon={Zap} label="Démarrage rapide" color="text-yellow-400" />
            <p className="text-white/50 text-sm">Effectuez votre premier paiement en 4 étapes.</p>
            <div className="relative space-y-0">
              {[
                {
                  n: "1", title: "Créer un compte",
                  body: "Inscrivez-vous sur YookPay. C'est gratuit.",
                  cta: <Link href="/register"><Button size="sm" variant="outline" className="border-white/20 text-white/70 hover:text-white hover:bg-white/5 h-7 text-xs gap-1.5 mt-2">S'inscrire <ChevronRight className="h-3 w-3" /></Button></Link>,
                },
                {
                  n: "2", title: "Valider votre identité (KYB)",
                  body: "Tableau de bord → KYC/KYB. Soumettez vos documents. La validation prend de 24 à 48 h. Le KYB est obligatoire pour activer l'API.",
                },
                {
                  n: "3", title: "Générer vos clés API",
                  body: "Dans le tableau de bord, ouvrez Clés API. Créez une clé Payin (YKP_IN_…) pour encaisser ou une clé Payout (YKP_OUT_…) pour effectuer des paiements. Copiez la clé tout de suite, elle ne sera plus affichée.",
                  cta: <Link href="/api-keys"><Button size="sm" variant="outline" className="border-white/20 text-white/70 hover:text-white hover:bg-white/5 h-7 text-xs gap-1.5 mt-2">Mes clés API <ChevronRight className="h-3 w-3" /></Button></Link>,
                },
                {
                  n: "4", title: "Appeler l'API depuis votre serveur",
                  body: "Stockez la clé dans une variable d'environnement et appelez l'endpoint souhaité (voir ci-dessous). Ne mettez jamais de clé dans du code frontend ou mobile.",
                },
              ].map((s, i, arr) => (
                <div key={s.n} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="h-8 w-8 rounded-full bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-300 font-bold text-sm shrink-0">{s.n}</div>
                    {i < arr.length - 1 && <div className="flex-1 w-px bg-white/10 my-1" />}
                  </div>
                  <div className={`flex-1 ${i < arr.length - 1 ? "pb-6" : ""}`}>
                    <p className="font-semibold text-sm mt-1">{s.title}</p>
                    <p className="text-sm text-white/45 mt-1 leading-relaxed">{s.body}</p>
                    {s.cta}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* ═══ AUTH ═══ */}
          <Section id="auth">
            <SectionHeading icon={Key} label="Authentification" color="text-indigo-400" />
            <p className="text-white/55 text-sm leading-relaxed">
              Chaque requête doit inclure votre clé API dans l'en-tête HTTP <IC>x-api-key</IC>. L'authentification utilise cet en-tête, sans session, cookie ni jeton JWT.
            </p>
            <p className="text-sm text-white/55 leading-relaxed">
              Utilisez une clé PayIn <IC>YKP_IN_…</IC> avec <IC>/payin</IC> et l’endpoint OTP Afribapay, et une clé Payout <IC>YKP_OUT_…</IC> avec <IC>/payout</IC>. Les deux types peuvent lire le statut de leurs propres transactions.
            </p>
            <p className="text-sm text-white/55 leading-relaxed">
              <IC>user_id</IC> est l’ID numérique de votre compte YookPay, pas un identifiant Afribapay. Vous pouvez le retrouver dans la réponse authentifiée de <IC>GET /api/auth/me</IC>. YookPay vérifie qu’il correspond au propriétaire de la clé; il ne permet pas de choisir un autre compte.
            </p>
            <CodeBlock lang="http" title="En-tête requis" code={`POST /api/merchant/v1/payin HTTP/1.1\nHost: api.yookpay.com\nx-api-key: YKP_IN_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\nContent-Type: application/json`} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ArrowDownToLine className="h-4 w-4 text-blue-400" />
                    <span className="font-bold text-blue-200 text-sm">Clé Payin</span>
                  </div>
                  <code className="text-[11px] font-mono text-blue-400 bg-blue-400/10 px-2 py-0.5 rounded">YKP_IN_…</code>
                </div>
                <ul className="text-xs text-white/50 space-y-1.5 list-none">
                  <li className="flex gap-2"><ArrowRight className="h-3 w-3 text-blue-500 mt-0.5 shrink-0" />Autorise <strong className="text-white/70">uniquement</strong> POST /v1/payin</li>
                  <li className="flex gap-2"><ArrowRight className="h-3 w-3 text-blue-500 mt-0.5 shrink-0" />Reçoit les paiements et crédite votre portefeuille</li>
                  <li className="flex gap-2"><ArrowRight className="h-3 w-3 text-blue-500 mt-0.5 shrink-0" />1 seule clé active par compte</li>
                </ul>
              </div>
              <div className="rounded-xl border border-purple-500/25 bg-purple-500/5 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ArrowUpFromLine className="h-4 w-4 text-purple-400" />
                    <span className="font-bold text-purple-200 text-sm">Clé Payout</span>
                  </div>
                  <code className="text-[11px] font-mono text-purple-400 bg-purple-400/10 px-2 py-0.5 rounded">YKP_OUT_…</code>
                </div>
                <ul className="text-xs text-white/50 space-y-1.5 list-none">
                  <li className="flex gap-2"><ArrowRight className="h-3 w-3 text-purple-500 mt-0.5 shrink-0" />Autorise <strong className="text-white/70">uniquement</strong> POST /v1/payout</li>
                  <li className="flex gap-2"><ArrowRight className="h-3 w-3 text-purple-500 mt-0.5 shrink-0" />Envoie de l'argent et débite votre portefeuille</li>
                  <li className="flex gap-2"><ArrowRight className="h-3 w-3 text-purple-500 mt-0.5 shrink-0" />1 seule clé active par compte</li>
                </ul>
              </div>
            </div>
            <Callout type="err">
              <strong>Ne jamais exposer vos clés côté client.</strong> Une clé API dans du JavaScript frontend, une application mobile ou un dépôt Git public peut être volée et utilisée pour vider votre wallet. Stockez-la exclusivement dans des <strong>variables d'environnement serveur</strong> (<IC>process.env.YOOKPAY_PAYIN_KEY</IC> en Node.js, <IC>os.environ</IC> en Python, <IC>getenv()</IC> en PHP).
            </Callout>
          </Section>

          {/* ═══ FORMAT ═══ */}
          <Section id="format">
            <SectionHeading icon={Terminal} label="Format & Règles générales" color="text-white/70" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { t: "JSON uniquement",         d: "Corps de requête et réponses sont toujours JSON. En-tête Content-Type: application/json obligatoire." },
                { t: "Montants entiers",         d: "Pas de décimales. Envoyez 5000 (XAF), jamais 5000.00. Les centimes ne sont pas supportés." },
                { t: "Pays en majuscules",       d: 'Code ISO-3166 sur 2 lettres. "CM" pas "cm" ni "Cameroun".' },
                { t: "Opérateurs en majuscules", d: '"MTN" pas "mtn". Doit correspondre exactement aux valeurs du tableau Pays & Opérateurs.' },
                { t: "Téléphone avec indicatif", d: 'Incluez le code pays sans le "+". "237687194830" pour le Cameroun (+237).' },
                { t: "HTTPS obligatoire",        d: "Les requêtes HTTP non chiffrées sont rejetées. Utilisez toujours HTTPS." },
              ].map(i => (
                <div key={i.t} className="rounded-lg border border-white/10 bg-white/[0.02] p-4 space-y-1">
                  <p className="text-sm font-semibold flex items-center gap-2"><CircleDot className="h-3 w-3 text-indigo-400" />{i.t}</p>
                  <p className="text-xs text-white/45 pl-5 leading-relaxed">{i.d}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* ═══ PAYIN ═══ */}
          <Divider label="POST /payin : encaisser un paiement" icon={ArrowDownToLine} color="text-blue-400" />

          <Section id="payin">
            <p className="text-white/55 text-sm leading-relaxed">
              Initie un encaissement depuis le téléphone du client vers votre wallet YookPay. Le client reçoit une notification USSD/SMS pour confirmer sur son téléphone.
            </p>

            {/* Flux */}
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-white/25 mb-4">Flux de la transaction</p>
              {[
                { n: "1", from: "Votre serveur",     arrow: "→", to: "YookPay API",      detail: "POST /payin : la clé est validée et le statut PENDING est retourné immédiatement" },
                { n: "2", from: "YookPay API",       arrow: "→", to: "Opérateur MoMo",  detail: "Requête de paiement transmise au réseau Mobile Money" },
                { n: "3", from: "Opérateur MoMo",    arrow: "→", to: "Téléphone client", detail: "Notification USSD ou SMS envoyée au client" },
                { n: "4", from: "Client",            arrow: "→", to: "Téléphone",       detail: "Le client confirme le paiement sur son téléphone" },
                { n: "5", from: "Opérateur (IPN)",   arrow: "→", to: "YookPay API",    detail: "Confirmation reçue → status → SUCCESS, wallet crédité" },
              ].map(s => (
                <div key={s.n} className="flex items-start gap-3 text-sm">
                  <div className="h-5 w-5 rounded bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-300 text-[11px] font-bold shrink-0 mt-0.5">{s.n}</div>
                  <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
                    <span className="font-semibold text-white/80 text-xs whitespace-nowrap">{s.from}</span>
                    <span className="text-indigo-400 text-xs">{s.arrow}</span>
                    <span className="font-semibold text-white/80 text-xs whitespace-nowrap">{s.to}</span>
                    <span className="text-white/35 text-xs leading-relaxed">{s.detail}</span>
                  </div>
                </div>
              ))}
            </div>

            <Callout type="info">
              La réponse est <strong>immédiate</strong> avec <IC>status: "PENDING"</IC>. La confirmation est asynchrone : en général 30 s à 2 min selon le pays et l'opérateur.
            </Callout>
            <Callout type="info">
              La route et les frais sont lus depuis la configuration active à chaque requête. Une route sans fournisseur ou service actif renvoie une erreur. Les changements enregistrés par l’administration s’appliquent aux prochains appels, sans renouveler la clé.
            </Callout>
            <Callout type="warn">
              Si AccountPe est configuré pour le pays et l'opérateur, ajoutez le nom complet du payeur dans <IC>name</IC> (obligatoire pour ce fournisseur). <IC>email</IC> reste facultatif. Le statut final doit toujours être confirmé par le webhook.
            </Callout>

            <EndpointHeader method="POST" path="payin" title="Initier un encaissement Mobile Money depuis votre marchand" color="blue" />

            <SubHeading id="payin-params" label="Paramètres de la requête (Body JSON)" />
            <ParamTable rows={[
              { name: "user_id",  type: "integer", req: true,  desc: "ID numérique de votre compte marchand YookPay. Doit correspondre au propriétaire de la clé.",                                                    ex: "99" },
              { name: "country",  type: "string",  req: true,  desc: "Code pays ISO-3166 en 2 lettres MAJUSCULES.",                                                                                                  ex: "CM" },
              { name: "operator", type: "string",  req: true,  desc: "Opérateur Mobile Money en MAJUSCULES. Voir tableau Pays & Opérateurs.",                                                                        ex: "MTN" },
              { name: "phone",    type: "string",  req: true,  desc: "Numéro du payeur avec indicatif pays, sans le +. Min 6 chiffres, max 20.",                                                                     ex: "237687194830" },
              { name: "amount",   type: "integer", req: true,  desc: "Montant entier en devise locale. Pas de décimales.",                                                                                            ex: "5000" },
              { name: "name",     type: "string",  req: false, desc: "Nom complet du payeur. Requis avec AccountPe et PayDunya.",                                                                                         ex: "Jane Doe" },
              { name: "email",    type: "string",  req: false, desc: "Email du payeur. Requis avec PayDunya; transmis à AccountPe s’il est fourni.",                                                                       ex: "jane@example.com" },
              { name: "omOtp",   type: "string",  req: false, desc: "Code OTP à fournir seulement si le flux/fournisseur actif l’exige; certaines routes Orange et Afribapay l’utilisent.",                              ex: "123456" },
              { name: "notificationUrl", type: "string", req: false, desc: "URL HTTPS publique recevant les notifications signées après une mise à jour de statut.", ex: "https://merchant.example/webhooks/yookpay" },
              { name: "metadata", type: "object",  req: false, desc: "Objet JSON libre pour vos références internes. Renvoyé dans les réponses.",                                                                     ex: '{"orderId":"CMD-42"}' },
            ]} />

            <SubHeading id="payin-response" label="Réponse de succès" />
            <ReqRes
              request={<CodeBlock lang="json" title="Corps envoyé" code={PAYIN_BODY} />}
              response={<CodeBlock lang="json" title="Réponse reçue" code={PAYIN_RESP} />}
            />
            <RespTable rows={[
              { name: "reference",         type: "string",  desc: "Référence unique YookPay (ex: YPY-M9X1A2-K7TQ). Stockez-la en base de données pour le suivi." },
              { name: "providerReference", type: "string",  desc: "Référence opérateur. Transmettez-la au support en cas de litige." },
              { name: "status",            type: "string",  desc: 'Statut à la réponse; souvent "PENDING", mais certains fournisseurs peuvent retourner un statut final.' },
              { name: "provider",          type: "string",  desc: "Fournisseur courant utilisé pour la route." },
              { name: "flow",              type: "string",  desc: '"STANDARD", "OTP", "WAVE", "QMONEY", "REDIRECT", "TWO_STEP" ou "SOFTPAY" selon la route active.' },
              { name: "smsLink",          type: "string?", desc: "Lien externe lorsqu’un flux de redirection le retourne." },
              { name: "paymentLink",      type: "string?", desc: "Lien de paiement hébergé par un fournisseur, lorsqu’il est retourné." },
              { name: "actionLinks",      type: "array?",  desc: "Liens d’action du fournisseur lorsque le flux SoftPay les fournit." },
              { name: "qrCodeDataUrl",    type: "string?", desc: "QR code de paiement encodé en data URL lorsqu’il est fourni." },
              { name: "amount",            type: "integer", desc: "Montant brut envoyé (= votre champ amount)." },
              { name: "netAmount",         type: "integer", desc: "Montant crédité dans votre wallet après frais. netAmount = amount − feeAmount." },
              { name: "feeAmount",         type: "integer", desc: "Frais prélevés sur cette transaction (selon votre configuration)." },
              { name: "feeRate",           type: "number",  desc: "Taux de frais appliqué, en proportion décimale." },
              { name: "currency",          type: "string",  desc: "Devise déduite du pays : XAF (CM/CG/GA), XOF (autres), CDF (CD)." },
              { name: "transactionId",     type: "integer", desc: "Identifiant interne YookPay de la transaction." },
            ]} />

            <SubHeading id="payin-code" label="Exemples de code" />
            <LangTabs
              tabs={[{ id: "curl", label: "cURL" }, { id: "node", label: "Node.js" }, { id: "python", label: "Python" }, { id: "php", label: "PHP" }]}
              active={payinLang} onChange={setPayinLang}
            />
            <CodeBlock lang={payinLang} title={payinLang === "curl" ? "cURL" : payinLang === "node" ? "Node.js / JS" : payinLang === "python" ? "Python" : "PHP"} code={payinCode[payinLang]!} />
          </Section>

          {/* ═══ PAYOUT ═══ */}
          <Divider label="POST /payout : distribuer de l'argent" icon={ArrowUpFromLine} color="text-purple-400" />

          <Section id="payout">
            <p className="text-white/55 text-sm leading-relaxed">
              Envoie de l'argent depuis votre wallet YookPay vers un numéro Mobile Money. Utilisé pour : remboursements, salaires, commissions, cashback, transferts.
            </p>

            {/* Flux */}
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-white/25 mb-4">Flux de la transaction</p>
              {[
                { n: "1", from: "Votre serveur",      to: "YookPay API",   detail: "POST /payout : clé validée, solde vérifié, portefeuille débité, statut PENDING retourné" },
                { n: "2", from: "YookPay API",      to: "Opérateur MoMo", detail: "Ordre de virement transmis au réseau Mobile Money" },
                { n: "3", from: "Opérateur MoMo",   to: "Destinataire",  detail: "L'argent arrive sur le compte Mobile Money du destinataire" },
                { n: "4", from: "Opérateur (IPN)",  to: "YookPay API",   detail: "Confirmation reçue → status → SUCCESS" },
              ].map(s => (
                <div key={s.n} className="flex items-start gap-3 text-sm">
                  <div className="h-5 w-5 rounded bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-300 text-[11px] font-bold shrink-0 mt-0.5">{s.n}</div>
                  <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
                    <span className="font-semibold text-white/80 text-xs whitespace-nowrap">{s.from}</span>
                    <span className="text-purple-400 text-xs">→</span>
                    <span className="font-semibold text-white/80 text-xs whitespace-nowrap">{s.to}</span>
                    <span className="text-white/35 text-xs leading-relaxed">{s.detail}</span>
                  </div>
                </div>
              ))}
            </div>

            <Callout type="warn">
              Le wallet est débité <strong>immédiatement</strong>. En cas de FAILED ou EXPIRED, le montant est automatiquement remboursé par le système d'expiration.
            </Callout>
            <Callout type="info">
              Le fournisseur et les frais viennent de la configuration active pour chaque requête. Les changements administratifs s’appliquent aux prochains retraits sans changer la clé API.
            </Callout>

            {/* feeBearer */}
            <SubHeading id="payout-fearbearer" label="feeBearer : qui paie les frais ?" />
            <p className="text-white/50 text-sm leading-relaxed mb-4">
              Le champ <IC>feeBearer</IC> détermine si c'est vous (SENDER) ou le destinataire (RECIPIENT) qui supporte les frais configurés sur votre compte.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <code className="font-mono font-bold text-purple-300">"SENDER"</code>
                  <span className="text-[11px] text-white/30 border border-white/10 px-2 py-0.5 rounded">défaut</span>
                </div>
                <p className="text-xs text-white/50 leading-relaxed">Vous payez les frais <em>en plus</em>. Le destinataire reçoit exactement le montant demandé.</p>
                <div className="rounded-lg bg-black/30 border border-white/10 p-3 font-mono text-xs space-y-1.5">
                  <div className="flex justify-between text-white/50"><span>Votre wallet débité</span><span className="text-red-400">amount + frais</span></div>
                  <div className="flex justify-between text-white/40 text-[11px]"><span>dont frais</span><span>feeAmount</span></div>
                  <div className="flex justify-between border-t border-white/10 pt-2 mt-1 font-bold"><span className="text-white/70">Téléphone reçoit</span><span className="text-green-400">amount ✓</span></div>
                </div>
                <p className="text-[11px] text-white/30">Usage : salaires, remboursements (montant exact garanti au destinataire)</p>
              </div>
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-5 space-y-3">
                <code className="font-mono font-bold text-indigo-300">"RECIPIENT"</code>
                <p className="text-xs text-white/50 leading-relaxed">Les frais sont déduits du montant reçu. Votre wallet est débité exactement du montant saisi.</p>
                <div className="rounded-lg bg-black/30 border border-white/10 p-3 font-mono text-xs space-y-1.5">
                  <div className="flex justify-between text-white/50"><span>Votre wallet débité</span><span className="text-red-400">amount</span></div>
                  <div className="flex justify-between text-white/40 text-[11px]"><span>frais déduits du reçu</span><span>feeAmount</span></div>
                  <div className="flex justify-between border-t border-white/10 pt-2 mt-1 font-bold"><span className="text-white/70">Téléphone reçoit</span><span className="text-yellow-400">amount − frais</span></div>
                </div>
                <p className="text-[11px] text-white/30">Usage : cashback, bonus (votre coût est fixe, connu à l'avance)</p>
              </div>
            </div>

            <EndpointHeader method="POST" path="payout" title="Envoyer de l'argent vers un numéro Mobile Money" color="purple" />

            <SubHeading id="payout-params" label="Paramètres de la requête (Body JSON)" />
            <ParamTable rows={[
              { name: "user_id", type: "integer", req: true, desc: "ID numérique de votre compte marchand YookPay. Doit correspondre au propriétaire de la clé payout.", ex: "99" },
              { name: "country",   type: "string",  req: true,  desc: "Code pays ISO-3166 en 2 lettres MAJUSCULES.",                                        ex: "CM" },
              { name: "operator",  type: "string",  req: true,  desc: "Opérateur Mobile Money en MAJUSCULES.",                                              ex: "MTN" },
              { name: "phone",     type: "string",  req: true,  desc: "Numéro du destinataire avec indicatif pays, sans le +.",                             ex: "237687194830" },
              { name: "beneficiaryName", type: "string", req: false, desc: "Nom complet du titulaire du numéro; obligatoire si AccountPe est le fournisseur sélectionné.", ex: "Jane Doe" },
              { name: "bankCode", type: "string", req: false, desc: "Code bancaire, requis avec accountNumber pour un retrait bancaire au Nigeria.", ex: "058" },
              { name: "accountNumber", type: "string", req: false, desc: "Numéro du compte bancaire, requis avec bankCode pour un retrait bancaire au Nigeria.", ex: "0123456789" },
              { name: "amount",    type: "integer", req: true,  desc: "Montant entier à envoyer en devise locale.",                                          ex: "5000" },
              { name: "feeBearer", type: "string",  req: false, desc: '"SENDER" (défaut) : vous payez les frais. "RECIPIENT" : frais déduits du montant reçu.', ex: "SENDER" },
              { name: "notificationUrl", type: "string", req: false, desc: "URL HTTPS publique recevant les notifications signées après une mise à jour de statut.", ex: "https://merchant.example/webhooks/yookpay" },
              { name: "metadata",  type: "object",  req: false, desc: "Objet JSON libre pour vos références internes.",                                      ex: '{"userId":99}' },
            ]} />

            <SubHeading id="payout-response" label="Réponse de succès" />
            <ReqRes
              request={<CodeBlock lang="json" title="Corps envoyé" code={PAYOUT_BODY} />}
              response={<CodeBlock lang="json" title="Réponse reçue" code={PAYOUT_RESP} />}
            />
            <RespTable rows={[
              { name: "reference",         type: "string",  desc: "Référence unique YookPay. Stockez-la pour le suivi." },
              { name: "providerReference", type: "string",  desc: "Référence opérateur. Utile pour le support." },
              { name: "provider",          type: "string",  desc: "Fournisseur actuellement configuré pour cette route." },
              { name: "status",            type: "string",  desc: 'Toujours "PENDING" à la réponse. Évolue en SUCCESS ou FAILED.' },
              { name: "amount",            type: "integer", desc: "Total débité de votre wallet. Inclut les frais si feeBearer = SENDER." },
              { name: "phoneReceives",     type: "integer", desc: "Ce que le destinataire reçoit effectivement sur son téléphone." },
              { name: "feeAmount",         type: "integer", desc: "Frais prélevés sur cette transaction (selon votre configuration)." },
              { name: "feeRate",           type: "number",  desc: "Taux de frais appliqué, en proportion décimale." },
              { name: "currency",          type: "string",  desc: "Devise de la transaction." },
              { name: "transactionId",     type: "integer", desc: "Identifiant interne YookPay." },
            ]} />

            <SubHeading id="payout-code" label="Exemples de code" />
            <LangTabs
              tabs={[{ id: "curl", label: "cURL" }, { id: "node", label: "Node.js" }]}
              active={payoutLang} onChange={setPayoutLang}
            />
            <CodeBlock lang={payoutLang} title={payoutLang === "curl" ? "cURL" : "Node.js / JS"} code={payoutCode[payoutLang]!} />
          </Section>

          {/* ═══ GET TRANSACTION ═══ */}
          <Section id="tx-get">
            <SectionHeading icon={Search} label="Vérifier une transaction" color="text-violet-400" />
            <p className="text-white/55 text-sm leading-relaxed">
              Consultez le statut et les détails de n'importe quelle transaction par sa référence YPY-…, directement depuis votre serveur. Fonctionne avec une clé payin <strong className="text-white/70">ou</strong> payout.
            </p>

            <EndpointHeader method="GET" path="transaction/{reference}" title="Récupérer les détails et le statut d'une transaction par sa référence YPY-…" color="purple" />

            <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-4 flex flex-wrap gap-6 text-sm">
              {[
                { label: "Authentification", value: "x-api-key (payin ou payout)", mono: false },
                { label: "Méthode",          value: "GET",                         mono: true  },
                { label: "Paramètre URL",    value: "{reference} = YPY-XXXXXX-XXXX", mono: true },
              ].map(i => (
                <div key={i.label}>
                  <p className="text-[11px] uppercase tracking-widest text-white/25 mb-1">{i.label}</p>
                  {i.mono
                    ? <code className="font-mono text-violet-300 text-xs">{i.value}</code>
                    : <p className="text-white/60 text-xs">{i.value}</p>
                  }
                </div>
              ))}
            </div>

            <SubHeading id="tx-get-resp" label="Réponse" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <CodeBlock lang="json" title="200 OK : transaction trouvée" code={TX_GET_RESP} />
              <CodeBlock lang="json" title="404 Not Found : référence inconnue ou autre compte" code={TX_GET_404} />
            </div>

            <RespTable rows={[
              { name: "reference",         type: "string",   desc: "Référence YookPay (YPY-…)." },
              { name: "providerReference", type: "string?",  desc: "Référence opérateur (null si pas encore transmise)." },
              { name: "status",            type: "string",   desc: "PENDING · SUCCESS · FAILED · EXPIRED" },
              { name: "type",              type: "string",   desc: "DEPOSIT (payin) ou WITHDRAWAL (payout)." },
              { name: "amount",            type: "number",   desc: "Montant brut de la transaction." },
              { name: "netAmount",         type: "number",   desc: "Montant net après frais." },
              { name: "feeAmount",         type: "number",   desc: "Frais prélevés." },
              { name: "feeRate",           type: "number",   desc: "Taux de frais appliqué." },
              { name: "currency",          type: "string",   desc: "Devise : XAF, XOF ou CDF." },
              { name: "country",           type: "string",   desc: "Code pays (CM, SN, CI…)." },
              { name: "operator",          type: "string",   desc: "Opérateur Mobile Money." },
              { name: "phone",             type: "string",   desc: "Numéro de téléphone du client." },
              { name: "metadata",          type: "object?",  desc: "Données personnalisées passées à la création (orderId, userId…)." },
              { name: "createdAt",         type: "datetime", desc: "Horodatage de création (ISO 8601 UTC)." },
              { name: "updatedAt",         type: "datetime", desc: "Horodatage de dernière mise à jour (passe à SUCCESS/FAILED via IPN)." },
            ]} />

            <SubHeading id="tx-get-code" label="Exemples de code" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <CodeBlock lang="bash" title="cURL" code={`curl -X GET ${BASE}/api/merchant/v1/transaction/YPY-M9X1A2-K7TQ \\
  -H "x-api-key: YKP_IN_votre_cle"`} />
              <CodeBlock lang="js" title="Node.js / Browser" code={`const ref = "YPY-M9X1A2-K7TQ";
const res = await fetch(
  \`${BASE}/api/merchant/v1/transaction/\${ref}\`,
  { headers: { "x-api-key": process.env.YOOKPAY_API_KEY } }
);
const tx = await res.json();

if (tx.status === "SUCCESS") {
  console.log("Paiement confirmé. Montant net reçu :", tx.netAmount, tx.currency);
} else if (tx.status === "PENDING") {
  console.log("En attente de confirmation opérateur…");
} else {
  console.log("Transaction échouée ou expirée :", tx.status);
}`} />
            </div>

            <Callout type="info">
              <strong>Cas d'usage principal :</strong> après avoir initié un payin ou payout et stocké la référence YPY-… en base de données, interrogez cet endpoint depuis votre backend pour vérifier le statut sans avoir à ouvrir le tableau de bord.
            </Callout>

            <Callout type="warn">
              <strong>Isolation par compte :</strong> une clé API ne peut accéder qu'aux transactions de son propre compte. Toute tentative d'accès à une référence appartenant à un autre marchand retourne HTTP 404 (jamais 403) pour ne pas révéler l'existence de la transaction.
            </Callout>
          </Section>

          {/* ═══ FLOWS ═══ */}
          <Divider label="Flows de paiement" icon={Smartphone} color="text-cyan-400" />

          <Section id="flows">
            <SectionHeading icon={Smartphone} label="Flux de paiement : validation par le client" color="text-cyan-400" />
            <p className="text-white/55 text-sm leading-relaxed">
              Le mécanisme dépend du fournisseur et de la route active. Le champ <IC>flow</IC> de la réponse indique le flux réellement déclenché; les exemples ci-dessous s’appliquent uniquement lorsque la route correspondante est activée.
            </p>

            {/* Résumé flows */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: "STANDARD", ops: "MTN · AIRTEL · MOOV · TOGOCEL · AFRICELL · FREE…", color: "border-emerald-500/30 bg-emerald-500/5 text-emerald-300", icon: "📳", desc: "Push USSD automatique sur le téléphone. Aucune action de votre côté." },
                { id: "OTP",      ops: "Routes Orange/Afribapay éligibles",                 color: "border-orange-500/30 bg-orange-500/5 text-orange-300",  icon: "🔢", desc: "Si la route active demande un code, transmettez-le dans omOtp." },
                { id: "WAVE",     ops: "WAVE (CI · SN)",                                   color: "border-blue-500/30 bg-blue-500/5 text-blue-300",          icon: "🌊", desc: "L'API retourne un smsLink. Redirigez le client vers cette URL." },
              ].map(f => (
                <div key={f.id} className={`rounded-xl border p-4 space-y-2 ${f.color}`}>
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{f.icon}</span>
                    <code className="font-mono font-bold text-sm">{f.id}</code>
                  </div>
                  <p className="text-[11px] opacity-70 font-medium">{f.ops}</p>
                  <p className="text-xs opacity-60 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>

            {/* STANDARD */}
            <div id="flows-standard" className="scroll-mt-24 space-y-4 pt-4">
              <h3 className="text-base font-bold text-emerald-300 border-b border-emerald-500/20 pb-2">STANDARD : push USSD (MTN, AIRTEL, MOOV…)</h3>
              <p className="text-white/50 text-sm leading-relaxed">
                C'est le flow le plus simple. L'opérateur envoie automatiquement une notification USSD sur le téléphone du client dès que vous appelez <IC>/payin</IC>. Le client voit un menu sur son écran et appuie sur <strong className="text-white/70">OK</strong> (ou tape son PIN) pour confirmer. Aucune étape supplémentaire de votre côté.
              </p>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
                <p className="text-xs font-bold uppercase tracking-widest text-white/25 mb-3">Séquence STANDARD</p>
                {[
                  { n: "1", actor: "Votre serveur", to: "POST /payin (MTN, AIRTEL, MOOV…)", color: "bg-emerald-500/20 border-emerald-500/30 text-emerald-300" },
                  { n: "2", actor: "YookPay → Opérateur", to: "Requête d'encaissement transmise", color: "bg-emerald-500/20 border-emerald-500/30 text-emerald-300" },
                  { n: "3", actor: "Opérateur → Téléphone", to: "Notification USSD push (*# menu) envoyée au client", color: "bg-emerald-500/20 border-emerald-500/30 text-emerald-300" },
                  { n: "4", actor: "Client", to: "Appuie OK / entre son PIN → paiement confirmé", color: "bg-emerald-500/20 border-emerald-500/30 text-emerald-300" },
                  { n: "5", actor: "Opérateur → YookPay (IPN)", to: "status → SUCCESS · wallet crédité", color: "bg-green-500/20 border-green-500/30 text-green-300" },
                ].map(s => (
                  <div key={s.n} className="flex items-start gap-3 text-xs">
                    <div className={`h-5 w-5 rounded border flex items-center justify-center font-bold shrink-0 mt-0.5 ${s.color}`}>{s.n}</div>
                    <div><span className="font-semibold text-white/70">{s.actor}</span> <span className="text-white/35">: {s.to}</span></div>
                  </div>
                ))}
              </div>
              <ReqRes
                request={<CodeBlock lang="json" title="Requête STANDARD (MTN)" code={PAYIN_BODY} />}
                response={<CodeBlock lang="json" title="Réponse : flow STANDARD" code={PAYIN_RESP_STANDARD} />}
              />
              <Callout type="ok">
                <strong>Aucune action requise</strong> après l'appel API. Le client reçoit la notification automatiquement. Votre wallet est crédité dès réception de la confirmation IPN (30 s à 2 min).
              </Callout>
            </div>

            {/* OTP */}
            <div id="flows-otp" className="scroll-mt-24 space-y-4 pt-6">
              <h3 className="text-base font-bold text-orange-300 border-b border-orange-500/20 pb-2">OTP : routes qui demandent un code</h3>
              <p className="text-white/50 text-sm leading-relaxed">
                Certaines routes Orange Money et Afribapay exigent un code à usage unique. Suivez les instructions fournies par la route active, puis transmettez le code dans le champ <IC>omOtp</IC>. Les exigences dépendent du fournisseur et ne sont pas identiques dans tous les pays.
              </p>

              <Callout type="info">
                N’ajoutez pas <IC>omOtp</IC> par défaut. La réponse du fournisseur et les erreurs de validation indiquent si la route choisie en a besoin.
              </Callout>

              <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-5 space-y-4">
                <p className="text-xs font-bold uppercase tracking-widest text-white/25 mb-1">Intégration OTP : étapes côté marchand (hors Cameroun)</p>
                {[
                  { n: "1", t: "Affichez un champ de saisie", d: 'Avant de lancer le paiement, montrez un message à l\'utilisateur : "Composez *#144*82# sur votre téléphone Orange pour obtenir votre code de paiement, puis saisissez-le ici."' },
                  { n: "2", t: "Le client compose et saisit le code", d: "Il compose *#144*82# (ou #144*82# selon le pays), reçoit un code à 6 chiffres par USSD, et l'entre dans votre formulaire." },
                  { n: "3", t: "Appelez /payin avec omOtp si demandé", d: 'Passez le code fourni par le client. Une route active qui l’exige retourne HTTP 400 OtpRequired lorsqu’il manque.' },
                  { n: "4", t: "Confirmation asynchrone", d: "Comme pour STANDARD, le statut passe à SUCCESS via IPN. Le code OTP est à usage unique et expire en quelques minutes." },
                ].map(s => (
                  <div key={s.n} className="flex gap-3">
                    <div className="h-6 w-6 rounded-full bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-300 font-bold text-[11px] shrink-0 mt-0.5">{s.n}</div>
                    <div>
                      <p className="text-sm font-semibold text-white/80">{s.t}</p>
                      <p className="text-xs text-white/45 mt-0.5 leading-relaxed">{s.d}</p>
                    </div>
                  </div>
                ))}
              </div>

              <ReqRes
                request={<CodeBlock lang="json" title="Requête OTP (Orange Money, hors Cameroun)" code={PAYIN_BODY_OTP} />}
                response={<CodeBlock lang="json" title="Code Node.js : flux OTP" code={NODE_PAYIN_OTP} />}
              />

              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5 space-y-3">
                <h3 className="text-base font-bold text-emerald-300">Wallet LigdiCash · code Afribapay</h3>
                <p className="text-white/50 text-sm leading-relaxed">
                  Pour Burkina Faso et <IC>operator = "WLIGDICASH"</IC>, demandez le code avec l’endpoint YookPay ci-dessous, puis transmettez le code saisi par le client dans <IC>omOtp</IC> à <IC>/payin</IC>. Ce flux est distinct du code USSD Orange Money.
                </p>
                <EndpointHeader method="POST" path="afribapay/otp" title="Demander le code Wallet LigdiCash Afribapay" color="blue" />
                <ReqRes
                  request={<CodeBlock lang="json" title="Paramètres OTP Afribapay" code={AFRIBAPAY_OTP_REQUEST} />}
                  response={<CodeBlock lang="javascript" title="Demande puis paiement" code={AFRIBAPAY_OTP_NODE} />}
                />
              </div>

              <Callout type="warn">
                <strong>Le code OTP expire rapidement</strong> (1 à 5 minutes selon l'opérateur). Votre formulaire doit permettre sa saisie et son envoi rapides. Ne le stockez pas, il ne peut être utilisé qu'une fois.
              </Callout>

              <div className="rounded-lg border border-white/10 overflow-hidden overflow-x-auto">
                <table className="w-full text-xs min-w-[400px]">
                  <thead className="bg-white/[0.04] border-b border-white/10">
                    <tr>{["Pays", "country", "Code USSD OTP"].map(h => <th key={h} className="text-left px-4 py-2.5 text-white/40 font-semibold">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {[
                      ["Côte d'Ivoire",  "CI", "*#144*82#"],
                      ["Sénégal",        "SN", "*#144*82#"],
                      ["Burkina Faso",   "BF", "*#144*82#"],
                      ["Bénin",          "BJ", "*#144*82#"],
                      ["Mali",           "ML", "*#144*82#"],
                      ["Togo",           "TG", "*#144*82#"],
                    ].map(([name, code, ussd]) => (
                      <tr key={code} className="border-b border-white/5 hover:bg-white/[0.015]">
                        <td className="px-4 py-3 text-white/60">{name}</td>
                        <td className="px-4 py-3"><code className="font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded">{code}</code></td>
                        <td className="px-4 py-3 font-mono text-orange-300 font-bold">{ussd}</td>
                      </tr>
                    ))}
                    <tr className="border-b border-white/5 bg-white/[0.015]">
                      <td className="px-4 py-3 text-white/60">Cameroun</td>
                      <td className="px-4 py-3"><code className="font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded">CM</code></td>
                      <td className="px-4 py-3 text-white/30 italic">STANDARD, sans OTP</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* WAVE */}
            <div id="flows-wave" className="scroll-mt-24 space-y-4 pt-6">
              <h3 className="text-base font-bold text-blue-300 border-b border-blue-500/20 pb-2">WAVE : redirection vers l'application (CI · SN)</h3>
              <p className="text-white/50 text-sm leading-relaxed">
                Wave ne supporte pas le push USSD. À la place, l'API retourne un <IC>smsLink</IC> : une URL vers l'app Wave. Vous devez rediriger le client vers cette URL (web) ou l'ouvrir via deep link (mobile). Le client approuve dans son app Wave, et la confirmation revient via IPN.
              </p>

              <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-5 space-y-4">
                <p className="text-xs font-bold uppercase tracking-widest text-white/25 mb-1">Intégration Wave : étapes côté marchand</p>
                {[
                  { n: "1", t: "Appelez /payin normalement", d: 'Passez country="CI" (ou "SN") et operator="WAVE". Pas de omOtp requis.' },
                  { n: "2", t: "Récupérez le smsLink", d: 'La réponse contient flow: "WAVE" et smsLink: "https://wave.com/pay/…". Ce lien est unique à cette transaction.' },
                  { n: "3", t: "Redirigez le client", d: "Web : window.location.href = smsLink. Mobile React Native : Linking.openURL(smsLink). Mobile Flutter : url_launcher. Le client voit la page de confirmation Wave." },
                  { n: "4", t: "Client approuve dans Wave", d: "Il confirme le paiement dans son app. Wave renvoie la confirmation à YookPay via IPN → status → SUCCESS." },
                ].map(s => (
                  <div key={s.n} className="flex gap-3">
                    <div className="h-6 w-6 rounded-full bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-300 font-bold text-[11px] shrink-0 mt-0.5">{s.n}</div>
                    <div>
                      <p className="text-sm font-semibold text-white/80">{s.t}</p>
                      <p className="text-xs text-white/45 mt-0.5 leading-relaxed">{s.d}</p>
                    </div>
                  </div>
                ))}
              </div>

              <ReqRes
                request={<CodeBlock lang="json" title="Requête Wave (CI)" code={PAYIN_BODY_WAVE} />}
                response={<CodeBlock lang="json" title="Réponse : flow WAVE et smsLink" code={PAYIN_RESP_WAVE} />}
              />
              <CodeBlock lang="js" title="Node.js : gestion du smsLink" code={NODE_PAYIN_WAVE} />

              <Callout type="info">
                <strong>Le smsLink expire</strong> si le client ne clique pas dans les 15 minutes. En cas d'expiration, la transaction passe à EXPIRED et votre wallet n'est pas débité (payin). Pour une nouvelle tentative, relancez un appel <IC>/payin</IC> complet.
              </Callout>
            </div>
          </Section>

          {/* ═══ PAYMENT LINKS ═══ */}
          <Divider label="Liens de paiement : YookLink" icon={Link2} color="text-pink-400" />

          <Section id="payment-links">
            <SectionHeading icon={Link2} label="Liens de paiement (YookLink)" color="text-pink-400" />
            <p className="text-white/55 text-sm leading-relaxed">
              Un <strong className="text-white/80">YookLink</strong> est une page de paiement hébergée par YookPay. Vos clients ouvrent le lien, choisissent leur opérateur, saisissent leur numéro et paient. Aucune intégration API n'est requise pour encaisser.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { icon: "🔗", title: "Zéro intégration",    desc: "Créez le lien depuis le tableau de bord. Partagez-le par SMS, WhatsApp, email, QR code." },
                { icon: "🌍", title: "Multi-pays",          desc: "Un seul lien accepte tous vos pays cibles : CI, CM, SN, CD… Le client choisit son pays." },
                { icon: "💰", title: "Prix fixe ou libre",  desc: "Prix fixe pour une commande précise, ou laissez le client saisir le montant (don, abonnement)." },
              ].map(f => (
                <div key={f.title} className="rounded-xl border border-pink-500/20 bg-pink-500/5 p-4 space-y-2">
                  <span className="text-2xl">{f.icon}</span>
                  <p className="font-bold text-sm text-pink-200">{f.title}</p>
                  <p className="text-xs text-white/45 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>

            <SubHeading id="pl-create" label="Créer un lien depuis le tableau de bord" />
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
              {[
                { n: "1", t: "Tableau de bord → Liens de paiement → Nouveau lien" },
                { n: "2", t: 'Donnez un titre, une description, une photo (optionnel), sélectionnez les pays acceptés' },
                { n: "3", t: 'Choisissez "Prix fixe" (avec montant et devise) ou "Libre" (le client saisit le montant)' },
                { n: "4", t: "Copiez l'URL générée : https://pay.yookpay.com/pay/{token}" },
                { n: "5", t: "Partagez le lien avec vos clients. Il est actif immédiatement." },
              ].map(s => (
                <div key={s.n} className="flex items-start gap-3 text-sm">
                  <div className="h-5 w-5 rounded bg-pink-500/20 border border-pink-500/30 flex items-center justify-center text-pink-300 text-[11px] font-bold shrink-0 mt-0.5">{s.n}</div>
                  <p className="text-white/55 leading-relaxed">{s.t}</p>
                </div>
              ))}
            </div>

            <SubHeading id="pl-pay" label="Endpoint de paiement public (appelé par la page)" />
            <p className="text-white/50 text-sm leading-relaxed">
              La page hébergée YookLink appelle cet endpoint depuis <IC>https://pay.yookpay.com</IC>. En production, l'API refuse les requêtes POST venant d'une autre origine. Pour une interface marchande personnalisée, utilisez l'endpoint PayIn côté serveur avec votre clé API.
            </p>
            <EndpointHeader method="POST" path={`payment-links/public/{token}/pay`} title="Initier un paiement via un lien YookLink (public, sans authentification)" color="blue" />
            <Callout type="info">
              Pour demander un OTP Afribapay sur un YookLink, récupérez d'abord <IC>GET /api/auth/csrf</IC>, conservez le cookie retourné, puis envoyez <IC>csrfToken</IC> dans l'en-tête <IC>X-CSRF-Token</IC> avec <IC>POST /api/payment-links/public/{"{token}"}/afribapay/otp</IC>.
            </Callout>

            <ParamTable rows={[
              { name: "amount",    type: "number",  req: true,  desc: 'Montant à payer. Si le lien est en "Prix fixe", doit correspondre exactement.', ex: "5000" },
              { name: "country",   type: "string",  req: true,  desc: "Code pays du client (doit faire partie des pays autorisés sur le lien).",        ex: "CM" },
              { name: "operator",  type: "string",  req: true,  desc: "Opérateur Mobile Money du client.",                                               ex: "MTN" },
              { name: "phone",     type: "string",  req: true,  desc: "Numéro Mobile Money du client, avec indicatif pays.",                             ex: "237687194830" },
              { name: "customerName", type: "string", req: true, desc: "Nom du client, obligatoire.", ex: "Jane Doe" },
              { name: "email", type: "string", req: true, desc: "Adresse email du client, obligatoire.", ex: "jane@example.com" },
              { name: "feeBearer", type: "string",  req: false, desc: '"SENDER" ou "RECIPIENT" (défaut : RECIPIENT). Le client supporte généralement les frais.', ex: "RECIPIENT" },
              { name: "omOtp",    type: "string",  req: false, desc: "Code OTP si le flux de la route active le demande, notamment Wallet LigdiCash Afribapay.", ex: "123456" },
            ]} />

            <ReqRes
              request={<CodeBlock lang="json" title="Corps envoyé" code={PL_PAY_BODY} />}
              response={<CodeBlock lang="json" title="Réponse 201" code={PL_PAY_RESP} />}
            />

            <RespTable rows={[
              { name: "transaction.id",      type: "integer", desc: "ID de la transaction. Utilisez-le pour le polling de statut." },
              { name: "transaction.status",  type: "string",  desc: '"PENDING", "SUCCESS", "FAILED" ou "EXPIRED" selon la réponse vérifiée du fournisseur.' },
              { name: "flow",                type: "string",  desc: '"STANDARD", "OTP", "WAVE", "QMONEY" ou "SOFTPAY". Indique le mécanisme déclenché.' },
              { name: "smsLink",             type: "string?", desc: 'URL Wave si flow = "WAVE". Redirigez le client vers cette URL.' },
              { name: "paymentLink",         type: "string?", desc: "Lien externe retourné par un fournisseur comme Afribapay. Redirigez le client lorsqu’il est présent." },
              { name: "provider",            type: "string?", desc: 'Fournisseur configuré pour la route, par exemple "AFRIBAPAY".' },
              { name: "pending",             type: "boolean", desc: 'true tant que le paiement n\'est pas finalisé.' },
              { name: "message",             type: "string",  desc: "Message lisible à afficher au client." },
            ]} />

            <SubHeading id="pl-poll" label="Polling de statut (transaction payment link)" />
            <p className="text-white/50 text-sm leading-relaxed">
              Interrogez cet endpoint toutes les 5 secondes avec l'en-tête <IC>X-Payment-Link-Token</IC> contenant le jeton du lien YookLink. Aucune clé API marchande n'est requise.
            </p>
            <EndpointHeader method="GET" path={`payment-links/public/tx/{transactionId}`} title="Vérifier le statut d'une transaction payment link (public)" color="blue" />
            <CodeBlock lang="js" title="Polling Node.js / Browser" code={`// Polling toutes les 5 secondes
async function pollStatus(txId, paymentLinkToken, onSuccess, onFailed) {
  const interval = setInterval(async () => {
    const r = await fetch(\`${BASE}/api/payment-links/public/tx/\${txId}\`, {
      headers: { "X-Payment-Link-Token": paymentLinkToken }
    });
    const { status } = await r.json();
    if (status === "SUCCESS") { clearInterval(interval); onSuccess(); }
    if (status === "FAILED" || status === "EXPIRED") { clearInterval(interval); onFailed(status); }
  }, 5000);
  // Timeout sécurité : arrêt après 10 min
  setTimeout(() => clearInterval(interval), 600_000);
}`} />
            <CodeBlock lang="json" title="Réponse du polling" code={PL_POLL_RESP} />
          </Section>

          {/* ═══ NOTIFICATIONS ═══ */}
          <Section id="notifications">
            <SectionHeading icon={Bell} label="Callbacks marchands et IPN" color="text-amber-400" />
            <p className="text-white/55 text-sm leading-relaxed">
              Les fournisseurs confirment les opérations à YookPay. Après une mise à jour de statut, YookPay peut appeler votre serveur avec un webhook signé. L’IPN fournisseur est un flux interne vers YookPay, pas un callback à implémenter côté marchand.
            </p>

            {/* Flux IPN */}
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-white/25 mb-3">Cycle de notification complet</p>
              {[
                { n: "1", from: "Votre serveur",          to: "POST /payin ou /payout",        color: "bg-amber-500/20 border-amber-500/30 text-amber-300",  detail: "Requête initiée. La réponse indique le statut actuel." },
                { n: "2", from: "Opérateur Mobile Money", to: "Téléphone client",               color: "bg-amber-500/20 border-amber-500/30 text-amber-300",  detail: "USSD push / OTP / Wave redirect selon l'opérateur" },
                { n: "3", from: "Client",                 to: "Confirme sur son téléphone",     color: "bg-amber-500/20 border-amber-500/30 text-amber-300",  detail: "Validation du paiement (PIN / OK / app Wave)" },
                { n: "4", from: "Fournisseur → YookPay", to: "Callback fournisseur",          color: "bg-green-500/20 border-green-500/30 text-green-300",   detail: "Le fournisseur confirme ou YookPay vérifie le statut, selon le fournisseur actif." },
                { n: "5", from: "YookPay",                to: "Mise à jour automatique",        color: "bg-green-500/20 border-green-500/30 text-green-300",   detail: "status → SUCCESS ou FAILED · wallet crédité (DEPOSIT) ou remboursé (WITHDRAWAL FAILED)" },
                { n: "6", from: "YookPay",                to: "Notification in-app",            color: "bg-indigo-500/20 border-indigo-500/30 text-indigo-300",detail: "Alerte push dans le tableau de bord YookPay (dépôt confirmé / retrait effectué)" },
              ].map(s => (
                <div key={s.n} className="flex items-start gap-3 text-xs">
                  <div className={`h-5 w-5 rounded border flex items-center justify-center font-bold shrink-0 mt-0.5 ${s.color}`}>{s.n}</div>
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="font-semibold text-white/70">{s.from}</span>
                    <span className="text-white/30">→</span>
                    <span className="font-semibold text-white/70">{s.to}</span>
                    <span className="text-white/35">{s.detail}</span>
                  </div>
                </div>
              ))}
            </div>

            <SubHeading id="notif-ipn-payload" label="Webhook marchand signé" />
            <p className="text-white/50 text-sm leading-relaxed">
              Définissez <IC>notificationUrl</IC> dans le corps PayIn/Payout pour cette transaction. Sans URL par requête, YookPay utilise le webhook enregistré dans votre compte. L’envoi dépend de la configuration du secret de signature côté YookPay; YookPay ne transmet aucun identifiant marchand aux fournisseurs.
            </p>
            <CodeBlock lang="json" title="Événement transaction.status_update" code={MERCHANT_WEBHOOK} />
            <Callout type="info">
              Votre serveur reçoit un POST JSON avec <IC>X-YookPay-Event</IC> et <IC>X-YookPay-Signature</IC>. Vérifiez le HMAC-SHA256 du corps brut avant de traiter l’événement. Les retries ne doivent pas créer de doublons; utilisez <IC>reference</IC> comme identifiant et GET statut pour confirmer.
            </Callout>

            {/* Comment surveiller */}
            <SubHeading id="notif-how" label="Comment surveiller vos transactions" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-indigo-400" />
                  <span className="font-bold text-indigo-200 text-sm">Polling (Payment Links)</span>
                </div>
                <p className="text-xs text-white/50 leading-relaxed">Pour les paiements via lien YookLink, interrogez <IC>GET /api/payment-links/public/tx/{"{txId}"}</IC> toutes les 5 secondes avec l'en-tête <IC>X-Payment-Link-Token</IC>, jusqu'à obtenir <IC>status: "SUCCESS"</IC>, <IC>"FAILED"</IC> ou <IC>"EXPIRED"</IC>.</p>
                <Callout type="info">Timeout recommandé : 10 minutes. Au-delà, la transaction sera expirée.</Callout>
              </div>
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span className="font-bold text-emerald-200 text-sm">Tableau de bord</span>
                </div>
                <p className="text-xs text-white/50 leading-relaxed">Consultez <strong className="text-white/70">Tableau de bord → Transactions</strong> et filtrez par référence YPY-… pour voir le statut en temps réel. Chaque changement de statut (SUCCESS, FAILED) déclenche aussi une notification in-app.</p>
                <Callout type="ok">Les notifications push apparaissent dans la cloche en haut à droite du tableau de bord.</Callout>
              </div>
            </div>

            <Callout type="info">
              Si votre application ne reçoit pas le callback, interrogez <IC>GET /api/merchant/v1/transaction/{"{reference}"}</IC> avec votre clé PayIn ou Payout. Cet endpoint ne retourne que les transactions appartenant au compte de la clé.
            </Callout>
          </Section>

          {/* ═══ STATUSES ═══ */}
          <Section id="statuses">
            <SectionHeading icon={Clock} label="Statuts de transaction" color="text-cyan-400" />
            <p className="text-white/50 text-sm">Cycle de vie d'une transaction YookPay :</p>
            <div className="space-y-3">
              {[
                { s: "PENDING",  c: "text-yellow-400 border-yellow-500/25 bg-yellow-500/5",  desc: "État initial retourné immédiatement par l'API. La transaction est en cours de traitement chez l'opérateur. Le client n'a pas encore confirmé (payin) ou l'argent n'a pas encore été envoyé (payout)." },
                { s: "SUCCESS",  c: "text-green-400 border-green-500/25 bg-green-500/5",     desc: "Paiement confirmé par l'opérateur via IPN. Payin : votre wallet est crédité du netAmount. Payout : le destinataire a bien reçu l'argent sur son téléphone." },
                { s: "FAILED",   c: "text-red-400 border-red-500/25 bg-red-500/5",           desc: "La transaction a échoué : refus du client, solde insuffisant côté Mobile Money, numéro invalide, timeout opérateur. Payout : votre wallet est automatiquement remboursé du montant débité." },
                { s: "EXPIRED",  c: "text-white/40 border-white/10 bg-white/[0.02]",         desc: "Aucune confirmation reçue dans le délai imparti (8 minutes). Traité comme un FAILED. Payout : remboursement automatique." },
              ].map(row => (
                <div key={row.s} className={`flex gap-4 rounded-xl border p-4 ${row.c}`}>
                  <code className="font-mono font-bold text-sm w-20 shrink-0 mt-0.5">{row.s}</code>
                  <p className="text-xs text-white/55 leading-relaxed">{row.desc}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* ═══ ERRORS ═══ */}
          <Section id="errors">
            <SectionHeading icon={AlertTriangle} label="Codes d'erreur" color="text-red-400" />
            <p className="text-white/50 text-sm">Toutes les erreurs retournent ce format JSON :</p>
            <CodeBlock lang="json" title="Format d'erreur" code={ERROR_BODY} />
            <div className="rounded-lg border border-white/10 overflow-hidden overflow-x-auto">
              <table className="w-full text-xs min-w-[560px]">
                <thead className="bg-white/[0.04] border-b border-white/10">
                  <tr>
                    {["HTTP", "error", "Cause", "Solution"].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-white/40 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["401", "Unauthorized",      "En-tête x-api-key absent",                        "Ajoutez l'en-tête x-api-key dans chaque requête."],
                    ["401", "Unauthorized",      "Clé invalide, révoquée ou inactive",               "Vérifiez la clé. Régénérez si nécessaire dans le tableau de bord."],
                    ["401", "Unauthorized",      "Mauvais type de clé (payin vs payout)",            "Utilisez YKP_IN_… pour /payin et YKP_OUT_… pour /payout."],
                    ["400", "ValidationError",   "Champ manquant ou mauvais type",                   "Vérifiez que tous les champs requis sont présents. amount doit être un entier."],
                    ["400", "ValidationError",   "user_id absent ou invalide",                      "Envoyez un entier positif correspondant à votre ID YookPay."],
                    ["403", "MerchantIdentityMismatch", "user_id ne correspond pas au propriétaire de la clé", "Utilisez la clé du compte YookPay identifié dans le corps."],
                    ["400", "ValidationError",   "Pays ou opérateur non supporté",                   "Vérifiez les valeurs exactes dans le tableau Pays & Opérateurs."],
                    ["503", "ServiceNotAvailable", "Aucun service fournisseur actif sur cette route", "Vérifiez avec YookPay que le pays, l’opérateur et le type sont activés."],
                    ["429", "TooManyRequests",    "Limite de requêtes dépassée",                      "Réduisez la fréquence des appels puis réessayez."],
                    ["400", "InsufficientFunds", "Solde wallet insuffisant (payout)",                 "Rechargez votre wallet YookPay avant de relancer."],
                    ["400", "WalletNotFound",    "Wallet dans cette devise introuvable",             "Contactez le support pour ouvrir un wallet dans la devise souhaitée."],
                    ["500", "PayinFailed",       "Erreur opérateur ou clé API non configurée",       "Vérifiez la configuration de votre compte. Contactez le support si persistant."],
                    ["500", "PayoutFailed",      "Erreur opérateur lors de l'envoi",                 "Le wallet sera remboursé automatiquement. Réessayez après quelques minutes."],
                  ].map(([code, err, cause, sol]) => (
                    <tr key={err + cause} className="border-b border-white/5 hover:bg-white/[0.015] align-top">
                      <td className="px-4 py-3 font-mono text-red-400 font-bold whitespace-nowrap">{code}</td>
                      <td className="px-4 py-3 font-mono text-yellow-300 whitespace-nowrap text-[11px]">{err}</td>
                      <td className="px-4 py-3 text-white/45 leading-relaxed">{cause}</td>
                      <td className="px-4 py-3 text-white/55 leading-relaxed">{sol}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* ═══ COUNTRIES ═══ */}
          <Section id="countries">
            <SectionHeading icon={Globe} label="Pays & Opérateurs supportés" color="text-emerald-400" />
            <p className="text-white/50 text-sm leading-relaxed">
              Ces pays et opérateurs illustrent les codes de requête connus par l’application, pas une promesse de disponibilité en production. L’administration active les combinaisons pays/opérateur/type et leur fournisseur; la configuration courante décide quelles routes sont réellement servies.
            </p>
            <Callout type="warn">
              Les routes et frais sont chargés depuis la configuration active à chaque appel. Une route non activée ou sans service fournisseur disponible peut renvoyer <IC>503 ServiceNotAvailable</IC>. Vérifiez la disponibilité actuelle auprès de YookPay avant d’intégrer une combinaison précise.
            </Callout>

            {/* XAF */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-amber-500/20" />
                <span className="text-xs font-bold uppercase tracking-widest text-amber-400 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">Zone XAF : Franc CFA (BEAC)</span>
                <div className="h-px flex-1 bg-amber-500/20" />
              </div>
              <div className="rounded-lg border border-white/10 overflow-hidden overflow-x-auto">
                <table className="w-full text-xs min-w-[520px]">
                  <thead className="bg-white/[0.04] border-b border-white/10">
                    <tr>{["Pays", "country", "Indicatif", "Opérateurs (operator)"].map(h => <th key={h} className="text-left px-4 py-2.5 text-white/40 font-semibold">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {xafCountries.map(c => (
                      <tr key={c.code} className="border-b border-white/5 hover:bg-white/[0.015]">
                        <td className="px-4 py-3 whitespace-nowrap">{c.flag} {c.name}</td>
                        <td className="px-4 py-3"><code className="font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded">{c.code}</code></td>
                        <td className="px-4 py-3 text-white/40 font-mono">{c.dial}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {c.operators.map(op => <span key={op} className="font-mono text-[11px] bg-white/5 border border-white/10 px-2 py-0.5 rounded text-white/60">{op}</span>)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* XOF */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-emerald-500/20" />
                <span className="text-xs font-bold uppercase tracking-widest text-emerald-400 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">Zone XOF : Franc CFA (BCEAO)</span>
                <div className="h-px flex-1 bg-emerald-500/20" />
              </div>
              <div className="rounded-lg border border-white/10 overflow-hidden overflow-x-auto">
                <table className="w-full text-xs min-w-[520px]">
                  <thead className="bg-white/[0.04] border-b border-white/10">
                    <tr>{["Pays", "country", "Indicatif", "Opérateurs (operator)"].map(h => <th key={h} className="text-left px-4 py-2.5 text-white/40 font-semibold">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {xofCountries.map(c => (
                      <tr key={c.code} className="border-b border-white/5 hover:bg-white/[0.015]">
                        <td className="px-4 py-3 whitespace-nowrap">{c.flag} {c.name}</td>
                        <td className="px-4 py-3"><code className="font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded">{c.code}</code></td>
                        <td className="px-4 py-3 text-white/40 font-mono">{c.dial}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {c.operators.map(op => <span key={op} className="font-mono text-[11px] bg-white/5 border border-white/10 px-2 py-0.5 rounded text-white/60">{op}</span>)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* CDF */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-orange-500/20" />
                <span className="text-xs font-bold uppercase tracking-widest text-orange-400 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/20">Zone CDF : Franc congolais (Congo RDC)</span>
                <div className="h-px flex-1 bg-orange-500/20" />
              </div>
              <div className="rounded-lg border border-white/10 overflow-hidden overflow-x-auto">
                <table className="w-full text-xs min-w-[520px]">
                  <thead className="bg-white/[0.04] border-b border-white/10">
                    <tr>{["Pays", "country", "Indicatif", "Opérateurs (operator)"].map(h => <th key={h} className="text-left px-4 py-2.5 text-white/40 font-semibold">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {cdfCountries.map(c => (
                      <tr key={c.code} className="border-b border-white/5 hover:bg-white/[0.015]">
                        <td className="px-4 py-3 whitespace-nowrap">{c.flag} {c.name}</td>
                        <td className="px-4 py-3"><code className="font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded">{c.code}</code></td>
                        <td className="px-4 py-3 text-white/40 font-mono">{c.dial}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {c.operators.map(op => <span key={op} className="font-mono text-[11px] bg-white/5 border border-white/10 px-2 py-0.5 rounded text-white/60">{op}</span>)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Other currencies */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-sky-500/20" />
                <span className="text-xs font-bold uppercase tracking-widest text-sky-400 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20">Autres devises AccountPe</span>
                <div className="h-px flex-1 bg-sky-500/20" />
              </div>
              <div className="rounded-lg border border-white/10 overflow-hidden overflow-x-auto">
                <table className="w-full text-xs min-w-[620px]">
                  <thead className="bg-white/[0.04] border-b border-white/10">
                    <tr>{["Pays", "country", "Indicatif", "Devise", "Opérateurs (operator)"].map(h => <th key={h} className="text-left px-4 py-2.5 text-white/40 font-semibold">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {otherCurrencyCountries.map(c => (
                      <tr key={c.code} className="border-b border-white/5 hover:bg-white/[0.015]">
                        <td className="px-4 py-3 whitespace-nowrap">{c.flag} {c.name}</td>
                        <td className="px-4 py-3"><code className="font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded">{c.code}</code></td>
                        <td className="px-4 py-3 text-white/40 font-mono">{c.dial}</td>
                        <td className="px-4 py-3 font-mono text-white/60">{c.zone}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {c.operators.map(op => <span key={op} className="font-mono text-[11px] bg-white/5 border border-white/10 px-2 py-0.5 rounded text-white/60">{op}</span>)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ── Interactive per-operator examples ── */}
            <div className="space-y-5 pt-4">
              <div>
                <h3 className="text-sm font-bold text-white/80 mb-1">Exemples de requêtes par pays & opérateur</h3>
                <p className="text-white/45 text-xs leading-relaxed">Sélectionnez un pays pour voir les corps de requête <IC>/payin</IC> prêts à l'emploi pour chaque opérateur.</p>
              </div>

              {/* Countries are grouped by currency zone. */}
              {(["XAF", "XOF", "CDF", "AUTRES"] as const).map(zone => {
                const zoneColors: Record<string, string> = {
                  XAF: "text-amber-400 border-amber-500/30 bg-amber-500/10",
                  XOF: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
                  CDF: "text-orange-400 border-orange-500/30 bg-orange-500/10",
                  AUTRES: "text-sky-400 border-sky-500/30 bg-sky-500/10",
                };
                const countriesInZone = COUNTRY_OP_EXAMPLES.filter(c =>
                  zone === "AUTRES" ? !["XAF", "XOF", "CDF"].includes(c.zone) : c.zone === zone,
                );
                if (countriesInZone.length === 0) return null;
                return (
                  <div key={zone} className="space-y-2">
                    <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border ${zoneColors[zone]}`}>{zone === "AUTRES" ? "Autres devises" : zone}</span>
                    <div className="flex flex-wrap gap-2">
                      {countriesInZone.map(c => (
                        <button
                          key={c.country}
                          onClick={() => setExampleCountry(c.country)}
                          className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-all ${
                            exampleCountry === c.country
                              ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/20"
                              : "bg-white/[0.03] border-white/10 text-white/60 hover:bg-white/[0.07] hover:text-white/80"
                          }`}
                        >
                          {c.flag} {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Operator cards for selected country */}
              {(() => {
                const sel = COUNTRY_OP_EXAMPLES.find(c => c.country === exampleCountry);
                if (!sel) return null;
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {sel.examples.map(ex => {
                      const fs = FLOW_STYLE[ex.flow];
                      return (
                        <div key={ex.operator} className="space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white/80 text-sm">{ex.operator}</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${fs.cls}`}>{fs.label}</span>
                          </div>
                          {ex.note && (
                            <div className={`flex gap-2 rounded-md border p-2.5 text-xs leading-relaxed ${
                              ex.flow === "OTP"    ? "border-orange-500/30 bg-orange-500/5 text-orange-300" :
                              ex.flow === "WAVE"   ? "border-blue-500/30 bg-blue-500/5 text-blue-300" :
                              ex.flow === "QMONEY" ? "border-purple-500/30 bg-purple-500/5 text-purple-300" :
                                                     "border-indigo-500/30 bg-indigo-500/5 text-indigo-300"
                            }`}>
                              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                              {ex.note}
                            </div>
                          )}
                          <CodeBlock lang="json" title={`POST /payin : ${sel.country} · ${ex.operator}`} code={buildPayinJson(sel.country, ex)} />
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </Section>

          {/* ═══ SECURITY ═══ */}
          <Section id="security">
            <SectionHeading icon={Shield} label="Bonnes pratiques de sécurité" color="text-blue-400" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { title: "Variables d'environnement",       desc: "process.env.YOOKPAY_PAYIN_KEY en Node, os.environ en Python, getenv() en PHP. Jamais en dur dans le code." },
                { title: "Jamais côté client",              desc: "Une clé dans du JS frontend, une app mobile ou un repo public peut être extraite et utilisée pour vider votre wallet." },
                { title: "Révoquer en cas de fuite",        desc: "Tableau de bord → Clés API → Révoquer. Puis générez une nouvelle clé. N'attendez pas." },
                { title: "Stocker la référence",            desc: "La référence YPY-… est l'unique identifiant d'une transaction. Persistez-la en base dès réception de la réponse." },
                { title: "Retry avec vérification",         desc: "Avant de retenter, vérifiez via le dashboard si la transaction n'a pas déjà été créée pour éviter les doublons." },
                { title: "Validation côté serveur",         desc: "Validez toujours le pays, l'opérateur et le téléphone depuis votre propre liste avant d'appeler l'API." },
              ].map(i => (
                <div key={i.title} className="flex gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-4">
                  <CheckCircle2 className="h-4 w-4 text-green-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">{i.title}</p>
                    <p className="text-xs text-white/45 mt-1 leading-relaxed">{i.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* ═══ FAQ ═══ */}
          <Section id="faq">
            <SectionHeading icon={HelpCircle} label="Questions fréquentes" color="text-pink-400" />
            <div className="space-y-2">
              {[
                {
                  q: "Pourquoi status est PENDING et non SUCCESS immédiatement ?",
                  a: "La confirmation est asynchrone : le client valide sur son téléphone, puis l'opérateur renvoie la confirmation à YookPay. En général 30 secondes à 2 minutes selon l'opérateur et le pays.",
                },
                {
                  q: "Comment savoir si un paiement a finalement réussi ou échoué ?",
                  a: "Pour les paiements via API merchant : consultez Tableau de bord → Transactions et filtrez par référence (YPY-…). Pour les paiements via YookLink : interrogez GET /api/payment-links/public/tx/{id} toutes les 5 secondes avec l'en-tête X-Payment-Link-Token. Dans les deux cas, une notification in-app apparaît dans le tableau de bord dès confirmation.",
                },
                {
                  q: "Que se passe-t-il si une transaction PAYOUT échoue après que le wallet a été débité ?",
                  a: "Le wallet est remboursé automatiquement. Le système d'expiration (8 minutes) ou le callback FAILED déclenchent le remboursement. Vous n'avez rien à faire.",
                },
                {
                  q: "Puis-je envoyer vers n'importe quel numéro ?",
                  a: "Le numéro doit être actif sur l'opérateur indiqué dans le même pays. Un numéro inactif, suspendu ou appartenant à un autre opérateur entraînera un FAILED côté opérateur.",
                },
                {
                  q: "Quelle devise utiliser pour le montant ?",
                  a: "La devise dépend du pays : CM, CG et GA utilisent XAF; les autres pays utilisent XOF; CD utilise CDF. Saisissez le montant en unité locale, par exemple 5 000 pour 5 000 XAF. Les centimes ne sont pas pris en charge.",
                },
                {
                  q: "Existe-t-il un environnement sandbox pour tester ?",
                  a: "L'API opère actuellement en mode production. Contactez le support YookPay pour discuter d'un accès sandbox dédié aux tests.",
                },
                {
                  q: "Puis-je avoir une clé Payin et une clé Payout en même temps ?",
                  a: "Oui. Les deux clés sont indépendantes. Vous pouvez en avoir une de chaque type active simultanément sur votre compte.",
                },
                {
                  q: "Que signifie le champ metadata et comment l'utiliser ?",
                  a: "C'est un objet JSON libre que vous associez à la transaction pour vos références internes (id commande, id utilisateur, etc.). Il est stocké et renvoyé dans la réponse. Il n'est pas utilisé par YookPay lui-même.",
                },
              ].map((item, i) => (
                <details key={i} className="rounded-lg border border-white/10 bg-white/[0.02] group">
                  <summary className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer list-none">
                    <span className="text-sm font-medium text-white/75">{item.q}</span>
                    <ChevronRight className="h-4 w-4 text-white/25 shrink-0 group-open:rotate-90 transition-transform" />
                  </summary>
                  <div className="px-5 pb-5 text-sm text-white/50 leading-relaxed border-t border-white/5 pt-4">
                    {item.a}
                  </div>
                </details>
              ))}
            </div>
          </Section>

          {/* ═══ CTA ═══ */}
          <div className="rounded-2xl border border-primary/25 bg-primary/10 p-8 text-center space-y-4">
            <h3 className="text-2xl font-extrabold">Prêt à intégrer YookPay ?</h3>
            <p className="text-white/50 text-sm max-w-md mx-auto leading-relaxed">
              Créez votre compte, validez votre KYB, et lancez votre premier paiement Mobile Money en Afrique en moins d'une heure.
            </p>
            <div className="flex gap-3 justify-center flex-wrap">
              <Link href="/register">
                <Button className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 h-10 px-5">
                  Créer un compte gratuit <ChevronRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" className="border-white/20 text-white/70 hover:bg-white/5 hover:text-white h-10 px-5">
                  Se connecter
                </Button>
              </Link>
            </div>
          </div>

        </main>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/8 mt-10 py-6 text-center text-xs text-white/25">
        © {new Date().getFullYear()} YookPay · API Documentation v1 ·{" "}
        <Link href="/" className="hover:text-white/50 transition-colors">Accueil</Link>
      </footer>
    </div>
  );
}
