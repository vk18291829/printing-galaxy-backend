import { IconInfoCircle, IconPlus, IconStar, IconStarFilled, IconTrash } from '@tabler/icons-react';
import {
  Controller,
  useFieldArray,
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import { confirmAction } from '@/components/common/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { ProductFormValues } from './product-form-types';

interface EditorProps {
  control: Control<ProductFormValues>;
  register: UseFormRegister<ProductFormValues>;
  setValue: UseFormSetValue<ProductFormValues>;
  getValues: UseFormGetValues<ProductFormValues>;
}

/** "Paper size" → "paperSize": the internal name saved with each order. */
const toKey = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+(.)?/g, (_m, c: string | undefined) => (c ? c.toUpperCase() : ''))
    .replace(/^[^a-z]+/, '')
    .slice(0, 40);
const toValue = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

const UNIT_WORD: Record<string, string> = { page: 'page', piece: 'piece', card: 'card', copy: 'copy', set: 'set', photo: 'photo' };
const money = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** One line summing up what a choice does to the price, e.g. "+₹4 per page · +₹40 per copy · min 3 copies". */
function priceSummary(v: { unitDelta?: number; fixedFee?: number; minCopies?: number | null }, unit: string) {
  const parts: string[] = [];
  const delta = Number(v.unitDelta) || 0;
  const fee = Number(v.fixedFee) || 0;
  if (delta) parts.push(`${delta > 0 ? '+' : '−'}${money(Math.abs(delta))} per ${unit}`);
  if (fee) parts.push(`+${money(fee)} per copy`);
  if (v.minCopies) parts.push(`min ${v.minCopies} copies`);
  return parts.length ? parts.join(' · ') : 'No change to the price';
}

function Field({ label, hint, htmlFor, children, className }: { label: string; hint?: string; htmlFor?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor} className="text-xs font-semibold">
        {label}
      </Label>
      {children}
      {hint && <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}

function OptionChoices({ control, register, setValue, getValues, index }: EditorProps & { index: number }) {
  const values = useFieldArray({ control, name: `options.${index}.values` });
  const unit = UNIT_WORD[useWatch({ control, name: 'unit' }) ?? 'piece'] ?? 'unit';
  const live = useWatch({ control, name: `options.${index}.values` }) ?? [];

  /** Only one choice is picked first. */
  const makeDefault = (vi: number) => values.fields.forEach((_f, j) => setValue(`options.${index}.values.${j}.isDefault`, j === vi, { shouldDirty: true }));

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold">Choices the customer can pick</p>
      {values.fields.map((f, vi) => {
        const id = `opt-${index}-${vi}`;
        const isDefault = Boolean(live[vi]?.isDefault);
        return (
          <div key={f.id} className={cn('space-y-4 rounded-xl border bg-card p-4', isDefault && 'border-primary/40')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">Choice {vi + 1}</span>
                {isDefault && <Badge variant="soft">Picked first</Badge>}
                <span className="text-xs text-muted-foreground">{priceSummary(live[vi] ?? {}, unit)}</span>
              </div>
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" size="sm" onClick={() => makeDefault(vi)} disabled={isDefault}>
                  {isDefault ? <IconStarFilled className="text-primary" /> : <IconStar />} {isDefault ? 'Default' : 'Make default'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 text-destructive"
                  aria-label={`Remove choice ${vi + 1}`}
                  onClick={() =>
                    void confirmAction({
                      tone: 'danger',
                      title: 'Remove this choice?',
                      description: 'Customers can no longer pick it once you save the product.',
                      confirmLabel: 'Remove',
                    }).then((ok) => ok && values.remove(vi))
                  }
                >
                  <IconTrash className="size-4" />
                </Button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Choice name (English)" htmlFor={`${id}-en`}>
                <Input
                  id={`${id}-en`}
                  placeholder="e.g. Colour"
                  {...register(`options.${index}.values.${vi}.label.en`, {
                    onBlur: (e) => {
                      if (!getValues(`options.${index}.values.${vi}.value`)) setValue(`options.${index}.values.${vi}.value`, toValue(e.target.value));
                    },
                  })}
                />
              </Field>
              <Field label="Choice name (Hindi)" htmlFor={`${id}-hi`}>
                <Input id={`${id}-hi`} placeholder="जैसे रंगीन" {...register(`options.${index}.values.${vi}.label.hi`)} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Field label={`Extra per ${unit} (₹)`} htmlFor={`${id}-delta`} hint={`Added to every ${unit}. Use a minus for a cheaper choice, e.g. −0.50.`}>
                <Input id={`${id}-delta`} type="number" step="0.01" {...register(`options.${index}.values.${vi}.unitDelta`, { valueAsNumber: true })} />
              </Field>
              <Field label="Extra per copy (₹)" htmlFor={`${id}-fee`} hint="Added once for each copy, e.g. spiral binding ₹40.">
                <Input id={`${id}-fee`} type="number" step="0.01" min={0} {...register(`options.${index}.values.${vi}.fixedFee`, { valueAsNumber: true })} />
              </Field>
              <Field label="Minimum copies" htmlFor={`${id}-min`} hint="Leave empty for no minimum.">
                <Input
                  id={`${id}-min`}
                  type="number"
                  min={1}
                  placeholder="No minimum"
                  {...register(`options.${index}.values.${vi}.minCopies`, { setValueAs: (v) => (v === '' || v === null || Number.isNaN(Number(v)) ? null : Number(v)) })}
                />
              </Field>
              <Field label="Internal value" htmlFor={`${id}-value`} hint="Saved with orders. Filled in from the name.">
                <Input id={`${id}-value`} placeholder="e.g. colour" className="font-mono text-sm" {...register(`options.${index}.values.${vi}.value`)} />
              </Field>
            </div>
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => values.append({ value: '', label: { en: '', hi: '' }, unitDelta: 0, fixedFee: 0, minCopies: null, isDefault: values.fields.length === 0 })}
      >
        <IconPlus /> Add choice
      </Button>
    </div>
  );
}

export function OptionsEditor({ control, register, setValue, getValues }: EditorProps) {
  const options = useFieldArray({ control, name: 'options' });
  const unit = UNIT_WORD[useWatch({ control, name: 'unit' }) ?? 'piece'] ?? 'unit';

  return (
    <div className="space-y-5">
      <div className="flex gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
        <IconInfoCircle className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="font-semibold">How options change the price</p>
          <p className="text-muted-foreground">
            An option is a question the customer answers (e.g. “Print colour”); its choices are the answers (“Black &amp; white”, “Colour”). Each choice can add
            to the price <span className="font-medium text-foreground">per {unit}</span> (colour +₹4 a {unit}), add a{' '}
            <span className="font-medium text-foreground">fee per copy</span> (spiral binding +₹40 a copy), or need a{' '}
            <span className="font-medium text-foreground">minimum number of copies</span>. The default choice is picked first.
          </p>
          <p className="text-muted-foreground">
            Example: 50 pages × 2 copies at ₹1.50 a page, colour (+₹4) and both sides (−₹0.50) = ₹5 × 100 = ₹500, plus spiral ₹40 × 2 = ₹80. Open{' '}
            <span className="font-medium text-foreground">“DEMO · Notes printing”</span> in Products for a full example.
          </p>
        </div>
      </div>

      {options.fields.map((f, i) => (
        <section key={f.id} className="space-y-4 rounded-2xl border bg-muted/30 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold">Option {i + 1}</h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive"
              onClick={() =>
                void confirmAction({
                  tone: 'danger',
                  title: 'Remove this option?',
                  description: 'The option and all its choices are removed when you save the product.',
                  confirmLabel: 'Remove',
                }).then((ok) => ok && options.remove(i))
              }
            >
              <IconTrash /> Remove option
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Question shown to the customer (English)" htmlFor={`opt-${i}-en`}>
              <Input
                id={`opt-${i}-en`}
                placeholder="e.g. Print colour"
                {...register(`options.${i}.label.en`, {
                  onBlur: (e) => {
                    if (!getValues(`options.${i}.key`)) setValue(`options.${i}.key`, toKey(e.target.value));
                  },
                })}
              />
            </Field>
            <Field label="Question (Hindi)" htmlFor={`opt-${i}-hi`}>
              <Input id={`opt-${i}-hi`} placeholder="जैसे प्रिंट रंग" {...register(`options.${i}.label.hi`)} />
            </Field>
            <Field label="Internal key" htmlFor={`opt-${i}-key`} hint="Saved with orders; filled in from the question. Use letters only, e.g. printColour.">
              <Input id={`opt-${i}-key`} placeholder="e.g. printColour" className="font-mono text-sm" {...register(`options.${i}.key`)} />
            </Field>
            <Controller
              control={control}
              name={`options.${i}.required`}
              render={({ field }) => (
                <div className="flex items-start gap-3 rounded-xl border bg-card p-3">
                  <Switch id={`opt-${i}-req`} checked={field.value} onCheckedChange={field.onChange} className="mt-0.5" />
                  <label htmlFor={`opt-${i}-req`} className="text-sm">
                    <span className="block font-semibold">Customer must choose</span>
                    <span className="text-xs text-muted-foreground">Off for extras like binding or a gift box: the default choice is used.</span>
                  </label>
                </div>
              )}
            />
          </div>

          <OptionChoices control={control} register={register} setValue={setValue} getValues={getValues} index={i} />
        </section>
      ))}

      <Button
        type="button"
        variant="outline"
        onClick={() =>
          options.append({
            key: '',
            label: { en: '', hi: '' },
            required: true,
            values: [{ value: '', label: { en: '', hi: '' }, unitDelta: 0, fixedFee: 0, minCopies: null, isDefault: true }],
          })
        }
      >
        <IconPlus /> Add option
      </Button>
    </div>
  );
}
