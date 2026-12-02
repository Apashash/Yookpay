import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "generated-artifacts", "pawapay-due-diligence-final");
const date = "2 December 2026";
const colors = { lime: "#D6EC8D", limeInk: "#637C1D", ink: "#20251F", gray: "#626A5F", line: "#E1E5DC", soft: "#EFF7D4" };

fs.mkdirSync(outDir, { recursive: true });
const ashLogoPath = path.join(outDir, "ashtechpay-logo-cropped.png");
const crop = spawnSync("magick", [
  path.join(root, "attached_assets", "IMG_1051_1796206314247.png"),
  "-crop", "890x445+80+290", "+repage", ashLogoPath
], { encoding: "utf8" });
if (crop.status !== 0 || !fs.existsSync(ashLogoPath)) {
  throw new Error(`Could not prepare AshTech Pay logo: ${crop.stderr || crop.stdout}`);
}
const signatureSource = path.join(root, "attached_assets", "IMG_2776_1796212481885.jpeg");
const stampSource = path.join(root, "attached_assets", "IMG_2775_1796212481885.jpeg");
const signatureMaskPath = path.join(outDir, "signature-mask.png");
const signaturePath = path.join(outDir, "manager-signature.png");
const stampMaskPath = path.join(outDir, "stamp-blue-mask.png");
const stampCirclePath = path.join(outDir, "stamp-circle-mask.png");
const stampCombinedMaskPath = path.join(outDir, "stamp-combined-mask.png");
const stampPath = path.join(outDir, "ashtech-company-stamp.png");
const signatureMask = spawnSync("magick", [
  signatureSource, "-fx", "((b-r>0.07)&&(b-g>0.03)&&(b<0.76))?min(1,(b-r)*5):0", signatureMaskPath
], { encoding: "utf8" });
const signatureImage = spawnSync("magick", [
  signatureMaskPath, "-alpha", "copy", "-fill", "#263c83", "-colorize", "100%", "+channel",
  "-trim", "+repage", "-bordercolor", "none", "-border", "12", signaturePath
], { encoding: "utf8" });
const stampMask = spawnSync("magick", [
  stampSource, "-fx", "((b-r>0.03)&&(b-g>0.015)&&(b<0.85))?min(1,(b-r)*4):0", stampMaskPath
], { encoding: "utf8" });
const stampCircle = spawnSync("magick", [
  "-size", "1170x1194", "xc:black", "-fill", "white", "-draw", "circle 595,590 595,35", stampCirclePath
], { encoding: "utf8" });
const stampMaskCombine = spawnSync("magick", [
  stampMaskPath, stampCirclePath, "-compose", "Multiply", "-composite", stampCombinedMaskPath
], { encoding: "utf8" });
const stampImage = spawnSync("magick", [
  stampCombinedMaskPath, "-alpha", "copy", "-fill", "#263c83", "-colorize", "100%", "+channel",
  "-trim", "+repage", "-bordercolor", "none", "-border", "12", stampPath
], { encoding: "utf8" });
for (const [label, result, file] of [
  ["signature mask", signatureMask, signatureMaskPath],
  ["signature image", signatureImage, signaturePath],
  ["stamp mask", stampMask, stampMaskPath],
  ["stamp circle", stampCircle, stampCirclePath],
  ["combined stamp mask", stampMaskCombine, stampCombinedMaskPath],
  ["company stamp", stampImage, stampPath]
]) {
  if (result.status !== 0 || !fs.existsSync(file)) {
    throw new Error(`Could not prepare ${label}: ${result.stderr || result.stdout}`);
  }
}
const yookLogo = fs.readFileSync(path.join(root, "artifacts/yookpay/public/logo.png")).toString("base64");
const ashLogo = fs.readFileSync(ashLogoPath).toString("base64");
const signature = fs.readFileSync(signaturePath).toString("base64");
const stamp = fs.readFileSync(stampPath).toString("base64");

const docs = [
  {
    name: "01_AML_CFT_Policy.pdf",
    title: "AML/CFT Policy and Procedures",
    subtitle: "ASHTECH SARL",
    signoff: true,
    sections: [
      ["1. Purpose", [
        { type: "p", text: "This policy sets out the AML/CFT risk controls for ASHTECH SARL’s payment technology services. AshTech Pay serves individual users, while YookPay is the business-facing platform for merchants. Neither is a bank; payment transactions are executed by third-party providers authorised in their respective jurisdictions." }
      ]],
      ["2. Governance and responsibility", [
        { type: "p", text: "ASHTECH SARL operates with a lean structure. Mfouapon Alassa Assan is the designated MLRO and sole operator, and coordinates operational implementation, internal escalation, and maintenance of the compliance framework." }
      ]],
      ["3. Customer and merchant due diligence", [
        { type: "p", text: "Current merchant checks include reviewing the representative’s identity card, company registration and legal status, signed merchant agreements and relevant signed/stamped documents, the merchant’s activity against activities AshTech Pay does not accept, and the submitted website links and domain." },
        { type: "p", text: "Additional risk-based checks may include tax identification, constitutional documents, beneficial-owner information, and source-of-funds information, according to the risk profile and payment-provider requirements." }
      ]],
      ["4. Enhanced Due Diligence", [
        { type: "p", text: "Higher-risk customers, unusual business models, complex ownership structures, higher transaction volumes, or other risk indicators should trigger enhanced review, additional documentation, and approval or restrictions appropriate to the risk and the relevant provider’s requirements." },
        { type: "p", text: "The two merchants require enhanced review: Simix sells temporary virtual numbers used to receive verification SMS; Biz-transPay announces cryptocurrency collections and Mobile Money disbursements." }
      ]],
      ["5. Sanctions, PEP and adverse media screening", [
        { type: "p", text: "Apply sanctions and PEP screening where required by applicable law, provider terms, and the risk framework. Document each screening and verify and escalate potential matches before taking action." }
      ]],
      ["6. Transaction monitoring", [
        { type: "p", text: "The MLRO follows payment platforms, transaction status, and Pay-In/Pay-Out operations. Transaction reviews should identify unusual patterns, rapid movement of funds, abnormal behaviour, and activity inconsistent with the merchant’s declared business, with alerts and decisions documented." }
      ]],
      ["7. Suspicious activity escalation", [
        { type: "p", text: "The MLRO reviews material concerns, records the evidence and decision, and determines appropriate restrictions, partner escalation, or reporting steps under applicable law and contractual obligations." }
      ]],
      ["8. Prohibited activity", [
        { type: "p", text: "ASHTECH SARL should not knowingly onboard or process prohibited or unlawful activities, including fraud, scams, Ponzi schemes, prohibited MLM structures, illegal goods or services, or other activity that a payment partner classifies as unacceptable." }
      ]],
      ["9. Record keeping and confidentiality", [
        { type: "p", text: "KYC/KYB records, transaction information, reviews, and compliance decisions should be stored securely, with access limited to authorised persons. Applicable retention periods must be confirmed with qualified counsel and the relevant providers." }
      ]],
      ["10. Training and review", [
        { type: "p", text: "The MLRO has completed online learning in AML/CFT, KYC/KYB, transaction monitoring, and digital-payment risk management. Review this policy periodically and after material changes to the business, risk profile, provider requirements, or applicable law." }
      ]]
    ]
  },
  {
    name: "02_Submerchant_Onboarding_KYC_KYB_Policy.pdf",
    title: "Sub-Merchant Onboarding / KYC-KYB Policy",
    subtitle: "ASHTECH SARL",
    signoff: true,
    sections: [
      ["1. Scope", [
        { type: "p", text: "This policy describes the steps for verifying a corporate merchant before activation on YookPay, ASHTECH SARL’s business-facing platform." }
      ]],
      ["2. Merchant submission and onboarding steps", [
        { type: "ol", items: [
          "YookPay provides the merchant application and the official submission channel. The applicant completes the form and sends the requested information and documents through that channel.",
          "The application identifies the legal and trading names, registration details, address, tax ID where applicable, authorised representative and contact details, website/domain, products or services, countries of operation, expected payment flows, and estimated volumes.",
          "The merchant submits company registration and legal-status documents and the representative’s identity card. Additional documents about directors or beneficial owners, tax, business address, or source of funds are requested when required by risk or payment-provider rules.",
          "YookPay checks that the submission is complete, confirms receipt, and requests missing or corrected items. The application remains pending while required information or documents are outstanding.",
          "YookPay sends the merchant agreement for review. The merchant signs and stamps it where applicable, then returns it through the official submission channel. ASHTECH SARL checks the signed copy, countersigns where required, and retains the completed agreement.",
          "ASHTECH SARL completes the business, identity, website, activity, and risk reviews. YookPay activates the merchant only after the required checks, agreement, internal approval, and applicable provider acceptance are complete."
        ]}
      ]],
      ["3. Corporate verification", [
        { type: "p", text: "Review business registration documents and legal status. Request tax identification/NIU, constitutional documents, proof of business address, authorised representative details, or beneficial-owner information according to the case and provider requirements." }
      ]],
      ["4. Identity and beneficial ownership", [
        { type: "p", text: "Review the representative’s identity card. Verify directors, authorised representatives, and beneficial owners where required by law, risk, or provider terms, and retain the evidence." }
      ]],
      ["5. Website and business validation", [
        { type: "p", text: "Check the merchant’s submitted website links and domain and review the business activity against activities AshTech Pay does not accept. Review products, customer-facing information, pricing, contact details, and terms for consistency with the application." }
      ]],
      ["6. Risk assessment", [
        { type: "p", text: "Assess business sector, geography, ownership, expected volumes, product or service, payment patterns, beneficiaries, and provider-specific requirements. Record the risk factors and approval rationale." }
      ]],
      ["7. Screening", [
        { type: "p", text: "Screen relevant persons and entities for sanctions and PEP risk when required by applicable law, risk, or provider terms. Document screening and resolution of potential matches." }
      ]],
      ["8. Approval, rejection and restrictions", [
        { type: "p", text: "The MLRO or authorised management decision-maker should approve, conditionally approve, request additional information, restrict, or reject an application. Higher-risk cases should receive enhanced review. The required merchant agreement must be signed, and provider acceptance must be confirmed before the relevant payment flow is activated." }
      ]],
      ["9. Ongoing monitoring", [
        { type: "p", text: "Follow payment operations and transaction status. Monitor activity against the merchant profile, record alerts and decisions, and conduct periodic reviews. Document monitoring thresholds and escalation steps." }
      ]],
      ["10. Documentation", [
        { type: "p", text: "Retain the completed merchant agreement, onboarding decision, supporting evidence, website/domain review, missing items, partner approval, and any conditions securely for the period required by applicable law and provider terms." }
      ]],
      ["Current onboarding checks", [
        { type: "callout", text: "Identity card review · company registry/status review · signed agreement and signed/stamped documents · business activity review against AshTech Pay exclusions · website, link, and domain checks." }
      ]]
    ]
  },
  {
    name: "03_Permissible_Prohibited_Activities_Policy.pdf",
    title: "Permissible and Prohibited Activities Policy",
    subtitle: "ASHTECH SARL",
    signoff: true,
    compact: true,
    sections: [
      ["1. Purpose", [
        { type: "p", text: "This policy defines activities ASHTECH SARL may consider supporting and activities that are prohibited or subject to enhanced review. A business may be supported only when lawful, understood, documented, and accepted by each payment provider involved." }
      ]],
      ["2. Generally permissible activities", [
        { type: "ul", items: [
          "Lawful e-commerce and retail sales.",
          "Legitimate digital products and services.",
          "Software, technology, and professional services.",
          "Education and other lawful consumer services.",
          "Other legitimate businesses approved following KYC/KYB and risk assessment."
        ]}
      ]],
      ["3. Prohibited activities", [
        { type: "ul", items: [
          "Fraud, scams, impersonation, or deceptive schemes.",
          "Ponzi, pyramid, or prohibited MLM schemes.",
          "Illegal goods, illegal services, or unlawful marketplaces.",
          "Transactions designed to evade sanctions, AML controls, or legal requirements.",
          "Activities involving stolen financial information or payment instruments.",
          "Unlicensed or otherwise unlawful financial services where licensing is required.",
          "Any business that ASHTECH SARL or a payment partner classifies as unacceptable."
        ]}
      ]],
      ["4. Restricted / enhanced-review activities", [
        { type: "p", text: "Higher-risk sectors may require extra due diligence, licences, limits, or written provider approval, depending on law and risk." },
        { type: "p", text: "Flow Digital SARLU / Simix sells temporary numbers for SMS verification; review sourcing, abuse, and circumvention risks." },
        { type: "p", text: "Biztechsarlu / Biz-transPay collects cryptocurrency and disburses Mobile Money; confirm funds flows, beneficiaries, assets/networks, and provider approval." }
      ]],
      ["5. Monitoring and enforcement", [
        { type: "p", text: "ASHTECH SARL may restrict, suspend, or terminate processing where an activity becomes prohibited, is materially misrepresented, raises unresolved risk, or conflicts with applicable requirements or provider terms." }
      ]]
    ]
  },
  {
    name: "04_Active_Corporate_Merchants.pdf",
    title: "Active Corporate Merchants",
    subtitle: "YookPay · Corporate Merchant Register",
    status: "ACTIVE MERCHANT LIST",
    signoff: true,
    sections: [
      ["Merchant overview", [
        { type: "p", text: "AshTech Pay serves 231 individual users. YookPay serves two active business merchants." }
      ]],
      ["1. Flow Digital SARLU", [
        { type: "table", headers: ["Field", "Information provided"], rows: [
          ["Website / trading name", "Simix — https://simix.site"],
          ["Business category", "Virtual-number sales and SMS verification-code receipt service."],
          ["Business description", "Customers select a third-party service, purchase a temporary virtual number, and receive the verification code on the website. The company says the service lists 500+ services and aims to reach 54 African countries."],
          ["Payment methods described", "Mobile Money, including Orange Money, MTN, Wave, and Moov Money, depending on availability."],
          ["Status", "Active."],
          ["Risk note", "Enhanced review is appropriate due to potential use to bypass third-party verification requirements, abuse, and provider restrictions."]
        ]}
      ]],
      ["2. Biztechsarlu", [
        { type: "table", headers: ["Field", "Information provided"], rows: [
          ["Website / trading name", "Biz-transPay — https://biz-transpay.com"],
          ["Business category", "Online sales and payment platform for creators, merchants, service providers, developers, and entrepreneurs."],
          ["Business description", "Creates and shares offers, sells digital products, tracks sales, collects payments including cryptocurrency, and makes Mobile Money disbursements."],
          ["Status", "Active."],
          ["Risk note", "Clarify crypto assets/networks, source and destination of funds, intermediary role, third-party beneficiaries, and payout controls."]
        ]}
      ]],
      ["Current onboarding checks", [
        { type: "ul", items: [
          "Review of the representative’s identity card.",
          "Review of company registration documents and legal status.",
          "Signed merchant agreement and signed/stamped documents where applicable.",
          "Review of the activity against activities AshTech Pay does not accept.",
          "Review of submitted links, websites, and domains."
        ]}
      ]]
    ]
  },
  {
    name: "05_Platform_URL_for_Review.pdf",
    title: "Platform Profile and URL for Review",
    subtitle: "YookPay platform information",
    status: "PLATFORM PROFILE",
    sections: [
      ["Platform information", [
        { type: "table", headers: ["Field", "Information"], rows: [
          ["Platform URL for review", "https://yookpay.com"],
          ["Associated business domain", "https://ashtechpay.com"],
          ["Operator", "ASHTECH SARL, Cameroon"],
          ["Commercial registration", "RC/FBOT/2026/B/06"],
          ["Tax ID (NIU)", "M022618405800Y"],
          ["Business role", "Technology platform for payment integration and orchestration; not a bank."]
        ]}
      ]],
      ["Platform overview", [
        { type: "p", text: "AshTech Pay serves individual users; YookPay is the business-facing platform for merchants. YookPay connects merchants with third-party payment providers and supports deposits/Pay-Ins, withdrawals/Pay-Outs, certain local-currency and USDT wallet exchanges, and payment links or hosted payment pages." },
        { type: "p", text: "ASHTECH SARL is not a bank. Payment transactions are executed by third-party providers authorised in their respective jurisdictions. Availability depends on country, account, transaction type, and provider terms." }
      ]],
      ["Merchant profile", [
        { type: "p", text: "Current portfolio: 231 individual users on AshTech Pay and two active business merchants on YookPay. Merchant names, websites, and business descriptions are listed in the Active Corporate Merchants PDF." }
      ]]
    ]
  },
  {
    name: "06_MLRO_CV_Mfouapon_Alassa_Assan.pdf",
    title: "MLRO Curriculum Vitae",
    subtitle: "Mfouapon Alassa Assan · ASHTECH SARL",
    resume: true
  }
];

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function logosCss() {
  return `
    .brands { display:flex; align-items:center; gap:12px; border-bottom:2px solid ${colors.lime}; padding-bottom:6px; }
    .brand-yook { display:flex; align-items:center; gap:5px; font-size:8pt; font-weight:700; }
    .mark { display:inline-flex; flex:none; align-items:center; justify-content:center; overflow:hidden; border-radius:28%; background:${colors.lime}; }
    .mark>span { width:80%; height:80%; background:#171717; -webkit-mask-image:url("data:image/png;base64,${yookLogo}"); mask-image:url("data:image/png;base64,${yookLogo}"); -webkit-mask-size:contain; mask-size:contain; -webkit-mask-position:center; mask-position:center; -webkit-mask-repeat:no-repeat; mask-repeat:no-repeat; }
    .brand-yook .mark { width:23px; height:23px; }
    .ash-logo { width:83px; height:40px; object-fit:contain; }
  `;
}

function renderBlock(block) {
  if (block.type === "p") return `<p>${esc(block.text)}</p>`;
  if (block.type === "callout") return `<div class="callout">${esc(block.text)}</div>`;
  if (block.type === "ul") return `<ul>${block.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  if (block.type === "ol") return `<ol>${block.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`;
  if (block.type === "table") return `<table><thead><tr>${block.headers.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${block.rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  return "";
}

function renderResume() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>MLRO CV — Mfouapon Alassa Assan</title><style>
    @page{size:A4;margin:13mm 16mm 12mm}*{box-sizing:border-box}body{margin:0;color:${colors.ink};font:9.2pt/1.38 Arial,"DejaVu Sans",sans-serif}
    ${logosCss()}
    .brands .ash-logo{width:90px;height:42px}.identity{display:flex;justify-content:space-between;align-items:flex-end;gap:15px;padding:12px 0 8px}
    h1{font-size:23pt;line-height:1.08;letter-spacing:-.03em;margin:0}.headline{font-size:10.5pt;color:${colors.limeInk};font-weight:700;margin:5px 0 0}
    .org{font-size:7.5pt;color:${colors.gray};text-align:right;line-height:1.4}.summary{background:${colors.soft};border-left:3px solid ${colors.lime};padding:8px 10px;margin:3px 0 11px}
    h2{font-size:9.5pt;text-transform:uppercase;letter-spacing:.08em;color:${colors.limeInk};border-bottom:1px solid ${colors.line};padding-bottom:4px;margin:12px 0 6px;break-after:avoid}
    .role{margin:7px 0 4px}.role-head{display:flex;justify-content:space-between;gap:10px;align-items:baseline}.role-title{font-size:9pt;font-weight:700}.dates{font-size:7.5pt;color:${colors.gray};text-align:right}
    .sub{font-size:8pt;color:${colors.gray};margin-top:1px}ul{margin:3px 0 5px;padding-left:16px}li{margin-bottom:1px}.skills{margin:0;line-height:1.5}.note{font-size:7pt;color:${colors.gray};border-top:1px solid ${colors.line};padding-top:5px;margin-top:10px}
  </style></head><body>
    <div class="brands"><div class="brand-yook"><span class="mark"><span></span></span><span>YookPay</span></div><img class="ash-logo" src="data:image/png;base64,${ashLogo}" alt="AshTech Pay"></div>
    <header><div class="identity"><div><h1>Mfouapon Alassa Assan</h1><p class="headline">Designated MLRO · Digital Payments &amp; Mobile Money</p></div><div class="org">ASHTECH SARL<br>Cameroon · Prepared ${date}</div></div>
    <div class="summary">Practical experience in online payments since 2017, including payment integrations, Mobile Money, collections and disbursements, transaction follow-up, and an understanding of payment and fraud risks.</div></header>
    <section><h2>Current Position</h2><div class="role-head"><span class="role-title">Designated MLRO — ASHTECH SARL</span></div><div class="sub">Sole operator.</div></section>
    <section><h2>Key AML/CFT and Payment Responsibilities</h2><ul>
      <li>Merchant onboarding checks: identity card, company registration/status, signed and stamped documents, activity review, and website/domain verification.</li>
      <li>Operational follow-up of payment platforms, transaction status, and Pay-In / Pay-Out flows.</li>
      <li>Practical understanding of digital-payment risks, fraud indicators, and risk escalation.</li>
      <li>Use and follow payment platforms, including pawaPay and EasyChange.</li>
    </ul></section>
    <section><h2>Professional Experience</h2>
      <div class="role"><div class="role-head"><span class="role-title">Online Payments and Mobile Money</span><span class="dates">Since 2017</span></div><div class="sub">Payment integration, collection, disbursement, and operational follow-up.</div></div>
      <div class="role"><div class="role-head"><span class="role-title">Business Informatique</span></div><div class="sub">IT services, digital support, and digital solutions.</div></div>
    </section>
    <section><h2>Relevant Training</h2><p class="skills">Online learning in AML/CFT, KYC/KYB, transaction monitoring, and digital-payment risk management.</p></section>
    <section><h2>Technical / Industry Experience</h2><p class="skills">Payment gateways and integrations · Mobile Money · Pay-In / Pay-Out operations · Merchant onboarding · E-commerce payments</p></section>
  </body></html>`;
}

function renderDoc(doc) {
  if (doc.resume) return renderResume();
  const sections = doc.sections.map(([heading, blocks]) => `<section><h2>${esc(heading)}</h2>${blocks.map(renderBlock).join("")}</section>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>
    @page{size:A4;margin:${doc.compact ? "10mm 14mm 10mm" : "18mm 17mm 17mm"}}*{box-sizing:border-box}body{margin:0;color:${colors.ink};font:9.5pt/1.46 Arial,"DejaVu Sans",sans-serif}
    ${logosCss()}
    .cover{padding:6mm 0 8mm;border-bottom:3px solid ${colors.lime};margin-bottom:7mm}.cover-brands{display:flex;align-items:center;gap:15px;margin-bottom:8px}
    .cover .mark{width:45px;height:45px}.cover-yook{display:flex;align-items:center;gap:8px;font-size:13pt}.cover .ash-logo{width:178px;height:82px}.cover-brands .conf{margin-left:auto}
    .eyebrow{font-size:7.5pt;color:${colors.limeInk};letter-spacing:.1em;text-transform:uppercase;font-weight:700;margin:5px 0 7px}
    h1{font-size:21pt;line-height:1.13;margin:0 0 7px}.subtitle{font-size:10.3pt;color:${colors.gray};margin:0 0 11px}
    .status{display:inline-block;background:${colors.lime};border:1px solid ${colors.lime};border-radius:4px;padding:5px 8px;font-size:7.3pt;font-weight:700}
    .meta{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px;margin-top:14px}.meta div{border-top:1px solid ${colors.line};padding-top:5px}
    .meta span{display:block;color:${colors.gray};font-size:7pt;text-transform:uppercase}.meta strong{font-size:8pt}
    h2{font-size:11.5pt;color:${colors.limeInk};border-bottom:1px solid ${colors.line};padding-bottom:5px;margin:17px 0 7px;break-after:avoid}
    p{margin:5px 0 8px}ul{margin:4px 0 8px;padding-left:18px}li{margin:0 0 3px}
    .callout{background:${colors.soft};border-left:3px solid ${colors.lime};padding:8px 10px;margin:8px 0}
    table{width:100%;border-collapse:collapse;margin:7px 0 10px;font-size:7.9pt}tr{break-inside:avoid}
    th{background:${colors.lime};color:${colors.ink};text-align:left;padding:6px 7px;vertical-align:top}
    td{border:1px solid ${colors.line};padding:6px 7px;vertical-align:top}tbody tr:nth-child(even){background:#f7f9f4}
    .signoff{border-top:2px solid ${colors.lime};margin-top:20px;padding-top:10px;display:flex;justify-content:space-between;align-items:flex-end;gap:18px;break-inside:avoid}
    .signer p{margin:0 0 3px}.signer strong{display:block;margin:2px 0}.signer .role{font-size:8pt;color:${colors.gray};margin:0}
    .signature-image{display:block;width:45mm;height:13mm;object-fit:contain;object-position:left center;margin:2px 0}
    .signature-meta{display:flex;gap:18px;margin-top:5px;font-size:8pt}
    .stamp-box{width:34mm;height:30mm;display:flex;align-items:center;justify-content:center;flex:none}
    .stamp-image{width:100%;height:100%;object-fit:contain}
    .foot{border-top:1px solid ${colors.line};padding-top:5px;margin-top:12px;font-size:7pt;color:${colors.gray};display:flex;justify-content:space-between}
    body.compact{font-size:8.8pt;line-height:1.3}body.compact .cover{padding:1mm 0 3mm;margin-bottom:3mm}
    body.compact h2{margin:7px 0 3px;padding-bottom:3px}body.compact p{margin:2px 0 3px}
    body.compact ul{margin:1px 0 2px}body.compact li{margin-bottom:0}
    body.compact .signoff{margin-top:8px;padding-top:6px}body.compact .signature-meta{margin-top:5px}
    body.compact .stamp-box{width:30mm;height:20mm}
  </style></head><body class="${doc.compact ? "compact" : ""}">
    <main><header class="cover"><div class="cover-brands"><div class="cover-yook"><span class="mark"><span></span></span><strong>YookPay</strong></div><img class="ash-logo" src="data:image/png;base64,${ashLogo}" alt="AshTech Pay"></div>
      <div class="eyebrow">Enhanced Due Diligence · ASHTECH SARL</div><h1>${esc(doc.title)}</h1><p class="subtitle">${esc(doc.subtitle)}</p>${doc.status ? `<div class="status">${esc(doc.status)}</div>` : ""}
      <div class="meta"><div><span>Entity</span><strong>ASHTECH SARL · Cameroon</strong></div><div><span>Prepared</span><strong>${date}</strong></div><div><span>Platform</span><strong>YookPay · yookpay.com</strong></div></div>
    </header>${sections}
    ${doc.signoff ? `<section class="signoff"><div class="signer"><p>For ASHTECH SARL</p><img class="signature-image" src="data:image/png;base64,${signature}" alt="Signature"><strong>Mfouapon Alassa Assan</strong><p class="role">Manager / Designated MLRO</p><div class="signature-meta"><span>Date: ${date}</span></div></div><div class="stamp-box"><img class="stamp-image" src="data:image/png;base64,${stamp}" alt="ASHTECH SARL stamp"></div></section>` : ""}
    <div class="foot"><span>ASHTECH SARL · Cameroon</span><span>Prepared ${date}</span></div></main>
  </body></html>`;
}

for (const doc of docs) {
  const htmlPath = path.join(outDir, doc.name.replace(/\.pdf$/, ".html"));
  const pdfPath = path.join(outDir, doc.name);
  fs.writeFileSync(htmlPath, renderDoc(doc), "utf8");
  const result = spawnSync("/repl/tools/bin/chromium", [
    "--headless", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
    "--no-pdf-header-footer", `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`
  ], { encoding: "utf8", timeout: 120000 });
  if (result.status !== 0 || !fs.existsSync(pdfPath)) {
    throw new Error(`PDF generation failed for ${doc.name}: ${result.stderr || result.stdout}`);
  }
  console.log(`${doc.name}: ${fs.statSync(pdfPath).size} bytes`);
}
