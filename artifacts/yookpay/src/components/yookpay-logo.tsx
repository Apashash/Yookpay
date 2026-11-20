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
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <img
        src="/logo.png"
        alt="YookPay logo"
        className={`${s.img} object-contain flex-shrink-0`}
      />
      {showText && <span
        className={`${s.text} font-semibold tracking-tight text-foreground select-none`}
      >
        YookPay
      </span>}
    </div>
  );
}
