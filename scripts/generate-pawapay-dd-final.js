import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "generated-artifacts", "pawapay-due-diligence-final");
const date = "2 December 2026";
const lime = "#D6EC8D";
const limeInk = "#637C1D";
const ink = "#20251F";
const gray = "#626A5F";
const line = "#E1E5DC";
const soft = "#EFF7D4";

fs.mkdirSync(outDir, { recursive: true });
const cropPath = path.join(outDir, "ashtechpay-logo-cropped.png");
const crop = spawnSync("magick", [
  path.join(root, "attached_assets", "IMG_1051_1796206314247.png"),
  "-crop", "890x445+80+290", "+repage", cropPath,
], { encoding: "utf8" });
if (crop.status !== 0 || !fs.existsSync(cropPath)) {
  throw new Error(`Unable to prepare the supplied AshTech Pay logo: ${crop.stderr || crop.stdout}`);
}
const yookLogo = fs.readFileSync(path.join(root, "artifacts/yookpay/public/logo.png")).toString("base64");
const ashtechLogo = fs.readFileSync(cropPath).toString("base64");

const docs = [
  {
    file: "01_AML_CFT_Policy_DRAFT.pdf",
    title: "AML/CFT Policy and Procedures",
    subtitle: "Risk-based framework for YookPay and ASHTECH SARL",
    status: "DRAFT — NOT FORMALLY APPROVED",
    sections: [
      ["Approval status and important limitation", [
        { type: "callout", text: "ASHTECH SARL confirmed that it has no formal board. This policy is therefore a management draft and must not be represented as board-approved. The company has not supplied board minutes, a formal adoption record, or independent compliance certification." },
        { type: "p", text: "Controls described as currently reported are based on information provided by the company and were not independently audited for this document. Items marked unconfirmed or proposed are not represented as existing controls." }
      ]],
      ["1. Purpose and business model", [
        { type: "p", text: "This draft sets out a risk-based approach to preventing and escalating money-laundering, terrorist-financing, fraud, and other financial-crime risks associated with the YookPay platform." },
        { type: "p", text: "YookPay is a technology platform operated by ASHTECH SARL in Cameroon. It is not a bank. Payment transactions are executed by third-party providers that hold the authorisations applicable in their own jurisdictions. Each provider’s role, control responsibilities, and permitted use must be confirmed in its agreement." },
        { type: "table", headers: ["Company information", "Details provided"], rows: [
          ["Legal entity", "ASHTECH SARL, Cameroon"],
          ["Commercial registration", "RC/FBOT/2026/B/06"],
          ["Tax ID (NIU)", "M022618405800Y"],
          ["Designated MLRO", "Mfouapon Alassa Assan, as stated in the pawaPay review information"]
        ]}
      ]],
      ["2. Governance and responsibilities", [
        { type: "p", text: "Company management is responsible for adopting this policy, defining acceptable business, providing adequate resources, and reviewing escalated risks. The designated MLRO coordinates merchant risk reviews, internal escalations, supporting records, and communication with payment partners." },
        { type: "p", text: "The company has not provided evidence of a formal compliance committee, deputy MLRO, written reporting thresholds, or adopted escalation timelines. Local reporting duties, retention periods, and restrictions on customer disclosure must be confirmed with qualified Cameroon counsel and the relevant payment partners before implementation." }
      ]],
      ["3. Risk-based approach", [
        { type: "p", text: "Before onboarding or materially changing a merchant, assess the merchant’s identity, legal status, ownership, products, countries, expected payment flows, transaction profile, fraud exposure, and each partner’s risk appetite." },
        { type: "ul", items: [
          "Standard review: activity is understood, documents are consistent, the payment flow is clear, and the relevant provider has confirmed acceptance.",
          "Enhanced review: unusual or higher-risk business models, virtual-number/verification-code services, crypto-related activity, third-party payouts, cross-border flows, opaque ownership, or material inconsistencies.",
          "Decline or restrict: unlawful activity, false or unverifiable information, refusal to provide required documents, suspected fraud, or activity not accepted by the relevant provider."
        ]},
        { type: "p", text: "The two corporate merchants listed in this package require enhanced review. Listing them does not mean pawaPay has approved them or their activities." }
      ]],
      ["4. Onboarding controls: reported status", [
        { type: "table", headers: ["Control", "Status based on company information"], rows: [
          ["Representative identity document", "Reported in use: collect and review an identity card."],
          ["Company registration and legal status", "Reported in use: review registry documents and company status."],
          ["Merchant agreement", "Reported in use: signed agreement; relevant documents are signed and stamped where applicable."],
          ["Business activity review", "Reported in use: understand the activity and check against activities AshTech Pay does not accept."],
          ["Website and domain review", "Reported in use: check submitted links, website, and domain."],
          ["Beneficial-owner verification", "Not confirmed as a current control; formal process and evidence are needed."],
          ["PEP/sanctions screening", "Not confirmed as a current control; requirements and process need confirmation."],
          ["Formal risk score and periodic review", "Not confirmed; should be documented before being represented as operational."]
        ]}
      ]],
      ["5. Transaction monitoring and escalation", [
        { type: "p", text: "The MLRO reports practical familiarity with payment platforms, Pay-In and Pay-Out flows, transaction follow-up, and payment operations. The company has not confirmed automated monitoring, written alert thresholds, a formal alert register, or documented suspicious-activity procedures." },
        { type: "p", text: "Proposed minimum framework for adoption: compare activity with the approved merchant profile; identify unusual frequency, value, countries, recipients, or rapid movement; record alerts and decisions; escalate material concerns to the MLRO; and apply restrictions or partner notifications under applicable law and contracts." },
        { type: "ul", items: [
          "Keep a dated record of the transaction, concern, evidence reviewed, decision, and escalation.",
          "Restrict access to identity, merchant, and alert records to authorised personnel.",
          "Do not disclose confidential reports or investigations where disclosure is prohibited.",
          "Confirm required reporting channels, deadlines, and retention periods with qualified counsel and partners."
        ]}
      ]],
      ["6. Training, records, and adoption", [
        { type: "p", text: "The MLRO reports online learning and knowledge in AML/CFT, KYC/KYB, transaction monitoring, and digital-payment risk management. No official certificate was provided. A documented training plan and refresher schedule remain to be established." },
        { type: "p", text: "Before this draft is used as the company’s formal policy, management should review it, confirm local and partner requirements, approve it in writing, assign an effective date and review owner, and preserve the adoption record. No approval is claimed in this document." }
      ]]
    ]
  },
  {
    file: "02_Submerchant_Onboarding_KYC_KYB_Policy.pdf",
    title: "Sub-Merchant Onboarding and KYC/KYB Policy",
    subtitle: "Merchant identity, business, website, and activity review",
    status: "OPERATIONAL DRAFT — VERIFY BEFORE ADOPTION",
    sections: [
      ["1. Purpose and scope", [
        { type: "p", text: "This procedure describes the merchant checks ASHTECH SARL reports using and distinguishes them from additional controls that have not yet been confirmed. It applies before activation and whenever a material change is made to a merchant’s ownership, website, products, countries, or payment flows." },
        { type: "callout", text: "The company’s reported controls have not been independently audited. Do not treat the proposed or unconfirmed items below as already implemented." }
      ]],
      ["2. Current checks reported by the company", [
        { type: "table", headers: ["Review area", "Reported procedure"], rows: [
          ["Representative identity", "Collect and review the representative’s identity card."],
          ["Company existence and status", "Review commercial registry documents and company status."],
          ["Contract", "Obtain a signed merchant agreement; sign and stamp relevant documents where applicable."],
          ["Products and activities", "Read and understand the merchant’s activities and check against activities AshTech Pay does not accept."],
          ["Website and domain", "Check submitted URLs, links, website content, and domain information."]
        ]}
      ]],
      ["3. Onboarding workflow", [
        { type: "ul", items: [
          "Collect legal and trading names, representative details, registration/status documents, website and domains, products, countries, and expected Pay-In/Pay-Out flows.",
          "Review the representative’s identity document and compare the names and company status across submitted records.",
          "Review the website and sales channels for actual products, customer disclosures, pricing, contact details, and consistency with the declared business.",
          "Understand the source and destination of funds, expected volume, beneficiaries, payment methods, and partner requirements.",
          "Obtain the signed agreement and keep copies of the supporting documents and website-review notes.",
          "Record a decision: accept subject to partner approval, request more information, restrict, or decline.",
          "Do not activate a payment method until the relevant provider confirms the activity and flow are within its permitted scope."
        ]}
      ]],
      ["4. Controls requiring confirmation or formalisation", [
        { type: "table", headers: ["Control", "Status"], rows: [
          ["Beneficial owners and ownership structure", "Not confirmed as currently applied; document what is collected and verified."],
          ["PEP and sanctions screening", "Not confirmed; define the source, match review, escalation, and recordkeeping process."],
          ["Risk rating and approval thresholds", "Not confirmed; define risk factors and who can approve exceptions."],
          ["Ongoing transaction monitoring", "Practical transaction follow-up was reported; tooling, thresholds, alert records, and periodic-review procedures were not confirmed."],
          ["Independent document verification", "Methods and evidence of independent verification were not specified."],
          ["Periodic refresh", "Not confirmed; establish a review frequency proportionate to risk."]
        ]}
      ]],
      ["5. Enhanced review of the two listed merchants", [
        { type: "p", text: "Flow Digital SARLU / Simix (simix.site): sells temporary virtual numbers used to receive SMS verification codes for third-party services. Review permitted use cases, number sourcing, target services, countries, customer controls, abuse handling, and provider rules. This activity may facilitate circumvention of third-party account-verification rules and requires explicit partner acceptance." },
        { type: "p", text: "Biztechsarlu / Biz-transPay (biz-transpay.com): online selling and payment platform for creators, merchants, service providers, developers, and entrepreneurs; its description includes cryptocurrency collections and Mobile Money disbursements. Clarify the platform’s role, who receives funds, assets/networks involved, source and destination of funds, countries, and controls. Crypto and third-party payout flows must not be treated as accepted without written provider approval." },
        { type: "callout", text: "Both merchants are reported as active by the company. This does not represent pawaPay approval or acceptance." }
      ]],
      ["6. Records and escalation", [
        { type: "ul", items: [
          "Retain the identity and company documents, signed contract, website/domain review, questions raised, decision, and any conditions imposed.",
          "Record the reviewer, date, missing items, provider approval status, and rationale for the decision.",
          "Escalate material inconsistencies, suspected false documents, prohibited activity, or unexplained payment flows to the MLRO before activation.",
          "Confirm local retention periods and any required external reporting with qualified counsel and the relevant providers."
        ]}
      ]]
    ]
  },
  {
    file: "03_Permitted_Restricted_Prohibited_Activities.pdf",
    title: "Permitted, Restricted, and Prohibited Activities",
    subtitle: "Merchant acceptance framework for YookPay",
    status: "DRAFT — PROVIDER APPROVAL REQUIRED",
    sections: [
      ["1. Acceptance principle", [
        { type: "p", text: "An activity may be supported only when it is lawful in the relevant countries, understood and documented by ASHTECH SARL, consistent with the payment flow, and accepted by each provider involved. YookPay is a technology platform, not a bank; payment execution is performed by third-party providers under their own applicable authorisations and terms." },
        { type: "callout", text: "This is a draft internal framework, not legal advice or a statement of provider approval. Provider-specific prohibited categories and country restrictions must be checked before activation." }
      ]],
      ["2. Activities that may be considered", [
        { type: "ul", items: [
          "Lawful retail and e-commerce with clear products, pricing, delivery, and customer support.",
          "Legitimate digital products and professional services with clear ownership and fulfilment.",
          "Mobile Money collections or payouts where the merchant, product, country, and provider are eligible.",
          "Other lawful activities following documented KYC/KYB review and provider acceptance."
        ]}
      ]],
      ["3. Prohibited activities", [
        { type: "ul", items: [
          "Illegal activity, fraud, scams, identity theft, money laundering, terrorist financing, or concealment of the true beneficiary.",
          "Counterfeit or stolen goods, phishing, malware, unauthorised data collection, or deceptive marketplaces.",
          "False business details, falsified documents, undisclosed business models, or refusal to provide required verification.",
          "Transactions intended to evade sanctions, identity checks, transaction limits, or applicable legal or provider controls.",
          "Any activity expressly prohibited by applicable law, a payment network, or the provider agreement."
        ]}
      ]],
      ["4. Restricted activities requiring enhanced review", [
        { type: "table", headers: ["Category", "Review required before activation"], rows: [
          ["Cryptoassets", "Identify assets and networks, source and destination of funds, countries, custody/settlement roles, legal position, and written provider approval."],
          ["Third-party payouts", "Identify beneficiaries and payment purpose; document source of funds, countries, limits, and provider controls."],
          ["Virtual numbers / SMS verification codes", "Review number sourcing, intended use, target services, abuse safeguards, and risk of bypassing third-party verification rules; obtain written provider acceptance."],
          ["Marketplaces and intermediaries", "Identify sellers, beneficial owners, fund flows, refund responsibility, complaints, and the platform’s role."],
          ["Cross-border activity", "Confirm country, currency, provider coverage, legal restrictions, and transaction path for every corridor."]
        ]}
      ]],
      ["5. Application to the merchants disclosed to pawaPay", [
        { type: "p", text: "Flow Digital SARLU / Simix: temporary virtual numbers for receiving SMS verification codes. Enhanced review is required; this document does not state that pawaPay has accepted the activity." },
        { type: "p", text: "Biztechsarlu / Biz-transPay: online sales/payment platform with announced crypto collections and Mobile Money disbursements. Clarification and enhanced review are required, particularly for crypto and third-party payouts. No pawaPay approval is claimed." }
      ]],
      ["6. Restrictions and review", [
        { type: "p", text: "Restrict, suspend, or decline an activity when its nature changes, a provider withdraws approval, information is materially inconsistent, suspected fraud is identified, or risk cannot be managed within agreed limits. Record the reason, evidence reviewed, decision-maker, and escalation." }
      ]]
    ]
  },
  {
    file: "04_Active_Corporate_Merchants.pdf",
    title: "Active Corporate Merchants",
    subtitle: "Merchant information disclosed for Enhanced Due Diligence",
    status: "CONFIDENTIAL — COMPANY-REPORTED INFORMATION",
    sections: [
      ["Portfolio summary", [
        { type: "p", text: "ASHTECH SARL reports approximately 130 customers, predominantly individuals, including two active corporate merchants listed below. The descriptions are based on information supplied by the company and were not independently audited for this document." },
        { type: "table", headers: ["Merchant", "Website", "Category", "Status"], rows: [
          ["Flow Digital SARLU / Simix", "https://simix.site", "Temporary virtual numbers and SMS verification-code receipt", "Reported active; enhanced review"],
          ["Biztechsarlu / Biz-transPay", "https://biz-transpay.com", "Online selling/payment platform; crypto collections and Mobile Money disbursements announced", "Reported active; enhanced review"]
        ]}
      ]],
      ["1. Flow Digital SARLU", [
        { type: "table", headers: ["Field", "Company-reported information"], rows: [
          ["Trading name and website", "Simix — https://simix.site"],
          ["Business description", "Sells temporary virtual numbers for receiving SMS verification codes for third-party services, including WhatsApp, Telegram, Google, and Binance, according to the description provided."],
          ["Offer and coverage", "The website is reported to list more than 500 services and aim to serve 54 African countries."],
          ["Payment methods described", "Mobile Money, including Orange Money, MTN, Wave, and Moov Money, subject to actual availability and provider acceptance."],
          ["Principal risk considerations", "Potential circumvention of third-party authentication rules, abuse, fraud, source of numbers, and applicable platform/provider restrictions."],
          ["pawaPay status", "No written acceptance or approval reference was supplied; none is claimed here."]
        ]}
      ]],
      ["2. Biztechsarlu", [
        { type: "table", headers: ["Field", "Company-reported information"], rows: [
          ["Trading name and website", "Biz-transPay — https://biz-transpay.com"],
          ["Business description", "Online sales and payment platform for creators, merchants, service providers, developers, and entrepreneurs."],
          ["Features described", "Create and share offers, sell digital products, track sales, collect payments including cryptocurrency, and make Mobile Money disbursements."],
          ["Principal risk considerations", "Cryptoassets, intermediary role, source and destination of funds, third-party beneficiaries, and payout controls."],
          ["pawaPay status", "No written acceptance or approval reference was supplied; none is claimed here."]
        ]}
      ]],
      ["Reported onboarding checks and limitations", [
        { type: "ul", items: [
          "Review the representative’s identity card and company registry/status documents.",
          "Obtain a signed merchant agreement and sign/stamp relevant documents where applicable.",
          "Understand the activity and check against activities AshTech Pay does not accept.",
          "Review submitted links, website, and domain."
        ]},
        { type: "callout", text: "Beneficial-owner verification, PEP/sanctions screening, formal risk scoring, and structured transaction-monitoring systems were not confirmed in the information received." }
      ]]
    ]
  },
  {
    file: "05_Platform_Profile_and_URL.pdf",
    title: "Platform Profile and Review URL",
    subtitle: "YookPay information for pawaPay platform review",
    status: "CONFIDENTIAL — PARTNER REVIEW",
    sections: [
      ["Platform details", [
        { type: "table", headers: ["Field", "Information provided"], rows: [
          ["Primary review URL", "https://yookpay.com"],
          ["Associated business domain", "https://ashtechpay.com"],
          ["Operator", "ASHTECH SARL, registered in Cameroon"],
          ["Commercial registration", "RC/FBOT/2026/B/06"],
          ["Tax ID (NIU)", "M022618405800Y"],
          ["Business role", "Technology platform for payment integration/orchestration; not a bank."]
        ]}
      ]],
      ["Business and transaction model", [
        { type: "p", text: "YookPay connects users and merchants with third-party payment providers. The platform describes deposits/Pay-Ins, withdrawals/Pay-Outs, certain exchanges between local-currency wallets and USDT, and payment links or hosted payment pages. Availability depends on country, account, transaction type, and the relevant provider." },
        { type: "callout", text: "ASHTECH SARL states that it is not a bank. Payment transactions are executed by third-party providers authorised in their respective jurisdictions. This profile does not claim that ASHTECH SARL itself holds a banking or payment-provider licence." },
        { type: "p", text: "The exact division of fund custody, settlement, screening, transaction monitoring, and customer responsibilities varies by integration and must be confirmed in the applicable provider agreements." }
      ]],
      ["Typical transaction path", [
        { type: "ul", items: [
          "The customer selects an operation and an available payment method.",
          "YookPay facilitates the transmission of the instruction and necessary information to the relevant provider.",
          "The provider performs its own checks, accepts or declines the operation, and returns a transaction status.",
          "YookPay displays or updates the status and provides operational follow-up within its platform role."
        ]}
      ]],
      ["Corporate merchants disclosed", [
        { type: "ul", items: [
          "Flow Digital SARLU / Simix — https://simix.site: temporary virtual numbers used to receive SMS verification codes; enhanced review required.",
          "Biztechsarlu / Biz-transPay — https://biz-transpay.com: online sales/payment platform with announced crypto collections and Mobile Money disbursements; enhanced review required."
        ]},
        { type: "p", text: "Both merchants are reported as active by the company. Their inclusion here does not indicate pawaPay approval." }
      ]]
    ]
  },
  {
    file: "06_MLRO_CV_Mfouapon_Alassa_Assan.pdf",
    title: "Curriculum Vitae",
    subtitle: "Mfouapon Alassa Assan — Designated MLRO",
    status: "CONFIDENTIAL — SELF-REPORTED EXPERIENCE",
    resume: true
  }
];

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function renderBlock(block) {
  if (block.type === "p") return `<p>${esc(block.text)}</p>`;
  if (block.type === "callout") return `<div class="callout">${esc(block.text)}</div>`;
  if (block.type === "ul") return `<ul>${block.items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
  if (block.type === "table") {
    return `<table><thead><tr>${block.headers.map((v) => `<th>${esc(v)}</th>`).join("")}</tr></thead><tbody>${
      block.rows.map((row) => `<tr>${row.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")
    }</tbody></table>`;
  }
  return "";
}

function sharedCss() {
  return `
    @page { size: A4; margin: 18mm 17mm 17mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: ${ink}; font: 9.6pt/1.48 Arial, "DejaVu Sans", sans-serif; }
    .topline { height: 12mm; border-bottom: 1px solid ${line}; display: flex; align-items: center; }
    .brand-lockup { display: flex; align-items: center; gap: 8px; }
    .brand-yook { display: flex; align-items: center; gap: 5px; font-size: 8pt; font-weight: 700; }
    .yook-mark { display: inline-flex; flex: none; align-items: center; justify-content: center; overflow: hidden; border-radius: 28%; background: ${lime}; }
    .yook-mark > span { width: 80%; height: 80%; background: #171717; -webkit-mask-image: url("data:image/png;base64,${yookLogo}"); mask-image: url("data:image/png;base64,${yookLogo}"); -webkit-mask-size: contain; mask-size: contain; -webkit-mask-position: center; mask-position: center; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }
    .topline .yook-mark { width: 22px; height: 22px; }
    .ashtech-logo { width: 79px; height: 38px; object-fit: contain; }
    .topline .conf { margin-left: auto; color: ${limeInk}; font-size: 7.5pt; font-weight: 700; letter-spacing: .07em; }
    .cover { padding: 6mm 0 8mm; border-bottom: 3px solid ${lime}; margin-bottom: 7mm; }
    .cover-brands { display: flex; align-items: center; gap: 15px; margin-bottom: 8px; }
    .cover-yook { display: flex; align-items: center; gap: 8px; color: ${ink}; font-size: 13pt; }
    .cover-yook .yook-mark { width: 46px; height: 46px; }
    .cover .ashtech-logo { width: 180px; height: 82px; }
    .kicker { margin: 5px 0 7px; color: ${limeInk}; text-transform: uppercase; font-weight: 700; letter-spacing: .11em; font-size: 7.5pt; }
    h1 { color: ${ink}; font-size: 22pt; line-height: 1.13; margin: 0 0 7px; }
    .subtitle { margin: 0 0 12px; color: ${gray}; font-size: 10.5pt; }
    .status { display: inline-block; background: ${lime}; border: 1px solid ${lime}; color: ${ink}; border-radius: 4px; padding: 5px 8px; font-size: 7.4pt; font-weight: 700; letter-spacing: .03em; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 9px 14px; margin-top: 15px; }
    .meta div { border-top: 1px solid ${line}; padding-top: 5px; }
    .meta span { display: block; color: ${gray}; font-size: 7.2pt; text-transform: uppercase; letter-spacing: .05em; }
    .meta strong { display: block; margin-top: 2px; font-size: 8.2pt; }
    h2 { margin: 18px 0 7px; padding-bottom: 5px; border-bottom: 1px solid ${line}; color: ${limeInk}; font-size: 12pt; break-after: avoid; }
    p { margin: 6px 0 8px; }
    ul { margin: 5px 0 9px; padding-left: 19px; }
    li { padding: 0 0 3px 1px; }
    .callout { margin: 8px 0 10px; padding: 8px 10px; border-left: 3px solid ${lime}; background: ${soft}; color: #384523; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 11px; font-size: 8pt; break-inside: auto; }
    tr { break-inside: avoid; }
    th { text-align: left; color: ${ink}; background: ${lime}; padding: 6px 7px; vertical-align: top; }
    td { border: 1px solid ${line}; padding: 6px 7px; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f7f9f4; }
    section { break-inside: auto; }
    .disclaimer { margin-top: 14px; font-size: 7.5pt; color: ${gray}; }
    .foot { margin-top: 14px; padding-top: 5px; border-top: 1px solid ${line}; color: ${gray}; font-size: 7pt; display: flex; justify-content: space-between; }
  `;
}

function renderResume() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>CV — Mfouapon Alassa Assan</title>
  <style>
    @page { size: A4; margin: 13mm 16mm 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: ${ink}; font: 9.2pt/1.37 Arial, "DejaVu Sans", sans-serif; }
    .brands { display: flex; align-items: center; gap: 13px; padding-bottom: 7px; border-bottom: 2px solid ${lime}; }
    .brand-yook { display: flex; align-items: center; gap: 5px; font-size: 8.5pt; font-weight: 700; }
    .yook-mark { display: inline-flex; flex: none; align-items: center; justify-content: center; overflow: hidden; border-radius: 28%; background: ${lime}; }
    .yook-mark > span { width: 80%; height: 80%; background: #171717; -webkit-mask-image: url("data:image/png;base64,${yookLogo}"); mask-image: url("data:image/png;base64,${yookLogo}"); -webkit-mask-size: contain; mask-size: contain; -webkit-mask-position: center; mask-position: center; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }
    .brand-yook .yook-mark { width: 24px; height: 24px; }
    .ashtech-logo { width: 88px; height: 40px; object-fit: contain; }
    .confidential { margin-left: auto; color: ${limeInk}; font-size: 7pt; font-weight: 700; letter-spacing: .08em; }
    .identity { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding: 12px 0 9px; }
    h1 { margin: 0; font-size: 24pt; line-height: 1.08; letter-spacing: -.035em; }
    .headline { margin: 5px 0 0; color: ${limeInk}; font-size: 10.5pt; font-weight: 700; }
    .org { max-width: 135px; color: ${gray}; font-size: 7.6pt; line-height: 1.4; text-align: right; }
    .summary { border-left: 3px solid ${lime}; background: ${soft}; padding: 8px 10px; margin: 3px 0 12px; font-size: 8.8pt; }
    h2 { margin: 13px 0 6px; padding-bottom: 4px; border-bottom: 1px solid ${line}; color: ${limeInk}; font-size: 9.5pt; line-height: 1.2; letter-spacing: .08em; text-transform: uppercase; break-after: avoid; }
    .role { margin: 7px 0 4px; }
    .role-head { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
    .role-title { font-weight: 700; font-size: 9pt; }
    .dates { flex: none; color: ${gray}; font-size: 7.6pt; text-align: right; }
    .role-sub { margin-top: 1px; color: ${gray}; font-size: 8pt; }
    ul { margin: 3px 0 5px; padding-left: 16px; }
    li { padding-left: 1px; margin-bottom: 1px; }
    .skills { line-height: 1.5; margin: 0; }
    .training { margin: 0; }
    .note { margin-top: 10px; padding-top: 5px; border-top: 1px solid ${line}; color: ${gray}; font-size: 7.1pt; }
  </style></head><body>
    <div class="brands"><div class="brand-yook"><span class="yook-mark"><span></span></span><span>YookPay</span></div><img class="ashtech-logo" src="data:image/png;base64,${ashtechLogo}" alt="AshTech Pay"><span class="confidential">CURRICULUM VITAE · CONFIDENTIAL</span></div>
    <header>
      <div class="identity"><div><h1>Mfouapon Alassa Assan</h1><p class="headline">Designated MLRO · Digital Payments &amp; Mobile Money</p></div><div class="org">ASHTECH SARL<br>Cameroon<br>Prepared ${date}</div></div>
      <div class="summary">Digital-services and payments professional with practical exposure to online payments since 2017. Experience includes integrating collection and disbursement solutions, following payment operations, and understanding digital-payment risks.</div>
    </header>
    <section><h2>Relevant Experience</h2>
      <div class="role"><div class="role-head"><span class="role-title">Online Payments &amp; Mobile Money — practical experience</span><span class="dates">Since 2017 · exact dates to confirm</span></div>
        <div class="role-sub">Payment integration and operational follow-up</div>
        <ul>
          <li>Integrated payment solutions into services and followed payment platforms and operations.</li>
          <li>Worked with Pay-In collections and Pay-Out disbursement flows; followed transaction status and operational issues.</li>
          <li>Used and followed payment platforms, including pawaPay and EasyChange.</li>
          <li>Developed practical understanding of payment risks, fraud, and compliance considerations.</li>
        </ul>
      </div>
      <div class="role"><div class="role-head"><span class="role-title">Business Informatique</span><span class="dates">Dates to confirm</span></div>
        <div class="role-sub">IT activities and digital services</div>
        <ul><li>Activities in IT services, digital support, and digital solutions.</li></ul>
      </div>
      <div class="role"><div class="role-head"><span class="role-title">Designated MLRO</span><span class="dates">ASHTECH SARL</span></div>
        <div class="role-sub">Designated role for the company’s YookPay compliance function, as reported for the pawaPay review.</div>
      </div>
    </section>
    <section><h2>Core Skills</h2><p class="skills">Digital payments · Mobile Money · Payment integration · Pay-In / Pay-Out flows · Transaction follow-up · KYC/KYB awareness · AML/CFT awareness · Fraud-risk awareness · Merchant website and domain review</p></section>
    <section><h2>Training and Professional Development</h2><p class="training">Self-reported online learning in AML/CFT, KYC/KYB, transaction monitoring, and digital-payment risk management. No official certificate was provided.</p></section>
    <p class="note">This CV is based on information supplied by the candidate. Exact employers, dates, education, contact details, and training-provider information were not supplied; no unverified qualifications or employment history have been added.</p>
  </body></html>`;
}

function renderDoc(doc) {
  if (doc.resume) return renderResume();
  const sections = doc.sections.map(([title, blocks]) =>
    `<section><h2>${esc(title)}</h2>${blocks.map(renderBlock).join("")}</section>`
  ).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>${sharedCss()}</style></head>
  <body>
    <div class="topline"><div class="brand-lockup"><div class="brand-yook"><span class="yook-mark"><span></span></span><span>YOOKPAY</span></div><img class="ashtech-logo" src="data:image/png;base64,${ashtechLogo}" alt="AshTech Pay"></div><span class="conf">CONFIDENTIAL · PAWAPAY</span></div>
    <main><header class="cover">
      <div class="cover-brands"><div class="cover-yook"><span class="yook-mark"><span></span></span><strong>YookPay</strong></div><img class="ashtech-logo" src="data:image/png;base64,${ashtechLogo}" alt="AshTech Pay"></div>
      <div class="kicker">Enhanced Due Diligence Submission</div><h1>${esc(doc.title)}</h1><p class="subtitle">${esc(doc.subtitle)}</p><div class="status">${esc(doc.status)}</div>
      <div class="meta"><div><span>Entity</span><strong>ASHTECH SARL · Cameroon</strong></div><div><span>Prepared</span><strong>${date}</strong></div><div><span>Platform</span><strong>YookPay · yookpay.com</strong></div><div><span>Purpose</span><strong>pawaPay partner review</strong></div></div>
    </header>
    ${sections}
    <p class="disclaimer">Prepared from information supplied by the company. This document is not legal advice and does not certify regulatory approval, independent audit, or payment-provider acceptance. Unconfirmed items are identified as such.</p>
    <div class="foot"><span>ASHTECH SARL · Cameroon</span><span>Prepared ${date} · ${esc(doc.status)}</span></div></main>
  </body></html>`;
}

for (const doc of docs) {
  const htmlPath = path.join(outDir, doc.file.replace(/\.pdf$/, ".html"));
  const pdfPath = path.join(outDir, doc.file);
  fs.writeFileSync(htmlPath, renderDoc(doc), "utf8");
  const result = spawnSync("/repl/tools/bin/chromium", [
    "--headless", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
    "--no-pdf-header-footer", `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`
  ], { encoding: "utf8", timeout: 120000 });
  if (result.status !== 0 || !fs.existsSync(pdfPath)) {
    throw new Error(`PDF generation failed for ${doc.file}: ${result.stderr || result.stdout}`);
  }
  console.log(`${doc.file}: ${fs.statSync(pdfPath).size} bytes`);
}
