import { ChevronDown, Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage, type Language } from "@/components/language-provider";
import { cn } from "@/lib/utils";

interface LanguagePickerProps {
  className?: string;
  compact?: boolean;
}

export function LanguagePicker({ className, compact = false }: LanguagePickerProps) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn("h-9 min-h-0 gap-1.5 px-2.5", className)}
          aria-label={t("language.choose")}
          title={t("language.choose")}
          data-testid="button-language-picker"
        >
          <Globe2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{language.toUpperCase()}</span>
          {!compact && <ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-40"
        data-language-picker-content=""
      >
        <DropdownMenuLabel>{t("language.choose")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={language}
          onValueChange={(value) => {
            if (value === "fr" || value === "en") setLanguage(value as Language);
          }}
        >
          <DropdownMenuRadioItem value="fr">{t("language.french")}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="en">{t("language.english")}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
