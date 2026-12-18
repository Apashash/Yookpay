export type KycUploadExample =
  | "identity-front"
  | "identity-back"
  | "selfie"
  | "company-statutes"
  | "company-registration"
  | "company-creation"
  | "tax-number"
  | "location"
  | "contract"
  | "declaration";

export const KYC_UPLOAD_GUIDES: Record<
  KycUploadExample,
  { title: string; description: string; tip: string }
> = {
  "identity-front": {
    title: "Exemple de recto",
    description: "Photographiez le recto entier de votre pièce d’identité.",
    tip: "Gardez les quatre coins visibles et vérifiez que le nom et la photo sont nets.",
  },
  "identity-back": {
    title: "Exemple de verso",
    description: "Ajoutez une image complète et lisible du verso du document.",
    tip: "Évitez les reflets, les ombres et les informations coupées.",
  },
  selfie: {
    title: "Exemple de selfie",
    description: "Prenez une photo de votre visage en tenant votre pièce ouverte.",
    tip: "Votre visage et les informations du document doivent être visibles en même temps.",
  },
  "company-statutes": {
    title: "Exemple de statuts",
    description: "Téléversez le document officiel des statuts de l’entreprise.",
    tip: "Toutes les pages doivent être présentes, orientées correctement et lisibles.",
  },
  "company-registration": {
    title: "Exemple de RCCM",
    description: "Fournissez le document d’immatriculation au registre du commerce.",
    tip: "Le nom de l’entreprise et le numéro RCCM doivent être faciles à lire.",
  },
  "company-creation": {
    title: "Exemple d’attestation de création",
    description: "Téléversez l’attestation officielle qui confirme la création de l’entreprise.",
    tip: "Le nom de l’entreprise et la date de création doivent être lisibles.",
  },
  "tax-number": {
    title: "Exemple de document NIU",
    description: "Ajoutez l’attestation ou le document officiel portant le NIU.",
    tip: "Vérifiez que le nom de l’entreprise et le numéro d’identification sont visibles.",
  },
  location: {
    title: "Exemple de plan de localisation",
    description: "Ajoutez un plan ou un justificatif qui situe l’adresse de l’entreprise.",
    tip: "Le nom de la rue, le quartier ou un repère proche doit être identifiable.",
  },
  contract: {
    title: "Contrat YookPay signé et cacheté",
    description: "Remplissez le modèle officiel remis par YookPay, signez-le et apposez le cachet de l’entreprise avant de le renvoyer.",
    tip: "Téléversez ici le contrat complété, signé et portant le cachet de votre entreprise.",
  },
  declaration: {
    title: "Déclaration sur l’honneur",
    description: "Téléchargez et complétez la déclaration, puis signez-la et apposez le cachet de l’entreprise.",
    tip: "Téléversez la déclaration complète, signée et cachetée.",
  },
};

export function KycUploadIllustration({ variant }: { variant: KycUploadExample }) {
  if (variant === "selfie") {
    return (
      <svg viewBox="0 0 320 180" role="img" aria-label="Illustration d’un selfie avec une pièce d’identité" className="h-auto w-full">
        <rect width="320" height="180" rx="18" fill="#f2f6e8" />
        <circle cx="127" cy="66" r="27" fill="#f2c6a6" />
        <path d="M99 64c2-25 53-38 59 2-12-8-37-11-59-2Z" fill="#3f332f" />
        <path d="M75 161c4-42 23-62 52-62s48 20 52 62" fill="#badb68" />
        <rect x="190" y="44" width="88" height="58" rx="9" fill="#fff" stroke="#d6ddc8" strokeWidth="3" />
        <rect x="198" y="52" width="24" height="35" rx="5" fill="#e9c0a0" />
        <path d="M197 85c3-11 20-11 26 0" fill="#a9cb61" />
        <path d="M230 61h38M230 70h30M230 79h34" stroke="#aeb6a2" strokeWidth="4" strokeLinecap="round" />
        <circle cx="256" cy="130" r="24" fill="#fff" />
        <path d="m245 130 8 8 15-17" fill="none" stroke="#5e8a28" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (variant === "location") {
    return (
      <svg viewBox="0 0 320 180" role="img" aria-label="Illustration d’un plan de localisation" className="h-auto w-full">
        <rect width="320" height="180" rx="18" fill="#f2f6e8" />
        <path d="M0 52h320M0 126h320M82 0v180M220 0v180" stroke="#fff" strokeWidth="18" />
        <path d="M0 52h320M0 126h320M82 0v180M220 0v180" stroke="#dce4d1" strokeWidth="2" strokeDasharray="7 7" />
        <path d="M166 44c-20 0-36 16-36 36 0 27 36 62 36 62s36-35 36-62c0-20-16-36-36-36Z" fill="#b9dc65" />
        <circle cx="166" cy="80" r="13" fill="#fff" />
        <rect x="22" y="18" width="102" height="27" rx="13.5" fill="#fff" />
        <path d="M36 32h68" stroke="#8b9780" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }

  if (variant === "identity-front" || variant === "identity-back") {
    const isFront = variant === "identity-front";
    return (
      <svg viewBox="0 0 320 180" role="img" aria-label={isFront ? "Illustration du recto d’une pièce" : "Illustration du verso d’une pièce"} className="h-auto w-full">
        <rect width="320" height="180" rx="18" fill="#f2f6e8" />
        <rect x="24" y="30" width="272" height="120" rx="14" fill="#fff" stroke="#d6ddc8" strokeWidth="3" />
        <path d="M38 30h244a14 14 0 0 1 14 14v11H24V44a14 14 0 0 1 14-14Z" fill="#d8ed9a" />
        <text x="43" y="48" fill="#45532f" fontSize="11" fontWeight="700" letterSpacing="1.2">{isFront ? "EXEMPLE · RECTO" : "EXEMPLE · VERSO"}</text>
        {isFront ? (
          <>
            <rect x="43" y="68" width="65" height="65" rx="8" fill="#e8eee0" />
            <circle cx="75" cy="91" r="12" fill="#c9a58c" />
            <path d="M54 125c2-15 9-22 21-22s19 7 21 22" fill="#a9c56b" />
            <path d="M128 76h145M128 94h114M128 112h130M128 130h82" stroke="#aeb6a2" strokeWidth="6" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M45 75h135M45 91h105" stroke="#aeb6a2" strokeWidth="6" strokeLinecap="round" />
            <path d="M45 117h228" stroke="#d7ddcf" strokeWidth="2" />
            <g fill="#546148">
              {Array.from({ length: 24 }, (_, index) => (
                <rect key={index} x={48 + index * 8} y={124} width={index % 3 === 0 ? 4 : 2} height="15" rx="1" />
              ))}
            </g>
          </>
        )}
      </svg>
    );
  }

  const documentTitle =
    variant === "declaration" ? "DÉCLARATION SUR L’HONNEUR" :
    variant === "contract" ? "CONTRAT YOOKPAY" :
    variant === "company-statutes" ? "STATUTS" :
    variant === "company-creation" ? "CRÉATION ENTREPRISE" :
    variant === "company-registration" ? "REGISTRE DU COMMERCE" : "IDENTIFICATION FISCALE";

  return (
    <svg viewBox="0 0 320 180" role="img" aria-label={`Illustration : ${documentTitle.toLowerCase()}`} className="h-auto w-full">
      <rect width="320" height="180" rx="18" fill="#f2f6e8" />
      <rect x="89" y="15" width="142" height="150" rx="10" fill="#fff" stroke="#d6ddc8" strokeWidth="3" />
      <rect x="102" y="29" width="116" height="25" rx="6" fill="#d8ed9a" />
       <text x="160" y="45" textAnchor="middle" fill="#45532f" fontSize={variant === "company-registration" || variant === "company-creation" ? "8" : "10"} fontWeight="700" letterSpacing="0.7">{documentTitle}</text>
      <path d="M109 68h102M109 81h102M109 94h82M109 107h102" stroke="#c8cec0" strokeWidth="5" strokeLinecap="round" />
      {variant === "company-registration" || variant === "tax-number" ? (
        <>
          <circle cx="187" cy="137" r="15" fill="#eff6d9" stroke="#9fbe58" strokeWidth="2" />
          <path d="m180 137 5 5 9-11" fill="none" stroke="#648c2b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <path d="M109 133h52M109 143h40" stroke="#aeb6a2" strokeWidth="4" strokeLinecap="round" />
      )}
    </svg>
  );
}
