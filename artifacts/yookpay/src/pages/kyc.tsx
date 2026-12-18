import { useRef, useState, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Command, CommandEmpty, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { KYC_UPLOAD_GUIDES, KycUploadIllustration, type KycUploadExample } from "@/components/kyc-upload-example";
import {
  Camera, CheckCircle2, Clock, AlertCircle, Upload, Trash2, User, Building2, Download,
  ShieldCheck, ChevronRight, ChevronLeft, PenLine, RotateCcw, FileText,
  ChevronsUpDown, Check,
} from "lucide-react";
import { YOOKPAY_API_ORIGIN } from "@/lib/domains";

const KYB_DOCUMENT_ACCEPT = [
  ".pdf", "application/pdf",
  ".jpg", ".jpeg", "image/jpeg",
  ".png", "image/png",
  ".webp", "image/webp",
  ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".odt", "application/vnd.oasis.opendocument.text",
  ".ods", "application/vnd.oasis.opendocument.spreadsheet",
  ".odp", "application/vnd.oasis.opendocument.presentation",
  ".rtf", "application/rtf",
  ".txt", "text/plain",
  ".csv", "text/csv",
].join(",");

type UploadableDocumentType =
  | "ID_FRONT"
  | "ID_BACK"
  | "SELFIE"
  | "KYB_STATUTS"
  | "KYB_RCCM"
  | "KYB_NIU"
  | "KYB_PLAN_LOC"
  | "KYB_CONTRACT"
  | "KYB_DECLARATION"
  | "KYB_CREATION_CERTIFICATE";

type SelectedDocument = {
  name: string;
  data?: string;
  uploaded?: boolean;
  uploading?: boolean;
};

const KYC_DOCUMENT_UPLOADS: Record<string, {
  label: string;
  example: KycUploadExample;
  accept: string;
  maxSizeMB: number;
}> = {
  ID_FRONT: {
    label: "Pièce d’identité : recto",
    example: "identity-front",
    accept: ".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf",
    maxSizeMB: 10,
  },
  ID_BACK: {
    label: "Pièce d’identité : verso",
    example: "identity-back",
    accept: ".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf",
    maxSizeMB: 10,
  },
  SELFIE: {
    label: "Selfie avec la pièce d’identité",
    example: "selfie",
    accept: ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp",
    maxSizeMB: 10,
  },
  KYB_STATUTS: {
    label: "Statuts de l’entreprise",
    example: "company-statutes",
    accept: KYB_DOCUMENT_ACCEPT,
    maxSizeMB: 50,
  },
  KYB_RCCM: {
    label: "RCCM",
    example: "company-registration",
    accept: KYB_DOCUMENT_ACCEPT,
    maxSizeMB: 50,
  },
  KYB_NIU: {
    label: "Document NIU",
    example: "tax-number",
    accept: KYB_DOCUMENT_ACCEPT,
    maxSizeMB: 50,
  },
  KYB_PLAN_LOC: {
    label: "Plan de localisation",
    example: "location",
    accept: KYB_DOCUMENT_ACCEPT,
    maxSizeMB: 50,
  },
  KYB_CONTRACT: {
    label: "Contrat YookPay signé et cacheté",
    example: "contract",
    accept: KYB_DOCUMENT_ACCEPT,
    maxSizeMB: 50,
  },
  KYB_DECLARATION: {
    label: "Déclaration signée et cachetée",
    example: "declaration",
    accept: KYB_DOCUMENT_ACCEPT,
    maxSizeMB: 50,
  },
  KYB_CREATION_CERTIFICATE: {
    label: "Attestation de création d’entreprise",
    example: "company-creation",
    accept: KYB_DOCUMENT_ACCEPT,
    maxSizeMB: 50,
  },
};

// ── Business categories ──────────────────────────────────────────────────────
const BUSINESS_CATEGORIES = [
  // Activités en ligne
  "E-commerce général", "Mode & Vêtements en ligne", "Électronique & High-tech",
  "Cosmétiques & Beauté en ligne", "Alimentation & Livraison de repas",
  "Épicerie en ligne", "Pharmacie en ligne", "Services financiers & Fintech",
  "Crypto-monnaies & Blockchain", "Jeux vidéo & Gaming",
  "Streaming & Médias numériques", "Logiciels SaaS",
  "Développement web & Mobile", "Design graphique & Création",
  "Marketing digital & SEO", "Publicité en ligne",
  "Réseaux sociaux & Influenceurs", "Photographie & Vidéographie en ligne",
  "Formation en ligne & E-learning", "Coaching & Consulting en ligne",
  "Traduction & Interprétation", "Rédaction & Copywriting",
  "Musique & Podcasts", "Vente de tickets en ligne",
  "Voyages & Tourisme en ligne", "Immobilier en ligne",
  "Vente de voitures en ligne", "Vente de motos en ligne",
  "Marketplace & Petites annonces", "Artisanat & Produits faits main",
  "Livres & Publications numériques", "Imprimerie & Print on demand",
  "Services juridiques en ligne", "Comptabilité & Finance en ligne",
  "Santé & Télémédecine", "Télécommunications",
  "Hébergement web & Cloud", "Sécurité informatique",
  "Intelligence artificielle", "Robotique & Automatisation",
  "NFT & Art numérique", "Dropshipping",
  "Affiliation marketing", "Crowdfunding & Investissement",
  "Assurance en ligne", "Banque en ligne",
  "Transfert d'argent", "Paiement mobile",
  "Location de voitures en ligne", "Agence de voyage en ligne",
  // Activités physiques
  "Restaurant & Fast food", "Hôtel & Hébergement",
  "Café & Salon de thé", "Boulangerie & Pâtisserie",
  "Épicerie & Supermarché", "Pharmacie & Parapharmacie",
  "Clinique médicale", "Dentiste & Orthodontie",
  "Opticien", "Coiffeur & Barbier",
  "Salon de beauté & Spa", "Centre de fitness & Gym",
  "École & Formation", "Université & Institut",
  "Garde d'enfants & Crèche", "Architecte & BTP",
  "Électricien & Plombier", "Maçonnerie & Travaux",
  "Menuiserie & Ébénisterie", "Peinture & Décoration",
  "Nettoyage & Entretien", "Sécurité & Gardiennage",
  "Transport & Logistique", "Import & Export",
  "Agriculture & Élevage", "Pêche & Aquaculture",
  "Mines & Extraction", "Industrie manufacturière",
  "Usine & Production", "Textile & Couture",
  "Bijouterie & Joaillerie", "Horlogerie",
  "Imprimerie physique", "Librairie & Papeterie",
  "Quincaillerie", "Matériaux de construction",
  "Garage & Mécanique auto", "Vente de véhicules",
  "Location de véhicules", "Station-service",
  "Compagnie aérienne", "Agence de voyage physique",
  "Centre commercial & Mall", "Boutique de vêtements",
  "Chaussures & Maroquinerie", "Électroménager & Cuisine",
  "Mobilier & Décoration", "Luminaires & Éclairage",
  "Jardinage & Paysagisme", "Animalerie & Vétérinaire",
  "Librairie musicale & Instruments", "Studio d'enregistrement",
  "Cinéma & Spectacles", "Salle de concert & Événements",
  "Théâtre & Arts de scène", "Musée & Galerie d'art",
  "Sport & Équipements sportifs", "Club sportif",
  "Piscine & Centre aquatique", "Hôpital & Centre médical",
  "Pharmacie traditionnelle", "Médecine traditionnelle",
  "Kinésithérapie & Rééducation", "Laboratoire d'analyses",
  "Radiologie & Imagerie médicale", "Location immobilière",
  "Agence immobilière", "Notaire & Avocat",
  "Huissier de justice", "Comptable & Expert-comptable",
  "Assurance physique", "Banque & Microfinance",
  "Caisse d'épargne", "Fonds de placement",
  "Décoration d'événements", "Traiteur & Catering",
  "Photographe de mariage", "Organisation de mariages",
  "Fournitures de bureau", "Photocopie & Numérisation",
  "Bureau de change", "Western Union & MoneyGram",
  "Agence de communication", "Agence publicitaire",
  "Production audiovisuelle", "Studio photo & Vidéo",
  "Tatouage & Piercing", "Bien-être & Massage",
  "Cours de danse", "Cours de langues",
  "Auto-école", "Moto-école",
  "Centre de formation professionnelle", "Incubateur & Accélérateur",
  "Association & ONG", "Organisation internationale",
  "Ambassade & Consulat", "Administration publique",
  "Collectivité territoriale", "Syndicat professionnel",
  "Fondation & Philanthropie", "Église & Mosquée",
  "Restauration scolaire & Cantine", "Hébergement d'urgence",
  "Recyclage & Environnement", "Énergie solaire & Renouvelable",
  "Eau & Assainissement", "Téléphonie & Réparation mobile",
  "Informatique & Dépannage PC", "Installation CCTV & Alarmes",
  "Fournitures médicales", "Équipements industriels",
  "Équipements agricoles", "Semences & Engrais",
  "Bois & Scierie", "Pêcherie & Poissonnerie",
  "Boucherie & Charcuterie", "Pâtisserie artisanale",
  "Distillerie & Brasserie", "Eaux minérales & Boissons",
  "Tabac & Cigarettes", "Produits pharmaceutiques",
  "Cosmétiques artisanaux", "Savonnerie & Détergents",
  "Emballages & Packaging", "Plastiques & Caoutchouc",
  "Métallurgie & Forge", "Carrelage & Plâtrerie",
  "Peintures & Vernis industriels", "Composants électroniques",
  "Équipements de bureau", "Mobilier de bureau",
  "Fournitures scolaires", "Jouets & Jeux",
  "Fournitures de fêtes", "Fleurs & Plantes ornementales",
  "Décoration intérieure", "Climatisation & Froid",
  "Générateurs & Groupes électrogènes", "Panneaux solaires & Batteries",
  "Pompes & Irrigation", "Chantiers & Terrassement",
  "Sondage & Forage", "Expertise immobilière",
  "Géomètre & Topographe", "Chimie & Produits industriels",
  "Trading & Négoce international", "Multi-services & Divers",
  "Autre activité",
];

const BUSINESS_TYPES = [
  // Sociétés de capitaux
  "SARL : Société à Responsabilité Limitée",
  "SARLU : Société à Responsabilité Limitée Unipersonnelle",
  "SUARL : Société Unipersonnelle à Responsabilité Limitée",
  "EURL : Entreprise Unipersonnelle à Responsabilité Limitée",
  "SA : Société Anonyme",
  "SAS : Société par Actions Simplifiée",
  "SASU : Société par Actions Simplifiée Unipersonnelle",
  // Sociétés de personnes
  "SNC : Société en Nom Collectif",
  "SCS : Société en Commandite Simple",
  "SCA : Société en Commandite par Actions",
  // Sociétés civiles
  "SC : Société Civile",
  "SCI : Société Civile Immobilière",
  "SCP : Société Civile Professionnelle",
  // Groupements & structures collectives
  "GIE : Groupement d'Intérêt Économique",
  "GIEC : Groupement d'Intérêt Économique et Commercial",
  "Coopérative (COOP)",
  "Mutuelle",
  "Groupement Villageois / Pré-coopératif",
  // Établissements publics
  "EPA : Établissement Public à caractère Administratif",
  "EPIC : Établissement Public à caractère Industriel et Commercial",
  // Entreprises individuelles & informelles
  "Entreprise Individuelle",
  "Auto-entrepreneur / Micro-entreprise",
  "Commerçant / Artisan",
  // Organisations à but non lucratif
  "Association / ONG",
  "Fondation",
  "Congrégation religieuse / Église",
  // Autres
  "Franchise",
  "Bureau de représentation",
  "Succursale d'entreprise étrangère",
  "Autre forme juridique",
];

// ── Schemas ──────────────────────────────────────────────────────────────────
const kycSchema = z.object({
  fullName:    z.string().min(2, "Nom requis").max(255),
  dateOfBirth: z.string().min(1, "Date requise"),
  docType:     z.enum(["CNI", "PASSEPORT", "PERMIS", "SEJOUR"], { error: "Sélectionnez un type de document" }),
  docNumber:   z.string().min(1, "Numéro requis").max(100),
});

const kybSchema = z.object({
  businessDescription: z.string().min(10, "Description trop courte (min 10 caractères)").max(4000),
  businessWebsite:     z.string().trim().max(500).optional().default("").refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Indiquez une adresse HTTPS valide."),
  businessCategory:    z.string().min(1, "Sélectionnez une catégorie"),
  businessType:        z.string().min(1, "Sélectionnez le type d'entreprise"),
  niuNumber:           z.string().min(1, "Le numéro NIU est obligatoire").max(100),
  rccmNumber:          z.string().max(100).optional().default(""),
});

type KycValues = z.infer<typeof kycSchema>;
type KybValues = z.infer<typeof kybSchema>;

// ── File upload helper ───────────────────────────────────────────────────────
function toBase64(file: File, onProgress?: (progress: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 10));
    };
    reader.readAsDataURL(file);
  });
}

function uploadDocumentWithProgress(
  docType: UploadableDocumentType,
  fileName: string,
  data: string,
  onProgress: (progress: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    void customFetch<{ csrfToken: string }>("/api/auth/csrf")
      .then(({ csrfToken }) => {
        const xhr = new XMLHttpRequest();
        const route = docType.startsWith("KYB_")
          ? "/api/kyc/kyb/document"
          : "/api/kyc/identity/document";
        const baseUrl = import.meta.env.DEV ? "" : YOOKPAY_API_ORIGIN;

        xhr.open("POST", `${baseUrl}${route}`);
        xhr.withCredentials = true;
        xhr.timeout = 600_000;
        xhr.setRequestHeader("Accept", "application/json");
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.setRequestHeader("X-CSRF-Token", csrfToken);
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            onProgress(10 + Math.round((event.loaded / event.total) * 90));
          }
        };
        xhr.onload = () => {
          let payload: { message?: string } = {};
          try {
            payload = JSON.parse(xhr.responseText || "{}");
          } catch {
            payload = {};
          }
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(payload.message || `L’envoi a échoué (HTTP ${xhr.status}).`));
          }
        };
        xhr.onerror = () => reject(new Error("Connexion interrompue pendant l’envoi."));
        xhr.ontimeout = () => reject(new Error("L’envoi a dépassé le délai autorisé. Réessayez."));
        xhr.onabort = () => reject(new Error("Envoi annulé."));
        xhr.send(JSON.stringify({ docType, name: fileName, data }));
      })
      .catch((error: unknown) => {
        reject(error instanceof Error ? error : new Error("Impossible de préparer l’envoi sécurisé."));
      });
  });
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

// ── Signature pad ────────────────────────────────────────────────────────────
function SignaturePad({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing   = useRef(false);
  const [hasSignature, setHasSignature] = useState(false);

  const getPos = (e: MouseEvent | TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width  / rect.width;
    const scaleY = canvas.height / rect.height;
    if ("touches" in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top)  * scaleY,
      };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDraw = useCallback((e: MouseEvent | TouchEvent) => {
    e.preventDefault();
    drawing.current = true;
    const canvas = canvasRef.current!;
    const ctx    = canvas.getContext("2d")!;
    const pos    = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  }, []);

  const draw = useCallback((e: MouseEvent | TouchEvent) => {
    e.preventDefault();
    if (!drawing.current) return;
    const canvas = canvasRef.current!;
    const ctx    = canvas.getContext("2d")!;
    const pos    = getPos(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth   = 2.5;
    ctx.lineCap     = "round";
    ctx.lineJoin    = "round";
    ctx.stroke();
    setHasSignature(true);
  }, []);

  const endDraw = useCallback(() => {
    drawing.current = false;
    if (canvasRef.current && hasSignature) {
      onChange(canvasRef.current.toDataURL("image/png"));
    }
  }, [hasSignature, onChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener("mousedown",  startDraw as any);
    canvas.addEventListener("mousemove",  draw      as any);
    canvas.addEventListener("mouseup",    endDraw);
    canvas.addEventListener("mouseleave", endDraw);
    canvas.addEventListener("touchstart", startDraw as any, { passive: false });
    canvas.addEventListener("touchmove",  draw      as any, { passive: false });
    canvas.addEventListener("touchend",   endDraw);
    return () => {
      canvas.removeEventListener("mousedown",  startDraw as any);
      canvas.removeEventListener("mousemove",  draw      as any);
      canvas.removeEventListener("mouseup",    endDraw);
      canvas.removeEventListener("mouseleave", endDraw);
      canvas.removeEventListener("touchstart", startDraw as any);
      canvas.removeEventListener("touchmove",  draw      as any);
      canvas.removeEventListener("touchend",   endDraw);
    };
  }, [startDraw, draw, endDraw]);

  const clear = () => {
    const canvas = canvasRef.current!;
    const ctx    = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
    onChange(null);
  };

  return (
    <div className="space-y-2">
      <div className="border-2 border-dashed rounded-lg overflow-hidden bg-white dark:bg-zinc-900 touch-none" style={{ cursor: "crosshair" }}>
        <canvas
          ref={canvasRef}
          width={600}
          height={180}
          className="w-full"
          style={{ display: "block" }}
        />
      </div>
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <PenLine className="h-3.5 w-3.5" />
          Signez à l'intérieur du cadre (souris ou doigt)
        </p>
        {hasSignature && (
          <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-xs text-destructive hover:text-destructive" onClick={clear}>
            <RotateCcw className="h-3.5 w-3.5" />
            Effacer et resignez
          </Button>
        )}
      </div>
    </div>
  );
}

// ── File upload slot ─────────────────────────────────────────────────────────
function FileSlot({
  label, accept, file, onChange, required, example, maxSizeMB = 10, uploadDocType, onUploadComplete,
}: {
  label: string; accept: string; example: KycUploadExample;
  file: SelectedDocument | null;
  onChange: (f: SelectedDocument | null) => void;
  required?: boolean;
  maxSizeMB?: number;
  uploadDocType?: UploadableDocumentType;
  onUploadComplete?: () => void | Promise<unknown>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [uploadState, setUploadState] = useState<{
    phase: "preparing" | "uploading" | "complete" | "error";
    progress: number;
    error?: string;
  } | null>(null);
  const { toast } = useToast();
  const guide = KYC_UPLOAD_GUIDES[example];
  const isUploading = uploadState?.phase === "preparing" || uploadState?.phase === "uploading";

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > maxSizeMB * 1024 * 1024) {
      e.target.value = "";
      toast({
        variant: "destructive",
        title: "Fichier trop volumineux",
        description: `La taille maximale est de ${maxSizeMB} Mo par fichier.`,
      });
      return;
    }
    setGuideOpen(false);
    setUploadState(uploadDocType ? { phase: "preparing", progress: 0 } : null);
    if (uploadDocType) onChange({ name: f.name, uploading: true });
    try {
      const data = await toBase64(f, (progress) => {
        if (uploadDocType) setUploadState({ phase: "preparing", progress });
      });
      if (uploadDocType) {
        setUploadState({ phase: "uploading", progress: 10 });
        await uploadDocumentWithProgress(uploadDocType, f.name, data, (progress) => {
          setUploadState({ phase: "uploading", progress });
        });
        onChange({ name: f.name, uploaded: true });
        setUploadState({ phase: "complete", progress: 100 });
        await onUploadComplete?.();
      } else {
        onChange({ name: f.name, data });
      }
    } catch (error) {
      if (uploadDocType) {
        onChange(file?.uploaded ? file : null);
        setUploadState({
          phase: "error",
          progress: 0,
          error: error instanceof Error ? error.message : "L’envoi a échoué. Réessayez.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Erreur",
          description: error instanceof Error ? error.message : "Impossible de lire ce fichier.",
        });
      }
    } finally {
      e.target.value = "";
    }
  };

  return (
    <>
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={handleFile} disabled={isUploading} />
      <div
        role="button"
        tabIndex={0}
        aria-label={`${label} : voir l’exemple et choisir un fichier`}
        data-testid={`upload-${example}`}
        className={`border-2 rounded-lg p-3 cursor-pointer hover:border-primary/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${file ? "border-green-400 dark:border-green-700 bg-green-50/30 dark:bg-green-950/10" : "border-dashed border-muted-foreground/30"}`}
        onClick={() => setGuideOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setGuideOpen(true);
          }
        }}
      >
        <div className="flex items-center gap-3">
          <div className={`h-9 w-9 rounded-full flex items-center justify-center flex-shrink-0 ${file ? "bg-green-100 dark:bg-green-900/30" : "bg-muted"}`}>
            {file ? <CheckCircle2 className="h-5 w-5 text-green-600" /> : <Upload className="h-5 w-5 text-muted-foreground" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {label}{required && <span className="text-destructive ml-0.5">*</span>}
            </p>
            {file
              ? <p className={`text-xs truncate ${file.uploaded ? "text-green-600" : "text-muted-foreground"}`}>
                  {file.name}{file.uploaded && uploadDocType ? " · Envoyé et sauvegardé" : ""}
                </p>
              : <p className="text-xs text-muted-foreground">Cliquer pour voir l’exemple</p>}
          </div>
          {file && !file.uploaded && !isUploading && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-destructive hover:bg-destructive/10"
              aria-label={`Supprimer ${label}`}
              onClick={(e) => { e.stopPropagation(); onChange(null); }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
        {uploadState && (
          <div className="mt-3 space-y-1.5" aria-live="polite">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className={uploadState.phase === "error" ? "text-destructive" : "text-muted-foreground"}>
                {uploadState.phase === "preparing" && "Préparation du fichier…"}
                {uploadState.phase === "uploading" && "Envoi vers le stockage sécurisé…"}
                {uploadState.phase === "complete" && "Document envoyé et enregistré"}
                {uploadState.phase === "error" && (uploadState.error || "L’envoi a échoué. Réessayez.")}
              </span>
              {uploadState.phase !== "error" && <span>{uploadState.progress}%</span>}
            </div>
            {uploadState.phase !== "error" && (
              <Progress value={uploadState.progress} aria-label={`Progression de l’envoi : ${label}`} />
            )}
          </div>
        )}
      </div>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{guide.title}</DialogTitle>
            <DialogDescription>{guide.description}</DialogDescription>
          </DialogHeader>

          <div className="overflow-hidden rounded-2xl border border-border bg-muted/30 p-2">
            <KycUploadIllustration variant={example} />
          </div>

          <div className="rounded-xl bg-primary/10 px-3 py-2.5 text-sm text-foreground">
            {guide.tip}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setGuideOpen(false)}>
              Annuler
            </Button>
            <Button type="button" className="gap-2" onClick={() => inputRef.current?.click()} disabled={isUploading}>
              <Upload className="h-4 w-4" />
              Choisir un fichier
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Category combobox with live search ───────────────────────────────────────
function CategoryCombobox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal text-left h-auto min-h-9 py-2"
        >
          <span className={`truncate ${!value ? "text-muted-foreground" : ""}`}>
            {value || "Rechercher parmi les activités…"}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder="Taper pour rechercher…" autoFocus />
          <CommandList className="max-h-64">
            <CommandEmpty>Aucune activité trouvée.</CommandEmpty>
            {BUSINESS_CATEGORIES.map((cat) => (
              <CommandItem
                key={cat}
                value={cat}
                onSelect={(v) => {
                  onChange(v === value ? "" : v);
                  setOpen(false);
                }}
              >
                <Check className={`mr-2 h-4 w-4 shrink-0 ${value === cat ? "opacity-100" : "opacity-0"}`} />
                {cat}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ── Main component ───────────────────────────────────────────────────────────
export default function Kyc() {
  const qc    = useQueryClient();
  const { toast } = useToast();
  const [step, setStep]         = useState<1 | 2>(1);
  const [stepAutoSet, setStepAutoSet] = useState(false);

  // Files for step 1
  const [frontFile,  setFrontFile]  = useState<SelectedDocument | null>(null);
  const [backFile,   setBackFile]   = useState<SelectedDocument | null>(null);
  const [selfieFile, setSelfieFile] = useState<SelectedDocument | null>(null);
  // Files for step 2
  const [statutsFile, setStatutsFile] = useState<SelectedDocument | null>(null);
  const [rccmFile,    setRccmFile]    = useState<SelectedDocument | null>(null);
  const [niuFile,     setNiuFile]     = useState<SelectedDocument | null>(null);
  const [planLocFile, setPlanLocFile] = useState<SelectedDocument | null>(null);
  const [contractFile, setContractFile] = useState<SelectedDocument | null>(null);
  const [declarationFile, setDeclarationFile] = useState<SelectedDocument | null>(null);
  const [creationCertificateFile, setCreationCertificateFile] = useState<SelectedDocument | null>(null);
  const [kybUploadError, setKybUploadError] = useState<string | null>(null);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [replacementFiles, setReplacementFiles] = useState<Record<string, SelectedDocument | null>>({});

  const { data, isLoading } = useQuery<{ profile: any; documents: any[] }>({
    queryKey: ["kyc"],
    queryFn: () => customFetch<any>("/api/kyc"),
  });

  const profile = data?.profile ?? null;

  const kycForm = useForm<KycValues>({
    resolver: zodResolver(kycSchema),
    defaultValues: { fullName: "", dateOfBirth: "", docNumber: "" },
  });

  const kybForm = useForm<KybValues>({
    resolver: zodResolver(kybSchema),
    defaultValues: { businessDescription: "", businessWebsite: "", businessCategory: "", businessType: "", niuNumber: "", rccmNumber: "" },
  });

  // Pre-fill forms and auto-navigate when profile is loaded
  useEffect(() => {
    if (!profile) return;
    // Pre-fill KYC identity
    if (profile.fullName)    kycForm.setValue("fullName",    profile.fullName);
    if (profile.dateOfBirth) kycForm.setValue("dateOfBirth", profile.dateOfBirth?.split("T")[0] ?? "");
    if (profile.docType)     kycForm.setValue("docType",     profile.docType);
    if (profile.docNumber)   kycForm.setValue("docNumber",   profile.docNumber);
    // Pre-fill KYB
    if (profile.businessDescription) kybForm.setValue("businessDescription", profile.businessDescription);
    if (profile.businessWebsite)     kybForm.setValue("businessWebsite",     profile.businessWebsite ?? "");
    if (profile.businessCategory)    kybForm.setValue("businessCategory",    profile.businessCategory);
    if (profile.businessType)        kybForm.setValue("businessType",        profile.businessType);
    if (profile.niuNumber)           kybForm.setValue("niuNumber",           profile.niuNumber ?? "");
    if (profile.rccmNumber)          kybForm.setValue("rccmNumber",          profile.rccmNumber ?? "");
    // Auto-jump to step 2 if KYC is approved or identity already registered
    if (!stepAutoSet) {
      setStepAutoSet(true);
      if (profile.kycStatus === "APPROVED" || profile.fullName) {
        setStep(2);
      }
    }
  }, [profile]);

  useEffect(() => {
    if (!data?.documents) return;
    const savedFile = (docType: UploadableDocumentType): SelectedDocument | null => {
      const doc = data.documents.find(
        (item: { type: string; status: string; fileName?: string | null }) =>
          item.type === docType && item.status !== "REJECTED" && typeof item.fileName === "string",
      );
      return doc?.fileName ? { name: doc.fileName, uploaded: true } : null;
    };
    setFrontFile((current) => current ?? savedFile("ID_FRONT"));
    setBackFile((current) => current ?? savedFile("ID_BACK"));
    setSelfieFile((current) => current ?? savedFile("SELFIE"));
    setStatutsFile((current) => current ?? savedFile("KYB_STATUTS"));
    setRccmFile((current) => current ?? savedFile("KYB_RCCM"));
    setNiuFile((current) => current ?? savedFile("KYB_NIU"));
    setPlanLocFile((current) => current ?? savedFile("KYB_PLAN_LOC"));
    setContractFile((current) => current ?? savedFile("KYB_CONTRACT"));
    setDeclarationFile((current) => current ?? savedFile("KYB_DECLARATION"));
    setCreationCertificateFile((current) => current ?? savedFile("KYB_CREATION_CERTIFICATE"));
  }, [data?.documents]);

  const kycMutation = useMutation({
    mutationFn: (values: KycValues) => {
      const files = [frontFile, backFile, selfieFile];
      if (files.some((file) => !file || (!file.uploaded && !file.data))) {
        throw new Error("Envoyez le recto, le verso et le selfie avant de continuer.");
      }
      return customFetch("/api/kyc/identity", {
        method: "POST",
        body: JSON.stringify({
          ...values,
          frontFile: frontFile?.uploaded ? undefined : frontFile,
          backFile: backFile?.uploaded ? undefined : backFile,
          selfieFile: selfieFile?.uploaded ? undefined : selfieFile,
        }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kyc"] });
      setStep(2);
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const kybMutation = useMutation({
    mutationFn: async (values: KybValues) => {
      if (!signatureData) throw new Error("Veuillez signer dans le cadre prévu");
      const documents = [
        ["KYB_STATUTS", statutsFile],
        ["KYB_RCCM", rccmFile],
        ["KYB_NIU", niuFile],
        ["KYB_PLAN_LOC", planLocFile],
        ["KYB_CONTRACT", contractFile],
        ["KYB_DECLARATION", declarationFile],
        ["KYB_CREATION_CERTIFICATE", creationCertificateFile],
      ] as const;

      for (const [docType, file] of documents) {
        if (!file || (!file.uploaded && !file.data)) {
          throw new Error("Envoyez tous les documents obligatoires avant de soumettre le dossier.");
        }
        if (file.uploaded) continue;
        await customFetch("/api/kyc/kyb/document", {
          method: "POST",
          body: JSON.stringify({ docType, name: file.name, data: file.data }),
        });
      }

      return customFetch("/api/kyc/kyb", {
        method: "POST",
        body: JSON.stringify({ ...values, signatureData }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kyc"] });
      toast({ title: "Dossier soumis ✓", description: "Votre dossier KYC/KYB est en cours de vérification." });
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const documentReplacementMutation = useMutation({
    mutationFn: async ({ docType, file }: { docType: string; file: SelectedDocument }) => {
      if (file.uploaded) return { success: true };
      if (docType.startsWith("KYB_")) {
        return customFetch("/api/kyc/kyb/document", {
          method: "POST",
          body: JSON.stringify({ docType, name: file.name, data: file.data }),
        });
      }

      if (!profile?.fullName || !profile.dateOfBirth || !profile.docType || !profile.docNumber) {
        throw new Error("Complétez d’abord les informations de votre identité.");
      }
      const identityFileField = docType === "ID_FRONT"
        ? "frontFile"
        : docType === "ID_BACK"
          ? "backFile"
          : docType === "SELFIE"
            ? "selfieFile"
            : null;
      if (!identityFileField) throw new Error("Type de document non pris en charge.");

      return customFetch("/api/kyc/identity", {
        method: "POST",
        body: JSON.stringify({
          fullName: profile.fullName,
          dateOfBirth: String(profile.dateOfBirth).split("T")[0],
          docType: profile.docType,
          docNumber: profile.docNumber,
          [identityFileField]: { name: file.name, data: file.data },
        }),
      });
    },
    onSuccess: async (_result, variables) => {
      setReplacementFiles((current) => ({ ...current, [variables.docType]: null }));
      await qc.invalidateQueries({ queryKey: ["kyc"] });
      toast({
        title: "Document renvoyé",
        description: "Cette pièce est maintenant en attente de vérification.",
      });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const handleKybSubmit = (values: KybValues) => {
    const requiredDocuments: Array<[string, SelectedDocument | null]> = [
      ["Statuts de l'entreprise", statutsFile],
      ["RCCM", rccmFile],
      ["Attestation de création d’entreprise", creationCertificateFile],
      ["Document NIU", niuFile],
      ["Plan de localisation", planLocFile],
      ["Contrat YookPay signé et cacheté", contractFile],
      ["Déclaration sur l'honneur signée et cachetée", declarationFile],
    ];
    const missingDocuments = requiredDocuments
      .filter(([, file]) => !file || (!file.uploaded && !file.data))
      .map(([label]) => label);

    if (missingDocuments.length > 0) {
      setKybUploadError(`Documents obligatoires manquants : ${missingDocuments.join(", ")}.`);
      return;
    }

    setKybUploadError(null);
    kybMutation.mutate(values);
  };

  const statusConfig: Record<string, { label: string; className: string; icon: any }> = {
    NOT_STARTED: { label: "Non démarré",              className: "text-muted-foreground border-muted-foreground/30",                                       icon: AlertCircle },
    PENDING:     { label: "En cours de vérification", className: "text-amber-700 border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:text-amber-400",   icon: Clock },
    VERIFIED:    { label: "Vérifié ✓",                className: "text-green-700 border-green-200 bg-green-50 dark:bg-green-950/20 dark:text-green-400",   icon: ShieldCheck },
    APPROVED:    { label: "Approuvé ✓",               className: "text-green-700 border-green-200 bg-green-50 dark:bg-green-950/20 dark:text-green-400",   icon: ShieldCheck },
    REJECTED:    { label: "Rejeté",                   className: "text-red-700 border-red-200 bg-red-50 dark:bg-red-950/20 dark:text-red-400",             icon: AlertCircle },
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const kycStatus = profile?.kycStatus ?? "NOT_STARTED";
  const kybStatus = profile?.kybStatus ?? "NOT_STARTED";
  const kycConf   = statusConfig[kycStatus];
  const kybConf   = statusConfig[kybStatus];
  const creationCertificateDoc = data?.documents?.find(
    (document: { type: string }) => document.type === "KYB_CREATION_CERTIFICATE",
  );
  const creationCertificateIsRejected = creationCertificateDoc?.status === "REJECTED";
  const showSupplementalCreationCertificate =
    (kybStatus === "APPROVED" || kybStatus === "VERIFIED") && !creationCertificateDoc;
  const identityFilesReady = [frontFile, backFile, selfieFile].every((file) =>
    Boolean(file?.uploaded || file?.data),
  );
  const businessFilesReady = [
    statutsFile, rccmFile, creationCertificateFile, niuFile, planLocFile, contractFile, declarationFile,
  ].every((file) => Boolean(file?.uploaded || file?.data));

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Vérification KYC / KYB</h1>
      </div>

      {/* Status overview */}
      {profile && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
              <div className="min-w-0 space-y-2">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Identité (KYC)</p>
                <Badge variant="outline" className={`w-fit max-w-full whitespace-normal break-words py-1 text-left leading-tight ${kycConf.className}`}>
                  {kycConf.label}
                </Badge>
              </div>
              <div className="min-w-0 space-y-2">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Entreprise (KYB)</p>
                <Badge variant="outline" className={`w-fit max-w-full whitespace-normal break-words py-1 text-left leading-tight ${kybConf.className}`}>
                  {kybConf.label}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {(data?.documents?.length ?? 0) > 0 && (
        <Card data-testid="card-kyc-document-statuses">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Documents envoyés</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Chaque pièce est examinée séparément. Si une pièce est rejetée, renvoyez uniquement ce fichier.
            </p>
            {data?.documents?.map((doc: { id: number; type: string; status: string; notes: string | null }) => {
              const upload = KYC_DOCUMENT_UPLOADS[doc.type];
              const status = statusConfig[doc.status] ?? statusConfig.PENDING;
              const StatusIcon = status.icon;
              const replacementFile = replacementFiles[doc.type] ?? null;
              return (
                <div key={doc.id} className="space-y-2 rounded-lg border p-3" data-testid={`row-kyc-document-${doc.id}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">{upload?.label ?? doc.type}</p>
                    <Badge variant="outline" className={`gap-1 text-xs ${status.className}`} data-testid={`status-kyc-document-${doc.id}`}>
                      <StatusIcon className="h-3 w-3" />
                      {status.label}
                    </Badge>
                  </div>
                  {doc.status === "REJECTED" && (
                    <>
                      <p className="text-sm text-destructive" data-testid={`text-kyc-document-rejection-${doc.id}`}>
                        Motif : {doc.notes || "Veuillez remplacer ce document."}
                      </p>
                      {upload && (
                        <div className="space-y-2">
                          <FileSlot
                            label={`Nouvelle version : ${upload.label}`}
                            accept={upload.accept}
                            example={upload.example}
                            file={replacementFile}
                            onChange={(file) => setReplacementFiles((current) => ({ ...current, [doc.type]: file }))}
                            uploadDocType={doc.type as UploadableDocumentType}
                            onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })}
                            required
                            maxSizeMB={upload.maxSizeMB}
                          />
                          {!replacementFile?.uploaded && <Button
                            type="button"
                            className="w-full"
                            disabled={!replacementFile || documentReplacementMutation.isPending}
                            data-testid={`button-resubmit-kyc-document-${doc.id}`}
                            onClick={() => replacementFile && documentReplacementMutation.mutate({ docType: doc.type, file: replacementFile })}
                          >
                            {documentReplacementMutation.isPending ? "Envoi…" : "Renvoyer cette pièce"}
                          </Button>}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {showSupplementalCreationCertificate && (
        <Card data-testid="card-supplemental-creation-certificate">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-primary" />
              Pièce complémentaire de l’entreprise
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Votre entreprise reste vérifiée. Ajoutez l’attestation de création pour compléter votre dossier; l’administrateur pourra examiner cette pièce séparément.
            </p>
            <FileSlot
              label="Attestation de création d’entreprise"
              accept={KYB_DOCUMENT_ACCEPT}
              example="company-creation"
              file={creationCertificateFile}
              onChange={setCreationCertificateFile}
              uploadDocType="KYB_CREATION_CERTIFICATE"
              onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })}
              required
              maxSizeMB={50}
            />
            <p className="text-xs text-muted-foreground">PDF, image ou document bureautique courant · Max 50 Mo</p>
          </CardContent>
        </Card>
      )}

      {/* ── Félicitations : KYC + KYB approuvés ── */}
      {(kycStatus === "APPROVED" || kycStatus === "VERIFIED") &&
      (kybStatus === "APPROVED" || kybStatus === "VERIFIED") ? (
        <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20">
          <CardContent className="pt-6 pb-6 flex flex-col items-center text-center gap-4">
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40">
              <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-emerald-800 dark:text-emerald-300">Vérification terminée</h2>
              <p className="text-sm text-emerald-700 dark:text-emerald-400 leading-relaxed max-w-xs">
                Vos documents ont été approuvés. Vous pouvez effectuer vos transactions et utiliser vos clés API sans limite.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Step indicator */}
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${step === 1 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              <User className="h-4 w-4" />
              1. Identité (KYC)
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${step === 2 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              <Building2 className="h-4 w-4" />
              2. Entreprise (KYB)
            </div>
          </div>

      {/* Step 1: identité */}
      {step === 1 && (
        <Form {...kycForm}>
          <form onSubmit={kycForm.handleSubmit((v) => kycMutation.mutate(v))} className="space-y-5">
            {/* Banner when returning to edit already-saved KYC */}
            {profile?.fullName && profile?.kycStatus !== "NOT_STARTED" && (
              <div className="rounded-xl bg-muted/40 border border-border px-4 py-3 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-primary-ink shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-foreground">Modification de l'identité</p>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    Votre identité est déjà enregistrée. Modifiez les champs souhaités puis cliquez sur "Enregistrer et continuer".
                  </p>
                </div>
              </div>
            )}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" />
                  Informations personnelles
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField control={kycForm.control} name="fullName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom complet <span className="text-destructive">*</span></FormLabel>
                    <FormControl><Input placeholder="Jean-Baptiste Ekounou" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={kycForm.control} name="dateOfBirth" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date de naissance <span className="text-destructive">*</span></FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={kycForm.control} name="docType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type de document <span className="text-destructive">*</span></FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="CNI">Carte Nationale d'Identité (CNI)</SelectItem>
                        <SelectItem value="PASSEPORT">Passeport</SelectItem>
                        <SelectItem value="PERMIS">Permis de conduire</SelectItem>
                        <SelectItem value="SEJOUR">Carte de séjour</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={kycForm.control} name="docNumber" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Numéro du document <span className="text-destructive">*</span></FormLabel>
                    <FormControl><Input placeholder="123456789" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Scans du document</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <FileSlot
                  label="Recto de la pièce d'identité"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  example="identity-front"
                  file={frontFile}
                  onChange={setFrontFile}
                  uploadDocType="ID_FRONT"
                  onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })}
                  required
                />
                <FileSlot
                  label="Verso de la pièce d'identité"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  example="identity-back"
                  file={backFile}
                  onChange={setBackFile}
                  uploadDocType="ID_BACK"
                  onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })}
                  required
                />
                <FileSlot
                  label="Selfie avec la pièce d'identité"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  example="selfie"
                  file={selfieFile}
                  onChange={setSelfieFile}
                  uploadDocType="SELFIE"
                  onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })}
                  required
                />
                <p className="text-xs text-muted-foreground">Formats acceptés : JPG, PNG, WebP, PDF · Max 10 Mo par fichier</p>
                <p className="flex items-start gap-2 text-xs text-muted-foreground bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded p-2">
                  <Camera className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>Le selfie doit vous montrer tenant votre pièce d'identité ouverte, lisible, face caméra.</span>
                </p>
              </CardContent>
            </Card>

            <Button type="submit" className="w-full gap-2" disabled={kycMutation.isPending || !identityFilesReady}>
              {kycMutation.isPending
                ? "Enregistrement…"
                : (profile?.fullName && profile?.kycStatus !== "NOT_STARTED")
                  ? "Enregistrer les modifications et continuer"
                  : "Suivant : Vérification Entreprise"}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </form>
        </Form>
      )}

      {/* Step 2: KYB */}
      {step === 2 && (
        <Form {...kybForm}>
          <form onSubmit={kybForm.handleSubmit(handleKybSubmit)} className="space-y-5">
            {/* KYC already saved indicator */}
            {profile?.fullName && (
              <div className="rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    <span className="font-medium">Identité enregistrée ✓</span>
                    <span className="text-xs text-green-600 dark:text-green-500 ml-1">: {profile.fullName}</span>
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs text-green-700 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/20 gap-1 shrink-0"
                  onClick={() => setStep(1)}
                >
                  <ChevronLeft className="h-3 w-3" />
                  Modifier
                </Button>
              </div>
            )}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" />
                  Informations de l'entreprise
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField control={kybForm.control} name="businessDescription" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description de l'activité <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Décrivez brièvement votre activité, vos produits ou services proposés…"
                        className="min-h-[100px]"
                        maxLength={4000}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-right">{(field.value ?? "").length}/4000</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={kybForm.control} name="businessWebsite" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Site web ou lien</FormLabel>
                    <FormControl><Input placeholder="https://monsite.com" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={kybForm.control} name="businessCategory" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Catégorie d'activité <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <CategoryCombobox value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={kybForm.control} name="businessType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Forme juridique <span className="text-destructive">*</span></FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Sélectionner…" /></SelectTrigger></FormControl>
                      <SelectContent className="max-h-60 overflow-y-auto">
                        {BUSINESS_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className="grid grid-cols-2 gap-4">
                  <FormField control={kybForm.control} name="niuNumber" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Numéro NIU <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="Ex : P012345678901N" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={kybForm.control} name="rccmNumber" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Numéro RCCM</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex : RC/DLA/2023/B/1234" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  Documents de l'entreprise
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <FileSlot label="Statuts de l'entreprise" accept={KYB_DOCUMENT_ACCEPT} example="company-statutes" file={statutsFile} onChange={(file) => { setStatutsFile(file); setKybUploadError(null); }} uploadDocType="KYB_STATUTS" onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })} required maxSizeMB={50} />
                <FileSlot label="RCCM (Registre du Commerce)" accept={KYB_DOCUMENT_ACCEPT} example="company-registration" file={rccmFile} onChange={(file) => { setRccmFile(file); setKybUploadError(null); }} uploadDocType="KYB_RCCM" onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })} required maxSizeMB={50} />
                {!creationCertificateIsRejected && (
                  <FileSlot label="Attestation de création d’entreprise" accept={KYB_DOCUMENT_ACCEPT} example="company-creation" file={creationCertificateFile} onChange={(file) => { setCreationCertificateFile(file); setKybUploadError(null); }} uploadDocType="KYB_CREATION_CERTIFICATE" onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })} required maxSizeMB={50} />
                )}
                <FileSlot label="NIU (Numéro d'Identification Unique)" accept={KYB_DOCUMENT_ACCEPT} example="tax-number" file={niuFile} onChange={(file) => { setNiuFile(file); setKybUploadError(null); }} uploadDocType="KYB_NIU" onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })} required maxSizeMB={50} />
                <FileSlot label="Plan de localisation" accept={KYB_DOCUMENT_ACCEPT} example="location" file={planLocFile} onChange={(file) => { setPlanLocFile(file); setKybUploadError(null); }} uploadDocType="KYB_PLAN_LOC" onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })} required maxSizeMB={50} />
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
                  <p className="text-sm font-semibold">Contrat YookPay <span className="text-destructive">*</span></p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Téléchargez le modèle, complétez-le, signez-le et apposez le cachet de l’entreprise. Téléversez ensuite le document signé et cacheté.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" className="gap-2" asChild>
                      <a href="/documents/contrat-service-marchand-yookpay.pdf" download>
                        <Download className="h-4 w-4" />
                        Télécharger le contrat
                      </a>
                    </Button>
                    <Button type="button" variant="ghost" size="sm" className="gap-2" asChild>
                      <a href="/documents/contrat-service-marchand-yookpay.docx" download>
                        <Download className="h-4 w-4" />
                        Version Word
                      </a>
                    </Button>
                  </div>
                </div>
                <FileSlot label="Contrat YookPay rempli, signé et cacheté" accept={KYB_DOCUMENT_ACCEPT} example="contract" file={contractFile} onChange={(file) => { setContractFile(file); setKybUploadError(null); }} uploadDocType="KYB_CONTRACT" onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })} required maxSizeMB={50} />
                <div className="rounded-xl border border-border bg-muted/20 p-3">
                  <p className="text-sm font-semibold">Déclaration sur l’honneur <span className="text-destructive">*</span></p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Téléchargez la déclaration, complétez-la, signez-la et apposez le cachet de l’entreprise, puis téléversez-la.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" className="gap-2" asChild>
                      <a href="/documents/declaration-sur-honneur-yookpay.pdf" download>
                        <Download className="h-4 w-4" />
                        Télécharger la déclaration
                      </a>
                    </Button>
                    <Button type="button" variant="ghost" size="sm" className="gap-2" asChild>
                      <a href="/documents/declaration-sur-honneur-yookpay.docx" download>
                        <Download className="h-4 w-4" />
                        Version Word
                      </a>
                    </Button>
                  </div>
                </div>
                <FileSlot label="Déclaration sur l’honneur remplie, signée et cachetée" accept={KYB_DOCUMENT_ACCEPT} example="declaration" file={declarationFile} onChange={(file) => { setDeclarationFile(file); setKybUploadError(null); }} uploadDocType="KYB_DECLARATION" onUploadComplete={() => qc.invalidateQueries({ queryKey: ["kyc"] })} required maxSizeMB={50} />
                <p className="text-xs text-muted-foreground">PDF, image ou document bureautique courant · Max 50 Mo par document d’entreprise</p>
                {kybUploadError && (
                  <p role="alert" className="text-sm text-destructive">{kybUploadError}</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <PenLine className="h-4 w-4 text-primary" />
                  Signature électronique
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SignaturePad onChange={setSignatureData} />
                {kybMutation.isError && !signatureData && (
                  <p className="text-xs text-destructive mt-1">Veuillez apposer votre signature</p>
                )}
              </CardContent>
            </Card>

            <div className="flex gap-3">
              <Button type="button" variant="outline" className="gap-2" onClick={() => setStep(1)}>
                <ChevronLeft className="h-4 w-4" />
                Retour
              </Button>
              <Button
                type="submit"
                className="flex-1 gap-2"
                disabled={kybMutation.isPending || !signatureData || !businessFilesReady}
              >
                {kybMutation.isPending ? "Soumission…" : "Soumettre le dossier"}
                <ShieldCheck className="h-4 w-4" />
              </Button>
            </div>

            {kybMutation.isSuccess && (
              <div className="rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 p-4 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-green-700 dark:text-green-400">Dossier soumis avec succès !</p>
                  <p className="text-sm text-green-600 dark:text-green-500 mt-0.5">
                    Votre dossier KYC/KYB est en cours de vérification. Vous serez informé par email sous 24 à 48 heures.
                  </p>
                </div>
              </div>
            )}
          </form>
        </Form>
      )}

      <p className="text-xs text-muted-foreground text-center">
        Formats acceptés : PDF, images, Word, Excel, PowerPoint, OpenDocument, RTF, TXT, CSV · Délai de vérification : 24 à 48 heures ouvrables
      </p>
        </>
      )}
    </div>
  );
}
