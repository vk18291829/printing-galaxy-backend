import { IconShieldCheck } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Checkbox } from '@/components/ui/checkbox';
import { api } from '@/lib/api-client';
import { useLocalized } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { LegalCheckKind, LegalInfo } from '@/types/api';

/** The declarations the server asks for, in the wording it stores on the order. */
export function useLegal() {
  return useQuery({
    queryKey: ['legal'],
    queryFn: async () => (await api.get<LegalInfo>('/legal')).data,
    staleTime: 10 * 60_000,
  });
}

export const isLegalCheck = (kind: string | undefined | null): kind is LegalCheckKind => Boolean(kind && kind !== 'none');

/** Product page: what the customer will be asked to confirm, shown before they add it to the cart. */
export function LegalNotice({ kind }: { kind: LegalCheckKind }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const { data } = useLegal();
  const check = data?.checks[kind];
  if (!check) return null;
  return (
    <aside className="flex gap-3 rounded-2xl border border-brand-amber/50 bg-brand-amber/8 p-4 text-sm">
      <IconShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-navy" aria-hidden />
      <div className="min-w-0 space-y-1">
        <p className="font-semibold text-foreground">{t('legalCheck.noticeTitle', { label: l(check.label) })}</p>
        <p className="text-foreground/80">{l(check.declaration)}</p>
        <p className="text-muted-foreground">
          {t('legalCheck.noticeHint')}{' '}
          <Link to="/content-policy" className="font-medium text-foreground underline">
            {t('legal.content.title')}
          </Link>
        </p>
      </div>
    </aside>
  );
}

/** Checkout: one tick per declaration the cart's products need. */
export function DeclarationChecks({
  kinds,
  value,
  onChange,
  products,
}: {
  kinds: LegalCheckKind[];
  value: LegalCheckKind[];
  onChange: (next: LegalCheckKind[]) => void;
  /** Product names per declaration, so the customer sees what each one is for. */
  products?: Partial<Record<LegalCheckKind, string[]>>;
}) {
  const { t } = useTranslation();
  const l = useLocalized();
  const { data } = useLegal();
  if (!kinds.length || !data) return null;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-semibold">{t('legalCheck.declareTitle')}</legend>
      {kinds.map((kind) => {
        const check = data.checks[kind];
        const on = value.includes(kind);
        const id = `declare-${kind}`;
        return (
          <label
            key={kind}
            htmlFor={id}
            className={cn('flex items-start gap-2.5 rounded-xl border p-3.5 text-sm transition-colors', on ? 'border-success/40 bg-success/5' : 'bg-secondary/40')}
          >
            <Checkbox
              id={id}
              checked={on}
              onCheckedChange={(v) => onChange(v === true ? [...value, kind] : value.filter((k) => k !== kind))}
              className="mt-0.5"
            />
            <span className="min-w-0">
              <span className="block font-medium">
                {l(check.label)}
                {products?.[kind]?.length ? <span className="font-normal text-muted-foreground"> · {products[kind]!.join(', ')}</span> : null}
              </span>
              <span className="text-foreground/80">{l(check.declaration)}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** Customer order page: what was agreed to, and when. */
export function ConsentRecord({ consent }: { consent: { acceptedAt: string; version: string; declarations: { kind: LegalCheckKind; text: string }[] } }) {
  const { t, i18n } = useTranslation();
  const l = useLocalized();
  const { data } = useLegal();
  return (
    <div className="space-y-2 text-sm">
      <p className="text-muted-foreground">
        {t('legalCheck.agreedOn', {
          date: new Date(consent.acceptedAt).toLocaleString(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
          version: consent.version,
        })}
      </p>
      {consent.declarations.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 marker:text-brand-amber">
          {consent.declarations.map((d) => (
            <li key={d.kind}>{data?.checks[d.kind] ? l(data.checks[d.kind].declaration) : d.text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
