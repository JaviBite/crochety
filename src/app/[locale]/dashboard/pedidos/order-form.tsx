"use client";

import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { ComboboxField } from "@/components/form/combobox-field";
import { ImageUploadField } from "@/components/form/image-upload-field";
import { FormFooter } from "@/components/form/form-footer";
import { SubmitButton } from "@/components/form/submit-button";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { toDateInputValue } from "@/lib/dates";
import { NONE_VALUE } from "@/lib/forms";
import { centsToEur } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ORDER_STATUSES } from "@/lib/validations";
import { createOrder, updateOrder } from "./actions";
import {
  OrderMaterialsField,
  type MaterialOption,
  type OrderMaterialLine,
} from "./order-materials-field";

type Option = { id: string; name: string };
type PatternOption = { id: string; title: string };
type Assignment = { patternId: string | null; assignedToId: string | null };

export type OrderFormValues = {
  id: string;
  name: string;
  description: string | null;
  quantity: number;
  priceCents: number;
  status: string;
  customer: string | null;
  assignedToId: string | null;
  collectedById: string | null;
  patternId: string | null;
  extraAssignments: Assignment[];
  dueDate: Date | null;
  isPublic: boolean;
  coverPhotoPath: string | null;
  materials: OrderMaterialLine[];
  stockApplied: boolean;
};

export function OrderForm({
  users,
  patterns,
  materials,
  order,
  customers = [],
  threshold,
}: {
  users: Option[];
  patterns: PatternOption[];
  materials: MaterialOption[];
  order?: OrderFormValues;
  /** Clientes ya asignados en otros pedidos, para el datalist. */
  customers?: string[];
  threshold: number;
}) {
  const t = useTranslations("Orders");
  const tForms = useTranslations("Forms");
  const tStatus = useTranslations("OrderStatus");
  const [state, formAction] = useActionState(
    order ? updateOrder : createOrder,
    null,
  );
  // Controlado para que la calculadora pueda aplicar el precio sugerido.
  const [priceEur, setPriceEur] = useState(
    order ? String(centsToEur(order.priceCents)) : "",
  );
  const [name, setName] = useState(order?.name ?? "");
  const [quantity, setQuantity] = useState(String(order?.quantity ?? 1));
  const [lines, setLines] = useState<Assignment[]>([
    { patternId: order?.patternId ?? null, assignedToId: order?.assignedToId ?? null },
    ...(order?.extraAssignments ?? []),
  ]);
  // Foto del pedido: pathname subido a /api/uploads ("" = sin foto).
  const [photoPath, setPhotoPath] = useState<string | null>(
    order?.coverPhotoPath ?? null,
  );

  return (
    <form action={formAction} className="max-w-xl space-y-5">
      {order && <input type="hidden" name="id" value={order.id} />}

      <div className="space-y-2">
        <Label htmlFor="name">{t("fieldName")}</Label>
        <Input
          id="name"
          name="name"
          required
          maxLength={200}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">
          {t("fieldDescription")}{" "}
          <span className="text-muted-foreground">({tForms("optional")})</span>
        </Label>
        <Textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={order?.description ?? undefined}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="quantity">{t("fieldQuantity")}</Label>
          <Input
            id="quantity"
            name="quantity"
            type="number"
            min={1}
            step={1}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="priceEur">{t("fieldPrice")}</Label>
          <Input
            id="priceEur"
            name="priceEur"
            type="number"
            min={0}
            step="0.01"
            placeholder="0.00"
            value={priceEur}
            onChange={(event) => setPriceEur(event.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t("fieldStatus")}</Label>
        {/* Pills segmentadas: radios nativos escondidos estilizan la píldora
            con :has(:checked) y el valor viaja con el form sin JS extra. */}
        <div
          role="radiogroup"
          aria-label={t("fieldStatus")}
          className="flex flex-wrap gap-1 rounded-full border bg-muted/50 p-1"
        >
          {ORDER_STATUSES.map((status) => (
            <label
              key={status}
              className={cn(
                "cursor-pointer rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                "text-muted-foreground hover:text-foreground",
                "has-checked:bg-primary has-checked:text-primary-foreground has-checked:shadow-sm",
              )}
            >
              <input
                type="radio"
                name="status"
                value={status}
                defaultChecked={status === (order?.status ?? "SIN_EMPEZAR")}
                className="sr-only"
              />
              {tStatus(status)}
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="customer">
            {t("fieldCustomer")}{" "}
            <span className="text-muted-foreground">({tForms("optional")})</span>
          </Label>
          <ComboboxField
            id="customer"
            name="customer"
            options={customers.map((customer) => ({
              value: customer,
              label: customer,
            }))}
            defaultValue={order?.customer ?? ""}
            allowClear
            allowCustom
            placeholder={tForms("none")}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="dueDate">
            {t("fieldDueDate")}{" "}
            <span className="text-muted-foreground">({tForms("optional")})</span>
          </Label>
          <Input
            id="dueDate"
            name="dueDate"
            type="date"
            defaultValue={order?.dueDate ? toDateInputValue(order.dueDate) : undefined}
          />
        </div>
      </div>

      <OrderAssignmentsField lines={lines} setLines={setLines} users={users} patterns={patterns} />

      <div className="space-y-2">
        <Label htmlFor="collectedById">{t("fieldCollectedBy")}</Label>
        {/* Sin selección (centinela) el dinero lo cobra el asignado: el
            parser guarda null y el servidor aplica el fallback. */}
        <Select
          name="collectedById"
          defaultValue={order?.collectedById ?? NONE_VALUE}
        >
          <SelectTrigger id="collectedById" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE_VALUE}>
              {t("collectedByDefault")}
            </SelectItem>
            {users.map((user) => (
              <SelectItem key={user.id} value={user.id}>
                {user.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {t("fieldCollectedByHint")}
        </p>
      </div>

      <OrderMaterialsField
        materials={materials}
        initialLines={order?.materials}
        initialApplied={order?.stockApplied ?? false}
        threshold={threshold}
        patternIds={lines.flatMap((line) => line.patternId ? [line.patternId] : [])}
        estimateInput={{
          name,
          quantity: Number(quantity),
          patterns: lines.flatMap(({ patternId }) => {
            const pattern = patterns.find((item) => item.id === patternId);
            return pattern ? [pattern.title] : [];
          }),
        }}
        onApplySuggested={(eur) => setPriceEur(eur.toFixed(2))}
      />

      <div className="space-y-2">
        <Label htmlFor="photo">
          {t("fieldPhoto")}{" "}
          <span className="text-muted-foreground">({tForms("optional")})</span>
        </Label>
        {/* Sube al elegir y manda el pathname (trampa #10). */}
        <ImageUploadField
          id="photo"
          kind="orders"
          value={photoPath}
          initialValue={order?.coverPhotoPath ?? null}
          onChange={setPhotoPath}
        />
        <input type="hidden" name="photoPath" value={photoPath ?? ""} />
      </div>

      <div className="flex items-start gap-3 rounded-xl border p-4">
        <Checkbox
          id="isPublic"
          name="isPublic"
          className="mt-0.5"
          defaultChecked={order?.isPublic}
        />
        <div className="space-y-1">
          <Label htmlFor="isPublic">{t("fieldIsPublic")}</Label>
          <p className="text-sm text-muted-foreground">{t("fieldIsPublicHint")}</p>
        </div>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error === "invalidAssignments" || state.error === "invalidMaterials"
            ? t(state.error) : state.error}
        </p>
      )}

      <FormFooter>
        <SubmitButton />
        <Button variant="outline" asChild>
          <Link href="/dashboard/pedidos">{tForms("cancel")}</Link>
        </Button>
      </FormFooter>
    </form>
  );
}

function OrderAssignmentsField({
  users, patterns, lines, setLines,
}: {
  users: Option[];
  patterns: PatternOption[];
  lines: Assignment[];
  setLines: React.Dispatch<React.SetStateAction<Assignment[]>>;
}) {
  const t = useTranslations("Orders");
  const tForms = useTranslations("Forms");
  const patternOptions = patterns.map(({ id, title }) => ({ value: id, label: title }));
  const people = users.map(({ id, name }) => ({ value: id, label: name }));

  function update(index: number, patch: Partial<Assignment>) {
    setLines((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line));
  }

  return (
    <fieldset className="min-w-0 space-y-3 rounded-xl border p-4">
      <legend className="px-1 text-sm font-medium">{t("assignments")}</legend>
      {lines.map((line, index) => {
        const patternId = `patternId-${index}`;
        const personId = `assignedToId-${index}`;
        return (
          <div key={index} className="flex items-end gap-2">
            <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor={patternId}>{t("fieldPattern")}</Label>
                <ComboboxField
                  id={patternId}
                  name="patternId"
                  options={patternOptions}
                  value={line.patternId ?? ""}
                  onValueChange={(patternId) => update(index, { patternId })}
                  placeholder={tForms("none")}
                  allowClear
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor={personId}>{t("fieldAssignedTo")}</Label>
                <ComboboxField
                  id={personId}
                  name="assignedToId"
                  options={people}
                  value={line.assignedToId ?? ""}
                  onValueChange={(assignedToId) => update(index, { assignedToId })}
                  placeholder={tForms("none")}
                  allowClear
                />
              </div>
            </div>
            {lines.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("removeAssignment", { n: index + 1 })}
                onClick={() => setLines(lines.filter((_, i) => i !== index))}
              >
                <X />
              </Button>
            )}
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setLines([...lines, { patternId: null, assignedToId: null }])}
      >
        <Plus /> {t("addAssignment")}
      </Button>
    </fieldset>
  );
}
