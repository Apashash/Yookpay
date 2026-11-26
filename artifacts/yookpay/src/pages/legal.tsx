import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowUpRight, Building2, Cookie, FileText, ShieldCheck } from "lucide-react";
import { YookPayLogo } from "@/components/yookpay-logo";
import { SupportFloat } from "@/components/support-float";
import { ThemeToggle } from "@/components/theme-toggle";
import "./legal.css";

const legalSections = [
  { id: "conditions", label: "Conditions d’utilisation", icon: FileText },
  { id: "confidentialite", label: "Confidentialité", icon: ShieldCheck },
  { id: "cookies", label: "Cookies et stockage local", icon: Cookie },
  { id: "mentions-legales", label: "Mentions légales", icon: Building2 },
] as const;

const paymentProviders = [
  "AccountPe",
  "ENKAP",
  "IziChangePay (IziPay)",
  "Maviance / SmobilPay",
  "PayDunya",
  "pawaPay",
  "PixPay",
];

function LegalSectionTitle({
  number,
  title,
}: {
  number: string;
  title: string;
}) {
  return (
    <div className="legal-section-title">
      <span>{number}</span>
      <h2>{title}</h2>
    </div>
  );
}

export default function Legal() {
  useEffect(() => {
    const previousTitle = document.title;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = description?.content;

    document.title = "Informations légales — YookPay";
    if (description) {
      description.content =
        "Projet de conditions d’utilisation, de confidentialité, de cookies et de mentions légales de YookPay, exploité par ASHTECH SARL.";
    }

    const sectionId = decodeURIComponent(window.location.hash.slice(1));
    if (sectionId) {
      window.requestAnimationFrame(() => {
        document.getElementById(sectionId)?.scrollIntoView({ block: "start" });
      });
    }

    return () => {
      document.title = previousTitle;
      if (description && previousDescription !== undefined) {
        description.content = previousDescription;
      }
    };
  }, []);

  return (
    <main className="legal-page">
      <header className="legal-header">
        <Link className="legal-brand" href="/" aria-label="YookPay, revenir à l’accueil">
          <YookPayLogo size="sm" showText={false} />
          <span>YookPay</span>
        </Link>
        <div className="legal-header-actions">
          <Link className="legal-back-link" href="/">
            <ArrowLeft aria-hidden="true" />
            Retour au site
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <div className="legal-content">
        <div className="legal-intro">
          <span className="legal-eyebrow">Transparence & cadre d’utilisation</span>
          <h1>Informations légales</h1>
          <p>
            Les informations sur l’exploitant, l’utilisation de YookPay et les données nécessaires
            au fonctionnement de la plateforme.
          </p>
          <div className="legal-draft-notice" role="note">
            <strong>Projet de rédaction — à faire valider avant publication.</strong>
            <span>
              Ce contenu est informatif et ne constitue pas un avis juridique. Les règles applicables
              aux paiements et à la protection des données varient selon les pays. ASHTECH SARL doit
              faire vérifier ces textes par un juriste qualifié avant de les présenter comme des
              conditions définitives.
            </span>
          </div>
          <nav className="legal-section-nav" aria-label="Sections juridiques">
            {legalSections.map(({ id, label, icon: Icon }) => (
              <a key={id} href={`#${id}`}>
                <Icon aria-hidden="true" />
                {label}
              </a>
            ))}
          </nav>
          <p className="legal-updated">Projet préparé le 26 novembre 2026</p>
        </div>

        <div className="legal-documents">
          <section className="legal-document" id="conditions">
            <LegalSectionTitle number="01" title="Conditions d’utilisation" />
            <p className="legal-lead">
              Ce projet décrit les règles générales envisagées pour l’accès à YookPay. Il ne remplace
              pas les conditions propres aux opérateurs et prestataires de paiement.
            </p>

            <h3>La plateforme et ses services</h3>
            <p>
              YookPay est une plateforme technologique d’orchestration et d’intégration des paiements
              exploitée par ASHTECH SARL. Les fonctionnalités actuellement présentées comprennent
              les dépôts et pay-ins, les retraits et pay-outs, les échanges entre certains
              portefeuilles en devise locale et USDT, ainsi que la création de liens de paiement et
              leur page de paiement hébergée. Les fonctions API disponibles sont décrites dans la
              documentation.
            </p>
            <p>
              YookPay n’est pas une banque. Les opérations de paiement sont exécutées par des
              prestataires tiers. Les services, moyens de paiement, devises, frais, limites et délais
              dépendent du pays, du compte, du type d’opération et du prestataire concerné. Aucun
              délai d’exécution ni disponibilité continue n’est garanti par ce projet de conditions.
            </p>

            <h3>Compte, vérification et sécurité</h3>
            <p>
              Les informations communiquées lors de l’inscription et des vérifications doivent être
              exactes et à jour. L’accès à certaines fonctions peut dépendre d’une vérification
              d’identité ou d’entreprise, de critères d’éligibilité et des exigences du prestataire
              concerné. Vous devez protéger vos identifiants, clés API et codes de validation et
              signaler rapidement toute utilisation suspecte par les canaux d’assistance disponibles.
            </p>

            <h3>Ordres, frais et conversion</h3>
            <p>
              Avant de confirmer une opération, vérifiez le montant, la devise, le bénéficiaire, le
              réseau sélectionné et les frais ou taux qui vous sont présentés. Une opération peut
              rester en attente, être refusée ou prendre plus de temps en fonction des contrôles et
              systèmes du prestataire. Les règles d’annulation, de remboursement et de règlement
              varient selon l’opération et le prestataire; elles doivent être vérifiées au moment de
              l’utilisation.
            </p>

            <h3>Utilisation autorisée et disponibilité</h3>
            <p>
              La plateforme ne doit pas être utilisée pour une activité frauduleuse, illégale, une
              tentative de contourner les contrôles, ou pour porter atteinte à la sécurité et aux
              droits d’autrui. L’accès peut être limité ou suspendu lorsque cela est nécessaire pour
              protéger les utilisateurs, respecter une obligation légale ou répondre aux règles d’un
              prestataire. Des interruptions peuvent survenir en raison de la maintenance ou de
              systèmes tiers.
            </p>

            <h3>Fonds, litiges et droit applicable</h3>
            <p>
              Les modalités de détention, de règlement ou de remboursement des fonds dépendent du
              parcours et du partenaire impliqué; elles ne sont pas identiques pour tous les services
              ni tous les pays. Le texte définitif doit préciser le droit applicable, le traitement
              des réclamations et les responsabilités des parties après examen par un conseil
              juridique au Cameroun et dans les juridictions concernées.
            </p>

            <h3>Propriété et modifications</h3>
            <p>
              Les éléments de marque et de plateforme YookPay sont exploités par ASHTECH SARL ou ses
              concédants. Toute version définitive de ces conditions devra préciser les modalités de
              notification des modifications et la date à laquelle elles s’appliquent.
            </p>
          </section>

          <section className="legal-document" id="confidentialite">
            <LegalSectionTitle number="02" title="Politique de confidentialité" />
            <p className="legal-lead">
              Cette première version résume les catégories de données et les usages visibles dans le
              produit. Elle devra être complétée et confirmée par ASHTECH SARL avant publication.
            </p>

            <h3>Qui traite les données ?</h3>
            <p>
              La plateforme YookPay est exploitée par ASHTECH SARL, au Cameroun. Pour toute demande
              portant sur vos données, utilisez les canaux d’assistance disponibles sur le site et
              indiquez « Confidentialité » dans votre message.
            </p>

            <h3>Quelles données peuvent être traitées ?</h3>
            <ul>
              <li>Les coordonnées, informations de compte et renseignements de profil fournis lors de l’inscription.</li>
              <li>Les documents et informations soumis pour les vérifications d’identité ou d’entreprise.</li>
              <li>Les informations nécessaires aux portefeuilles, transactions, conversions, liens et demandes de paiement.</li>
              <li>Les échanges avec l’assistance, les notifications et les informations communiquées volontairement.</li>
              <li>Des données techniques nécessaires au fonctionnement, à la sécurité et au diagnostic du service.</li>
            </ul>

            <h3>Pourquoi les données sont-elles utilisées ?</h3>
            <p>
              Elles servent à créer et sécuriser les comptes, fournir les fonctions demandées,
              transmettre une opération au prestataire concerné, effectuer les vérifications
              applicables, prévenir les abus, afficher l’état des opérations et répondre aux
              demandes d’assistance. Le traitement repose, selon le cas, sur l’exécution du service
              demandé, une obligation applicable, un intérêt légitime à sécuriser la plateforme ou
              un consentement lorsque celui-ci est requis.
            </p>

            <h3>Avec qui les données peuvent-elles être partagées ?</h3>
            <p>
              Les informations strictement nécessaires peuvent être communiquées aux prestataires
              techniques qui hébergent ou maintiennent le service, aux personnes autorisées qui
              assurent son exploitation, ainsi qu’aux prestataires de paiement impliqués dans
              l’opération choisie. Les intégrations de paiement présentes dans le code comprennent :
              {" "}
              {paymentProviders.join(", ")}. Le prestataire utilisé varie selon le pays, le réseau,
              le type d’opération et sa disponibilité. Les autorités compétentes peuvent recevoir
              des informations lorsque la loi l’exige.
            </p>
            <p>
              Un prestataire ou opérateur situé dans un autre pays peut traiter les données
              nécessaires à une opération transfrontalière. Les conditions et garanties applicables
              doivent être confirmées avec les prestataires concernés.
            </p>
            <p>
              Le site public est déployé sur Hostinger selon le choix de déploiement du projet. Les
              fournisseurs et lieux de stockage associés à l’API et à la base de données de
              production doivent encore être confirmés avant la publication définitive de cette
              politique.
            </p>

            <h3>Durée de conservation et sécurité</h3>
            <p>
              Les données sont conservées pendant la durée nécessaire au fonctionnement du compte,
              au suivi des opérations, à la sécurité et au traitement des réclamations, puis aussi
              longtemps que les obligations applicables ou les règles des prestataires l’exigent.
              Les durées précises, par catégorie de données et par pays, restent à documenter par
              l’exploitant. Des mesures d’accès et de sécurité sont prévues; aucun dispositif ne
              peut toutefois garantir un risque nul.
            </p>

            <h3>Vos demandes et vos droits</h3>
            <p>
              Selon les règles applicables à votre situation, vous pouvez demander l’accès, la
              correction ou la suppression de données, ou exercer d’autres droits prévus par la loi.
              Une vérification raisonnable de votre identité peut être nécessaire. Les demandes
              peuvent être adressées via les canaux d’assistance du site. Certaines informations
              liées aux transactions peuvent devoir être conservées pour respecter une obligation ou
              traiter un litige.
            </p>

            <h3>Mineurs et changements</h3>
            <p>
              N’utilisez pas les services si vous ne disposez pas de la capacité ou de l’éligibilité
              requise pour l’opération dans votre pays. La version définitive doit préciser les
              seuils d’âge applicables. Toute modification de cette politique devra être publiée
              avec sa date de mise à jour.
            </p>
          </section>

          <section className="legal-document" id="cookies">
            <LegalSectionTitle number="03" title="Cookies et stockage local" />
            <p className="legal-lead">
              L’application utilise des mécanismes locaux nécessaires à la connexion et au confort
              d’utilisation. Aucun outil publicitaire ou d’analyse de navigation n’a été identifié
              dans le code de l’interface consulté pour cette version.
            </p>

            <h3>Stockage local du navigateur</h3>
            <p>
              Après connexion, un jeton d’authentification est conservé dans le stockage local du
              navigateur afin de maintenir l’accès au compte entre les pages. Il ne s’agit pas d’un
              cookie. La suppression des données du site dans le navigateur met fin à cette session
              locale; vous devrez alors vous reconnecter.
            </p>

            <h3>Cookie fonctionnel</h3>
            <p>
              Une préférence d’affichage du panneau latéral peut être enregistrée dans un cookie
              fonctionnel lorsque cette interface est utilisée. Il sert uniquement à mémoriser
              l’état du panneau.
            </p>

            <h3>Pages de prestataires</h3>
            <p>
              Lorsqu’un parcours vous conduit vers une page ou un service d’un prestataire tiers,
              celui-ci peut utiliser ses propres cookies et technologies. Consultez alors sa
              politique de confidentialité et ses paramètres de consentement. Vous pouvez gérer ou
              supprimer les cookies dans les réglages de votre navigateur; le blocage du stockage
              nécessaire peut empêcher certaines fonctions du compte.
            </p>
          </section>

          <section className="legal-document" id="mentions-legales">
            <LegalSectionTitle number="04" title="Mentions légales" />
            <div className="legal-company-card">
              <div>
                <span>Éditeur et exploitant</span>
                <strong>ASHTECH SARL</strong>
              </div>
              <div>
                <span>Pays d’immatriculation</span>
                <strong>Cameroun</strong>
              </div>
              <div>
                <span>Registre du commerce</span>
                <strong>RC/FBOT/2026/B/06</strong>
              </div>
              <div>
                <span>Identifiant fiscal (NIU)</span>
                <strong>M022618405800Y</strong>
              </div>
              <div>
                <span>Adresse déclarée</span>
                <strong>Foumbot, lieu-dit Derrière le Lycée bilingue, Cameroun</strong>
              </div>
              <div>
                <span>Capital social déclaré</span>
                <strong>100 000 FCFA</strong>
              </div>
              <div>
                <span>Responsable de publication</span>
                <strong>ASHTECH SARL</strong>
              </div>
              <div>
                <span>Hébergement du site public</span>
                <strong>Hostinger · entité et coordonnées à confirmer</strong>
              </div>
            </div>
            <p>
              YookPay est la marque de la plateforme technologique d’orchestration et d’intégration
              des paiements exploitée par ASHTECH SARL. Les services de paiement sont fournis et
              exécutés par des partenaires tiers disposant des autorisations nécessaires dans leurs
              juridictions respectives. L’accès dépend des conditions d’éligibilité, de vérification
              et de disponibilité applicables.
            </p>
            <p>
              Aucune adresse e-mail juridique dédiée n’a été communiquée. L’entité exacte
              d’hébergement et ses coordonnées complètes doivent aussi être confirmées avant de
              retirer l’avertissement de projet en haut de cette page. Pour le moment, consultez les
              canaux d’assistance disponibles sur YookPay.
            </p>
            <Link className="legal-contact-link" href="/#contact">
              Voir les canaux de contact <ArrowUpRight aria-hidden="true" />
            </Link>
          </section>
        </div>

        <footer className="legal-footer">
          <Link href="/">YookPay</Link>
          <nav aria-label="Liens juridiques">
            {legalSections.map(({ id, label }) => (
              <a key={id} href={`#${id}`}>{label}</a>
            ))}
          </nav>
          <span>ASHTECH SARL · Cameroun</span>
        </footer>
      </div>

      <SupportFloat />
    </main>
  );
}
