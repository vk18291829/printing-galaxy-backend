import { IconAlertTriangle, IconCircleCheck, IconGavel, IconShieldCheck } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { WEBSITE_URL } from '@/components/common/link-picker';
import { Spinner } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useAuthStore } from '@/features/auth/auth-store';
import { useLegalReview } from '@/features/orders/api';
import { api, getErrorMessage } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type { AdminOrder } from '@/types/admin';
import type { LegalCheck, LegalCheckKind, LocalizedString, ProductLegalCheck } from '@/types/api';
import { formatLegalDate, LangSwitch, pick, useLegalText } from './lang';

/** The website's policy pages, linked from the admin panel so staff can read what customers read. */
export const POLICY_PATHS = ['/terms', '/privacy', '/refund-policy', '/shipping-policy', '/content-policy', '/institution-terms'] as const;

export const policyUrl = (path: string) => `${WEBSITE_URL.replace(/\/$/, '')}${path}`;

/** How often staff accept the printing rules again (set by the owner in Settings). */
export type RulesReconfirm = 'daily' | 'weekly' | 'change';

export interface LegalOverview {
  version: string;
  checks: Record<LegalCheckKind, LegalCheck>;
  staffRules: LocalizedString[];
  rules: { acceptedAt?: string; version?: string; current: boolean; every: RulesReconfirm; validUntil: string | null };
  products: { _id: string; name: LocalizedString; slug: string; legalCheck: ProductLegalCheck; isActive: boolean }[];
  awaitingCheck: { _id: string; orderNumber: string; customer?: string; createdAt: string; checks: LegalCheckKind[] }[];
  /** Codes of shop details the website is missing, e.g. 'address'. */
  shopGaps: string[];
  retention: { idDocumentDays: number; orderFileDays: number };
  /** Owner only. */
  staff: { _id: string; name: string; role: string; rulesAcceptedAt?: string; current: boolean }[] | null;
}

export function useLegalOverview() {
  return useQuery({
    queryKey: ['legal-overview'],
    queryFn: async () => (await api.get<LegalOverview>('/admin/legal')).data,
    staleTime: 60_000,
    // A panel left open overnight asks again when the day or week is up.
    refetchInterval: 10 * 60_000,
  });
}

export function useAcceptRules() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.post<{ rulesAcceptedAt: string; rulesVersion: string }>('/admin/legal/accept-rules')).data,
    onSuccess: (data) => {
      useAuthStore.setState((s) => (s.user ? { user: { ...s.user, ...data } } : s));
      void queryClient.invalidateQueries({ queryKey: ['legal-overview'] });
    },
  });
}

export const isLegalCheck = (kind: string | undefined | null): kind is LegalCheckKind => Boolean(kind && kind !== 'none');

export const RISK_BADGE = { high: 'destructive', medium: 'warning' } as const;

/**
 * Staff and the owner accept the printing rules before working in the panel: once a day, once a
 * week or only when the rules change, as the owner chooses in Settings. Riders do not print, so
 * they are not asked.
 */
export function RulesGate() {
  const user = useAuthStore((s) => s.user);
  const staffMember = user?.role === 'staff' || user?.role === 'admin';
  const { data } = useLegalOverview();
  const accept = useAcceptRules();
  const tx = useLegalText();
  const [read, setRead] = useState(false);
  if (!staffMember || !data || data.rules.current) return null;
  const changed = data.rules.acceptedAt && data.rules.version !== data.version;

  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92dvh] overflow-y-auto sm:max-w-xl"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2">
              <IconGavel className="size-5 text-primary" /> {tx.rulesTitle}
            </DialogTitle>
            <LangSwitch />
          </div>
          <DialogDescription>
            {tx.rulesIntro} {changed ? tx.rulesAgain.change : data.rules.every !== 'change' && tx.rulesAgain[data.rules.every]}
          </DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          {data.staffRules.map((rule) => (
            <li key={rule.en}>{pick(rule, tx.lang)}</li>
          ))}
        </ol>
        <p className="text-sm text-muted-foreground">
          {tx.rulesFull}{' '}
          <a href={policyUrl('/content-policy')} target="_blank" rel="noreferrer" className="font-medium text-foreground underline">
            {tx.contentPolicy}
          </a>{' '}
          {tx.rulesFullEnd}
        </p>
        <label htmlFor="rules-read" className={cn('flex items-start gap-2.5 rounded-xl border p-3 text-sm', read && 'border-success/40 bg-success/5')}>
          <Checkbox id="rules-read" checked={read} onCheckedChange={(v) => setRead(v === true)} className="mt-0.5" />
          {tx.rulesTick}
        </label>
        <DialogFooter>
          <Button
            disabled={!read || accept.isPending}
            onClick={() =>
              accept.mutate(undefined, {
                onSuccess: () => {
                  setRead(false);
                  toast.success(tx.rulesThanks);
                },
                onError: (e) => toast.error(getErrorMessage(e)),
              })
            }
          >
            {accept.isPending && <Spinner className="size-4 text-current" />} {tx.rulesAccept}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Walk-in and school orders: staff read each declaration to the customer (or school) and tick what
 * they confirmed. The server stores the wording, the time and who recorded it.
 */
export function CounterConsent({
  kinds,
  value,
  onChange,
  terms,
  onTerms,
  who = 'customer',
}: {
  kinds: LegalCheckKind[];
  value: LegalCheckKind[];
  onChange: (next: LegalCheckKind[]) => void;
  terms: boolean;
  onTerms: (next: boolean) => void;
  who?: 'customer' | 'school';
}) {
  const { data } = useLegalOverview();
  const tx = useLegalText();
  const school = who === 'school';
  const link = (path: string, label: string) => (
    <a href={policyUrl(path)} target="_blank" rel="noreferrer" className="underline">
      {label}
    </a>
  );
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 flex w-full flex-wrap items-center justify-between gap-2 text-sm font-semibold">
        <span className="flex items-center gap-1.5">
          <IconShieldCheck className="size-4 text-primary" /> {school ? tx.schoolConfirmed : tx.customerConfirmed}
        </span>
        <LangSwitch className="text-xs" />
      </legend>
      {kinds.map((kind) => {
        const check = data?.checks[kind];
        const on = value.includes(kind);
        return (
          <label key={kind} htmlFor={`consent-${kind}`} className={cn('flex items-start gap-2.5 rounded-xl border p-3 text-sm', on ? 'border-success/40 bg-success/5' : 'border-warning/50 bg-warning/5')}>
            <Checkbox id={`consent-${kind}`} checked={on} onCheckedChange={(v) => onChange(v === true ? [...value, kind] : value.filter((k) => k !== kind))} className="mt-0.5" />
            <span className="min-w-0">
              <span className="font-medium">{check ? pick(check.label, tx.lang) : kind}: </span>
              {pick(check?.declaration, tx.lang)}
            </span>
          </label>
        );
      })}
      <label htmlFor="consent-terms" className={cn('flex items-start gap-2.5 rounded-xl border p-3 text-sm', terms ? 'border-success/40 bg-success/5' : 'bg-secondary/40')}>
        <Checkbox id="consent-terms" checked={terms} onCheckedChange={(v) => onTerms(v === true)} className="mt-0.5" />
        <span>
          {tx.agreesTo(school ? tx.theSchool : tx.theCustomer)} {link('/terms', tx.terms)}, {link('/content-policy', tx.contentPolicy)}
          {school ? ', ' : ` ${tx.and} `}
          {link('/refund-policy', tx.refundPolicy)}
          {school && (
            <>
              {' '}
              {tx.and} {link('/institution-terms', tx.schoolTerms)}
            </>
          )}
          {tx.lang === 'hi' ? '।' : '.'}
        </span>
      </label>
    </fieldset>
  );
}

/** Order page: what the customer agreed to, and the content check staff do before printing. */
export function OrderLegalCard({ order }: { order: AdminOrder }) {
  const { data } = useLegalOverview();
  const review = useLegalReview(order._id);
  const tx = useLegalText();
  const [note, setNote] = useState('');
  const kinds = [...new Set(order.items.map((i) => i.legalCheck).filter(isLegalCheck))];
  const needsReview = kinds.some((k) => data?.checks[k]?.staffReview);
  if (!kinds.length && !order.consent) return null;
  const closed = ['delivered', 'picked_up', 'cancelled'].includes(order.status);
  const pending = needsReview && !order.legalReview && !closed;

  return (
    <Card id="legal" className={cn('scroll-mt-20', pending && 'border-warning/60 bg-warning/5')}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <IconShieldCheck className="size-5 text-primary" /> {tx.legalCheck}
          </span>
          {needsReview &&
            (order.legalReview ? (
              <Badge variant="success">
                <IconCircleCheck /> {tx.checked}
              </Badge>
            ) : (
              <Badge variant="warning">
                <IconAlertTriangle /> {tx.checkBefore}
              </Badge>
            ))}
        </CardTitle>
        <CardDescription className="space-y-2">
          <span className="block">{pending ? tx.pendingDesc : tx.doneDesc}</span>
          <LangSwitch className="text-xs" />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {kinds.map((kind) => {
          const check = data?.checks[kind];
          if (!check) return null;
          return (
            <div key={kind} className="space-y-1.5 rounded-xl border p-3">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {pick(check.label, tx.lang)}
                <Badge variant={RISK_BADGE[check.risk]}>{tx.risk[check.risk]}</Badge>
              </p>
              <ul className="list-disc space-y-1 pl-5">
                {check.staffChecks.map((s) => (
                  <li key={s.en}>{pick(s, tx.lang)}</li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                {tx.law}: {check.law}
              </p>
            </div>
          );
        })}

        {order.consent ? (
          <div className="space-y-1.5">
            <p className="font-medium">{tx.agreement}</p>
            <p className="text-muted-foreground">
              {tx.agreedOn(tx.channel[order.consent.channel], formatLegalDate(order.consent.acceptedAt, tx.lang, true), order.consent.version)}
            </p>
            {order.consent.declarations.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {order.consent.declarations.map((d) => (
                  // The stored wording is what was agreed; show it as recorded, with the Hindi alongside.
                  <li key={d.kind}>
                    “{d.text}”
                    {tx.lang === 'hi' && data?.checks[d.kind]?.declaration.hi && (
                      <span className="block text-muted-foreground">{data.checks[d.kind].declaration.hi}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground">{tx.noAgreement}</p>
        )}

        {order.legalReview ? (
          <div className="rounded-xl border border-success/40 bg-success/5 p-3">
            <p className="font-medium">{tx.checkedBy(order.legalReview.byName ?? 'staff', formatLegalDate(order.legalReview.at, tx.lang, true))}</p>
            {order.legalReview.note && <p className="text-muted-foreground">{order.legalReview.note}</p>}
          </div>
        ) : (
          pending && (
            <div className="space-y-2">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} placeholder={tx.notePlaceholder} />
              <Button
                className="w-full"
                disabled={note.trim().length < 5 || review.isPending}
                onClick={() =>
                  review.mutate(
                    { note: note.trim() },
                    {
                      onSuccess: () => {
                        setNote('');
                        toast.success(tx.reviewDone);
                      },
                      onError: (e) => toast.error(getErrorMessage(e)),
                    },
                  )
                }
              >
                {review.isPending && <Spinner className="size-4 text-current" />} {tx.safeToPrint}
              </Button>
              <p className="text-xs text-muted-foreground">
                {tx.notSafe}{' '}
                <Link to="/legal" className="underline">
                  {tx.legalSafety}
                </Link>
                .
              </p>
            </div>
          )
        )}
      </CardContent>
    </Card>
  );
}

/** Dashboard: orders blocked on a content check, and shop details the law requires. */
export function LegalAlerts() {
  const { data } = useLegalOverview();
  const isOwner = useAuthStore((s) => s.user?.role === 'admin');
  const tx = useLegalText();
  if (!data) return null;
  const gaps = isOwner ? data.shopGaps : [];
  if (!data.awaitingCheck.length && !gaps.length) return null;
  return (
    <Link to="/legal" className="flex items-start gap-3 rounded-2xl border border-warning/50 bg-warning/8 p-4 text-sm hover:bg-warning/12">
      <IconAlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
      <span className="space-y-0.5">
        {data.awaitingCheck.length > 0 && <span className="block font-semibold">{tx.waiting(data.awaitingCheck.length)}</span>}
        {gaps.length > 0 && (
          <span className="block">
            {tx.gapsLine}: {gaps.map((g) => tx.gaps[g] ?? g).join(', ')}
          </span>
        )}
        <span className="block text-muted-foreground">{tx.openLegal}</span>
      </span>
    </Link>
  );
}
