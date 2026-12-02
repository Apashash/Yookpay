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
const yookLogo = fs.readFileSync(path.join(root, "artifacts/yookpay/public/logo.png")).toString("base64");
const ashLogo = fs.readFileSync(ashLogoPath).toString("base64");

const docs = [
  {
    name: "01_AML_CFT_Policy_DRAFT.pdf",
    title: "AML/CFT Policy and Procedures",
    subtitle: "ASHTECH SARL",
    status: "DRAFT — NO FORMAL BOARD APPROVAL",
    sections: [
      ["Approval status", [
        { type: "callout", text: "ASHTECH SARL has no formal board. This document is a working draft and is not board-approved. It must not be presented as an already approved policy." }
      ]],
      ["1. Purpose", [
        { type: "p", text: "This policy sets out the AML/CFT risk controls for ASHTECH SARL’s technology platform for payment integration and orchestration. YookPay is not a bank; payment transactions are executed by third-party providers authorised in their respective jurisdictions." }
      ]],
      ["2. Governance and responsibility", [
        { type: "p", text: "ASHTECH SARL operates with a lean structure. Mfouapon Alassa Assan is the designated MLRO and sole operator, as reported for this review, and coordinates operational implementation, internal escalation, and maintenance of the compliance framework. No Managing Director title or formal board approval is asserted in this document." }
      ]],
      ["3. Customer and merchant due diligence", [
        { type: "p", text: "The company reports that its current merchant checks include reviewing the representative’s identity card, company registration and legal status, signed merchant agreements and relevant signed/stamped documents, the merchant’s activity against activities AshTech Pay does not accept, and the submitted website links and domain." },
        { type: "p", text: "Additional risk-based checks may include tax identification, constitutional documents, beneficial-owner information, source-of-funds information, and further verification where required by the risk profile or payment provider. The company has not confirmed that each of these additional checks is currently performed in every case." }
      ]],
      ["4. Enhanced Due Diligence", [
        { type: "p", text: "Higher-risk customers, unusual business models, complex ownership structures, higher transaction volumes, or other risk indicators should trigger enhanced review, additional documentation, and approval or restrictions appropriate to the risk and the relevant provider’s requirements." },
        { type: "p", text: "The two merchants disclosed in this package require enhanced review: Simix sells temporary virtual numbers used to receive verification SMS; Biz-transPay announces cryptocurrency collections and Mobile Money disbursements. Their inclusion does not indicate provider approval." }
      ]],
      ["5. Sanctions, PEP and adverse media screening", [
        { type: "p", text: "Sanctions and PEP screening should be applied where required by applicable law, provider terms, and the adopted risk framework. The company has not confirmed a current screening tool or routine screening process. Any future potential match should be verified and escalated rather than treated as a confirmed match without review." }
      ]],
      ["6. Transaction monitoring", [
        { type: "p", text: "The MLRO reports practical follow-up of payment platforms, transaction status, and Pay-In/Pay-Out operations. Formal monitoring rules, automated tools, thresholds, and an alert register have not been confirmed. The written framework should identify unusual patterns, rapid movement of funds, abnormal behaviour, and activity inconsistent with the merchant’s declared business." }
      ]],
      ["7. Suspicious activity escalation", [
        { type: "p", text: "Proposed process: the MLRO reviews material concerns, records the evidence and decision, and determines appropriate restrictions, partner escalation, or reporting steps under applicable law and contractual obligations. Local reporting duties, channels, and timelines must be confirmed before formal adoption." }
      ]],
      ["8. Prohibited activity", [
        { type: "p", text: "ASHTECH SARL should not knowingly onboard or process prohibited or unlawful activities, including fraud, scams, Ponzi schemes, prohibited MLM structures, illegal goods or services, or other activity that a payment partner classifies as unacceptable." }
      ]],
      ["9. Record keeping and confidentiality", [
        { type: "p", text: "KYC/KYB records, transaction information, reviews, and compliance decisions should be stored securely, with access limited to authorised persons. Applicable retention periods must be confirmed with qualified counsel and the relevant providers." }
      ]],
      ["10. Training and review", [
        { type: "p", text: "The MLRO reports online learning in AML/CFT, KYC/KYB, transaction monitoring, and digital-payment risk management. No official training certificate was provided. This draft should be reviewed by management and a qualified compliance adviser before adoption and reviewed after material changes to the business, risk profile, provider requirements, or applicable law." }
      ]]
    ]
  },
  {
    name: "02_Submerchant_Onboarding_KYC_KYB_Policy.pdf",
    title: "Sub-Merchant Onboarding / KYC-KYB Policy",
    subtitle: "ASHTECH SARL",
    status: "DRAFT — REPORTED AND PROPOSED CONTROLS DISTINGUISHED",
    sections: [
      ["1. Scope", [
        { type: "p", text: "This policy describes the reported checks and the proposed steps ASHTECH SARL uses or should use before a corporate merchant is activated on its technology platform. It is based on company information and has not been independently audited." }
      ]],
      ["2. Application and business information", [
        { type: "p", text: "The applicant should provide its legal name, trading name where applicable, registered address, contact details, business activity, website/platform information, expected payment flows, and countries of operation." }
      ]],
      ["3. Corporate verification", [
        { type: "p", text: "The company reports reviewing business registration documents and legal status. Further documents such as tax identification/NIU, constitutional documents, proof of business address, authorised representative details, or beneficial-owner information may be requested according to the case and provider requirements; collection of all such items has not been confirmed as a current routine control." }
      ]],
      ["4. Identity and beneficial ownership", [
        { type: "p", text: "The company reports reviewing the representative’s identity card. Verification of all directors, authorised representatives, and beneficial owners has not been confirmed and should be documented where required by law, risk, or provider terms." }
      ]],
      ["5. Website and business validation", [
        { type: "p", text: "The company reports checking the merchant’s submitted website links and domain and reading the business activity to determine whether it is among activities AshTech Pay does not accept. Product details, customer-facing information, pricing, contact details, and terms may also be reviewed to confirm consistency with the application." }
      ]],
      ["6. Risk assessment", [
        { type: "p", text: "A risk-based review should consider business sector, geography, ownership, expected volumes, product or service, payment patterns, beneficiaries, and provider-specific requirements. A formal scoring method and approval thresholds have not been confirmed." }
      ]],
      ["7. Screening", [
        { type: "p", text: "Sanctions and PEP screening should be performed when required by applicable law, risk, or provider terms. The company has not confirmed a current screening tool or routine process." }
      ]],
      ["8. Approval, rejection and restrictions", [
        { type: "p", text: "The MLRO or authorised management decision-maker should approve, conditionally approve, request additional information, restrict, or reject an application. Higher-risk cases should receive enhanced review. Provider acceptance must be confirmed before the relevant payment flow is activated." }
      ]],
      ["9. Ongoing monitoring", [
        { type: "p", text: "The company reports practical follow-up of payment operations and transaction status. Formal monitoring tooling, written thresholds, a documented alert register, and periodic review schedules have not been confirmed. These controls should be defined and recorded before the programme is represented as fully operational." }
      ]],
      ["10. Documentation", [
        { type: "p", text: "The company reports using signed merchant agreements and signing/stamping relevant documents. The onboarding decision, supporting evidence, website/domain review, missing items, partner approval, and any conditions should be retained securely. The retention period must be confirmed." }
      ]],
      ["Checks reported as currently used", [
        { type: "callout", text: "Identity card review · company registry/status review · signed agreement and signed/stamped documents · business activity review against AshTech Pay exclusions · website, link, and domain checks." }
      ]]
    ]
  },
  {
    name: "03_Permissible_Prohibited_Activities_Policy.pdf",
    title: "Permissible and Prohibited Activities Policy",
    subtitle: "ASHTECH SARL",
    status: "DRAFT — SUBJECT TO PROVIDER REQUIREMENTS",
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
        { type: "p", text: "Some sectors may require additional due diligence, supporting documents, licensing evidence, transaction limits, or prior written provider approval, depending on applicable law and risk." },
        { type: "p", text: "Flow Digital SARLU / Simix: temporary virtual numbers used to receive SMS verification codes. Review potential circumvention of third-party account-verification rules, abuse controls, number sourcing, and provider requirements." },
        { type: "p", text: "Biztechsarlu / Biz-transPay: online sales/payment platform that announces cryptocurrency collections and Mobile Money disbursements. Clarify the platform’s role, funds flow, beneficiaries, crypto assets/networks, and obtain provider approval before activating restricted flows." },
        { type: "callout", text: "These two merchants are reported active by the company; their listing does not mean pawaPay has approved their activity." }
      ]],
      ["5. Monitoring and enforcement", [
        { type: "p", text: "ASHTECH SARL may restrict, suspend, or terminate processing where an activity becomes prohibited, is materially misrepresented, raises unresolved risk, or conflicts with applicable requirements or provider terms." }
      ]]
    ]
  },
  {
    name: "04_Active_Corporate_Merchants.pdf",
    title: "Active Corporate Merchants",
    subtitle: "ASHTECH SARL · pawaPay Enhanced Due Diligence",
    status: "COMPANY-REPORTED INFORMATION",
    sections: [
      ["Merchant overview", [
        { type: "p", text: "The company reports approximately 130 customers, predominantly individuals, and two active corporate merchants. This list replaces the placeholder rows in the previously supplied spreadsheet. Descriptions below are company-reported and were not independently audited." }
      ]],
      ["1. Flow Digital SARLU", [
        { type: "table", headers: ["Field", "Information provided"], rows: [
          ["Website / trading name", "Simix — https://simix.site"],
          ["Business category", "Virtual-number sales and SMS verification-code receipt service."],
          ["Business description", "Customers select a third-party service, purchase a temporary virtual number, and receive the verification code on the website. The company says the service lists 500+ services and aims to reach 54 African countries."],
          ["Payment methods described", "Mobile Money, including Orange Money, MTN, Wave, and Moov Money, depending on availability."],
          ["Status", "Reported active by ASHTECH SARL."],
          ["Risk note", "Enhanced review is appropriate due to potential use to bypass third-party verification requirements, abuse, and provider restrictions."],
          ["pawaPay approval", "No approval evidence was supplied; none is claimed."]
        ]}
      ]],
      ["2. Biztechsarlu", [
        { type: "table", headers: ["Field", "Information provided"], rows: [
          ["Website / trading name", "Biz-transPay — https://biz-transpay.com"],
          ["Business category", "Online sales and payment platform for creators, merchants, service providers, developers, and entrepreneurs."],
          ["Business description", "Creates and shares offers, sells digital products, tracks sales, collects payments including cryptocurrency, and makes Mobile Money disbursements, according to the company’s description."],
          ["Status", "Reported active by ASHTECH SARL."],
          ["Risk note", "Clarify crypto assets/networks, source and destination of funds, intermediary role, third-party beneficiaries, and payout controls."],
          ["pawaPay approval", "No approval evidence was supplied; none is claimed."]
        ]}
      ]],
      ["Onboarding checks reported by ASHTECH SARL", [
        { type: "ul", items: [
          "Review of the representative’s identity card.",
          "Review of company registration documents and legal status.",
          "Signed merchant agreement and signed/stamped documents where applicable.",
          "Review of the activity against activities AshTech Pay does not accept.",
          "Review of submitted links, websites, and domains."
        ]}
      ]],
      ["Important limitation", [
        { type: "callout", text: "The source spreadsheet contained generic placeholder merchant rows. The company details above use the merchant information supplied for this pawaPay review. Beneficial-owner verification, PEP/sanctions screening, and formal transaction-monitoring tooling were not confirmed." }
      ]]
    ]
  },
  {
    name: "05_Platform_URL_for_Review.pdf",
    title: "Platform Profile and URL for Review",
    subtitle: "Additional document required for pawaPay review",
    status: "COMPANY INFORMATION",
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
        { type: "p", text: "YookPay is a technology platform that connects users and merchants with third-party payment providers. Its described services include deposits/Pay-Ins, withdrawals/Pay-Outs, certain local-currency and USDT wallet exchanges, and payment links or hosted payment pages." },
        { type: "p", text: "Payment transactions are executed by third-party providers authorised in their respective jurisdictions. Availability depends on country, account, transaction type, and provider terms. This document does not claim that ASHTECH SARL is a bank or holds a payment-provider licence." }
      ]],
      ["Merchant profile", [
        { type: "p", text: "The company reports approximately 130 customers, predominantly individuals, and two active corporate merchants. Their names, websites, and business descriptions are set out in the accompanying Active Corporate Merchants PDF." }
      ]]
    ]
  },
  {
    name: "06_MLRO_CV_Mfouapon_Alassa_Assan.pdf",
    title: "MLRO Curriculum Vitae",
    subtitle: "Mfouapon Alassa Assan · ASHTECH SARL",
    status: "SELF-REPORTED EXPERIENCE",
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
    .conf { margin-left:auto; color:${colors.limeInk}; font-size:7pt; font-weight:700; letter-spacing:.07em; }
  `;
}

function renderBlock(block) {
  if (block.type === "p") return `<p>${esc(block.text)}</p>`;
  if (block.type === "callout") return `<div class="callout">${esc(block.text)}</div>`;
  if (block.type === "ul") return `<ul>${block.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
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
    <div class="brands"><div class="brand-yook"><span class="mark"><span></span></span><span>YookPay</span></div><img class="ash-logo" src="data:image/png;base64,${ashLogo}" alt="AshTech Pay"><span class="conf">CURRICULUM VITAE · CONFIDENTIAL</span></div>
    <header><div class="identity"><div><h1>Mfouapon Alassa Assan</h1><p class="headline">Designated MLRO · Digital Payments &amp; Mobile Money</p></div><div class="org">ASHTECH SARL<br>Cameroon · Prepared ${date}</div></div>
    <div class="summary">Practical experience in online payments since 2017, including payment integrations, Mobile Money, collections and disbursements, transaction follow-up, and an understanding of payment and fraud risks.</div></header>
    <section><h2>Current Position</h2><div class="role-head"><span class="role-title">Designated MLRO — ASHTECH SARL</span><span class="dates">Start date to confirm</span></div><div class="sub">Sole operator, as reported for the pawaPay review.</div></section>
    <section><h2>Key AML/CFT and Payment Responsibilities</h2><ul>
      <li>Merchant onboarding checks: identity card, company registration/status, signed and stamped documents, activity review, and website/domain verification.</li>
      <li>Operational follow-up of payment platforms, transaction status, and Pay-In / Pay-Out flows.</li>
      <li>Practical understanding of digital-payment risks, fraud indicators, and risk escalation.</li>
      <li>Use and follow payment platforms, including pawaPay and EasyChange.</li>
    </ul></section>
    <section><h2>Professional Experience</h2>
      <div class="role"><div class="role-head"><span class="role-title">Online Payments and Mobile Money</span><span class="dates">Since 2017 · exact dates/employers to confirm</span></div><div class="sub">Payment integration, collection, disbursement, and operational follow-up.</div></div>
      <div class="role"><div class="role-head"><span class="role-title">Business Informatique</span><span class="dates">Dates to confirm</span></div><div class="sub">IT services, digital support, and digital solutions.</div></div>
    </section>
    <section><h2>Education and Qualifications</h2><p class="skills">Formal education details were not provided for this draft.</p></section>
    <section><h2>Relevant Training</h2><p class="skills">Online learning reported in AML/CFT, KYC/KYB, transaction monitoring, and digital-payment risk management. No official certificate was provided.</p></section>
    <section><h2>Technical / Industry Experience</h2><p class="skills">Payment gateways and integrations · Mobile Money · Pay-In / Pay-Out operations · Merchant onboarding · E-commerce payments</p></section>
    <p class="note">This CV retains the information supplied by the candidate. Exact employers, role dates, education, and contact details were not supplied; no qualifications or employment details have been invented.</p>
  </body></html>`;
}

function renderDoc(doc) {
  if (doc.resume) return renderResume();
  const sections = doc.sections.map(([heading, blocks]) => `<section><h2>${esc(heading)}</h2>${blocks.map(renderBlock).join("")}</section>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>
    @page{size:A4;margin:18mm 17mm 17mm}*{box-sizing:border-box}body{margin:0;color:${colors.ink};font:9.5pt/1.46 Arial,"DejaVu Sans",sans-serif}
    ${logosCss()}
    .cover{padding:6mm 0 8mm;border-bottom:3px solid ${colors.lime};margin-bottom:7mm}.cover-brands{display:flex;align-items:center;gap:15px;margin-bottom:8px}
    .cover .mark{width:45px;height:45px}.cover-yook{display:flex;align-items:center;gap:8px;font-size:13pt}.cover .ash-logo{width:178px;height:82px}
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
    .disclaimer{font-size:7.2pt;color:${colors.gray};margin-top:12px}.foot{border-top:1px solid ${colors.line};padding-top:5px;margin-top:12px;font-size:7pt;color:${colors.gray};display:flex;justify-content:space-between}
  </style></head><body>
    <div class="brands"><div class="brand-yook"><span class="mark"><span></span></span><span>YOOKPAY</span></div><img class="ash-logo" src="data:image/png;base64,${ashLogo}" alt="AshTech Pay"><span class="conf">CONFIDENTIAL · PAWAPAY</span></div>
    <main><header class="cover"><div class="cover-brands"><div class="cover-yook"><span class="mark"><span></span></span><strong>YookPay</strong></div><img class="ash-logo" src="data:image/png;base64,${ashLogo}" alt="AshTech Pay"></div>
      <div class="eyebrow">Enhanced Due Diligence · ASHTECH SARL</div><h1>${esc(doc.title)}</h1><p class="subtitle">${esc(doc.subtitle)}</p><div class="status">${esc(doc.status)}</div>
      <div class="meta"><div><span>Entity</span><strong>ASHTECH SARL · Cameroon</strong></div><div><span>Prepared</span><strong>${date}</strong></div><div><span>Platform</span><strong>YookPay · yookpay.com</strong></div><div><span>Submission</span><strong>pawaPay review</strong></div></div>
    </header>${sections}
    <p class="disclaimer">Prepared from information supplied by the company. This document is not legal advice and does not claim regulatory approval or provider acceptance where none was confirmed.</p>
    <div class="foot"><span>ASHTECH SARL · Cameroon</span><span>${esc(doc.status)}</span></div></main>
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
