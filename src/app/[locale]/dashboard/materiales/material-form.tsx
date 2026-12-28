"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { FormFooter } from "@/components/form/form-footer";
import { ComboboxField } from "@/components/form/combobox-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TagInput } from "@/components/form/tag-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Link } from "@/i18n/navigation";
import { centsToEur } from "@/lib/money";
import {
  MATERIAL_CATEGORIES,
  YARN_FIBERS,
  YARN_WEIGHTS,
} from "@/lib/validations";
import { addMaterialLocation, createMaterial, updateMaterial } from "./actions";
import { MaterialColorField } from "./material-color-field";

export type MaterialFormValues = {
  id: string;
  name: string;
  category: string;
  priceCents: number;
  stock: number;
  skeinGrams: number | null;
  location: string | null;
  link: string | null;
  brand: string | null;
  fiberType: string | null;
  weight: string | null;
  colorHex: string | null;
  photoPath: string | null;
  tags: { name: string }[];
};

export function MaterialForm({
  material,
  suggestions = [],
  locations = [],
  defaultLocation,
  brands = [],
}: {
  material?: MaterialFormValues;
  suggestions?: string[];
  /** Ubicaciones gestionadas en Ajustes (Setting `locations`). */
  locations?: string[];
  defaultLocation?: string | null;
  /** Marcas ya usadas en otros materiales, para el datalist. */
  brands?: string[];
}) {
  const t = useTranslations("Materials");
  const tForms = useTranslations("Forms");
  const tCategory = useTranslations("MaterialCategory");
  const [state, formAction] = useActionState(
    material ? updateMaterial : createMaterial,
    null,
  );

  // Selects con conjunto cerrado + valor histórico: si el material guardado
  // tiene un valor que ya no está en la lista, se ofrece como opción extra
  // para que no se pierda al editar.
  const location = material ? material.location : defaultLocation;
  const locationOptions: string[] = [...locations];
  if (location && !locationOptions.includes(location)) {
    locationOptions.unshift(location);
  }
  const fiberOptions: string[] = [...YARN_FIBERS];
  if (material?.fiberType && !fiberOptions.includes(material.fiberType)) {
    fiberOptions.unshift(material.fiberType);
  }
  const weightOptions: string[] = [...YARN_WEIGHTS];
  if (material?.weight && !weightOptions.includes(material.weight)) {
    weightOptions.unshift(material.weight);
  }

  /** Select opcional buscable, con aceptación de valores nuevos
      ("Añadir «X»"). La ubicación los persiste en el Ajuste `locations`; los
      demás (fiber/weight) admiten el valor libre sin más. */
  function renderOptionalSelect(
    id: string,
    name: string,
    options: readonly string[],
    selected: string | null | undefined,
    onCustom?: (value: string) => void,
  ) {
    return (
      <ComboboxField
        id={id}
        name={name}
        options={options.map((option) => ({ value: option, label: option }))}
        defaultValue={selected ?? ""}
        allowClear
        allowCustom
        onCustomValue={onCustom}
        placeholder={tForms("none")}
        className="w-full"
      />
    );
  }

  return (
    <form action={formAction} className="max-w-xl space-y-5">
      {material && <input type="hidden" name="id" value={material.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">{t("fieldName")}</Label>
          <Input
            id="name"
            name="name"
            required
            maxLength={200}
            defaultValue={material?.name}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="category">{t("fieldCategory")}</Label>
          <Select name="category" defaultValue={material?.category ?? "LANA"}>
            <SelectTrigger id="category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MATERIAL_CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>
                  {tCategory(category)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="priceEur">{t("fieldPrice")}</Label>
          <Input
            id="priceEur"
            name="priceEur"
            type="number"
            min={0}
            step="0.01"
            placeholder="0.00"
            defaultValue={material ? centsToEur(material.priceCents) : undefined}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="stock">{t("fieldStock")}</Label>
          <Input
            id="stock"
            name="stock"
            type="number"
            min={0}
            step="any"
            defaultValue={material?.stock ?? 0}
          />
        </div>
        <div className="col-span-2 space-y-2 sm:col-span-1">
          <Label htmlFor="location">
            {t("fieldLocation")}{" "}
            <span className="text-muted-foreground">({tForms("optional")})</span>
          </Label>
          {renderOptionalSelect("location", "location", locationOptions, location, (value) => {
            void addMaterialLocation(value).then((result) => {
              if (result?.error) console.error("[locations]", result.error);
            });
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="link">
          {t("fieldLink")}{" "}
          <span className="text-muted-foreground">({tForms("optional")})</span>
        </Label>
        <Input
          id="link"
          name="link"
          type="url"
          placeholder="https://…"
          defaultValue={material?.link ?? undefined}
        />
      </div>

      <fieldset className="space-y-4 rounded-xl border p-4">
        <legend className="px-1 text-sm font-medium text-muted-foreground">
          {t("yarnSection")}
        </legend>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="skeinGrams">{t("fieldSkeinGrams")}</Label>
            <Input id="skeinGrams" name="skeinGrams" type="number" step={1} min={1}
              max={100000} defaultValue={material?.skeinGrams ?? ""} placeholder="100" />
            <p className="text-xs text-muted-foreground">{t("skeinHint")}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="brand">{t("fieldBrand")}</Label>
            <ComboboxField
              id="brand"
              name="brand"
              options={brands.map((brand) => ({ value: brand, label: brand }))}
              defaultValue={material?.brand ?? ""}
              allowClear
              allowCustom
              placeholder={tForms("none")}
              className="w-full"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fiberType">{t("fieldFiberType")}</Label>
            {renderOptionalSelect("fiberType", "fiberType", fiberOptions, material?.fiberType)}
          </div>
          <div className="space-y-2">
            <Label htmlFor="weight">{t("fieldWeight")}</Label>
            {renderOptionalSelect("weight", "weight", weightOptions, material?.weight)}
          </div>
        </div>
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="tags">
          {tForms("tagsLabel")}{" "}
          <span className="text-muted-foreground">({tForms("optional")})</span>
        </Label>
        <TagInput
          id="tags"
          suggestions={suggestions}
          defaultValue={material?.tags.map((tag) => tag.name)}
        />
        <p className="text-xs text-muted-foreground">{tForms("tagsHint")}</p>
      </div>

      <MaterialColorField
        defaultPhotoPath={material?.photoPath}
        defaultColorHex={material?.colorHex}
        defaultHasColor={material ? material.colorHex !== null : true}
      />

      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error === "invalidSkeinGrams" ? t("invalidSkeinGrams") : state.error}
        </p>
      )}

      <FormFooter>
        <SubmitButton />
        <Button variant="outline" asChild>
          <Link href="/dashboard/materiales">{tForms("cancel")}</Link>
        </Button>
      </FormFooter>
    </form>
  );
}
