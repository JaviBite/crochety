"use client";

import { ChevronLeft, ChevronRight, ExternalLink, Images, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { AssetImage } from "@/components/asset-image";
import { Button } from "@/components/ui/button";
import { assetUrl } from "@/lib/assets";

export function PatternImages({
  paths,
  title,
  className,
}: {
  paths: string[];
  title: string;
  className: string;
}) {
  const t = useTranslations("Patterns");
  const [index, setIndex] = useState(0);
  if (!paths.length) return null;

  const page = Math.min(index, paths.length - 1);
  const src = assetUrl(paths[page]);
  const position = t("imagePosition", { n: page + 1, count: paths.length });

  function move(delta: number) {
    setIndex(Math.max(0, Math.min(page + delta, paths.length - 1)));
  }

  return (
    <Dialog.Root>
      <Dialog.Trigger className={className}>
        <Images className="size-3.5" />
        {t("viewImages", { count: paths.length })}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/65" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-3 z-50 mx-auto flex max-w-4xl flex-col gap-3 rounded-2xl bg-background p-3 sm:inset-8 sm:p-5"
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") move(-1);
            if (event.key === "ArrowRight") move(1);
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="truncate font-heading font-semibold">
              {title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t("closeImages")}><X /></Button>
            </Dialog.Close>
          </div>
          {/* Solo se descarga la página en consulta, a resolución original. */}
          <div className="min-h-0 flex-1 rounded-xl bg-muted">
            <AssetImage
              src={src}
              alt={`${title} · ${position}`}
              loading="eager"
              className="size-full rounded-xl object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {paths.length > 1 && (
              <>
                <Button variant="outline" size="icon" disabled={page === 0}
                  aria-label={t("previousImage")} onClick={() => move(-1)}>
                  <ChevronLeft />
                </Button>
                <span aria-live="polite" className="text-sm tabular-nums">{position}</span>
                <Button variant="outline" size="icon" disabled={page === paths.length - 1}
                  aria-label={t("nextImage")} onClick={() => move(1)}>
                  <ChevronRight />
                </Button>
              </>
            )}
            <Button asChild variant="ghost" size="sm">
              <a href={src} target="_blank" rel="noopener noreferrer">
                <ExternalLink /> {t("openOriginal")}
              </a>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
