import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "generated-artifacts", "pawapay-due-diligence");
const logoPath = path.join(root, "artifacts", "yookpay", "public", "logo.png");
const logo = fs.readFileSync(logoPath).toString("base64");
const ashLogoSource = path.join(root, "attached_assets", "IMG_1051_1796206314247.png");
const ashLogoPath = path.join(outDir, "ashtechpay-logo-cropped.png");
fs.mkdirSync(outDir, { recursive: true });
const cropResult = spawnSync("magick", [
  ashLogoSource, "-crop", "890x445+80+290", "+repage", ashLogoPath
], { encoding: "utf8" });
if (cropResult.status !== 0 || !fs.existsSync(ashLogoPath)) {
  throw new Error(`Could not prepare the supplied AshTech Pay logo: ${cropResult.stderr || cropResult.stdout}`);
}
const ashLogo = fs.readFileSync(ashLogoPath).toString("base64");
const date = "2 décembre 2026";

const documents = [
  {
    file: "01-Politique-AML-CFT-PROJET.pdf",
    title: "Politique de lutte contre le blanchiment de capitaux et le financement du terrorisme",
    subtitle: "Cadre opérationnel AML/CFT — version de travail",
    status: "PROJET — NON APPROUVÉ PAR UN CONSEIL",
    sections: [
      ["Avis de statut", [
        { type: "notice", text: "ASHTECH SARL a indiqué qu’aucun conseil formel n’a approuvé cette politique. Ce document est un projet de travail destiné à la revue et à l’adoption par la direction. Il ne constitue pas une preuve d’approbation, de conformité réglementaire ou de certification indépendante." },
        { type: "p", text: "Les contrôles listés comme « déclarés en place » reposent sur les informations communiquées par l’entreprise. Les contrôles signalés « à formaliser / à confirmer » ne sont pas présentés comme déjà opérationnels." }
      ]],
      ["1. Objet et périmètre", [
        { type: "p", text: "La présente politique décrit le cadre de maîtrise des risques de blanchiment de capitaux, de financement du terrorisme, de fraude et d’abus lié aux activités de la plateforme YookPay, exploitée par ASHTECH SARL au Cameroun." },
        { type: "p", text: "YookPay se présente comme une plateforme technologique d’intégration et d’orchestration. Elle n’est pas une banque. Les opérations de paiement sont exécutées par des prestataires tiers autorisés dans leurs juridictions respectives. Les rôles, obligations et contrôles de chaque partenaire doivent être confirmés dans les contrats applicables." },
        { type: "table", headers: ["Élément", "Information déclarée"], rows: [
          ["Entité", "ASHTECH SARL — Cameroun"],
          ["Registre du commerce", "RC/FBOT/2026/B/06"],
          ["Identifiant fiscal", "M022618405800Y"],
          ["Rôle de conformité", "Mfouapon Alassa Assan — MLRO désigné, selon les informations communiquées"]
        ]}
      ]],
      ["2. Gouvernance et responsabilités", [
        { type: "p", text: "La direction d’ASHTECH SARL est responsable de l’adoption de la politique, de l’allocation de moyens, de la validation des catégories de marchands acceptées et de la supervision des incidents. La désignation de Mfouapon Alassa Assan comme MLRO est déclarée dans les informations fournies pour cette revue." },
        { type: "p", text: "Le MLRO coordonne la revue des risques, le traitement des alertes, la conservation des preuves, les échanges avec les prestataires et l’escalade à la direction. Les obligations de déclaration aux autorités, les délais et les canaux applicables doivent être confirmés par un conseil qualifié au Cameroun avant adoption." },
        { type: "notice", text: "À compléter avant adoption : approbateur de direction, date d’entrée en vigueur, suppléant du MLRO, ressources disponibles, mécanisme de revue périodique et preuve écrite de l’adoption." }
      ]],
      ["3. Approche fondée sur les risques", [
        { type: "p", text: "Avant d’intégrer un client ou un marchand, l’entreprise devrait apprécier le pays, l’activité, le produit, les bénéficiaires effectifs, les canaux de paiement, les volumes attendus, les risques de fraude, les possibilités de contournement et les exigences propres à chaque partenaire." },
        { type: "ul", items: [
          "Risque standard : activité compréhensible, documents vérifiables, parcours de paiement cohérent et partenaire ayant confirmé son acceptation.",
          "Risque renforcé : activité sensible, cryptoactifs, paiements transfrontaliers, usage de numéros virtuels pour recevoir des codes d’authentification, opacité sur les bénéficiaires ou incohérences de volumes.",
          "Refus ou suspension : activité illégale, informations fausses, refus de fournir les pièces requises, fraude suspectée, activité interdite par un partenaire ou risque non maîtrisable."
        ]},
        { type: "p", text: "Les deux marchands communiqués pour la présente revue sont soumis à une revue renforcée. Leur présence dans la liste ne signifie pas que pawaPay les a acceptés ou préapprouvés." }
      ]],
      ["4. Contrôles de connaissance client et marchand", [
        { type: "table", headers: ["Contrôle", "État déclaré / à confirmer"], rows: [
          ["Pièce d’identité du représentant", "Déclaré en place : collecte et vérification d’une pièce d’identité."],
          ["Documents d’immatriculation et statut", "Déclaré en place : examen des documents du registre et du statut de l’entreprise."],
          ["Contrat marchand", "Déclaré en place : contrat signé; l’entreprise indique également signer et cacheter les documents concernés."],
          ["Activité et règles d’acceptation", "Déclaré en place : examen de l’activité et vérification de sa compatibilité avec les activités non acceptées par ASHTECH Pay."],
          ["Site web et domaine", "Déclaré en place : vérification des liens, du site et du domaine."],
          ["Bénéficiaires effectifs", "Non confirmé comme contrôle actuellement appliqué; à formaliser et documenter."],
          ["PEP, sanctions et listes de surveillance", "Non confirmé comme contrôle actuellement appliqué; à valider avec les partenaires et conseils compétents."],
          ["Notation documentée du risque et revue périodique", "Non confirmé; à formaliser avant de présenter le dispositif comme pleinement opérationnel."]
        ]}
      ]],
      ["5. Suivi des opérations et alertes", [
        { type: "p", text: "L’entreprise a décrit une expérience pratique du suivi des plateformes et des transactions, des flux Pay-In et Pay-Out et des opérations de paiement. Elle n’a pas confirmé l’existence d’un outil automatisé, de seuils écrits, d’un registre d’alertes, d’un processus PEP/sanctions ni d’indicateurs formalisés. Ces éléments ne sont donc pas attestés par le présent projet." },
        { type: "p", text: "Cadre à mettre en place : rapprocher les transactions des profils approuvés; examiner les opérations atypiques ou répétitives; détecter les incohérences entre marchand, produit, pays, montant, fréquence et destinataire; documenter les alertes; suspendre ou escalader une opération selon les contrats partenaires et les obligations applicables." },
        { type: "ul", items: [
          "Conserver les faits, dates, identifiants de transaction, pièces examinées et décisions prises.",
          "Limiter l’accès aux alertes et aux dossiers de vérification aux personnes autorisées.",
          "Ne pas avertir un client d’une éventuelle déclaration confidentielle lorsque la loi l’interdit.",
          "Escalader rapidement au MLRO et, si nécessaire, au prestataire concerné."
        ]}
      ]],
      ["6. Conservation, confidentialité et formation", [
        { type: "p", text: "Les dossiers d’identité, d’entreprise, de contrat, de revue du site, de transactions et de décisions doivent être conservés de manière sécurisée pendant la durée déterminée par les obligations applicables et les contrats partenaires. Les durées exactes restent à confirmer juridiquement." },
        { type: "p", text: "Le MLRO déclare avoir suivi une formation en ligne et acquis des connaissances AML/CFT, KYC/KYB, surveillance des transactions et gestion des risques. Aucune certification officielle n’est disponible selon les informations communiquées. Un plan de formation périodique des personnes concernées reste à formaliser." }
      ]],
      ["7. Adoption et révision", [
        { type: "p", text: "Avant application comme politique officielle, le présent projet doit être revu par la direction d’ASHTECH SARL et un conseiller qualifié en conformité au Cameroun, aligné sur les contrats et règles des prestataires, puis adopté par écrit. Toute version approuvée devra porter un numéro, une date d’entrée en vigueur, un responsable et une date de prochaine revue." },
        { type: "table", headers: ["Validation", "À compléter après revue"], rows: [
          ["Approbateur de la direction", "Nom et fonction : ______________________________"],
          ["Décision et date d’adoption", "____________________________________________"],
          ["Prochaine revue", "____________________________________________"]
        ]}
      ]]
    ]
  },
  {
    file: "02-Politique-Onboarding-KYC-KYB.pdf",
    title: "Politique d’intégration et de vérification des marchands",
    subtitle: "Procédure KYC/KYB et revue des activités",
    status: "PROJET OPÉRATIONNEL — À FORMALISER",
    sections: [
      ["1. Objet", [
        { type: "p", text: "Cette procédure décrit les vérifications que l’entreprise déclare appliquer lors de l’intégration des marchands et les étapes complémentaires à formaliser. Elle vise à comprendre l’identité, l’existence légale, le site, les produits et les flux de paiement avant toute activation." },
        { type: "notice", text: "Les contrôles « déclarés » ci-dessous proviennent des réponses de l’entreprise; aucun dossier individuel n’a été audité pour la préparation de ce document." }
      ]],
      ["2. Vérifications déclarées par l’entreprise", [
        { type: "table", headers: ["Étape", "Éléments déclarés"], rows: [
          ["Identité", "Collecte et examen de la carte d’identité du représentant."],
          ["Existence de l’entreprise", "Examen des documents du registre et du statut de l’entreprise."],
          ["Contrat", "Signature du contrat marchand; signature et cachet des documents concernés."],
          ["Activité", "Lecture et compréhension de l’activité pour vérifier qu’elle ne fait pas partie des activités refusées par ASHTECH Pay."],
          ["Présence en ligne", "Vérification des liens, du site web et du domaine communiqués."]
        ]}
      ]],
      ["3. Parcours d’intégration", [
        { type: "ul", items: [
          "Recevoir le formulaire, les coordonnées du représentant, la description détaillée des produits et les flux de fonds attendus.",
          "Vérifier l’identité du représentant et examiner les documents d’immatriculation, le statut juridique et la cohérence du nom commercial.",
          "Consulter le site et le domaine : disponibilité, propriétaire ou lien avec le marchand lorsque vérifiable, produits réellement proposés, prix, remboursements, coordonnées et cohérence avec l’activité déclarée.",
          "Comparer les produits, pays, monnaies, moyens de paiement, pay-ins, pay-outs et bénéficiaires avec les capacités et conditions des partenaires sollicités.",
          "Faire signer le contrat marchand et conserver les documents signés et cachetés lorsqu’un cachet est utilisé.",
          "Documenter une décision : accepter sous conditions, demander des pièces supplémentaires, refuser ou transmettre pour revue renforcée.",
          "N’activer les flux qu’après vérification du partenaire concerné et configuration des limites applicables."
        ]}
      ]],
      ["4. Contrôles à formaliser ou confirmer", [
        { type: "table", headers: ["Contrôle", "Statut connu"], rows: [
          ["Bénéficiaires effectifs et structure de propriété", "Non confirmé; ajouter une collecte et vérification documentée."],
          ["PEP, sanctions et listes de surveillance", "Non confirmé; déterminer le processus applicable avec les partenaires et un conseiller."],
          ["Notation du risque et critères d’escalade", "Non confirmé; formaliser les facteurs, seuils et approbations."],
          ["Revue périodique et mise à jour des dossiers", "Non confirmé; définir périodicité selon le risque."],
          ["Suivi des transactions, limites et alertes", "Expérience pratique déclarée; outil, seuils et journaux formels non confirmés."],
          ["Vérification indépendante des documents", "Processus et moyens de vérification indépendants non précisés."]
        ]}
      ]],
      ["5. Revue renforcée des activités fournies", [
        { type: "p", text: "Flow Digital SARLU / Simix (simix.site) : vente de numéros virtuels temporaires utilisés pour recevoir des codes SMS de services tiers. Cette activité peut faciliter le contournement de contrôles d’inscription ou d’authentification et expose aux risques d’abus, fraude et violations des règles des plateformes concernées. Exiger une revue détaillée des usages, pays, fournisseurs de numéros, clients et contrôles d’abus; demander l’accord écrit des partenaires de paiement avant toute activation de leurs flux." },
        { type: "p", text: "Biztechsarlu / Biz-transPay (biz-transpay.com) : plateforme de vente et de paiement pour créateurs, marchands, prestataires et développeurs; activité annoncée incluant collecte de paiements, cryptoactifs et décaissements Mobile Money. Clarifier qui reçoit les fonds, les actifs numériques et réseaux concernés, le rôle de chaque partie, les pays desservis et les contrôles appliqués. Ne pas traiter les flux crypto ou pay-out comme acceptés sans accord écrit du partenaire." },
        { type: "notice", text: "Ces marchands sont indiqués comme actifs par l’entreprise, mais leur inclusion dans cette procédure ne signifie pas que pawaPay a approuvé les marchands ou leurs activités." }
      ]],
      ["6. Dossier et conservation", [
        { type: "ul", items: [
          "Conserver la pièce d’identité, les justificatifs d’entreprise, le contrat, les résultats de revue du site et la décision d’intégration.",
          "Enregistrer la date, l’identité du réviseur, les pièces manquantes, les conditions d’acceptation et les limites communiquées.",
          "Restreindre l’accès aux dossiers; appliquer les durées de conservation validées par conseil et partenaires.",
          "Réexaminer le dossier lorsqu’un changement de propriétaire, de produit, de domaine, de pays, de bénéficiaire ou de volume est signalé."
        ]}
      ]],
      ["7. Décision et escalade", [
        { type: "p", text: "Toute incohérence importante, document douteux, activité non comprise, risque de contournement ou activité refusée doit être transmise au MLRO et à la direction avant activation. Une décision de refus ou de suspension doit être enregistrée. Les exigences légales et contractuelles de notification doivent être confirmées avant d’être appliquées." }
      ]]
    ]
  },
  {
    file: "03-Activites-Autorisees-et-Interdites.pdf",
    title: "Activités autorisées, restreintes et interdites",
    subtitle: "Cadre d’acceptation des marchands et produits",
    status: "PROJET — VALIDATION DES PARTENAIRES REQUISE",
    sections: [
      ["1. Principe d’acceptation", [
        { type: "p", text: "Une activité ne peut être traitée par YookPay que si elle est légale dans les pays concernés, comprise et documentée par ASHTECH SARL, compatible avec le parcours de paiement et acceptée par le ou les prestataires sollicités. YookPay est une plateforme technologique et n’est pas une banque; les prestataires tiers exécutent les opérations selon leurs propres autorisations et conditions." },
        { type: "notice", text: "Cette liste est un projet de cadre interne. Elle ne remplace ni les conditions des prestataires ni un avis juridique. La décision finale dépend de la revue documentée du marchand et de l’accord du partenaire concerné." }
      ]],
      ["2. Activités pouvant être examinées", [
        { type: "ul", items: [
          "Vente de biens et services licites avec description claire, prix, modalités de livraison et mécanisme de réclamation.",
          "Services numériques et offres de créateurs clairement identifiés, avec droits de vente établis.",
          "Collecte ou décaissement Mobile Money lorsque le pays, le produit, le marchand et le partenaire sont éligibles.",
          "Autres catégories seulement après vérification des obligations locales, des flux et de l’approbation du partenaire."
        ]}
      ]],
      ["3. Activités interdites ou à refuser", [
        { type: "ul", items: [
          "Activités illégales, fraude, usurpation d’identité, blanchiment, financement d’activités terroristes ou dissimulation de bénéficiaire.",
          "Produits contrefaits, biens volés, escroqueries, hameçonnage, logiciels malveillants, services d’intrusion ou collecte non autorisée de données.",
          "Activités non déclarées, fausses informations d’entreprise, documents falsifiés ou refus de fournir les pièces nécessaires.",
          "Toute activité expressément interdite par la loi, les règles du réseau ou le contrat d’un prestataire impliqué.",
          "Flux conçus pour contourner les contrôles d’identité, les limites, les règles d’authentification ou les mesures de sécurité d’une plateforme tierce."
        ]}
      ]],
      ["4. Activités restreintes et soumises à revue renforcée", [
        { type: "table", headers: ["Catégorie", "Conditions minimales avant toute activation"], rows: [
          ["Cryptoactifs", "Identifier actifs, réseaux, provenance et destination des fonds; vérifier la légalité locale et obtenir l’accord écrit du partenaire. Aucun flux crypto n’est présumé accepté."],
          ["Pay-outs et versements à des tiers", "Documenter le bénéficiaire, le motif, la source des fonds, les pays et les contrôles du partenaire; appliquer les limites et approbations convenues."],
          ["Numéros virtuels et réception de codes SMS", "Examiner les usages, les plateformes visées, la provenance des numéros et les mesures contre le contournement, les abus et la fraude; obtenir une acceptation écrite des partenaires."],
          ["Plateformes d’intermédiation / marketplace", "Identifier vendeurs, bénéficiaires réels, flux de fonds, règles de remboursement, réclamations et partage des responsabilités."],
          ["Activités transfrontalières", "Vérifier pays, devises, partenaires, restrictions et obligations applicables dans chaque parcours."]
        ]}
      ]],
      ["5. Application aux marchands déclarés", [
        { type: "p", text: "Flow Digital SARLU / Simix (simix.site) : activité de vente de numéros virtuels temporaires pour réception de codes de vérification. Statut de cette politique : revue renforcée requise; aucune préapprobation de pawaPay n’est affirmée." },
        { type: "p", text: "Biztechsarlu / Biz-transPay (biz-transpay.com) : vente en ligne et plateforme de paiement annoncée, avec collecte de paiements incluant la crypto et décaissements Mobile Money. Statut de cette politique : clarification de rôle et revue renforcée requises, notamment pour crypto et pay-outs; aucune préapprobation de pawaPay n’est affirmée." }
      ]],
      ["6. Suspension et réexamen", [
        { type: "p", text: "L’entreprise devrait suspendre ou limiter un flux lorsqu’une activité change, qu’un partenaire retire son accord, qu’un document paraît incohérent, qu’un signal de fraude apparaît ou que les risques dépassent les limites acceptées. La décision, les éléments examinés et l’escalade doivent être consignés." },
        { type: "p", text: "Avant adoption, la direction doit compléter les catégories précises refusées par les partenaires, les pays non desservis, les seuils de risque, les responsabilités opérationnelles et la procédure d’appel des décisions." }
      ]]
    ]
  },
  {
    file: "04-Liste-Marchands-Corporate-Actifs.pdf",
    title: "Liste des marchands corporate actifs",
    subtitle: "Informations déclarées pour la revue Enhanced Due Diligence",
    status: "CONFIDENTIEL — INFORMATIONS DÉCLARÉES PAR L’ENTREPRISE",
    sections: [
      ["Résumé", [
        { type: "p", text: "La liste ci-dessous reprend les deux marchands corporate communiqués comme actifs. Les descriptions n’ont pas été auditées indépendamment pour la préparation de ce document. Leur inclusion ne confirme pas l’approbation par pawaPay." },
        { type: "table", headers: ["Donnée", "Valeur"], rows: [
          ["Nombre de marchands corporate déclarés", "2"],
          ["Site de la plateforme soumis à revue", "https://yookpay.com"],
          ["Rôle de YookPay", "Plateforme technologique; opérations exécutées par des prestataires tiers"]
        ]}
      ]],
      ["Marchand 1 — Flow Digital SARLU", [
        { type: "table", headers: ["Champ", "Information communiquée"], rows: [
          ["Raison sociale", "Flow Digital SARLU"],
          ["Nom / site d’activité", "Simix — https://simix.site"],
          ["Catégorie", "Vente de numéros virtuels temporaires et service de réception de codes SMS de vérification"],
          ["Description", "Le client sélectionne un service tiers, achète un numéro virtuel temporaire puis consulte le code SMS reçu. Le site annonce plus de 500 services et une couverture visée de 54 pays africains."],
          ["Moyens de paiement annoncés", "Mobile Money; Orange Money, MTN, Wave et Moov Money selon la description fournie."],
          ["Risque à examiner", "Risque accru d’usage pour contourner l’authentification ou les règles des plateformes tierces; fraude, abus et exigences des partenaires."],
          ["Statut dans cette revue", "Déclaré actif par l’entreprise; revue renforcée et acceptation écrite des partenaires à vérifier."],
          ["Référence d’acceptation pawaPay", "Non fournie; aucune approbation n’est affirmée."]
        ]}
      ]],
      ["Marchand 2 — Biztechsarlu", [
        { type: "table", headers: ["Champ", "Information communiquée"], rows: [
          ["Raison sociale", "Biztechsarlu"],
          ["Nom / site d’activité", "Biz-transPay — https://biz-transpay.com"],
          ["Catégorie", "Vente en ligne et plateforme de paiements pour créateurs, marchands, prestataires, développeurs et entrepreneurs."],
          ["Description", "Création et partage d’offres, vente de produits numériques, suivi de ventes, collecte de paiements incluant la crypto selon l’offre annoncée et décaissements Mobile Money."],
          ["Risque à examiner", "Cryptoactifs, rôle d’intermédiaire, origine et destination des fonds, pay-outs à des tiers et bénéficiaires effectifs."],
          ["Statut dans cette revue", "Déclaré actif par l’entreprise; clarification et revue renforcée des flux et de l’acceptation partenaire requises."],
          ["Référence d’acceptation pawaPay", "Non fournie; aucune approbation n’est affirmée."]
        ]}
      ]],
      ["Contrôles d’intégration déclarés", [
        { type: "ul", items: [
          "Vérification de la carte d’identité du représentant.",
          "Examen des documents du registre et du statut de l’entreprise.",
          "Contrat marchand signé; documents concernés signés et cachetés selon la réponse de l’entreprise.",
          "Lecture de l’activité pour vérifier qu’elle n’est pas exclue par ASHTECH Pay.",
          "Vérification des liens, du site et du domaine."
        ]},
        { type: "notice", text: "La vérification des bénéficiaires effectifs, du PEP/sanctions, de l’outil de surveillance et des critères de scoring n’a pas été confirmée dans les informations reçues. Elle doit être clarifiée avant de présenter le dispositif comme complet." }
      ]]
    ]
  },
  {
    file: "05-Profil-Plateforme-et-URL.pdf",
    title: "Profil de la plateforme et URL de revue",
    subtitle: "Informations de présentation à destination de pawaPay",
    status: "CONFIDENTIEL — POUR REVUE PARTENAIRE",
    sections: [
      ["Plateforme", [
        { type: "table", headers: ["Champ", "Information"], rows: [
          ["URL principale à examiner", "https://yookpay.com"],
          ["Entité exploitante", "ASHTECH SARL — société enregistrée au Cameroun"],
          ["Registre du commerce", "RC/FBOT/2026/B/06"],
          ["Identifiant fiscal", "M022618405800Y"],
          ["Domaine associé déclaré", "https://ashtechpay.com"],
          ["Rôle", "Plateforme technologique d’orchestration et d’intégration des paiements; non bancaire."]
        ]}
      ]],
      ["Modèle de service", [
        { type: "p", text: "YookPay connecte des utilisateurs et marchands à des prestataires de paiement tiers. Les services présentés incluent des dépôts / pay-ins, retraits / pay-outs, certains échanges entre portefeuilles locaux et USDT, ainsi que des liens et pages de paiement. Les moyens disponibles dépendent du pays, du compte, du type de transaction et du partenaire." },
        { type: "notice", text: "ASHTECH SARL déclare ne pas être une banque. Les paiements sont traités ou exécutés par des prestataires tiers autorisés selon leurs propres juridictions. Ce document ne prétend pas qu’ASHTECH SARL détient une autorisation bancaire ou une licence de paiement." }
      ]],
      ["Parcours général d’une opération", [
        { type: "ul", items: [
          "Le client choisit le type d’opération et le moyen disponible.",
          "YookPay transmet ou facilite la transmission des instructions et données nécessaires au prestataire concerné.",
          "Le prestataire exécute ses contrôles, accepte ou refuse l’opération et communique son état.",
          "YookPay affiche ou met à jour l’état reçu et assure le suivi opérationnel dans les limites de son rôle et des intégrations."
        ]},
        { type: "p", text: "La répartition exacte de la garde des fonds, du règlement, des contrôles et des responsabilités varie par intégration et doit être vérifiée dans les accords correspondants." }
      ]],
      ["Marchands corporate communiqués", [
        { type: "ul", items: [
          "Flow Digital SARLU — Simix, https://simix.site : vente de numéros virtuels temporaires pour recevoir des codes SMS; revue renforcée requise.",
          "Biztechsarlu — Biz-transPay, https://biz-transpay.com : vente en ligne, collecte de paiements annoncée incluant la crypto et versements Mobile Money; clarification et revue renforcée requises."
        ]},
        { type: "p", text: "Les deux marchands sont déclarés actifs par l’entreprise. Leur inclusion dans ce profil n’équivaut pas à une autorisation ou à une approbation par pawaPay." }
      ]],
      ["Portée de cette présentation", [
        { type: "p", text: "Cette fiche a été préparée pour faciliter l’examen de l’URL et du modèle de la plateforme. Elle ne remplace pas les documents d’entreprise, contrats partenaires, preuves de contrôles ni vérification indépendante demandés par pawaPay." }
      ]]
    ]
  },
  {
    file: "06-CV-Mfouapon-Alassa-Assan-MLRO.pdf",
    title: "Curriculum vitae",
    subtitle: "Mfouapon Alassa Assan — MLRO désigné",
    status: "CONFIDENTIEL — PARCOURS DÉCLARÉ, À COMPLÉTER",
    resume: true,
    sections: [
      ["Profil", [
        { type: "p", text: "Professionnel des services numériques et des paiements électroniques, avec une expérience pratique déclarée depuis 2017 dans les paiements en ligne, Mobile Money, l’intégration de solutions de collecte et de décaissement et le suivi d’opérations." },
        { type: "p", text: "Désigné comme MLRO d’ASHTECH SARL pour la revue communiquée par pawaPay. Les informations biographiques et expériences ci-dessous sont basées sur les déclarations reçues et restent à compléter par des dates, employeurs et justificatifs." }
      ]],
      ["Expérience pertinente", [
        { type: "table", headers: ["Période", "Activité / rôle", "Responsabilités déclarées"], rows: [
          ["Depuis 2017 — dates détaillées à confirmer", "Paiements électroniques et Mobile Money", "Intégration de paiements dans des services; compréhension des flux et risques; utilisation et suivi de plateformes de paiement, notamment pawaPay et EasyChange; opérations de collecte (Pay-In) et de décaissement (Pay-Out); suivi des transactions et gestion opérationnelle des paiements."],
          ["Dates à confirmer", "Business Informatique — activités informatiques et services numériques", "Activités liées aux services informatiques, à l’accompagnement numérique et aux solutions digitales. Employeur, fonction exacte et périodes à préciser."]
        ]}
      ]],
      ["Connaissances et domaines de travail", [
        { type: "ul", items: [
          "Paiements électroniques, Mobile Money et intégration de solutions de collecte et de décaissement.",
          "Compréhension des flux Pay-In / Pay-Out et suivi opérationnel des transactions.",
          "Notions déclarées en KYC/KYB : identification, vérification et connaissance des clients et entreprises.",
          "Notions déclarées en AML/CFT, détection d’opérations inhabituelles et sensibilisation aux risques de fraude et de conformité.",
          "Revue des activités marchandes, des liens, sites et domaines dans le cadre de l’intégration."
        ]}
      ]],
      ["Formation AML/CFT", [
        { type: "p", text: "Formation et apprentissage en ligne déclarés en AML/CFT, KYC/KYB, surveillance des transactions et gestion des risques liés aux paiements numériques." },
        { type: "notice", text: "Aucune certification officielle n’est disponible selon les informations communiquées. Organisme, intitulé exact et dates de formation n’ont pas été fournis; ce CV ne présente donc pas de certificat ni de qualification réglementaire." }
      ]],
      ["Informations à compléter avant transmission finale", [
        { type: "ul", items: [
          "Dates exactes des fonctions et noms des organisations ou entreprises concernées.",
          "Formation initiale, diplômes, langues et coordonnées professionnelles si pawaPay les demande.",
          "Exemples vérifiables de responsabilités AML/CFT réellement exercées.",
          "Date et preuve formelle de désignation comme MLRO, si disponibles."
        ]},
        { type: "p", text: "Aucune date, certification, relation d’emploi ou autorisation professionnelle non confirmée n’a été ajoutée." }
      ]]
    ]
  }
];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function renderBlock(block) {
  if (block.type === "p") return `<p>${escapeHtml(block.text)}</p>`;
  if (block.type === "notice") return `<div class="notice">${escapeHtml(block.text)}</div>`;
  if (block.type === "ul") return `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  if (block.type === "table") {
    return `<table><thead><tr>${block.headers.map((value) => `<th>${escapeHtml(value)}</th>`).join("")}</tr></thead><tbody>${
      block.rows.map((row) => `<tr>${row.map((value) => `<td>${escapeHtml(value)}</td>`).join("")}</tr>`).join("")
    }</tbody></table>`;
  }
  return "";
}

function renderResume() {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>CV — Mfouapon Alassa Assan</title>
  <style>
    @page { size: A4; margin: 13mm 16mm 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #20251f; font: 9.4pt/1.38 Arial, "DejaVu Sans", sans-serif; }
    .brands { display: flex; align-items: center; gap: 14px; padding-bottom: 7px; border-bottom: 2px solid #d6ec8d; }
    .brand-yook { display: flex; align-items: center; gap: 6px; font-size: 9pt; font-weight: 700; }
    .yook-mark { display: inline-flex; flex: none; align-items: center; justify-content: center; overflow: hidden; border-radius: 28%; background: #d6ec8d; }
    .yook-mark > span { width: 80%; height: 80%; background: #171717; -webkit-mask-image: url("data:image/png;base64,${logo}"); mask-image: url("data:image/png;base64,${logo}"); -webkit-mask-size: contain; mask-size: contain; -webkit-mask-position: center; mask-position: center; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }
    .brand-yook .yook-mark { width: 25px; height: 25px; }
    .ashtech-logo { width: 92px; height: 42px; object-fit: contain; }
    .confidential { margin-left: auto; color: #637c1d; font-size: 7pt; font-weight: 700; letter-spacing: .08em; }
    .identity { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding: 12px 0 9px; }
    h1 { margin: 0; font-size: 24pt; line-height: 1.08; letter-spacing: -.035em; }
    .headline { margin: 5px 0 0; color: #637c1d; font-size: 11pt; font-weight: 700; }
    .org { max-width: 145px; color: #626a5f; font-size: 8pt; line-height: 1.45; text-align: right; }
    .summary { border-left: 3px solid #d6ec8d; background: #eff7d4; padding: 8px 11px; margin: 3px 0 12px; font-size: 9pt; }
    h2 { margin: 13px 0 7px; padding-bottom: 4px; border-bottom: 1px solid #e1e5dc; color: #637c1d; font-size: 10pt; line-height: 1.2; letter-spacing: .08em; text-transform: uppercase; break-after: avoid; }
    .role { margin: 8px 0 3px; }
    .role-head { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
    .role-title { font-weight: 700; font-size: 9.5pt; }
    .dates { flex: none; color: #626a5f; font-size: 8pt; text-align: right; }
    .role-sub { margin-top: 1px; color: #626a5f; font-size: 8.3pt; }
    ul { margin: 4px 0 6px; padding-left: 17px; }
    li { padding-left: 1px; margin-bottom: 2px; }
    .skills { line-height: 1.55; }
    .training { margin: 0; }
    .note { margin-top: 11px; padding-top: 6px; border-top: 1px solid #e1e5dc; color: #626a5f; font-size: 7.4pt; }
  </style>
</head>
<body>
  <div class="brands">
    <div class="brand-yook"><span class="yook-mark"><span></span></span><span>YookPay</span></div>
    <img class="ashtech-logo" src="data:image/png;base64,${ashLogo}" alt="AshTech Pay">
    <span class="confidential">CURRICULUM VITAE · CONFIDENTIEL</span>
  </div>
  <header>
    <div class="identity">
      <div>
        <h1>Mfouapon Alassa Assan</h1>
        <p class="headline">MLRO désigné · Paiements électroniques &amp; Mobile Money</p>
      </div>
      <div class="org">ASHTECH SARL<br>Cameroun<br>CV préparé le ${date}</div>
    </div>
    <div class="summary">Professionnel des services numériques et des paiements, avec une expérience pratique déclarée depuis 2017. Expérience en intégration de solutions de collecte et de décaissement, suivi des opérations et compréhension des risques liés aux paiements digitaux.</div>
  </header>

  <section>
    <h2>Expérience professionnelle</h2>
    <div class="role">
      <div class="role-head"><span class="role-title">Paiements électroniques &amp; Mobile Money</span><span class="dates">Depuis 2017 · dates exactes à confirmer</span></div>
      <div class="role-sub">Intégration et suivi de solutions de paiement</div>
      <ul>
        <li>Intégration des paiements dans des services et suivi opérationnel des plateformes.</li>
        <li>Compréhension des flux de collecte (Pay-In) et de décaissement (Pay-Out), et suivi des transactions.</li>
        <li>Utilisation et suivi de plateformes, notamment pawaPay et EasyChange.</li>
        <li>Connaissance pratique des risques de paiement et des enjeux de fraude et de conformité.</li>
      </ul>
    </div>
    <div class="role">
      <div class="role-head"><span class="role-title">Business Informatique</span><span class="dates">Période à préciser</span></div>
      <div class="role-sub">Activités informatiques et services numériques</div>
      <ul><li>Activités liées aux services informatiques, à l’accompagnement numérique et aux solutions digitales.</li></ul>
    </div>
    <div class="role">
      <div class="role-head"><span class="role-title">MLRO désigné</span><span class="dates">ASHTECH SARL</span></div>
      <div class="role-sub">Fonction déclarée pour le dispositif de conformité de la plateforme YookPay.</div>
    </div>
  </section>

  <section>
    <h2>Compétences clés</h2>
    <p class="skills">Paiements électroniques · Mobile Money · Intégration de paiements · Flux Pay-In / Pay-Out · Suivi des transactions · KYC/KYB · Notions AML/CFT · Sensibilisation aux risques de fraude · Revue de sites et domaines marchands</p>
  </section>

  <section>
    <h2>Formation et perfectionnement</h2>
    <p class="training">Apprentissage en ligne déclaré en AML/CFT, KYC/KYB, surveillance des transactions et gestion des risques liés aux paiements numériques. Aucune certification officielle n’est disponible selon les informations communiquées.</p>
  </section>

  <p class="note">Parcours présenté selon les informations communiquées. Les employeurs, dates exactes et attestations de formation n’ont pas été fournis; aucune expérience ni certification non confirmée n’a été ajoutée.</p>
</body>
</html>`;
}

function renderDocument(document) {
  if (document.resume) return renderResume();
  const sections = document.sections.map(([heading, blocks]) =>
    `<section><h2>${escapeHtml(heading)}</h2>${blocks.map(renderBlock).join("")}</section>`
  ).join("");
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(document.title)}</title>
  <style>
    @page { size: A4; margin: 20mm 18mm 18mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #20251f; font: 10.2pt/1.52 Arial, "DejaVu Sans", sans-serif; }
    .topline { height: 12mm; border-bottom: 1px solid #e1e5dc; display: flex; align-items: center; gap: 8px; color: #626a5f; font-size: 8pt; letter-spacing: .08em; }
    .brand-lockup { display: flex; align-items: center; gap: 8px; }
    .topline .yook-mark { width: 23px; height: 23px; }
    .topline .ashtech-logo { width: 78px; height: 38px; object-fit: contain; }
    .brand-lockup strong { font-weight: 700; }
    .topline .conf { margin-left: auto; color: #637c1d; font-weight: 700; }
    .foot { margin-top: 18px; padding-top: 6px; border-top: 1px solid #e1e5dc; color: #626a5f; font-size: 7.5pt; display: flex; justify-content: space-between; }
    .cover { padding: 7mm 0 9mm; border-bottom: 3px solid #d6ec8d; margin-bottom: 8mm; }
    .cover-brands { display: flex; align-items: center; gap: 17px; margin-bottom: 10px; }
    .cover-yook { display: flex; align-items: center; gap: 9px; color: #20251f; font-size: 14pt; }
    .cover-yook strong { font-weight: 700; }
    .cover .yook-mark { width: 48px; height: 48px; }
    .cover .ashtech-logo { width: 190px; height: 88px; object-fit: contain; }
    .yook-mark { display: inline-flex; flex: none; align-items: center; justify-content: center; overflow: hidden; border-radius: 28%; background: #d6ec8d; }
    .yook-mark > span { width: 80%; height: 80%; background: #171717; -webkit-mask-image: url("data:image/png;base64,${logo}"); mask-image: url("data:image/png;base64,${logo}"); -webkit-mask-size: contain; mask-size: contain; -webkit-mask-position: center; mask-position: center; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }
    .kicker { margin: 7px 0 8px; color: #637c1d; text-transform: uppercase; font-weight: 700; letter-spacing: .12em; font-size: 8pt; }
    h1 { color: #141a15; font-size: 24pt; line-height: 1.14; margin: 0 0 10px; }
    .subtitle { margin: 0 0 18px; color: #56645a; font-size: 12pt; }
    .status { display: inline-block; background: #d6ec8d; border: 1px solid #d6ec8d; color: #20251f; border-radius: 4px; padding: 6px 9px; font-size: 8pt; font-weight: 700; letter-spacing: .04em; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 20px; }
    .meta div { border-top: 1px solid #dfe7dc; padding-top: 7px; }
    .meta span { display: block; color: #758176; font-size: 8pt; text-transform: uppercase; letter-spacing: .05em; }
    .meta strong { display: block; margin-top: 3px; font-size: 9pt; }
    h2 { margin: 24px 0 9px; padding-bottom: 6px; border-bottom: 1px solid #e1e5dc; color: #637c1d; font-size: 14pt; break-after: avoid; }
    p { margin: 7px 0 10px; }
    ul { margin: 6px 0 12px; padding-left: 20px; }
    li { padding: 0 0 5px 2px; }
    .notice { margin: 11px 0 13px; padding: 10px 12px; border-left: 3px solid #d6ec8d; background: #eff7d4; color: #384523; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 14px; font-size: 8.5pt; break-inside: auto; }
    tr { break-inside: avoid; }
    th { text-align: left; color: #20251f; background: #d6ec8d; padding: 7px 8px; vertical-align: top; }
    td { border: 1px solid #e1e5dc; padding: 7px 8px; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f7f9f4; }
    section { break-inside: auto; }
    .disclaimer { margin-top: 17px; font-size: 8pt; color: #626a5f; }
    a { color: #637c1d; }
  </style>
</head>
<body>
  <div class="topline"><div class="brand-lockup"><span class="yook-mark" aria-label="YookPay"><span></span></span><strong>YOOKPAY</strong><img class="ashtech-logo" src="data:image/png;base64,${ashLogo}" alt="AshTech Pay"></div><span class="conf">CONFIDENTIEL · PAWAPAY</span></div>
  <main>
    <header class="cover">
      <div class="cover-brands">
        <div class="cover-yook"><span class="yook-mark" aria-label="YookPay"><span></span></span><strong>YookPay</strong></div>
        <img class="ashtech-logo" src="data:image/png;base64,${ashLogo}" alt="Logo AshTech Pay">
      </div>
      <div class="kicker">Dossier de revue Enhanced Due Diligence</div>
      <h1>${escapeHtml(document.title)}</h1>
      <p class="subtitle">${escapeHtml(document.subtitle)}</p>
      <div class="status">${escapeHtml(document.status)}</div>
      <div class="meta">
        <div><span>Entité</span><strong>ASHTECH SARL · Cameroun</strong></div>
        <div><span>Date de préparation</span><strong>${date}</strong></div>
        <div><span>Plateforme</span><strong>YookPay · yookpay.com</strong></div>
        <div><span>Usage</span><strong>Revue partenaire pawaPay</strong></div>
      </div>
    </header>
    ${sections}
    <p class="disclaimer">Document préparé à partir des informations communiquées par l’entreprise. Il ne constitue pas un avis juridique et ne certifie ni l’approbation réglementaire ni l’acceptation par un prestataire. Les informations non confirmées sont signalées comme telles.</p>
    <div class="foot"><span>ASHTECH SARL · Cameroun</span><span>Préparé le ${date} · ${escapeHtml(document.status)}</span></div>
  </main>
</body>
</html>`;
}

for (const document of documents) {
  const htmlPath = path.join(outDir, document.file.replace(/\.pdf$/, ".html"));
  const pdfPath = path.join(outDir, document.file);
  fs.writeFileSync(htmlPath, renderDocument(document), "utf8");
  const result = spawnSync("/repl/tools/bin/chromium", [
    "--headless", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
    "--no-pdf-header-footer", `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`
  ], { encoding: "utf8", timeout: 120000 });
  if (result.status !== 0 || !fs.existsSync(pdfPath)) {
    throw new Error(`PDF generation failed for ${document.file}: ${result.stderr || result.stdout}`);
  }
  console.log(`${document.file}: ${fs.statSync(pdfPath).size} bytes`);
}
