"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { getImageProps } from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

// Reemplazo directo de <img> para los assets servidos por /api/files: si el
// fichero no existe (404 de Blob/disco) muestra un placeholder bonito en vez
// de la imagen rota del navegador. Las mismas clases que llevaría la <img>
// aplican al placeholder, de modo que ocupa el mismo hueco.
type AssetImageProps = {
  src: string | null;
  alt: string;
  /** Clases compartidas entre <img> y placeholder (w-full, h-36, object-cover…). */
  className?: string;
  /** Color (CSS) para el placeholder-swatch, p. ej. el color del material. */
  fallbackColor?: string | null;
  /** Icono del placeholder cuando no hay swatch (por defecto, ImageOff). */
  fallbackIcon?: ReactNode;
  /** Ancho fijo en px o atributo sizes para una imagen adaptable. Sin él se conserva el original. */
  displaySize?: number | string;
  loading?: "lazy" | "eager";
  /** Pasa a la <img> (p. ej. candidatos clicables del convertidor). */
  onClick?: React.MouseEventHandler<HTMLImageElement>;
};

export function AssetImage(props: AssetImageProps) {
  // Cambiar la foto debe reiniciar también los errores de la anterior.
  return <Asset key={props.src} {...props} />;
}

function Asset({
  src,
  alt,
  className,
  fallbackColor,
  fallbackIcon,
  displaySize,
  loading = "lazy",
  onClick,
}: AssetImageProps) {
  const [failed, setFailed] = useState<"preview" | "original" | null>(null);
  const optimize = Boolean(
    !failed && displaySize && src &&
    /^\/api\/files\/(orders|materials|patterns)\/[a-f0-9-]{36}\.(jpe?g|png|webp)$/.test(src),
  );
  const imgRef = useRef<HTMLImageElement>(null);

  // onError solo cubre fallos tras montar: una imagen que ya llegó rota del
  // servidor (404 antes de hidratar) queda complete con naturalWidth 0.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setFailed(optimize ? "preview" : "original");
    }
  }, [optimize]);

  if (!src || failed === "original") {
    return (
      <div
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={cn(
          "flex items-center justify-center bg-accent text-accent-foreground/40 aspect-[4/3]",
          className,
        )}
      >
        {fallbackColor ? (
          <span
            aria-hidden
            className="size-8 rounded-full border border-foreground/10 shadow-sm"
            style={{ backgroundColor: fallbackColor }}
          />
        ) : (
          fallbackIcon ?? <ImageOff aria-hidden className="size-6" />
        )}
      </div>
    );
  }

  // Conservamos la proporción natural en la galería. Solo delegamos en
  // Next el srcset y la selección de tamaños, sin forzar un recorte.
  const preview = optimize
    ? getImageProps({
        src,
        alt,
        ...(typeof displaySize === "number"
          ? { width: displaySize, height: displaySize }
          : { fill: true, sizes: displaySize }),
      }).props
    : null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      key={preview ? "preview" : "original"}
      sizes={preview?.sizes}
      srcSet={preview?.srcSet}
      src={preview?.src ?? src}
      decoding="async"
      alt={alt}
      loading={loading}
      className={className}
      onClick={onClick}
      onError={() => setFailed(optimize ? "preview" : "original")}
    />
  );
}
