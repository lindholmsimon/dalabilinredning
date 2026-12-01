/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

/** Visar fordonsbild eller en stiliserad siluett per fordonstyp när bild saknas. */
export function VehicleImage({ src, type, alt, className }: { src?: string | null; type?: string | null; alt: string; className?: string }) {
  if (src) return <img src={src} alt={alt} className={cn("h-full w-full object-cover", className)} />;
  const isPickup = (type ?? "").toLowerCase().includes("pickup");
  return (
    <div className={cn("flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900", className)} role="img" aria-label={alt}>
      <svg viewBox="0 0 200 90" className="w-3/4 max-w-[220px] text-slate-400 dark:text-slate-500" fill="currentColor" aria-hidden>
        {isPickup ? (
          <path d="M14 58 L14 46 Q14 42 18 42 L60 40 L82 22 Q86 19 92 19 L122 19 Q128 19 130 24 L136 40 L186 40 Q190 40 190 44 L190 58 Q190 62 186 62 L176 62 A16 16 0 0 0 144 62 L66 62 A16 16 0 0 0 34 62 L18 62 Q14 62 14 58 Z M90 26 L76 40 L104 40 L104 26 Z M110 26 L110 40 L128 40 L123 27 Q122 26 120 26 Z" />
        ) : (
          <path d="M10 60 L10 26 Q10 16 20 16 L140 16 Q150 16 156 24 L176 44 Q190 46 190 54 L190 60 Q190 64 186 64 L174 64 A15 15 0 0 0 144 64 L60 64 A15 15 0 0 0 30 64 L14 64 Q10 64 10 60 Z M146 26 L146 44 L170 44 L156 28 Q154 26 150 26 Z" />
        )}
        <circle cx={isPickup ? 50 : 45} cy="64" r="11" />
        <circle cx={isPickup ? 160 : 159} cy="64" r="11" />
      </svg>
    </div>
  );
}

export function ProductImage({ src, alt, className }: { src?: string | null; alt: string; className?: string }) {
  if (src) return <img src={src} alt={alt} className={cn("h-full w-full bg-white object-contain", className)} />;
  return (
    <div className={cn("flex h-full w-full items-center justify-center bg-muted text-muted-foreground", className)} aria-label={alt} role="img">
      <svg viewBox="0 0 24 24" className="size-1/2 max-h-8 max-w-8" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m21 8-9-5-9 5v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>
    </div>
  );
}
