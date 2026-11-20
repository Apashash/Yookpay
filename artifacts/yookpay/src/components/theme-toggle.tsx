import { useTheme } from "next-themes";
import { MoonIcon, SunIcon } from "@/components/product-icons";
import { Button } from "@/components/ui/button";

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={className}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Activer le thème clair" : "Activer le thème sombre"}
      title={isDark ? "Thème clair" : "Thème sombre"}
      data-testid="button-theme-toggle"
    >
      {isDark ? <SunIcon className="h-[18px] w-[18px]" aria-hidden="true" /> : <MoonIcon className="h-[18px] w-[18px]" aria-hidden="true" />}
    </Button>
  );
}
