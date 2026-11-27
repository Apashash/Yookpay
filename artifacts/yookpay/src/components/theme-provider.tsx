import { ThemeProvider as NextThemeProvider } from "next-themes";
import { useEffect, type ComponentProps } from "react";
import { useTheme } from "next-themes";
import { readSharedPreference, THEME_STORAGE_KEY, writeSharedPreference } from "@/lib/shared-preferences";

type ThemeProviderProps = ComponentProps<typeof NextThemeProvider>;

function syncThemeAcrossSubdomains() {
  const savedTheme = readSharedPreference(THEME_STORAGE_KEY);
  if (savedTheme !== "dark" && savedTheme !== "light") return;

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, savedTheme);
  } catch {
    // The theme cookie is read again by the provider when local storage is unavailable.
  }
}

function SharedThemePreference() {
  const { theme, resolvedTheme } = useTheme();

  useEffect(() => {
    const currentTheme = theme === "system" ? resolvedTheme : theme;
    if (currentTheme === "dark" || currentTheme === "light") {
      writeSharedPreference(THEME_STORAGE_KEY, currentTheme);
    }
  }, [theme, resolvedTheme]);

  return null;
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  syncThemeAcrossSubdomains();

  return (
    <NextThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      storageKey="yookpay-theme"
      disableTransitionOnChange
      {...props}
    >
      <SharedThemePreference />
      {children}
    </NextThemeProvider>
  );
}
