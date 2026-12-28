import {
  ArrowLeft,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  NotebookPen,
  Pencil,
  ScrollText,
  Sparkles,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { AssetImage } from "@/components/asset-image";
import { assetUrl } from "@/lib/assets";
import { PatternImages } from "@/components/dashboard/pattern-images";
import { TagChips } from "@/components/dashboard/tag-filter";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import {
  parseStandardizedContent,
  parseStandardizedPatternsContent,
  type StandardizedPattern,
} from "@/lib/ai/standardize-pattern";
import { parseImagePaths } from "@/lib/pattern-source";
import { prisma } from "@/lib/prisma";
import type { PatternAiStatus } from "@/lib/validations";
import { AiStatusBadge } from "../ai-status-badge";
import { CoverPicker } from "./cover-picker";
import { ManualStandardize } from "./manual-standardize";
import { MultiPatternReview } from "./multi-pattern-review";
import { StandardizeButton } from "./standardize-button";

const BASE_PATH = "/dashboard/patrones";

export default async function PatternDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [t, tDifficulty, tLanguage, pattern] = await Promise.all([
    getTranslations("Patterns"),
    getTranslations("PatternDifficulty"),
    getTranslations("PatternLanguage"),
    prisma.pattern.findUnique({
      where: { id },
      include: { tags: { select: { name: true }, orderBy: { name: "asc" } } },
    }),
  ]);

  if (!pattern) notFound();

  const standardized = parseStandardizedContent(pattern.standardizedContent);
  const images = parseImagePaths(pattern.imagePaths);
  const hasSource = Boolean(pattern.filePath || pattern.externalUrl || images.length);
  const aiStatus = pattern.aiStatus as PatternAiStatus;
  // En MULTIPLE el JSON guardado es la lista completa de detectados: se muestra
  // la revisión para que el usuario elija (human-in-the-loop).
  const detected =
    aiStatus === "MULTIPLE"
      ? parseStandardizedPatternsContent(pattern.standardizedContent)
      : [];

  return (
    <div className="space-y-6">
      <Link
        href={BASE_PATH}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        {t("detailBack")}
      </Link>

      {/* Cabecera */}
      <div className="flex flex-wrap items-start gap-4">
        <AssetImage
          displaySize={96}
          src={pattern.coverImagePath ? assetUrl(pattern.coverImagePath) : null}
          alt={pattern.title}
          fallbackIcon={<ScrollText className="size-8" />}
          className="size-24 shrink-0 rounded-2xl border object-cover"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="h1-display">
              {pattern.title}
            </h1>
            <AiStatusBadge status={pattern.aiStatus} />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {pattern.filePath && (
              <a
                href={`/api/files/${pattern.filePath}`}
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center gap-1 transition-colors hover:text-foreground"
              >
                <FileText className="size-3.5" />
                {t("viewFile")}
              </a>
            )}
            {pattern.externalUrl && (
              <a
                href={pattern.externalUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center gap-1 transition-colors hover:text-foreground"
              >
                <ExternalLink className="size-3.5" />
                {t("viewLink")}
              </a>
            )}
            <PatternImages
              paths={images}
              title={pattern.title}
              className="flex items-center gap-1 transition-colors hover:text-foreground"
            />
            {!hasSource && <span className="text-xs">{t("noSource")}</span>}
          </div>
          <TagChips tags={pattern.tags} basePath={BASE_PATH} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href={`${BASE_PATH}/editar/${pattern.id}`}>
              <Pencil className="size-4" />
              {t("editTitle")}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`${BASE_PATH}/${pattern.id}/editor`}>
              <NotebookPen className="size-4" />
              {t("editContent")}
            </Link>
          </Button>
          {standardized && (
            <>
              <Button variant="outline" asChild>
                <a href={`/api/patterns/${pattern.id}/export?format=md`}>
                  <Download className="size-4" />
                  Markdown
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href={`/api/patterns/${pattern.id}/export?format=epub`}>
                  <Download className="size-4" />
                  EPUB
                </a>
              </Button>
            </>
          )}
        </div>
      </div>

      <StandardizeButton id={pattern.id} aiStatus={aiStatus} hasSource={hasSource} />
      {detected.length > 0 && (
        <MultiPatternReview id={pattern.id} patterns={detected} />
      )}
      <ManualStandardize id={pattern.id} />

      {hasSource && <CoverPicker id={pattern.id} />}

      {standardized ? (
        <StandardizedView
          standardized={standardized}
          labels={{
            language: t("metaLanguage"),
            languageValue: tLanguage(standardized.language),
            difficulty: t("metaDifficulty"),
            difficultyValue: standardized.difficulty
              ? tDifficulty(standardized.difficulty)
              : null,
            hook: t("metaHook"),
            hookValue:
              standardized.hookSizeMm != null
                ? t("hookMm", { size: standardized.hookSizeMm })
                : null,
            materials: t("materialsTitle"),
            abbreviations: t("abbreviationsTitle"),
            colAbbr: t("colAbbr"),
            colMeaning: t("colMeaning"),
            colRound: t("colRound"),
            colInstruction: t("colInstruction"),
            colStitches: t("colStitches"),
            notes: t("sectionNotesLabel"),
            assembly: t("assemblyTitle"),
          }}
          // Mensaje ICU plural: se formatea con el count real de cada grupo.
          repeatRoundsLabel={(count) => t("repeatRounds", { count })}
        />
      ) : aiStatus === "PENDING" || aiStatus === "PROCESSING" ? (
        <EmptyState
          icon={<Sparkles className="size-6" />}
          title={t("standardizedEmptyTitle")}
          description={t("standardizedProcessing")}
        />
      ) : (
        <EmptyState
          icon={<Sparkles className="size-6" />}
          title={t("standardizedEmptyTitle")}
          description={t("standardizedEmptyDescription")}
        />
      )}
    </div>
  );
}

type Round = StandardizedPattern["sections"][number]["rounds"][number];

type RenderItem = { type: "group"; rounds: Round[] } | { type: "step"; round: Round };

/**
 * Agrupa rondas consecutivas idénticas (compresión visual) pero deja los
 * pasos intercalados (kind "step") como items sueltos, que se pintan distinto.
 */
function buildRenderItems(rounds: Round[]): RenderItem[] {
  const items: RenderItem[] = [];
  let current: Round[] = [];
  const key = (round: Round) =>
    `${round.instruction.trim()}::${round.stitchCount ?? "null"}`;

  for (const round of rounds) {
    if (round.kind === "step") {
      if (current.length > 0) {
        items.push({ type: "group", rounds: current });
        current = [];
      }
      items.push({ type: "step", round });
      continue;
    }
    if (current.length === 0 || key(round) === key(current[0]!)) {
      current.push(round);
    } else {
      items.push({ type: "group", rounds: current });
      current = [round];
    }
  }
  if (current.length > 0) items.push({ type: "group", rounds: current });
  return items;
}

function StandardizedView({
  standardized,
  labels,
  repeatRoundsLabel,
}: {
  standardized: StandardizedPattern;
  labels: Record<string, string | null>;
  repeatRoundsLabel: (count: number) => string;
}) {
  return (
    <div className="space-y-5">
      {/* Metadatos */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">
          {labels.language}: {labels.languageValue}
        </Badge>
        {labels.difficultyValue && (
          <Badge variant="secondary">
            {labels.difficulty}: {labels.difficultyValue}
          </Badge>
        )}
        {labels.hookValue && (
          <Badge variant="secondary">
            {labels.hook}: {labels.hookValue}
          </Badge>
        )}
      </div>

      {/* Secciones a la izquierda; materiales + abreviaturas en columna
          lateral sticky en pantallas anchas (stack en móvil, arriba). */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <aside className="space-y-5 lg:order-2 lg:sticky lg:top-20">
          {standardized.materials.length > 0 && (
            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">{labels.materials}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {standardized.materials.map((material) => (
                    <li key={material}>{material}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {standardized.abbreviations.length > 0 && (
            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">{labels.abbreviations}</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{labels.colAbbr}</TableHead>
                      <TableHead>{labels.colMeaning}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {standardized.abbreviations.map((abbr) => (
                      <TableRow key={abbr.abbr}>
                        <TableCell className="font-medium">{abbr.abbr}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {abbr.meaning}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </aside>

        <div className="min-w-0 space-y-5 lg:order-1">
          {standardized.sections.map((section) => (
            <Card key={section.name} className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">{section.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  {buildRenderItems(section.rounds).map((item, itemIndex) => {
                    if (item.type === "step") {
                      return (
                        <div
                          key={`${section.name}-step-${itemIndex}`}
                          className="rounded-xl border-l-2 border-l-primary bg-muted/40 px-3 py-2 text-sm italic"
                        >
                          {item.round.label && (
                            <span className="mr-2 font-medium not-italic">
                              {item.round.label}:
                            </span>
                          )}
                          {item.round.instruction}
                        </div>
                      );
                    }

                    const group = item.rounds;
                    if (group.length === 1) {
                      const round = group[0];
                      return (
                        <div
                          key={`${section.name}-${round.label}-${itemIndex}`}
                          className="grid gap-2 rounded-xl border px-3 py-2 sm:grid-cols-[90px_minmax(0,1fr)_auto]"
                        >
                          <div className="font-medium">{round.label}</div>
                          <div className="whitespace-normal">{round.instruction}</div>
                          <Badge
                            variant="secondary"
                            className="tabular-nums"
                          >
                            {round.stitchCount ?? "—"}
                          </Badge>
                        </div>
                      );
                    }

                    const summaryLabel =
                      group[0]?.label && group[group.length - 1]?.label
                        ? `${group[0].label}–${group[group.length - 1].label}`
                        : `${group.length}x`;

                    return (
                      <details
                        key={`${section.name}-${group[0]?.label ?? itemIndex}-${itemIndex}`}
                        // group: activa group-open para el chevron del summary.
                        className="group rounded-xl border px-3 py-2"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-medium">{summaryLabel}</div>
                            <div className="text-sm text-muted-foreground">
                              {group[0]?.instruction}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                            <span>{repeatRoundsLabel(group.length)}</span>
                            <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
                          </div>
                        </summary>
                        <div className="mt-3 space-y-2 border-t pt-3">
                          {group.map((round) => (
                            <div
                              key={`${section.name}-${round.label}-${round.instruction}`}
                              className="grid gap-2 rounded-lg bg-muted/40 px-3 py-2 sm:grid-cols-[90px_minmax(0,1fr)_auto]"
                            >
                              <div className="font-medium">{round.label}</div>
                              <div className="whitespace-normal">{round.instruction}</div>
                              <Badge
                                variant="secondary"
                                className="tabular-nums"
                              >
                                {round.stitchCount ?? "—"}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </details>
                    );
                  })}
                </div>
                {section.notes && (
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {labels.notes}:
                    </span>{" "}
                    {section.notes}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}

          {standardized.assemblyNotes && (
            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">{labels.assembly}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {standardized.assemblyNotes}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
