import { useTheme } from "next-themes";
import { LanguagePicker } from "@/components/language-picker";
import { useLanguage } from "@/components/language-provider";
import { MoonIcon, SunIcon } from "@/components/product-icons";
import { Button } from "@/components/ui/button";
import { THEME_STORAGE_KEY, writeSharedPreference } from "@/lib/shared-preferences";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
}

interface ThemeControlsProps {
  className?: string;
  themeClassName?: string;
}

export function ThemeControls({ className, themeClassName }: ThemeControlsProps) {
  return (
    <div className={cn("inline-flex shrink-0 items-center gap-2", className)}>
      <LanguagePicker />
      <ThemeToggle className={themeClassName} />
    </div>
  );
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { t } = useLanguage();
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn("shrink-0", className)}
      onClick={() => {
        const nextTheme = isDark ? "light" : "dark";
        setTheme(nextTheme);
        writeSharedPreference(THEME_STORAGE_KEY, nextTheme);
      }}
      aria-label={isDark ? t("theme.enableLight") : t("theme.enableDark")}
      title={isDark ? t("theme.light") : t("theme.dark")}
      data-testid="button-theme-toggle"
    >
      {isDark ? <SunIcon className="h-[18px] w-[18px]" aria-hidden="true" /> : <MoonIcon className="h-[18px] w-[18px]" aria-hidden="true" />}
    </Button>
  );
}
