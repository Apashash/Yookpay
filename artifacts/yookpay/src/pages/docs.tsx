import { Link } from "wouter";
import { YookPayLogo } from "@/components/yookpay-logo";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useRef, useState } from "react";
import { CodeBlock } from "@/components/docs-code-example";
import {
  buildDocsCodeSamples,
  DOCS_CODE_LANGUAGES,
  getDocsCodeLanguageLabel,
  type DocsCodeLanguage,
} from "@/lib/docs-code-samples";
import {
  ArrowDownToLine, ArrowUpFromLine,
  Key, Shield, Zap, Globe, AlertTriangle, CheckCircle2,
  Clock, Info, ChevronRight, Terminal, HelpCircle,
  BookOpen, Lock, CircleDot, ArrowRight, Globe2,
  Smartphone, Link2, Bell, ExternalLink, RefreshCw, Search,
  ChevronDown, Folder, Menu, X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { YOOKPAY_API_ORIGIN } from "@/lib/domains";

/* ═══════════════════════════════════════════════════════════
   PRIMITIVES
═══════════════════════════════════════════════════════════ */

/* Inline code badge */
function IC({ children }: { children: React.ReactNode }) {
  return <code className="docs-inline-code">{children}</code>;
}

function Callout({ children }: { type: "info" | "warn" | "ok" | "err"; children: React.ReactNode }) {
  return <aside className="docs-callout">{children}</aside>;
}

/* ─── API endpoint heading ──────────────────────────────── */
function EndpointHeader({ method, path, title, color }: { method: string; path: string; title: string; color: "blue" | "purple" }) {
  void color;
  return (
    <div className="docs-endpoint-header">
      <div className="docs-endpoint-route">
        <span className={`docs-http-method docs-http-method-${method.toLowerCase()}`}>{method}</span>
        <code>/api/merchant/v1/{path}</code>
      </div>
      <p>{title}</p>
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
    <div className="docs-table-wrap">
      <table className="docs-table docs-params-table">
        <thead>
          <tr>
            {["Champ", "Type", "Requis", "Description / Valeurs acceptées"].map(h => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.name}>
              <td><IC>{r.name}</IC></td>
              <td className="docs-table-type">{r.type}</td>
              <td>{r.req ? "Oui" : "Non"}</td>
              <td>
                {r.desc}
                {r.ex && <> Exemple : <code className="docs-inline-code">{r.ex}</code></>}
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
    <div className="docs-table-wrap">
      <table className="docs-table docs-response-table">
        <thead>
          <tr>
            {["Champ retourné", "Type", "Description"].map(h => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.name}>
              <td><IC>{r.name}</IC></td>
              <td className="docs-table-type">{r.type}</td>
              <td>{r.desc}</td>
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
  void Icon;
  void color;
  return <h2 className="docs-section-heading">{label}</h2>;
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
    { href: "#flows-otp", label: "OTP / USSD" },
    { href: "#flows-wave", label: "Wave" },
  ]},
  { id: "payout-group", label: "Payout · retraits", links: [
    { href: "#payout", label: "/payout", method: "POST" },
    { href: "#payout-fearbearer", label: "feeBearer" },
    { href: "#payout-params", label: "Paramètres" },
    { href: "#payout-response", label: "Réponse" },
    { href: "#payout-code", label: "Exemples de code" },
  ]},
  { id: "crypto-group", label: "Crypto · USDT", links: [
    { href: "#crypto-networks", label: "Réseaux et minimums", method: "GET" },
    { href: "#crypto-deposit", label: "Dépôt USDT", method: "POST" },
    { href: "#crypto-withdraw", label: "Retrait USDT", method: "POST" },
  ]},
  { id: "transactions-group", label: "Transactions", links: [
    { href: "#tx-get", label: "/transaction/{ref}", method: "GET" },
    { href: "#tx-get-id", label: "/transaction/id/{id}", method: "GET" },
    { href: "#tx-get-resp", label: "Réponse" },
    { href: "#tx-get-code", label: "Exemples de code" },
    { href: "#notifications", label: "Callbacks marchands" },
    { href: "#notif-webhook-payload", label: "Payload webhook" },
    { href: "#notif-signature", label: "Signature HMAC" },
    { href: "#notif-idempotency", label: "Éviter les doublons" },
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
    { href: "#amounts-fees", label: "Montants, frais et taxes" },
    { href: "#catalog", label: "Pays, opérateurs et frais" },
    { href: "#countries", label: "Pays & opérateurs" },
    { href: "#security", label: "Sécurité" },
    { href: "#faq", label: "FAQ" },
  ]},
];

function DocsSidebar({ onNavigate, mobile = false }: { onNavigate?: () => void; mobile?: boolean }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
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
                  {link.method ? <span className={`docs-method docs-method-${link.method.toLowerCase()}`}>{link.method}</span> : <span className="docs-method-spacer" aria-hidden="true" />}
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

/* ─── Divider with label ─── */
function Divider({ label, icon: Icon, color }: { label: string; icon: React.ComponentType<{ className?: string }>; color: string }) {
  void Icon;
  void color;
  return <div className="docs-divider">{label}</div>;
}

/* ═══════════════════════════════════════════════════════════
   CODE SAMPLES
═══════════════════════════════════════════════════════════ */

const BASE = YOOKPAY_API_ORIGIN;

const PAYIN_BODY = `{
  "user_id":         578965468,                       // ID de votre compte marchand YookPay
  "country":         "CM",
  "operator":        "MTN",
  "phone":           "237687194830",
  "amount":          5000,
  "reference":       "CMD-42",                        // obligatoire (référence de votre site)
  "notificationUrl": "https://merchant.example/webhooks/yookpay", // obligatoire si non configurée dans vos paramètres
  "name":            "Jane Doe",                      // si demandé par l’API
  "email":           "jane@example.com",              // optionnel
  "metadata":        { "orderId": "CMD-42" }          // optionnel
}`;

const PAYIN_RESP = `// HTTP 201 Created (202 Accepted si traitement en attente).
// Frais illustratifs; consultez /catalog pour les valeurs de votre compte.
{
  "success":           true,
  "reference":         "YPY-M9X1A2-K7TQ",  // ← à stocker
  "status":            "PENDING",
  "flow":              "STANDARD",           // parcours indiqué dans la réponse
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "feeRate":           0.015,
  "currency":          "XAF",
  "transactionId":     412
}`;

const PAYOUT_BODY = `{
  "user_id":         578965468,                      // ID de votre compte marchand YookPay
  "country":         "CM",
  "operator":        "MTN",
  "phone":           "237687194830",
  "beneficiaryName": "Jane Doe",                     // si demandé par l’API
  "amount":          5000,
  "feeBearer":       "SENDER",                       // "SENDER" (défaut) | "RECIPIENT"
  "reference":       "REMBOURSEMENT-42",             // obligatoire (référence de votre site)
  "notificationUrl": "https://merchant.example/webhooks/yookpay", // obligatoire si non configurée dans vos paramètres
  "metadata":        { "orderId": "REMBOURSEMENT-42" } // optionnel
}`;

const PAYOUT_RESP = `// HTTP 201 Created (202 Accepted si traitement en attente).
// feeBearer = SENDER. Montants de frais illustratifs.
{
  "success":           true,
  "reference":         "YPY-M9X1A2-K8PL",
  "status":            "PENDING",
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

const PAYIN_HEADERS = `POST /api/merchant/v1/payin HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_votre_cle
Content-Type: application/json
Accept: application/json`;

const PAYOUT_HEADERS = `POST /api/merchant/v1/payout HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_OUT_votre_cle
Content-Type: application/json
Accept: application/json`;

const CATALOG_RESPONSE = `// Exemple de structure. Les routes et frais retournés dépendent de votre compte.
{
  "success": true,
  "countries": {
    "CM": {
      "currency": "XAF",
      "operators": {
        "MTN": {
          "payin": {
            "feeRate": 0.04,
            "minFee": 1,
            "maxFee": null,
            "otp": {
              "required": false,
              "mode": null,
              "ussdCode": "*126#"
            }
          },
          "payout": {
            "feeRate": 0.04,
            "minFee": 1,
            "maxFee": null
          }
        }
      }
    },
    "CI": {
      "currency": "XOF",
      "operators": {
        "ORANGE": {
          "payin": {
            "feeRate": 0.04,
            "minFee": 1,
            "maxFee": null,
            "otp": {
              "required": true,
              "mode": "MANUAL",
              "ussdCode": "#144*82#"
            }
          }
        }
      }
    },
    "BF": {
      "currency": "XOF",
      "operators": {
        "WLIGDICASH": {
          "payin": {
            "feeRate": 0.04,
            "minFee": 1,
            "maxFee": null,
            "otp": {
              "required": true,
              "mode": "API",
              "ussdCode": null
            }
          }
        }
      }
    }
  }
}`;

const CRYPTO_NETWORKS_RESPONSE = `{
  "success": true,
  "currency": "USDT",
  "minAmount": 1,
  "minWithdrawalAmount": 1,
  "networks": [
    { "assetCode": "USDT.TRC20", "label": "TRC-20 (Tron)" },
    { "assetCode": "USDT.BEP20", "label": "BEP-20 (BNB Smart Chain)" },
    { "assetCode": "USDT.ERC20", "label": "ERC-20 (Ethereum)" },
    { "assetCode": "USDT.POLYGON", "label": "Polygon" },
    { "assetCode": "USDT.SOL", "label": "Solana" },
    { "assetCode": "USDT.TON", "label": "TON" }
  ]
}`;

const CRYPTO_DEPOSIT_BODY = `{
  "user_id": "578965468",
  "amountUsdt": "25.00",
  "networkCode": "USDT.TRC20",
  "reference": "CRYPTO-ORDER-42",
  "name": "Jane Doe",
  "email": "jane@example.com",
  "notificationUrl": "https://merchant.example/webhooks/yookpay",
  "metadata": { "orderId": "CRYPTO-ORDER-42" }
}`;

const CRYPTO_DEPOSIT_RESPONSE = `// HTTP 201 Created : exemple illustratif.
{
  "success": true,
  "reference": "YPY-M9X1A2-K7TQ",
  "externalReference": "CRYPTO-ORDER-42",
  "status": "PENDING",
  "amount": 25,
  "netAmount": 24.5,
  "feeAmount": 0.5,
  "feeRate": 0.02,
  "currency": "USDT",
  "transactionId": 412,
  "payAddress": "TExampleCryptoDepositAddress111111",
  "payMemo": null,
  "paymentIntentId": "intent_example",
  "payAmount": "25.00",
  "payCurrency": "USDT",
  "network": "TRC-20 (Tron)",
  "networkCode": "USDT.TRC20",
  "expiresAt": null,
  "paymentLink": null
}`;

const CRYPTO_WITHDRAW_BODY = `{
  "user_id": "578965468",
  "amountUsdt": "10.00",
  "address": "TExampleCryptoDestinationAddress11111",
  "networkCode": "USDT.TRC20",
  "reference": "CRYPTO-PAYOUT-42",
  "notificationUrl": "https://merchant.example/webhooks/yookpay",
  "metadata": { "orderId": "CRYPTO-PAYOUT-42" }
}`;

const CRYPTO_WITHDRAW_RESPONSE = `// HTTP 201 Created : exemple illustratif.
{
  "success": true,
  "reference": "YPY-M9X1A2-K8PL",
  "externalReference": "CRYPTO-PAYOUT-42",
  "status": "PENDING",
  "amount": 10,
  "netAmount": 9.8,
  "feeAmount": 0.2,
  "feeRate": 0.02,
  "currency": "USDT",
  "transactionId": 413,
  "address": "TExampleCryptoDestinationAddress11111",
  "network": "TRC20",
  "networkLabel": "TRC-20 (Tron)",
  "networkCode": "USDT.TRC20",
  "pending": true
}`;

const OTP_API_RESPONSE = `// HTTP 202 Accepted
{
  "success": true,
  "sent": true,
  "message": "Le code de validation a été envoyé au numéro fourni."
}`;

const OTP_REQUIRED_RESPONSE = `// HTTP 400 Bad Request : code demandé avant l’encaissement
{
  "error": "OtpRequired",
  "message": "Un code de validation est requis. Consultez le catalogue marchand pour les instructions correspondant à ce pays et cet opérateur.",
  "otp": {
    "required": true,
    "mode": "MANUAL",
    "ussdCode": "#144*82#"
  }
}`;

const OTP_NODE_AXIOS = `import axios from "axios";

const { data } = await axios.post(
  "${BASE}/api/merchant/v1/otp",
  {
    country: "BF",
    operator: "WLIGDICASH",
    phone: "22670123456",
    amount: 5000,
  },
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  },
);

console.log(data.sent);`;

const OTP_API_REQUEST = `POST /api/merchant/v1/otp HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_votre_cle
Content-Type: application/json
Accept: application/json

{
  "country": "BF",
  "operator": "WLIGDICASH",
  "phone": "22670123456",
  "amount": 5000
}`;

const CATALOG_NODE_AXIOS = `import axios from "axios";

const { data } = await axios.get(
  "${BASE}/api/merchant/v1/catalog",
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Accept": "application/json",
    },
  },
);

console.log(data.countries);`;

const TRANSACTION_ID_NODE_AXIOS = `import axios from "axios";

const transactionId = 412;
const { data } = await axios.get(
  \`${BASE}/api/merchant/v1/transaction/id/\${transactionId}\`,
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Accept": "application/json",
    },
  },
);

console.log(data.status, data.reference);`;

const TRANSACTION_REFERENCE_NODE_AXIOS = `import axios from "axios";

const reference = "YPY-M9X1A2-K7TQ";
const { data } = await axios.get(
  \`${BASE}/api/merchant/v1/transaction/\${reference}\`,
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Accept": "application/json",
    },
  },
);

console.log(data.status, data.reference);`;

const ERROR_BODY = `// Toutes les erreurs ont ce format
{
  "error":   "InsufficientFunds",       // code machine
  "message": "Solde insuffisant (...)"  // message lisible
}`;

const CURL_PAYIN = `curl -X POST ${BASE}/api/merchant/v1/payin \\
  -H "x-api-key: YKP_IN_votre_cle" \\
  -H "Content-Type: application/json" \\
  -d '{
    "user_id": 578965468,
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
    user_id: 578965468, // ID de votre compte marchand YookPay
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
        "user_id": 578965468,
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
        "user_id" => 578965468,
        "country" => "CM", "operator" => "MTN",
        "phone"   => "237687194830", "amount" => 5000,
        "name"    => "Jane Doe", "email" => "jane@example.com",
    ]),
]);
$body = json_decode(curl_exec($ch), true);
curl_close($ch);
echo $body["reference"] . " : " . $body["status"];`;

const PAYIN_BODY_OTP = `// Exemple USSD : affichez le ussdCode du catalogue au client.
// Le client compose ce code, puis vous transmet le code de validation.
{
  "user_id":  578965468,
  "country":  "CI",
  "operator": "ORANGE",
  "phone":    "2250701234568",
  "amount":   5000,
  "omOtp":    "123456",
  "metadata": { "orderId": "CMD-42" }
}`;

const PAYIN_BODY_WAVE = `// Wave (Côte d'Ivoire ou Sénégal)
// Sans omOtp, l'API retourne un smsLink à ouvrir dans l'app Wave.
{
  "user_id":  578965468,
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
  "status":            "PENDING",
  "flow":              "WAVE",
  "smsLink":           "https://wave.com/pay/xxxxxxxxxxxxxxxx",
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "currency":          "XOF",
  "transactionId":     415
}`;

const PAYIN_RESP_STANDARD = `// HTTP 201 Created : exemple de validation sur le téléphone.
{
  "success":           true,
  "reference":         "YPY-M9X1A2-K7TQ",
  "status":            "PENDING",
  "flow":              "STANDARD",
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "currency":          "XAF",
  "transactionId":     412
}`;

const NODE_PAYIN_OTP = `import axios from "axios";

// Le client saisit le code reçu après avoir suivi les instructions de la route.
const userOtp = "123456";
const { data } = await axios.post(
  "${BASE}/api/merchant/v1/payin",
  {
    user_id: 578965468,
    country: "CI",
    operator: "ORANGE",
    phone: "2250701234568",
    amount: 5000,
    omOtp: userOtp,
    metadata: { orderId: "CMD-42" },
  },
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  },
);
console.log(data.reference, data.status);`;

const NODE_PAYIN_WAVE = `import axios from "axios";

const { data } = await axios.post(
  "${BASE}/api/merchant/v1/payin",
  {
    user_id: 578965468,
    country: "CI",
    operator: "WAVE",
    phone: "2250701234567",
    amount: 5000,
  },
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  },
);

if (data.flow === "WAVE" && data.smsLink) {
  // Retournez ce lien à votre interface client pour ouvrir le paiement.
  console.log("Lien de paiement :", data.smsLink);
}
console.log(data.reference, data.status);`;

const MERCHANT_WEBHOOK_DEPOSIT = `// Même événement pour les notifications de dépôt (PayIn)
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
}`;

const MERCHANT_WEBHOOK_PAYOUT = `// Même événement pour les notifications de retrait (Payout)
{
  "event": "transaction.status_update",
  "sentAt": "2026-12-08T10:23:47.000Z",
  "data": {
    "reference": "YPY-M9X1A2-K8PL",
    "status": "SUCCESS",
    "type": "WITHDRAWAL",
    "amount": "5075",
    "netAmount": "5000",
    "fee": "75",
    "currency": "XAF",
    "country": "CM",
    "operator": "MTN",
    "phone": "237687194830",
    "createdAt": "2026-12-08T10:22:00.000Z",
    "updatedAt": "2026-12-08T10:23:47.000Z"
  }
}`;

const WEBHOOK_HEADERS = `POST /webhooks/yookpay HTTP/1.1
Content-Type: application/json
X-YookPay-Event: transaction.status_update
X-YookPay-Signature: sha256=<hexadecimal HMAC-SHA256>

{...corps JSON exact...}`;

const NODE_WEBHOOK_VERIFY = `import express from "express";
import { createHmac, timingSafeEqual } from "node:crypto";

const app = express();

// Monter cette route avant express.json() pour garder les octets du corps original.
app.post(
  "/webhooks/yookpay",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const rawBody = req.body;
    const received = req.get("X-YookPay-Signature") ?? "";
    const secret = process.env.YOOKPAY_WEBHOOK_SECRET;
    if (!secret) return res.sendStatus(500);
    const expected =
      "sha256=" +
      createHmac("sha256", secret)
        .update(rawBody)
        .digest("hex");

    const receivedBytes = Buffer.from(received, "utf8");
    const expectedBytes = Buffer.from(expected, "utf8");
    if (
      receivedBytes.length !== expectedBytes.length ||
      !timingSafeEqual(receivedBytes, expectedBytes)
    ) {
      return res.sendStatus(401);
    }

    const event = JSON.parse(rawBody.toString("utf8"));
    // Vérifiez reference, type, montant et devise. Dans une transaction DB :
    // insérez une clé unique (reference:type:status), puis mettez à jour la commande.
    await saveEventAndUpdateOrderOnce(event);
    return res.sendStatus(204);
  },
);`;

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

// Si le flux actif demande un code OTP :
{
  "amount":    5000,
  "country":   "CI",
  "operator":  "ORANGE",
  "phone":     "2250701234568",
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
  "actionLinks": [],       // Liens complémentaires retournés par l’API, si disponibles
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
    "user_id": 578965468,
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
    user_id: 578965468, // ID de votre compte marchand YookPay
    country: "CM", operator: "MTN",
    phone: "237687194830", amount: 5000,
    beneficiaryName: "Jane Doe", // si demandé par l’API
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

const PYTHON_PAYOUT = `import os, requests

response = requests.post(
    "${BASE}/api/merchant/v1/payout",
    headers={
        "x-api-key": os.environ["YOOKPAY_PAYOUT_KEY"],
        "Content-Type": "application/json",
    },
    json={
        "user_id": 578965468,
        "country": "CM",
        "operator": "MTN",
        "phone": "237687194830",
        "amount": 5000,
        "beneficiaryName": "Jane Doe",
        "feeBearer": "SENDER",
    },
)
response.raise_for_status()
data = response.json()
print(data["reference"], data["status"], data["phoneReceives"])`;

const PHP_PAYOUT = `<?php
$ch = curl_init("${BASE}/api/merchant/v1/payout");
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => [
        "x-api-key: " . getenv("YOOKPAY_PAYOUT_KEY"),
        "Content-Type: application/json",
    ],
    CURLOPT_POSTFIELDS => json_encode([
        "user_id" => 578965468,
        "country" => "CM",
        "operator" => "MTN",
        "phone" => "237687194830",
        "amount" => 5000,
        "beneficiaryName" => "Jane Doe",
        "feeBearer" => "SENDER",
    ]),
]);
$body = json_decode(curl_exec($ch), true);
curl_close($ch);
echo $body["reference"] . " : " . $body["status"];`;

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
    { operator: "BANK_TRANSFER", flow: "STANDARD", amount: 1000, note: "Si la réponse contient paymentLink, redirigez le payeur vers cette page sécurisée." },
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
    `  "user_id": 578965468,`,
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
  const [codeLanguage, setCodeLanguage] = useState<DocsCodeLanguage>("node-axios");
  const [layoutMode, setLayoutMode] = useState<"double" | "single">("double");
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

  const payinCode = useMemo(() => buildDocsCodeSamples("payin", BASE, {
    "curl-curl": CURL_PAYIN,
    "node-native": NODE_PAYIN,
    "python-requests": PYTHON_PAYIN,
    "php-curl": PHP_PAYIN,
  }), []);
  const payoutCode = useMemo(() => buildDocsCodeSamples("payout", BASE, {
    "curl-curl": CURL_PAYOUT,
    "node-native": NODE_PAYOUT,
    "python-requests": PYTHON_PAYOUT,
    "php-curl": PHP_PAYOUT,
  }), []);

  const xafCountries = COUNTRIES.filter(c => c.zone === "XAF");
  const xofCountries = COUNTRIES.filter(c => c.zone === "XOF");
  const cdfCountries = COUNTRIES.filter(c => c.zone === "CDF");
  const otherCurrencyCountries = COUNTRIES.filter(c => !["XAF", "XOF", "CDF"].includes(c.zone));

  return (
    <div className={`api-docs min-h-screen bg-background text-foreground font-sans ${layoutMode === "single" ? "layout-single-column" : ""}`}>

      {/* ── TOP NAV ── */}
      <header className="docs-header sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="docs-header-inner max-w-[1400px] mx-auto px-5 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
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
            <Link href="/" aria-label="Accueil YookPay" className="flex shrink-0 items-center">
              <YookPayLogo size="md" showText={false} />
            </Link>
          </div>
          <div className="flex shrink-0 items-center">
            <details className="docs-settings">
              <summary className="docs-settings-trigger">
                <Globe2 className="docs-settings-globe" aria-hidden="true" />
                <span>Documentation Settings</span>
                <ChevronDown className="docs-settings-chevron" aria-hidden="true" />
              </summary>
              <div className="docs-settings-panel">
                <div className="docs-settings-row">
                  <span className="docs-settings-label">ENVIRONMENT</span>
                  <span className="docs-settings-static">Production</span>
                </div>
                <label className="docs-settings-row" htmlFor="docs-layout-select">
                  <span className="docs-settings-label">LAYOUT</span>
                  <select
                    id="docs-layout-select"
                    className="docs-settings-select"
                    value={layoutMode}
                    onChange={(event) => setLayoutMode(event.target.value as "double" | "single")}
                  >
                    <option value="double">Double Column</option>
                    <option value="single">Single Column</option>
                  </select>
                </label>
                <label className="docs-settings-row" htmlFor="docs-language-select">
                  <span className="docs-settings-label">LANGUAGE</span>
                  <select
                    id="docs-language-select"
                    className="docs-settings-select"
                    value={codeLanguage}
                    onChange={(event) => setCodeLanguage(event.target.value as DocsCodeLanguage)}
                  >
                    {DOCS_CODE_LANGUAGES.map((language) => (
                      <option key={language.value} value={language.value}>{language.label}</option>
                    ))}
                  </select>
                </label>
                <div className="docs-settings-row docs-settings-theme-row">
                  <span className="docs-settings-label">THEME</span>
                  <ThemeToggle className="docs-settings-theme-toggle" />
                </div>
                <div className="docs-settings-base">
                  <span className="docs-settings-label">BASE URL</span>
                  <code>{BASE}</code>
                </div>
              </div>
            </details>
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
              <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight">Guide d'intégration</h1>
              <p className="text-lg text-white/55 leading-relaxed max-w-2xl">
                Créez des dépôts et retraits Mobile Money ou USDT depuis votre serveur. Cette page décrit les requêtes, les réponses et le suivi des transactions.
              </p>
            </div>

            <Callout type="warn">
              <strong>Changement requis :</strong> <IC>user_id</IC> est maintenant obligatoire dans les corps PayIn et Payout v1. Il doit correspondre à l’identifiant public à 9 chiffres de votre compte YookPay (affiché dans Paramètres et Clés API) et appartenir au propriétaire de la clé utilisée.
            </Callout>

            <ul className="docs-intro-facts">
              {[
                { title: "Création d'une transaction", desc: "La réponse contient sa référence et son statut PENDING." },
                { title: "Paramètres de requête", desc: "Précisez le pays, l’opérateur et le type d’opération dans chaque appel." },
                { title: "HTTPS · SHA-256", desc: "Clés hachées, jamais stockées en clair." },
              ].map((fact) => (
                <li key={fact.title}><strong>{fact.title} :</strong> {fact.desc}</li>
              ))}
            </ul>

            <div className="docs-connection-info">
              <div>
                <span>Base URL</span>
                <code>{BASE}</code>
              </div>
              <div>
                <span>Authentification</span>
                <code>x-api-key</code>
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
                  body: "Dans le tableau de bord, ouvrez Clés API. Créez une clé Payin (YKP_IN_…) pour les dépôts Mobile Money ou crypto, ou une clé Payout (YKP_OUT_…) pour les retraits. Copiez la clé tout de suite, elle ne sera plus affichée.",
                  cta: <Link href="/api-keys"><Button size="sm" variant="outline" className="border-white/20 text-white/70 hover:text-white hover:bg-white/5 h-7 text-xs gap-1.5 mt-2">Mes clés API <ChevronRight className="h-3 w-3" /></Button></Link>,
                },
                {
                  n: "4", title: "Appeler l'API depuis votre serveur",
                  body: "Stockez la clé dans une variable d'environnement et appelez l'endpoint souhaité (voir ci-dessous). Ne mettez jamais de clé dans du code frontend ou mobile.",
                },
              ].map((s, i, arr) => (
                <div key={s.n} className="flex gap-4">
                  <div className="docs-step-marker">
                    <span>{s.n}.</span>
                    {i < arr.length - 1 && <div className="docs-step-line" />}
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
              Utilisez une clé PayIn <IC>YKP_IN_…</IC> pour <IC>/payin</IC>, les dépôts crypto et OTP; une clé Payout <IC>YKP_OUT_…</IC> pour <IC>/payout</IC> et les retraits crypto. Les deux types peuvent lire le statut de leurs propres transactions et consulter les réseaux crypto.
            </p>
            <p className="text-sm text-white/55 leading-relaxed">
              <IC>user_id</IC> est l’identifiant public à 9 chiffres de votre compte YookPay (visible dans Paramètres et Clés API). Il peut être envoyé en entier ou en chaîne de 9 chiffres. YookPay vérifie qu’il correspond au propriétaire de la clé; il ne permet pas de choisir un autre compte.
            </p>
            <CodeBlock lang="http" title="En-tête requis" code={`POST /api/merchant/v1/payin HTTP/1.1\nHost: api.yookpay.com\nx-api-key: YKP_IN_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\nContent-Type: application/json`} />
            <div className="docs-key-types">
              <article>
                <div className="docs-key-heading">
                  <strong>Clé Payin</strong>
                  <code>YKP_IN_…</code>
                </div>
                <ul>
                  <li>Autorise les dépôts Mobile Money et crypto, et les demandes OTP.</li>
                  <li>Reçoit les paiements et crédite votre portefeuille.</li>
                  <li>Une seule clé active par compte.</li>
                </ul>
              </article>
              <article>
                <div className="docs-key-heading">
                  <strong>Clé Payout</strong>
                  <code>YKP_OUT_…</code>
                </div>
                <ul>
                  <li>Autorise les retraits Mobile Money et crypto.</li>
                  <li>Envoie de l'argent et débite votre portefeuille.</li>
                  <li>Une seule clé active par compte.</li>
                </ul>
              </article>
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
                <div key={i.t} className="docs-rule">
                  <strong>{i.t} :</strong> {i.d}
                </div>
              ))}
            </div>
          </Section>

          {/* ═══ PAYIN ═══ */}
          <Divider label="POST /payin : encaisser un paiement" icon={ArrowDownToLine} color="text-blue-400" />

          <Section id="payin">
            <p className="text-white/55 text-sm leading-relaxed">
              Crée une transaction d’encaissement et crédite votre wallet YookPay après confirmation. Le client suit les instructions affichées sur son téléphone.
            </p>

            <Callout type="info">
              La réponse initiale contient <IC>status: "PENDING"</IC>. Suivez son évolution avec le webhook marchand ou l’endpoint de statut.
            </Callout>

            <EndpointHeader method="POST" path="payin" title="Initier un encaissement Mobile Money depuis votre marchand" color="blue" />
            <CodeBlock lang="http" title="Headers" code={PAYIN_HEADERS} />
            <p className="text-xs text-white/50">
              Selon le résultat, l’API peut répondre HTTP 200, 201, 202 ou 422. Vérifiez toujours le statut dans le corps; <IC>PENDING</IC> ne confirme pas le paiement.
            </p>

            <SubHeading id="payin-params" label="Paramètres de la requête (Body JSON)" />
            <ParamTable rows={[
              { name: "user_id",  type: "integer | string", req: true,  desc: "Identifiant public à 9 chiffres de votre compte marchand YookPay (Paramètres / Clés API). Doit correspondre au propriétaire de la clé.", ex: "578965468" },
              { name: "country",  type: "string",  req: true,  desc: "Code pays ISO-3166 en 2 lettres MAJUSCULES.",                                                                                                  ex: "CM" },
              { name: "operator", type: "string",  req: true,  desc: "Opérateur Mobile Money en MAJUSCULES. Voir tableau Pays & Opérateurs.",                                                                        ex: "MTN" },
              { name: "phone",    type: "string",  req: true,  desc: "Numéro du payeur avec indicatif pays, sans le +. Min 6 chiffres, max 20.",                                                                     ex: "237687194830" },
              { name: "amount",   type: "integer", req: true,  desc: "Montant entier en devise locale. Pas de décimales.",                                                                                            ex: "5000" },
              { name: "name",     type: "string",  req: false, desc: "Nom complet du payeur, si demandé par l’API.",                                                                                                     ex: "Jane Doe" },
              { name: "email",    type: "string",  req: false, desc: "Adresse email du payeur, si demandée par l’API.",                                                                                                  ex: "jane@example.com" },
              { name: "omOtp",   type: "string",  req: false, desc: "Code à usage unique; transmettez-le uniquement si le flux actif le demande.",                                                                         ex: "123456" },
              { name: "reference", type: "string", req: true, desc: "Référence commande/transaction obligatoire de votre site marchand, affichée dans l’historique YookPay (alias : externalReference, merchantReference, orderId, ou metadata.orderId).", ex: "CMD-42" },
              { name: "notificationUrl", type: "string", req: false, desc: "URL HTTPS publique recevant les notifications signées. Obligatoire si aucune URL webhook n’est configurée dans Paramètres → Webhooks marchands (alias acceptés : webhook_url, callback_url).", ex: "https://merchant.example/webhooks/yookpay" },
              { name: "metadata", type: "object",  req: false, desc: "Objet JSON libre pour vos références internes. Renvoyé dans les réponses.",                                                                     ex: '{"orderId":"CMD-42"}' },
            ]} />

            <SubHeading id="payin-response" label="Réponse de succès" />
            <ReqRes
              request={<CodeBlock lang="json" title="Corps envoyé" code={PAYIN_BODY} />}
              response={<CodeBlock lang="json" title="Réponse reçue" code={PAYIN_RESP} />}
            />
            <RespTable rows={[
              { name: "reference",         type: "string",  desc: "Référence unique YookPay (ex: YPY-M9X1A2-K7TQ). Stockez-la en base de données pour le suivi." },
              { name: "status",            type: "string",  desc: 'Statut actuel à la réponse : "PENDING" ou statut final.' },
              { name: "flow",              type: "string",  desc: '"STANDARD", "OTP", "WAVE", "QMONEY", "REDIRECT", "TWO_STEP" ou "SOFTPAY". Indique les étapes de validation.' },
              { name: "smsLink",          type: "string?", desc: "Lien externe lorsqu’un flux de redirection le retourne." },
              { name: "paymentLink",      type: "string?", desc: "Lien de paiement externe retourné lorsque le flux actif le demande." },
              { name: "actionLinks",      type: "array?",  desc: "Liens d’action requis par le flux actif, lorsqu’ils sont retournés." },
              { name: "qrCodeDataUrl",    type: "string?", desc: "QR code de paiement encodé en data URL lorsqu’il est fourni." },
              { name: "amount",            type: "integer", desc: "Montant brut envoyé (= votre champ amount)." },
              { name: "netAmount",         type: "integer", desc: "Montant crédité dans votre wallet après frais. netAmount = amount − feeAmount." },
              { name: "feeAmount",         type: "integer", desc: "Total des frais appliqués, taxes incluses lorsqu’elles s’appliquent." },
              { name: "feeRate",           type: "number",  desc: "Taux de frais appliqué, en proportion décimale." },
              { name: "currency",          type: "string",  desc: "Devise déduite du pays : XAF (CM/CG/GA), XOF (autres), CDF (CD)." },
              { name: "transactionId",     type: "integer", desc: "Identifiant interne YookPay de la transaction." },
            ]} />

            <SubHeading id="payin-code" label="Exemples de code" />
            <CodeBlock lang={codeLanguage} title={getDocsCodeLanguageLabel(codeLanguage)} code={payinCode[codeLanguage]} />
          </Section>

          {/* ═══ PAYOUT ═══ */}
          <Divider label="POST /payout : distribuer de l'argent" icon={ArrowUpFromLine} color="text-purple-400" />

          <Section id="payout">
            <p className="text-white/55 text-sm leading-relaxed">
              Envoie de l'argent depuis votre wallet YookPay vers un numéro Mobile Money. Utilisé pour : remboursements, salaires, commissions, cashback, transferts.
            </p>

            <Callout type="warn">
              Le wallet est débité <strong>immédiatement</strong>. En cas de FAILED ou EXPIRED, le montant est automatiquement remboursé par le système d'expiration.
            </Callout>

            {/* feeBearer */}
            <SubHeading id="payout-fearbearer" label="feeBearer : qui paie les frais ?" />
            <p className="text-white/50 text-sm leading-relaxed mb-4">
              Le champ <IC>feeBearer</IC> détermine si c'est vous (SENDER) ou le destinataire (RECIPIENT) qui supporte les frais de la transaction.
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
            <CodeBlock lang="http" title="Headers" code={PAYOUT_HEADERS} />
            <p className="text-xs text-white/50">
              L’API répond généralement HTTP 201 ou 202; un échec confirmé peut retourner HTTP 422. Vérifiez toujours le statut dans le corps.
            </p>

            <SubHeading id="payout-params" label="Paramètres de la requête (Body JSON)" />
            <ParamTable rows={[
              { name: "user_id", type: "integer | string", req: true, desc: "Identifiant public à 9 chiffres de votre compte marchand YookPay (Paramètres / Clés API). Doit correspondre au propriétaire de la clé payout.", ex: "578965468" },
              { name: "country",   type: "string",  req: true,  desc: "Code pays ISO-3166 en 2 lettres MAJUSCULES.",                                        ex: "CM" },
              { name: "operator",  type: "string",  req: true,  desc: "Opérateur Mobile Money en MAJUSCULES.",                                              ex: "MTN" },
              { name: "phone",     type: "string",  req: true,  desc: "Numéro du destinataire avec indicatif pays, sans le +.",                             ex: "237687194830" },
              { name: "beneficiaryName", type: "string", req: false, desc: "Nom complet du bénéficiaire, si demandé par l’API.", ex: "Jane Doe" },
              { name: "bankCode", type: "string", req: false, desc: "Code bancaire, requis avec accountNumber pour un retrait bancaire au Nigeria.", ex: "058" },
              { name: "accountNumber", type: "string", req: false, desc: "Numéro du compte bancaire, requis avec bankCode pour un retrait bancaire au Nigeria.", ex: "0123456789" },
              { name: "amount",    type: "integer", req: true,  desc: "Montant entier à envoyer en devise locale.",                                          ex: "5000" },
              { name: "feeBearer", type: "string",  req: false, desc: '"SENDER" (défaut) : vous payez les frais. "RECIPIENT" : frais déduits du montant reçu.', ex: "SENDER" },
              { name: "reference", type: "string", req: true, desc: "Référence commande/transaction obligatoire de votre site marchand, affichée dans l’historique YookPay (alias : externalReference, merchantReference, orderId, ou metadata.orderId).", ex: "REMBOURSEMENT-42" },
              { name: "notificationUrl", type: "string", req: false, desc: "URL HTTPS publique recevant les notifications signées. Obligatoire si aucune URL webhook n’est configurée dans Paramètres → Webhooks marchands (alias acceptés : webhook_url, callback_url).", ex: "https://merchant.example/webhooks/yookpay" },
              { name: "metadata",  type: "object",  req: false, desc: "Objet JSON libre pour vos références internes.",                                      ex: '{"userId":99}' },
            ]} />

            <SubHeading id="payout-response" label="Réponse de succès" />
            <ReqRes
              request={<CodeBlock lang="json" title="Corps envoyé" code={PAYOUT_BODY} />}
              response={<CodeBlock lang="json" title="Réponse reçue" code={PAYOUT_RESP} />}
            />
            <RespTable rows={[
              { name: "reference",         type: "string",  desc: "Référence unique YookPay. Stockez-la pour le suivi." },
              { name: "status",            type: "string",  desc: 'Toujours "PENDING" à la réponse. Évolue en SUCCESS ou FAILED.' },
              { name: "amount",            type: "integer", desc: "Total débité de votre wallet. Inclut les frais si feeBearer = SENDER." },
              { name: "phoneReceives",     type: "integer", desc: "Ce que le destinataire reçoit effectivement sur son téléphone." },
              { name: "feeAmount",         type: "integer", desc: "Total des frais appliqués, taxes incluses lorsqu’elles s’appliquent." },
              { name: "feeRate",           type: "number",  desc: "Taux de frais appliqué, en proportion décimale." },
              { name: "currency",          type: "string",  desc: "Devise de la transaction." },
              { name: "transactionId",     type: "integer", desc: "Identifiant interne YookPay." },
            ]} />

            <SubHeading id="payout-code" label="Exemples de code" />
            <CodeBlock lang={codeLanguage} title={getDocsCodeLanguageLabel(codeLanguage)} code={payoutCode[codeLanguage]} />
          </Section>

          <Section id="amounts-fees">
            <SectionHeading icon={Info} label="Comprendre les montants, frais et taxes" />
            <p className="text-white/55 text-sm leading-relaxed">
              Les montants sont des nombres entiers dans la devise de la route. L’API renvoie le taux et le montant exact des frais appliqués à chaque transaction.
            </p>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr>
                    {["Opération", "Montant demandé", "Frais", "Résultat"].map((heading) => <th key={heading}>{heading}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>PayIn</td>
                    <td><IC>amount</IC> payé par le client</td>
                    <td><IC>feeAmount</IC></td>
                    <td><IC>netAmount = amount − feeAmount</IC> crédité au marchand</td>
                  </tr>
                  <tr>
                    <td>Payout · SENDER</td>
                    <td><IC>amount</IC> reçu par le bénéficiaire</td>
                    <td><IC>feeAmount</IC> ajouté au débit</td>
                    <td>Wallet débité de <IC>amount + feeAmount</IC></td>
                  </tr>
                  <tr>
                    <td>Payout · RECIPIENT</td>
                    <td><IC>amount</IC> débité du wallet</td>
                    <td><IC>feeAmount</IC> déduit</td>
                    <td>Bénéficiaire reçoit <IC>amount − feeAmount</IC></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm text-white/55 leading-relaxed">
              <IC>feeRate</IC> est une proportion décimale : <IC>0.015</IC> signifie 1,5 %. Le montant final tient aussi compte des règles de frais applicables à votre compte. Consultez <IC>GET /api/merchant/v1/catalog</IC> avant l’intégration, puis utilisez le <IC>feeAmount</IC> de la réponse de transaction comme valeur définitive.
            </p>
            <Callout type="info">
              Quand une taxe s’applique, elle est calculée sur les frais marchands avant taxe, pas sur le montant principal. YookPay l’ajoute ensuite aux frais totaux. L’API ne retourne pas de champ de taxe séparé : ne rajoutez pas de montant à <IC>feeAmount</IC>.
            </Callout>
          </Section>

          {/* ═══ CRYPTO ═══ */}
          <Section id="crypto">
            <SectionHeading icon={CircleDot} label="Dépôts et retraits crypto USDT" color="text-emerald-400" />
            <p className="text-white/55 text-sm leading-relaxed">
              Les dépôts crypto utilisent une clé PayIn <IC>YKP_IN_…</IC>; les retraits utilisent une clé Payout <IC>YKP_OUT_…</IC>. Le compte marchand doit avoir sa vérification KYB approuvée. Les minimums, frais et réseaux sont déterminés par la configuration active de votre compte.
            </p>

            <SubHeading id="crypto-networks" label="Réseaux et minimums USDT" />
            <p className="text-white/55 text-sm leading-relaxed">
              Appelez d’abord cet endpoint avec une clé PayIn ou Payout. Utilisez exactement le <IC>assetCode</IC> retourné dans les demandes de dépôt et retrait.
            </p>
            <EndpointHeader method="GET" path="crypto/networks" title="Lister les réseaux USDT acceptés et les montants minimums" color="purple" />
            <CodeBlock lang="http" title="Headers" code={`GET /api/merchant/v1/crypto/networks HTTP/1.1\nHost: api.yookpay.com\nx-api-key: YKP_IN_ou_YKP_OUT_votre_cle\nAccept: application/json`} />
            <CodeBlock lang="json" title="Réponse : exemples de réseaux et minimums" code={CRYPTO_NETWORKS_RESPONSE} />
            <RespTable rows={[
              { name: "currency", type: "string", desc: "Devise crypto proposée : USDT." },
              { name: "minAmount", type: "number", desc: "Montant minimum d’un dépôt USDT." },
              { name: "minWithdrawalAmount", type: "number", desc: "Montant minimum d’un retrait USDT." },
              { name: "networks[].assetCode", type: "string", desc: "Code exact à fournir comme networkCode, par exemple USDT.TRC20." },
              { name: "networks[].label", type: "string", desc: "Nom lisible du réseau." },
            ]} />

            <SubHeading id="crypto-deposit" label="Créer un dépôt USDT" />
            <p className="text-white/55 text-sm leading-relaxed">
              Fournissez le nom et l’email du payeur, choisissez un réseau retourné par le catalogue et transmettez une référence de commande. L’URL de notification peut être fournie dans la requête ou définie dans les paramètres marchands. La réponse contient l’adresse et le montant exact à envoyer; le dépôt ne crédite le wallet qu’après confirmation.
            </p>
            <EndpointHeader method="POST" path="crypto/deposit" title="Créer une adresse de dépôt USDT sur le réseau choisi" color="blue" />
            <CodeBlock lang="http" title="Headers" code={`POST /api/merchant/v1/crypto/deposit HTTP/1.1\nHost: api.yookpay.com\nx-api-key: YKP_IN_votre_cle\nContent-Type: application/json\nAccept: application/json`} />
            <ReqRes
              request={<CodeBlock lang="json" title="Corps JSON" code={CRYPTO_DEPOSIT_BODY} />}
              response={<CodeBlock lang="json" title="Réponse 201 : dépôt en attente" code={CRYPTO_DEPOSIT_RESPONSE} />}
            />
            <ParamTable rows={[
              { name: "user_id", type: "string | integer", req: true, desc: "Identifiant public à 9 chiffres du compte propriétaire de la clé PayIn.", ex: "578965468" },
              { name: "amountUsdt", type: "string | number", req: true, desc: "Montant brut du dépôt, au plus deux décimales et au moins minAmount.", ex: "25.00" },
              { name: "networkCode", type: "string", req: true, desc: "Code exact retourné par GET /crypto/networks.", ex: "USDT.TRC20" },
              { name: "reference", type: "string", req: true, desc: "Référence de commande de votre site marchand.", ex: "CRYPTO-ORDER-42" },
              { name: "name", type: "string", req: true, desc: "Nom du payeur.", ex: "Jane Doe" },
              { name: "email", type: "email", req: true, desc: "Adresse email du payeur.", ex: "jane@example.com" },
              { name: "notificationUrl", type: "URL HTTPS", desc: "Webhook signé; si absent, l’URL enregistrée dans les paramètres du compte est utilisée." },
              { name: "metadata", type: "object", desc: "Données de rapprochement renvoyées lors du suivi." },
            ]} />
            <p className="text-sm text-white/55 leading-relaxed">
              Affichez au payeur <IC>payAddress</IC>, <IC>payAmount</IC> et <IC>network</IC>. Il doit envoyer exactement ce montant sur le réseau indiqué. Enregistrez la référence YookPay <IC>reference</IC> pour le suivi; <IC>externalReference</IC> reprend votre référence de commande.
            </p>

            <SubHeading id="crypto-withdraw" label="Retirer des USDT vers une adresse" />
            <p className="text-white/55 text-sm leading-relaxed">
              Le retrait est débité du wallet USDT du compte marchand. <IC>amountUsdt</IC> est le débit total; <IC>netAmount</IC> est le montant envoyé après les frais configurés pour votre compte. Vérifiez que l’adresse de destination accepte le réseau sélectionné.
            </p>
            <EndpointHeader method="POST" path="crypto/withdraw" title="Envoyer des USDT du wallet marchand vers une adresse" color="blue" />
            <CodeBlock lang="http" title="Headers" code={`POST /api/merchant/v1/crypto/withdraw HTTP/1.1\nHost: api.yookpay.com\nx-api-key: YKP_OUT_votre_cle\nContent-Type: application/json\nAccept: application/json`} />
            <ReqRes
              request={<CodeBlock lang="json" title="Corps JSON" code={CRYPTO_WITHDRAW_BODY} />}
              response={<CodeBlock lang="json" title="Réponse 201 : retrait en attente" code={CRYPTO_WITHDRAW_RESPONSE} />}
            />
            <ParamTable rows={[
              { name: "user_id", type: "string | integer", req: true, desc: "Identifiant public à 9 chiffres du compte propriétaire de la clé Payout.", ex: "578965468" },
              { name: "amountUsdt", type: "string | number", req: true, desc: "Débit total du wallet, au plus deux décimales et au moins minWithdrawalAmount.", ex: "10.00" },
              { name: "address", type: "string", req: true, desc: "Adresse compatible avec le réseau sélectionné.", ex: "TExampleCryptoDestinationAddress11111" },
              { name: "networkCode", type: "string", req: true, desc: "Code exact retourné par GET /crypto/networks.", ex: "USDT.TRC20" },
              { name: "reference", type: "string", req: true, desc: "Référence de commande de votre site marchand.", ex: "CRYPTO-PAYOUT-42" },
              { name: "notificationUrl", type: "URL HTTPS", desc: "Webhook signé; si absent, l’URL enregistrée dans les paramètres du compte est utilisée." },
              { name: "metadata", type: "object", desc: "Données de rapprochement renvoyées lors du suivi." },
            ]} />
            <Callout type="warn">
              Les deux opérations commencent en statut <IC>PENDING</IC>. Attendez le webhook signé ou interrogez l’endpoint de suivi avec la référence YookPay. Si la réponse signale un résultat incertain, ne relancez pas l’opération avant d’avoir vérifié cette référence.
            </Callout>
          </Section>

          {/* ═══ GET TRANSACTION ═══ */}
          <Section id="tx-get">
            <SectionHeading icon={Search} label="Vérifier une transaction" color="text-violet-400" />
            <p className="text-white/55 text-sm leading-relaxed">
              Consultez le statut par la référence YPY-… ou par l’identifiant numérique <IC>transactionId</IC>. Les deux endpoints acceptent une clé PayIn ou Payout et ne retournent que les transactions de votre compte.
            </p>

            <EndpointHeader method="GET" path="transaction/{reference}" title="Récupérer les détails et le statut d'une transaction par sa référence YPY-…" color="purple" />
            <CodeBlock lang="http" title="Headers" code={`GET /api/merchant/v1/transaction/YPY-M9X1A2-K7TQ HTTP/1.1\nHost: api.yookpay.com\nx-api-key: YKP_IN_votre_cle\nAccept: application/json`} />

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
              { name: "status",            type: "string",   desc: "PENDING · SUCCESS · FAILED · EXPIRED" },
              { name: "type",              type: "string",   desc: "DEPOSIT (payin) ou WITHDRAWAL (payout)." },
              { name: "amount",            type: "number",   desc: "Montant brut de la transaction." },
              { name: "netAmount",         type: "number",   desc: "Montant net après frais." },
              { name: "feeAmount",         type: "number",   desc: "Total des frais appliqués, taxes incluses lorsqu’elles s’appliquent." },
              { name: "feeRate",           type: "number",   desc: "Taux de frais appliqué." },
              { name: "currency",          type: "string",   desc: "Devise retournée par le catalogue pour le pays." },
              { name: "country",           type: "string",   desc: "Code pays (CM, SN, CI…)." },
              { name: "operator",          type: "string",   desc: "Opérateur Mobile Money." },
              { name: "phone",             type: "string",   desc: "Numéro de téléphone du client." },
              { name: "metadata",          type: "object?",  desc: "Données personnalisées passées à la création (orderId, userId…)." },
              { name: "createdAt",         type: "datetime", desc: "Horodatage de création (ISO 8601 UTC)." },
              { name: "updatedAt",         type: "datetime", desc: "Horodatage de la dernière mise à jour du statut." },
            ]} />

            <SubHeading id="tx-get-code" label="Exemples de code" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <CodeBlock lang="bash" title="cURL" code={`curl -X GET ${BASE}/api/merchant/v1/transaction/YPY-M9X1A2-K7TQ \\
  -H "x-api-key: YKP_IN_votre_cle"`} />
              <CodeBlock lang="js" title="Node.js Axios : référence" code={TRANSACTION_REFERENCE_NODE_AXIOS} />
            </div>

            <SubHeading id="tx-get-id" label="Consulter par transactionId" />
            <EndpointHeader method="GET" path="transaction/id/{transactionId}" title="Récupérer le statut avec l’identifiant numérique de la réponse" color="purple" />
            <CodeBlock lang="http" title="Headers" code={`GET /api/merchant/v1/transaction/id/412 HTTP/1.1\nHost: api.yookpay.com\nx-api-key: YKP_IN_votre_cle\nAccept: application/json`} />
            <CodeBlock lang="js" title="Node.js Axios" code={TRANSACTION_ID_NODE_AXIOS} />
            <p className="text-xs text-white/50">
              Le corps de réponse est le même que pour la recherche par référence. Une transaction inexistante ou appartenant à un autre compte retourne HTTP 404.
            </p>

            <Callout type="info">
              <strong>Cas d'usage principal :</strong> après avoir initié un payin ou payout et stocké la référence YPY-… en base de données, interrogez cet endpoint depuis votre backend pour vérifier le statut sans avoir à ouvrir le tableau de bord.
            </Callout>

            <Callout type="warn">
              <strong>Isolation par compte :</strong> une clé API ne peut accéder qu'aux transactions de son propre compte. Toute tentative d'accès à une référence ou un identifiant appartenant à un autre marchand retourne HTTP 404.
            </Callout>
          </Section>

          {/* ═══ FLOWS ═══ */}
          <Divider label="Flows de paiement" icon={Smartphone} color="text-cyan-400" />

          <Section id="flows">
            <SectionHeading icon={Smartphone} label="Flux de paiement : validation par le client" color="text-cyan-400" />
            <p className="text-white/55 text-sm leading-relaxed">
              Le champ <IC>flow</IC> indique les étapes que votre intégration doit suivre après la réponse.
            </p>

            {/* Résumé flows */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: "STANDARD", ops: "Confirmation sur téléphone", desc: "Le client suit les instructions retournées pour confirmer le paiement." },
                { id: "OTP",      ops: "Code à usage unique",         desc: "Suivez le mode et le code indiqués par le catalogue." },
                { id: "WAVE",     ops: "Lien de paiement",            desc: "Retournez le smsLink fourni à votre interface client." },
              ].map(f => (
                <div key={f.id} className="docs-flow-summary">
                  <p className="font-semibold">{f.id}</p>
                  <p className="text-[11px] opacity-70 font-medium">{f.ops}</p>
                  <p className="text-xs opacity-60 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>

            {/* STANDARD */}
            <div id="flows-standard" className="scroll-mt-24 space-y-4 pt-4">
              <h3 className="text-base font-bold text-emerald-300 border-b border-emerald-500/20 pb-2">STANDARD : validation sur le téléphone</h3>
              <p className="text-white/50 text-sm leading-relaxed">
                Après l’appel à <IC>/payin</IC>, le client suit les instructions affichées sur son téléphone pour confirmer le paiement.
              </p>
              <ReqRes
                request={<CodeBlock lang="json" title="Requête STANDARD (MTN)" code={PAYIN_BODY} />}
                response={<CodeBlock lang="json" title="Réponse : flow STANDARD" code={PAYIN_RESP_STANDARD} />}
              />
              <Callout type="ok">
                Après l’appel, suivez le résultat avec le webhook marchand ou l’endpoint de statut.
              </Callout>
            </div>

            {/* OTP */}
            <div id="flows-otp" className="scroll-mt-24 space-y-4 pt-6">
              <h3 className="text-base font-bold text-orange-300 border-b border-orange-500/20 pb-2">OTP / USSD : validation par code</h3>
              <p className="text-white/50 text-sm leading-relaxed">
                Consultez <IC>GET /api/merchant/v1/catalog</IC> avant le paiement. Une route qui exige un code expose <IC>payin.otp.required</IC>, son <IC>mode</IC> et, pour l’USSD, son <IC>ussdCode</IC>.
              </p>
              <div className="space-y-3 text-sm text-white/55 leading-relaxed">
                <p><strong className="text-white/75">mode = MANUAL :</strong> affichez le code <IC>ussdCode</IC> renvoyé par le catalogue. Le client le compose sur son téléphone, puis saisit le code reçu dans votre formulaire.</p>
                <p><strong className="text-white/75">mode = API :</strong> appelez <IC>POST /api/merchant/v1/otp</IC> avec la clé PayIn. Le code est envoyé au numéro; demandez au client de vous le communiquer.</p>
                <p>Dans les deux cas, transmettez le code dans <IC>omOtp</IC> à <IC>/payin</IC>. Ne l’envoyez pas si le catalogue ne l’exige pas.</p>
              </div>

              <p className="text-xs text-white/45">
                Exemples de consignes OTP par pays. Le catalogue actif de votre compte reste la référence; ne réutilisez pas un code pour un autre pays.
              </p>
              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead><tr><th>Pays</th><th>Opérateur</th><th>Mode</th><th>Instruction</th></tr></thead>
                  <tbody>
                    <tr><td>Burkina Faso</td><td>ORANGE</td><td>MANUAL</td><td><IC>*144*4*6*montant#</IC></td></tr>
                    <tr><td>Côte d’Ivoire</td><td>ORANGE</td><td>MANUAL</td><td><IC>#144*82#</IC></td></tr>
                    <tr><td>Sénégal</td><td>ORANGE</td><td>MANUAL</td><td><IC>#144*391#</IC></td></tr>
                    <tr><td>Burkina Faso</td><td>WLIGDICASH</td><td>API</td><td><IC>POST /api/merchant/v1/otp</IC></td></tr>
                  </tbody>
                </table>
              </div>

              <CodeBlock lang="json" title="PayIn avec le code saisi par le client" code={PAYIN_BODY_OTP} />
              <CodeBlock lang="json" title="Réponse sans code : OtpRequired" code={OTP_REQUIRED_RESPONSE} />
              <CodeBlock lang="http" title="Demander un code lorsque mode = API" code={OTP_API_REQUEST} />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <CodeBlock lang="json" title="Réponse : 202 Accepted" code={OTP_API_RESPONSE} />
                <CodeBlock lang="js" title="Node.js Axios : demander un code" code={OTP_NODE_AXIOS} />
              </div>
              <CodeBlock lang="js" title="Node.js Axios : envoyer omOtp au PayIn" code={NODE_PAYIN_OTP} />
              <Callout type="warn">
                Un code OTP est temporaire et à usage unique. Ne le stockez pas et ne le demandez que si <IC>payin.otp.required</IC> est vrai.
              </Callout>
            </div>

            {/* WAVE */}
            <div id="flows-wave" className="scroll-mt-24 space-y-4 pt-6">
              <h3 className="text-base font-bold text-blue-300 border-b border-blue-500/20 pb-2">Wave : redirection avec le lien retourné</h3>
              <p className="text-white/50 text-sm leading-relaxed">
                Vérifiez d’abord que Wave apparaît comme actif dans le catalogue. Quand la réponse PayIn contient <IC>flow: "WAVE"</IC> et <IC>smsLink</IC>, transmettez ce lien à votre interface client pour ouvrir la page de paiement.
              </p>

              <ReqRes
                request={<CodeBlock lang="json" title="Requête Wave (CI)" code={PAYIN_BODY_WAVE} />}
                response={<CodeBlock lang="json" title="Réponse : flow WAVE et smsLink" code={PAYIN_RESP_WAVE} />}
              />
              <CodeBlock lang="js" title="Node.js Axios : récupérer le smsLink" code={NODE_PAYIN_WAVE} />
              <Callout type="info">
                Ne construisez pas l’URL et ne supposez pas sa durée de validité. Utilisez le <IC>smsLink</IC> exact renvoyé par YookPay, puis suivez la transaction par webhook ou par endpoint de statut.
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
                { title: "Zéro intégration",    desc: "Créez le lien depuis le tableau de bord. Partagez-le par SMS, WhatsApp, email ou QR code." },
                { title: "Multi-pays",          desc: "Un seul lien accepte tous vos pays cibles : CI, CM, SN, CD. Le client choisit son pays." },
                { title: "Prix fixe ou libre",  desc: "Prix fixe pour une commande précise, ou laissez le client saisir le montant (don, abonnement)." },
              ].map(f => (
                <div key={f.title} className="docs-feature-summary">
                  <p className="font-semibold">{f.title}</p>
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
              La page YookLink guide le client à travers les étapes de paiement.
            </Callout>

            <ParamTable rows={[
              { name: "amount",    type: "number",  req: true,  desc: 'Montant à payer. Si le lien est en "Prix fixe", doit correspondre exactement.', ex: "5000" },
              { name: "country",   type: "string",  req: true,  desc: "Code pays du client (doit faire partie des pays autorisés sur le lien).",        ex: "CM" },
              { name: "operator",  type: "string",  req: true,  desc: "Opérateur Mobile Money du client.",                                               ex: "MTN" },
              { name: "phone",     type: "string",  req: true,  desc: "Numéro Mobile Money du client, avec indicatif pays.",                             ex: "237687194830" },
              { name: "customerName", type: "string", req: true, desc: "Nom du client, obligatoire.", ex: "Jane Doe" },
              { name: "email", type: "string", req: true, desc: "Adresse email du client, obligatoire.", ex: "jane@example.com" },
              { name: "feeBearer", type: "string",  req: false, desc: '"SENDER" ou "RECIPIENT" (défaut : RECIPIENT). Le client supporte généralement les frais.', ex: "RECIPIENT" },
              { name: "omOtp",    type: "string",  req: false, desc: "Code à usage unique, uniquement si le parcours de validation actif le demande.", ex: "123456" },
            ]} />

            <ReqRes
              request={<CodeBlock lang="json" title="Corps envoyé" code={PL_PAY_BODY} />}
              response={<CodeBlock lang="json" title="Réponse 201" code={PL_PAY_RESP} />}
            />

            <RespTable rows={[
              { name: "transaction.id",      type: "integer", desc: "ID de la transaction. Utilisez-le pour le polling de statut." },
              { name: "transaction.status",  type: "string",  desc: '"PENDING", "SUCCESS", "FAILED" ou "EXPIRED" selon la confirmation reçue par YookPay.' },
              { name: "flow",                type: "string",  desc: '"STANDARD", "OTP", "WAVE", "QMONEY" ou "SOFTPAY". Indique le mécanisme déclenché.' },
              { name: "smsLink",             type: "string?", desc: 'URL Wave si flow = "WAVE". Redirigez le client vers cette URL.' },
              { name: "paymentLink",         type: "string?", desc: "Lien externe retourné par le parcours actif. Redirigez le client lorsqu’il est présent." },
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
            <SectionHeading icon={Bell} label="Notifications webhook" color="text-amber-400" />
            <p className="text-white/55 text-sm leading-relaxed">
              YookPay utilise le même événement <IC>transaction.status_update</IC> pour les deux opérations. <IC>data.type</IC> distingue un encaissement <IC>DEPOSIT</IC> d’un retrait <IC>WITHDRAWAL</IC>; une même URL peut recevoir les deux.
            </p>

            <SubHeading id="notif-webhook-payload" label="Corps des notifications" />
            <p className="text-white/50 text-sm leading-relaxed">
              L’URL <IC>notificationUrl</IC> du PayIn ou Payout remplace l’URL par défaut enregistrée dans <strong className="text-white/70">Paramètres → Webhooks marchands</strong>. YookPay envoie un POST JSON à chaque mise à jour de statut.
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <CodeBlock lang="json" title="PayIn : data.type = DEPOSIT" code={MERCHANT_WEBHOOK_DEPOSIT} />
              <CodeBlock lang="json" title="Payout : data.type = WITHDRAWAL" code={MERCHANT_WEBHOOK_PAYOUT} />
            </div>
            <RespTable rows={[
              { name: "event", type: "string", desc: "Nom stable de l’événement : transaction.status_update." },
              { name: "data.type", type: "string", desc: "DEPOSIT pour PayIn; WITHDRAWAL pour Payout." },
              { name: "data.reference", type: "string", desc: "Référence YookPay à associer à votre commande." },
              { name: "data.status", type: "string", desc: "PENDING, SUCCESS, FAILED ou EXPIRED selon le statut transmis." },
              { name: "data.amount / netAmount / fee", type: "string", desc: "Montants en chaîne dans la devise indiquée par currency." },
            ]} />

            <SubHeading id="notif-signature" label="Vérifier la signature HMAC-SHA256" />
            <p className="text-white/50 text-sm leading-relaxed">
              Dans <strong className="text-white/70">Paramètres → Webhooks marchands</strong>, créez votre secret individuel. Copiez-le dans une variable serveur, par exemple <IC>YOOKPAY_WEBHOOK_SECRET</IC>. Vous pouvez le renouveler; l’ancien secret cesse alors immédiatement de valider les nouveaux envois.
            </p>
            <CodeBlock lang="http" title="Headers reçus" code={WEBHOOK_HEADERS} />
            <CodeBlock lang="js" title="Node.js Express : vérifier la signature" code={NODE_WEBHOOK_VERIFY} />
            <Callout type="info">
              Calculez le HMAC sur les octets exacts du corps HTTP avant tout parsing JSON. Utilisez une comparaison à temps constant. Montez la route webhook avant le middleware général <IC>express.json()</IC>.
            </Callout>

            <SubHeading id="notif-idempotency" label="Éviter les traitements en double" />
            <p className="text-white/50 text-sm leading-relaxed">
              Votre endpoint doit être idempotent. Enregistrez atomiquement une clé unique composée de <IC>reference</IC>, <IC>type</IC> et <IC>status</IC>, puis appliquez le changement commercial une seule fois. Une notification répétée déjà enregistrée reçoit une réponse 2xx sans recréditer le client.
            </p>
            <CodeBlock lang="javascript" title="Clé de déduplication conseillée" code={`const dedupeKey = \`\${data.reference}:\${data.type}:\${data.status}\`;\n// Placez dedupeKey dans une colonne avec contrainte UNIQUE.\n// Insérez la clé et mettez à jour votre commande dans la même transaction.`} />
            <Callout type="warn">
              Vérifiez la signature et comparez référence, type, montant, devise et statut à votre commande avant toute action financière. Le statut HTTP du callback ne signifie pas que le paiement est réussi.
            </Callout>
            <p className="text-sm text-white/50 leading-relaxed">
              YookPay ne garantit pas de calendrier de nouvelles tentatives automatiques. Si votre serveur était indisponible, gardez la transaction en attente et réconciliez-la avec <IC>GET /api/merchant/v1/transaction/{"{reference}"}</IC> ou <IC>GET /api/merchant/v1/transaction/id/{"{transactionId}"}</IC>. Répondez 2xx après l’enregistrement durable; retournez une erreur si le traitement n’a pas été sauvegardé.
            </p>

            <SubHeading id="notif-how" label="Suivre une transaction" />
            <p className="text-sm text-white/50 leading-relaxed">
              Utilisez le webhook pour recevoir les changements, l’endpoint de statut pour réconcilier une transaction, et le tableau de bord pour la consulter manuellement. Ne considérez que <IC>SUCCESS</IC> comme une confirmation de paiement.
            </p>
          </Section>

          {/* ═══ STATUSES ═══ */}
          <Section id="statuses">
            <SectionHeading icon={Clock} label="Statuts de transaction" color="text-cyan-400" />
            <p className="text-white/50 text-sm">Cycle de vie d'une transaction YookPay :</p>
            <div className="space-y-3">
              {[
                { s: "PENDING",  c: "text-yellow-400 border-yellow-500/25 bg-yellow-500/5",  desc: "État initial retourné par l'API. La transaction est en cours; suivez son statut avec le webhook ou l’endpoint dédié." },
                { s: "SUCCESS",  c: "text-green-400 border-green-500/25 bg-green-500/5",     desc: "Transaction confirmée. Payin : votre wallet est crédité du netAmount. Payout : le destinataire reçoit le montant indiqué." },
                { s: "FAILED",   c: "text-red-400 border-red-500/25 bg-red-500/5",           desc: "La transaction n’a pas abouti. Pour un payout, le montant débité est automatiquement remboursé." },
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
                    ["400", "ValidationError",   "user_id absent ou invalide",                      "Envoyez l’identifiant public à 9 chiffres de votre compte YookPay."],
                    ["403", "MerchantIdentityMismatch", "user_id ne correspond pas au propriétaire de la clé", "Utilisez la clé du compte YookPay identifié dans le corps."],
                    ["400", "ValidationError",   "Pays ou opérateur non supporté",                   "Vérifiez les valeurs exactes dans le tableau Pays & Opérateurs."],
                    ["503", "ServiceNotAvailable", "Opération indisponible pour ces paramètres", "Vérifiez les valeurs pays/opérateur et contactez le support YookPay."],
                    ["429", "TooManyRequests",    "Limite de requêtes dépassée",                      "Réduisez la fréquence des appels puis réessayez."],
                    ["400", "InsufficientFunds", "Solde wallet insuffisant (payout)",                 "Rechargez votre wallet YookPay avant de relancer."],
                    ["400", "WalletNotFound",    "Wallet dans cette devise introuvable",             "Contactez le support pour ouvrir un wallet dans la devise souhaitée."],
                    ["500", "PayinFailed",       "Échec du traitement de l'encaissement",            "Réessayez plus tard. Contactez le support si le problème persiste."],
                    ["500", "PayoutFailed",      "Échec du traitement du retrait",                    "Le wallet sera remboursé automatiquement. Réessayez plus tard."],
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
            <SectionHeading icon={Globe} label="Pays, opérateurs et frais" color="text-emerald-400" />
            <p className="text-white/50 text-sm leading-relaxed">
              Utilisez le catalogue marchand pour connaître les routes actives et les frais effectifs de votre compte. Il se met à jour selon les routes disponibles.
            </p>
            <SubHeading id="catalog" label="GET /catalog : routes et frais actifs" />
            <p className="text-sm text-white/55 leading-relaxed">
              Cet endpoint requiert une clé API PayIn ou Payout. Il retourne, par pays, la devise, les opérateurs actuellement actifs, les types d’opération et le taux total appliqué à votre compte, taxes incluses lorsqu’elles s’appliquent. Il ne retourne pas de détails internes de traitement.
            </p>
            <EndpointHeader method="GET" path="catalog" title="Lister les routes et frais disponibles pour votre compte" color="purple" />
            <CodeBlock lang="http" title="Headers" code={`GET /api/merchant/v1/catalog HTTP/1.1\nHost: api.yookpay.com\nx-api-key: YKP_IN_votre_cle\nAccept: application/json`} />
            <CodeBlock lang="js" title="Node.js Axios" code={CATALOG_NODE_AXIOS} />
            <CodeBlock lang="json" title="Réponse : structure du catalogue" code={CATALOG_RESPONSE} />
            <RespTable rows={[
              { name: "countries", type: "object", desc: "Pays présents dans le catalogue actif de votre compte." },
              { name: "currency", type: "string", desc: "Devise utilisée par le pays pour les transactions marchandes." },
              { name: "operators", type: "object", desc: "Opérateurs actifs; chaque entrée peut contenir payin, payout ou les deux." },
              { name: "payin.feeRate", type: "number", desc: "Taux total appliqué aux encaissements, taxes incluses lorsqu’elles s’appliquent." },
              { name: "payout.feeRate", type: "number", desc: "Taux total appliqué aux retraits, taxes incluses lorsqu’elles s’appliquent." },
              { name: "minFee / maxFee", type: "number?", desc: "Plancher et plafond éventuel du frais, exprimés dans la devise du pays." },
              { name: "payin.otp", type: "object?", desc: "Instructions OTP si la route active en publie : required, mode et ussdCode." },
            ]} />
            <Callout type="info">
              Les taux du catalogue sont les frais totaux de votre compte, sans ventilation interne. La réponse de chaque transaction reste la référence pour son <IC>feeAmount</IC> exact.
            </Callout>

            <p className="text-white/50 text-sm leading-relaxed">
              Les tableaux suivants donnent des exemples de codes pays et opérateurs. Ils ne remplacent pas le catalogue dynamique, qui fait foi pour votre compte.
            </p>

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
                        <td className="px-4 py-3 whitespace-nowrap">{c.name}</td>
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
                        <td className="px-4 py-3 whitespace-nowrap">{c.name}</td>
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
                        <td className="px-4 py-3 whitespace-nowrap">{c.name}</td>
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
                <span className="text-xs font-bold uppercase tracking-widest text-sky-400 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20">Autres devises</span>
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
                        <td className="px-4 py-3 whitespace-nowrap">{c.name}</td>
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
                           {c.name}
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
                  a: "La transaction nécessite un délai de confirmation. Suivez son statut avec votre webhook marchand ou l’endpoint de statut.",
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
                  a: "Le numéro doit être actif sur l’opérateur indiqué et dans le pays correspondant. Un numéro inactif ou suspendu peut entraîner un échec.",
                },
                {
                  q: "Quelle devise utiliser pour le montant ?",
                  a: "La devise est renvoyée dans le catalogue et dans la réponse de transaction. Ne déduisez pas la devise à partir du seul code pays. Envoyez un montant entier dans cette devise.",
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
                {
                  q: "Comment lire les frais et les taxes ?",
                  a: "feeRate est le taux total appliqué et feeAmount est le montant exact des frais. Quand une taxe s’applique, elle est calculée sur les frais marchands avant taxe, puis incluse dans ces totaux; l’API ne retourne pas de champ de taxe séparé.",
                },
                {
                  q: "Un même webhook peut-il recevoir PayIn et Payout ?",
                  a: "Oui. Les deux utilisent transaction.status_update. Lisez data.type : DEPOSIT correspond au PayIn et WITHDRAWAL au Payout.",
                },
                {
                  q: "Comment éviter de traiter deux fois un webhook ?",
                  a: "Enregistrez reference, type et status avec une contrainte unique et appliquez la mise à jour commerciale dans la même transaction. Un doublon déjà enregistré ne doit pas recréditer une commande.",
                },
                {
                  q: "Puis-je retrouver une transaction avec son ID numérique ?",
                  a: "Oui. Utilisez GET /api/merchant/v1/transaction/id/{transactionId}, ou recherchez par référence avec GET /api/merchant/v1/transaction/{reference}.",
                },
                {
                  q: "YookPay renvoie-t-il automatiquement un webhook échoué ?",
                  a: "Aucun calendrier de nouvelles tentatives automatiques n’est garanti. Gardez votre transaction en attente et consultez l’endpoint de statut si le callback n’a pas été reçu.",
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
