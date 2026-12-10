import { IconAlertTriangle, IconCircleCheck, IconExternalLink, IconGavel, IconShieldCheck } from '@tabler/icons-react';
import { Link } from 'react-router';
import { ErrorState, PageHeader, PageLoader } from '@/components/common/states';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useIsAdmin } from '@/features/auth/auth-store';
import { POLICY_PAGES, policyUrl, RISK_BADGE, useLegalOverview } from '@/features/legal/legal';
import { LEGAL_CHECK_ORDER } from '@/features/legal/order';

const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—');

/** The owner's to-do list from the legal audit (docs/LEGAL.md). */
const OWNER_CHECKLIST = [
  'Fill in the registered business name, real address, GSTIN and grievance officer in Settings.',
  'Stop PVC Aadhaar, PAN and voter ID cards, online and at the counter.',
  'Print the Content policy and pin it at the counter.',
  'Keep a folder of proofs: GST certificates for bill books, letters for certificates, publisher declarations for election work.',
  'Get each school to sign the School data terms once.',
  'Have a lawyer review the policy pages once, then every year. Have a CA confirm GST and the Shops & Establishments registration.',
  'Report cyber incidents to CERT-In within 6 hours; tell affected people about a data breach.',
  'Answer every complaint within 48 hours.',
];

/** Everything about staying on the right side of the law, in one place for staff and the owner. */
export default function LegalPage() {
  const { data, isLoading, error, refetch } = useLegalOverview();
  const isAdmin = useIsAdmin();
  if (isLoading) return <PageLoader />;
  if (error || !data) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const byCheck = new Map<string, typeof data.products>();
  for (const p of data.products) byCheck.set(p.legalCheck, [...(byCheck.get(p.legalCheck) ?? []), p]);
  const unmarked = (byCheck.get('none') ?? []).filter((p) => p.isActive);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<IconShieldCheck />}
        title="Legal & safety"
        description="Policies, the products that can create legal trouble, and what to check before printing them. Every customer agrees to the policies before ordering, and every order keeps a record of it."
      />

      {isAdmin && data.shopGaps.length > 0 && (
        <Alert variant="warning">
          <IconAlertTriangle />
          <AlertTitle>Fill in your shop details: online shops must show them</AlertTitle>
          <AlertDescription>
            Missing: {data.shopGaps.join(', ')}.{' '}
            <Link to="/settings" className="font-medium underline">Open Settings</Link>
          </AlertDescription>
        </Alert>
      )}

      {data.awaitingCheck.length > 0 && (
        <Card className="border-warning/60 bg-warning/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IconAlertTriangle className="size-5 text-amber-600" /> Orders waiting for a content check ({data.awaitingCheck.length})
            </CardTitle>
            <CardDescription>These cannot go to printing until someone checks the content and records it on the order.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y rounded-xl border bg-card">
              {data.awaitingCheck.map((o) => (
                <li key={o._id}>
                  <Link to={`/orders/${o._id}#legal`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm hover:bg-accent">
                    <span className="font-semibold">{o.orderNumber}</span>
                    <span className="text-muted-foreground">{o.customer}</span>
                    <span className="flex flex-wrap gap-1">
                      {o.checks.map((k) => (
                        <Badge key={k} variant="outline">{data.checks[k]?.label.en ?? k}</Badge>
                      ))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-6 *:min-w-0 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Products that can create legal trouble</CardTitle>
              <CardDescription>
                Customers tick the declaration before ordering (online and at the counter). Items marked “check before printing” are blocked until staff record the content check. Change a
                product's check in Products &amp; prices.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {LEGAL_CHECK_ORDER.map((kind) => {
                const check = data.checks[kind];
                const products = byCheck.get(kind) ?? [];
                return (
                  <section key={kind} className="space-y-2 rounded-xl border p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold">{check.label.en}</h3>
                      <Badge variant={RISK_BADGE[check.risk]}>{check.risk} risk</Badge>
                      {check.staffReview && <Badge variant="info">Check before printing</Badge>}
                    </div>
                    <p className="flex flex-wrap gap-1.5">
                      {products.length ? (
                        products.map((p) =>
                          isAdmin ? (
                            <Link key={p._id} to={`/products/${p._id}`}>
                              <Badge variant={p.isActive ? 'soft' : 'outline'}>{p.name.en}{!p.isActive && ' (hidden)'}</Badge>
                            </Link>
                          ) : (
                            <Badge key={p._id} variant={p.isActive ? 'soft' : 'outline'}>{p.name.en}{!p.isActive && ' (hidden)'}</Badge>
                          ),
                        )
                      ) : (
                        <span className="text-muted-foreground">No products marked yet.</span>
                      )}
                    </p>
                    <p>
                      <span className="font-medium">Customer declares: </span>“{check.declaration.en}”
                    </p>
                    <div>
                      <p className="font-medium">Staff check:</p>
                      <ul className="list-disc space-y-0.5 pl-5">
                        {check.staffChecks.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <p className="text-xs text-muted-foreground">Law: {check.law}</p>
                  </section>
                );
              })}
              {unmarked.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  No legal check: {unmarked.map((p) => p.name.en).join(', ')}.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <IconGavel className="size-5 text-primary" /> Printing rules
              </CardTitle>
              <CardDescription>
                Every staff member accepts these. You accepted them on {date(data.rules.acceptedAt)}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                {data.staffRules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Policies on the website</CardTitle>
              <CardDescription>What customers agree to. Version {data.version}.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {POLICY_PAGES.map((p) => (
                <Button key={p.path} variant="outline" className="w-full justify-between" asChild>
                  <a href={policyUrl(p.path)} target="_blank" rel="noreferrer">
                    {p.label} <IconExternalLink />
                  </a>
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Files are deleted automatically</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>ID documents: {data.retention.idDocumentDays} days after the order is completed.</p>
              <p>Other order files and proofs: {data.retention.orderFileDays} days after the order is completed.</p>
              <p>Uploads never used in an order: 48 hours.</p>
              {isAdmin && (
                <p className="pt-1">
                  <Link to="/settings" className="font-medium underline">Change in Settings</Link>
                </p>
              )}
            </CardContent>
          </Card>

          {isAdmin && data.staff && (
            <Card>
              <CardHeader>
                <CardTitle>Staff who accepted the rules</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {data.staff.map((u) => (
                    <li key={u._id} className="flex items-center justify-between gap-2 py-2">
                      <span className="min-w-0 truncate">
                        {u.name} <span className="text-muted-foreground">· {u.role}</span>
                      </span>
                      {u.current ? (
                        <Badge variant="success">
                          <IconCircleCheck /> {date(u.rulesAcceptedAt)}
                        </Badge>
                      ) : (
                        <Badge variant={u.role === 'delivery' ? 'outline' : 'warning'}>{u.role === 'delivery' ? 'Not needed' : 'Not yet'}</Badge>
                      )}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle>Owner checklist</CardTitle>
                <CardDescription>From the legal audit. Have a lawyer confirm it.</CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                  {OWNER_CHECKLIST.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
