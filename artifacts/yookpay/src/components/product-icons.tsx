import type { IconType } from "react-icons";
import { cn } from "@/lib/utils";

export {
  PiHouseDuotone as HomeIcon,
  PiArrowDownDuotone as DepositIcon,
  PiArrowUpDuotone as WithdrawIcon,
  PiArrowsLeftRightDuotone as ExchangeIcon,
  PiListBulletsDuotone as TransactionsIcon,
  PiSignOutDuotone as SignOutIcon,
  PiGearDuotone as SettingsIcon,
  PiBriefcaseDuotone as ServicesIcon,
  PiKeyDuotone as ApiKeyIcon,
  PiShieldCheckDuotone as VerificationIcon,
  PiUsersDuotone as UsersIcon,
  PiIdentificationCardDuotone as IdentityIcon,
  PiLightningDuotone as LightningIcon,
  PiCoinsDuotone as CoinsIcon,
  PiClockCounterClockwiseDuotone as HistoryIcon,
  PiCurrencyDollarDuotone as MoneyIcon,
  PiLinkDuotone as PaymentLinkIcon,
  PiHeadsetDuotone as SupportIcon,
  PiHardDrivesDuotone as ServerIcon,
  PiTreeStructureDuotone as ProvidersIcon,
  PiWalletDuotone as WalletIcon,
  PiChartBarDuotone as ChartIcon,
  PiPercentDuotone as PercentIcon,
  PiMoonDuotone as MoonIcon,
  PiSunDuotone as SunIcon,
  PiGlobeDuotone as GlobeIcon,
  PiDeviceMobileDuotone as MobileIcon,
  PiArrowsClockwiseDuotone as ConversionIcon,
  PiCurrencyBtcDuotone as CryptoIcon,
  PiTrendUpDuotone as GrowthIcon,
  PiBellDuotone as NotificationIcon,
} from "react-icons/pi";

const sizes = {
  sm: "h-6 w-6 rounded-md [&>svg]:h-4 [&>svg]:w-4",
  md: "h-9 w-9 rounded-[10px] [&>svg]:h-5 [&>svg]:w-5",
  lg: "h-11 w-11 rounded-xl [&>svg]:h-6 [&>svg]:w-6",
};

const tones = {
  neutral: "bg-muted text-muted-foreground",
  accent: "bg-primary text-primary-foreground",
  inverse: "bg-black/10 text-primary-foreground",
};

export function IconTile({
  icon: Icon,
  size = "md",
  tone = "neutral",
  className,
}: {
  icon: IconType;
  size?: keyof typeof sizes;
  tone?: keyof typeof tones;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center justify-center", sizes[size], tones[tone], className)}
    >
      <Icon focusable="false" />
    </span>
  );
}
