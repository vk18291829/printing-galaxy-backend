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

/** The website's policy pages, linked from the admin panel so staff can read what customers read. */
export const POLICY_PAGES = [
  { label: 'Terms of service', path: '/terms' },
  { label: 'Privacy policy', path: '/privacy' },
  { label: 'Refund and cancellation', path: '/refund-policy' },
  { label: 'Shipping and delivery', path: '/shipping-policy' },
  { label: 'Content policy (what we refuse to print)', path: '/content-policy' },
  { label: 'School data terms', path: '/institution-terms' },
] as const;

export const policyUrl = (path: string) => `${WEBSITE_URL.replace(/\/$/, '')}${path}`;

export interface LegalOverview {
  version: string;
  checks: Record<LegalCheckKind, LegalCheck>;
  staffRules: string[];
  rules: { acceptedAt?: string; version?: string; current: boolean };
  products: { _id: string; name: LocalizedString; slug: string; legalCheck: ProductLegalCheck; isActive: boolean }[];
  awaitingCheck: { _id: string; orderNumber: string; customer?: string; createdAt: string; checks: LegalCheckKind[] }[];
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
 * Staff and the owner accept the printing rules before working in the panel, and again whenever
 * the rules change. Riders do not print, so they are not asked.
 */
export function RulesGate() {
  const user = useAuthStore((s) => s.user);
  const staffMember = user?.role === 'staff' || user?.role === 'admin';
  const { data } = useLegalOverview();
  const accept = useAcceptRules();
  const [read, setRead] = useState(false);
  if (!staffMember || !data || data.rules.current) return null;

  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-xl"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IconGavel className="size-5 text-primary" /> Printing rules
          </DialogTitle>
          <DialogDescription>
            A printer can be held responsible for what it prints. Please read and accept these rules before you start.
            {data.rules.acceptedAt && ' The rules changed since you last accepted them.'}
          </DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          {data.staffRules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
        <p className="text-sm text-muted-foreground">
          The full list is in the{' '}
          <a href={policyUrl('/content-policy')} target="_blank" rel="noreferrer" className="font-medium text-foreground underline">
            Content policy
          </a>{' '}
          and on the Legal & safety page.
        </p>
        <label htmlFor="rules-read" className={cn('flex items-start gap-2.5 rounded-xl border p-3 text-sm', read && 'border-success/40 bg-success/5')}>
          <Checkbox id="rules-read" checked={read} onCheckedChange={(v) => setRead(v === true)} className="mt-0.5" />
          I have read these rules and will follow them. When in doubt, I will not print and will ask the owner.
        </label>
        <DialogFooter>
          <Button
            disabled={!read || accept.isPending}
            onClick={() => accept.mutate(undefined, { onSuccess: () => toast.success('Thank you. Rules accepted.'), onError: (e) => toast.error(getErrorMessage(e)) })}
          >
            {accept.isPending && <Spinner className="size-4 text-current" />} Accept and continue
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
  const party = who === 'school' ? 'The school' : 'The customer';
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
        <IconShieldCheck className="size-4 text-primary" /> {party} confirmed
      </legend>
      {kinds.map((kind) => {
        const check = data?.checks[kind];
        const on = value.includes(kind);
        return (
          <label key={kind} htmlFor={`consent-${kind}`} className={cn('flex items-start gap-2.5 rounded-xl border p-3 text-sm', on ? 'border-success/40 bg-success/5' : 'border-warning/50 bg-warning/5')}>
            <Checkbox id={`consent-${kind}`} checked={on} onCheckedChange={(v) => onChange(v === true ? [...value, kind] : value.filter((k) => k !== kind))} className="mt-0.5" />
            <span className="min-w-0">
              <span className="font-medium">{check?.label.en ?? kind}: </span>
              {check?.declaration.en}
            </span>
          </label>
        );
      })}
      <label htmlFor="consent-terms" className={cn('flex items-start gap-2.5 rounded-xl border p-3 text-sm', terms ? 'border-success/40 bg-success/5' : 'bg-secondary/40')}>
        <Checkbox id="consent-terms" checked={terms} onCheckedChange={(v) => onTerms(v === true)} className="mt-0.5" />
        <span>
          {party} agrees to the{' '}
          <a href={policyUrl('/terms')} target="_blank" rel="noreferrer" className="underline">Terms</a>,{' '}
          <a href={policyUrl('/content-policy')} target="_blank" rel="noreferrer" className="underline">Content policy</a> and{' '}
          <a href={policyUrl('/refund-policy')} target="_blank" rel="noreferrer" className="underline">Refund policy</a>
          {who === 'school' && (
            <>
              , and the{' '}
              <a href={policyUrl('/institution-terms')} target="_blank" rel="noreferrer" className="underline">School data terms</a>
            </>
          )}
          .
        </span>
      </label>
    </fieldset>
  );
}

const CHANNEL = { online: 'online, by the customer', counter: 'at the counter, recorded by staff', staff: 'by phone or email, recorded by staff' } as const;

/** Order page: what the customer agreed to, and the content check staff do before printing. */
export function OrderLegalCard({ order }: { order: AdminOrder }) {
  const { data } = useLegalOverview();
  const review = useLegalReview(order._id);
  const [note, setNote] = useState('');
  const kinds = [...new Set(order.items.map((i) => i.legalCheck).filter(isLegalCheck))];
  const needsReview = kinds.some((k) => data?.checks[k]?.staffReview);
  if (!kinds.length && !order.consent) return null;
  const closed = ['delivered', 'picked_up', 'cancelled'].includes(order.status);
  const pending = needsReview && !order.legalReview && !closed;

  return (
    <Card id="legal" className={cn('scroll-mt-20', pending && 'border-warning/60 bg-warning/5')}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <IconShieldCheck className="size-5 text-primary" /> Legal check
          </span>
          {needsReview &&
            (order.legalReview ? (
              <Badge variant="success">
                <IconCircleCheck /> Checked
              </Badge>
            ) : (
              <Badge variant="warning">
                <IconAlertTriangle /> Check before printing
              </Badge>
            ))}
        </CardTitle>
        <CardDescription>
          {pending
            ? 'This order has items that can create legal trouble. Check the content below before printing: the order cannot go to printing until you do.'
            : 'What the customer agreed to, and the content check for risky items.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {kinds.map((kind) => {
          const check = data?.checks[kind];
          if (!check) return null;
          return (
            <div key={kind} className="space-y-1.5 rounded-xl border p-3">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {check.label.en}
                <Badge variant={RISK_BADGE[check.risk]}>{check.risk} risk</Badge>
              </p>
              <ul className="list-disc space-y-1 pl-5">
                {check.staffChecks.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">Law: {check.law}</p>
            </div>
          );
        })}

        {order.consent ? (
          <div className="space-y-1.5">
            <p className="font-medium">Customer's agreement</p>
            <p className="text-muted-foreground">
              Agreed {CHANNEL[order.consent.channel]} on {new Date(order.consent.acceptedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} · policy version {order.consent.version}
            </p>
            {order.consent.declarations.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {order.consent.declarations.map((d) => (
                  <li key={d.kind}>“{d.text}”</li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground">No agreement on record (order placed before consent was recorded).</p>
        )}

        {order.legalReview ? (
          <div className="rounded-xl border border-success/40 bg-success/5 p-3">
            <p className="font-medium">
              Checked by {order.legalReview.byName ?? 'staff'} on {new Date(order.legalReview.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
            {order.legalReview.note && <p className="text-muted-foreground">{order.legalReview.note}</p>}
          </div>
        ) : (
          pending && (
            <div className="space-y-2">
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="What did you check? e.g. “Saw the school's letterhead”, “GST certificate copied”, “Read the flyer: no election or illegal claims”"
              />
              <Button
                className="w-full"
                disabled={note.trim().length < 5 || review.isPending}
                onClick={() =>
                  review.mutate(
                    { note: note.trim() },
                    { onSuccess: () => { setNote(''); toast.success('Content check recorded. The order can go to printing.'); }, onError: (e) => toast.error(getErrorMessage(e)) },
                  )
                }
              >
                {review.isPending && <Spinner className="size-4 text-current" />} I checked it: safe to print
              </Button>
              <p className="text-xs text-muted-foreground">
                Not safe? Cancel the order with a reason and refund it. See <Link to="/legal" className="underline">Legal & safety</Link>.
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
  if (!data) return null;
  const gaps = isOwner ? data.shopGaps : [];
  if (!data.awaitingCheck.length && !gaps.length) return null;
  return (
    <Link to="/legal" className="flex items-start gap-3 rounded-2xl border border-warning/50 bg-warning/8 p-4 text-sm hover:bg-warning/12">
      <IconAlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
      <span className="space-y-0.5">
        {data.awaitingCheck.length > 0 && (
          <span className="block font-semibold">
            {data.awaitingCheck.length} order{data.awaitingCheck.length > 1 ? 's' : ''} waiting for a content check before printing
          </span>
        )}
        {gaps.length > 0 && <span className="block">Shop details missing on the website: {gaps.join(', ')}</span>}
        <span className="block text-muted-foreground">Open Legal & safety</span>
      </span>
    </Link>
  );
}
