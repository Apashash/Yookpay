import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Globe, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { filterCountryOptions, type CountryPickerOption } from "@/lib/countries";

type CountryPickerProps = {
  options: readonly CountryPickerOption[];
  value?: string;
  onChange: (code: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  "data-testid"?: string;
  specialOption?: { value: string; label: string; icon?: ReactNode };
  showDialCode?: boolean;
  showCurrency?: boolean;
  showExtraLabel?: boolean;
};

export function CountryPicker({
  options,
  value,
  onChange,
  placeholder = "Sélectionner un pays",
  searchPlaceholder = "Rechercher par nom, code ou indicatif",
  disabled = false,
  id,
  "aria-label": ariaLabel = "Pays",
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  "data-testid": testId,
  specialOption,
  showDialCode = true,
  showCurrency = true,
  showExtraLabel = true,
}: CountryPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selectedCountry = options.find((country) => country.code === value);
  const selectedSpecial = specialOption && value === specialOption.value;
  const matchingCountries = filterCountryOptions(options, search);
  const normalizedSearch = search.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const showSpecialOption = Boolean(
    specialOption &&
    (!normalizedSearch || specialOption.label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(normalizedSearch)),
  );

  const choose = (code: string) => {
    onChange(code);
    setOpen(false);
    setSearch("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          data-testid={testId}
          disabled={disabled}
          className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 text-left text-sm transition-colors hover:bg-muted/40 focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="flex min-w-0 items-center gap-2">
            {selectedSpecial ? (
              <span className="flex min-w-0 items-center gap-2 truncate font-medium">
                {specialOption?.icon ?? <Globe className="h-4 w-4 shrink-0 text-primary" />}
                <span className="truncate">{specialOption?.label}</span>
              </span>
            ) : selectedCountry ? (
              <>
                {selectedCountry.flag && <span className="shrink-0 text-base leading-none">{selectedCountry.flag}</span>}
                <span className="truncate font-medium">{selectedCountry.name}</span>
                {showCurrency && selectedCountry.currency && (
                  <span className="shrink-0 text-xs text-muted-foreground">{selectedCountry.currency}</span>
                )}
              </>
            ) : (
              <span className="truncate text-muted-foreground">{placeholder}</span>
            )}
          </span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="w-[var(--radix-popover-trigger-width)] overflow-hidden p-0"
      >
        <div className="border-b bg-popover p-2">
          <div className="flex h-9 items-center gap-2 rounded-md border border-input bg-background px-2.5">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </div>
        <div className="max-h-[13rem] overflow-y-auto overscroll-contain p-1">
          {showSpecialOption && specialOption && (
            <button
              type="button"
              onClick={() => choose(specialOption.value)}
              className="flex h-10 w-full items-center gap-2 rounded-md px-3 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none"
            >
              {specialOption.icon ?? <Globe className="h-4 w-4 shrink-0 text-primary" />}
              <span className="min-w-0 flex-1 truncate font-medium">{specialOption.label}</span>
              {selectedSpecial && <Check className="h-4 w-4 shrink-0 text-primary" />}
            </button>
          )}
          {matchingCountries.map((country) => (
            <button
              key={country.code}
              type="button"
              disabled={country.disabled}
              aria-disabled={country.disabled || undefined}
              onClick={() => choose(country.code)}
              data-testid={`option-country-${country.code.toLowerCase()}`}
              className="flex h-10 w-full items-center gap-2 rounded-md px-3 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              {country.flag && <span className="shrink-0 text-base leading-none">{country.flag}</span>}
              <span className="min-w-0 flex-1 truncate font-medium">{country.name}</span>
              {showDialCode && country.dialCode && <span className="shrink-0 text-xs text-muted-foreground">{country.dialCode}</span>}
              {showCurrency && country.currency && <span className="shrink-0 text-xs text-muted-foreground">{country.currency}</span>}
              {showExtraLabel && country.extraLabel && <span className="max-w-[38%] shrink-0 truncate text-xs font-medium text-foreground">{country.extraLabel}</span>}
              {country.code === value && <Check className="h-4 w-4 shrink-0 text-primary" />}
            </button>
          ))}
          {!showSpecialOption && matchingCountries.length === 0 && (
            <p className="px-3 py-5 text-center text-sm text-muted-foreground">Aucun pays trouvé</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
