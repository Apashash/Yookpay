import { forwardRef, useState, type ButtonHTMLAttributes } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import bnbLogo from "@/assets/network-logos/bnb.webp";
import ethereumLogo from "@/assets/network-logos/ethereum.webp";
import polygonLogo from "@/assets/network-logos/polygon.webp";
import solanaLogo from "@/assets/network-logos/solana.webp";
import tonLogo from "@/assets/network-logos/ton.webp";
import tronLogo from "@/assets/network-logos/tron.webp";

export type CryptoNetworkOption = {
  assetCode: string;
  label: string;
};

type NetworkPickerProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "onChange"> & {
  networks: readonly CryptoNetworkOption[];
  value?: string;
  onChange: (assetCode: string) => void;
  placeholder?: string;
};

const NETWORK_LOGOS = {
  tron: tronLogo,
  bnb: bnbLogo,
  ethereum: ethereumLogo,
  polygon: polygonLogo,
  solana: solanaLogo,
  ton: tonLogo,
};

function networkKey(network: CryptoNetworkOption): string {
  return `${network.assetCode} ${network.label}`.normalize("NFKD").replace(/[^a-z0-9]/gi, "").toUpperCase();
}

function networkLogo(network: CryptoNetworkOption): string | undefined {
  const key = networkKey(network);
  if (key.includes("TRC20") || key.includes("TRON")) return NETWORK_LOGOS.tron;
  if (key.includes("BEP20") || key.includes("BNB") || key.includes("BSC")) return NETWORK_LOGOS.bnb;
  if (key.includes("ERC20") || key.includes("ETHEREUM")) return NETWORK_LOGOS.ethereum;
  if (key.includes("POLYGON") || key.includes("MATIC")) return NETWORK_LOGOS.polygon;
  if (key.includes("SOLANA") || key.includes("SOL")) return NETWORK_LOGOS.solana;
  if (key.includes("TON")) return NETWORK_LOGOS.ton;
  return undefined;
}

function NetworkMark({ network }: { network: CryptoNetworkOption }) {
  const src = networkLogo(network);
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/60 bg-white"
    >
      {src ? (
        <img src={src} alt="" decoding="sync" className="h-full w-full object-contain" />
      ) : (
        <span className="text-[9px] font-bold text-muted-foreground">USDT</span>
      )}
    </span>
  );
}

export const NetworkPicker = forwardRef<HTMLButtonElement, NetworkPickerProps>(
  ({ networks, value, onChange, placeholder = "Choisir un réseau", disabled, className, ...buttonProps }, ref) => {
    const [open, setOpen] = useState(false);
    const selected = networks.find((network) => network.assetCode === value);

    const choose = (assetCode: string) => {
      onChange(assetCode);
      setOpen(false);
    };

    return (
      <Popover open={disabled ? false : open} onOpenChange={(nextOpen) => setOpen(nextOpen && !disabled)}>
        <PopoverTrigger asChild>
          <button
            {...buttonProps}
            ref={ref}
            type="button"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              "flex h-11 w-full items-center justify-between rounded-md border border-input bg-background px-3 text-left text-sm transition-colors hover:bg-muted/40 focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              className,
            )}
          >
            {selected ? (
              <span className="flex min-w-0 items-center gap-2">
                <NetworkMark network={selected} />
                <span className="truncate font-medium">{selected.label}</span>
              </span>
            ) : (
              <span className="truncate text-muted-foreground">{placeholder}</span>
            )}
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={4}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="max-h-72 w-[var(--radix-popover-trigger-width)] overflow-y-auto p-1"
        >
          <div role="listbox" aria-label="Réseaux disponibles">
            {networks.map((network) => {
              const active = network.assetCode === value;
              return (
                <button
                  key={network.assetCode}
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-testid={`option-crypto-network-${network.assetCode.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  onClick={() => choose(network.assetCode)}
                  className={cn(
                    "flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted focus:bg-muted focus:outline-none",
                    active && "bg-primary/10",
                  )}
                >
                  <NetworkMark network={network} />
                  <span className="min-w-0 flex-1 truncate font-medium">{network.label}</span>
                  {active && <Check className="h-4 w-4 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    );
  },
);

NetworkPicker.displayName = "NetworkPicker";
