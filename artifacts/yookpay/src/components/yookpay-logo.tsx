interface YookPayLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  showText?: boolean;
}

const sizes = {
  sm: { img: "h-7 w-7",  text: "text-lg" },
  md: { img: "h-9 w-9",  text: "text-xl" },
  lg: { img: "h-14 w-14", text: "text-3xl" },
};

export function YookPayLogo({ size = "md", className = "", showText = true }: YookPayLogoProps) {
  const s = sizes[size];
  const logoUrl = `${import.meta.env.BASE_URL}logo.png`;
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span
        role="img"
        aria-label="Logo YookPay"
        data-testid="logo-yookpay"
        className={`${s.img} relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[28%] bg-primary ring-1 ring-inset ring-black/5 dark:ring-white/10`}
      >
        <span
          aria-hidden="true"
          className="h-[80%] w-[80%] bg-primary-foreground"
          style={{
            maskImage: `url("${logoUrl}")`,
            WebkitMaskImage: `url("${logoUrl}")`,
            maskSize: "contain",
            WebkitMaskSize: "contain",
            maskPosition: "center",
            WebkitMaskPosition: "center",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
          }}
        />
      </span>
      {showText && <span
        className={`${s.text} font-semibold tracking-tight text-foreground select-none`}
      >
        YookPay
      </span>}
    </div>
  );
}
