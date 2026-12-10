import { IconAlertTriangle, IconCircleCheck, IconExternalLink, IconGavel, IconShieldCheck } from '@tabler/icons-react';
import { Link } from 'react-router';
import { ErrorState, PageHeader, PageLoader } from '@/components/common/states';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useIsAdmin } from '@/features/auth/auth-store';
import { formatLegalDate, LangSwitch, pick, useLegalText } from '@/features/legal/lang';
import { POLICY_PATHS, policyUrl, RISK_BADGE, useLegalOverview } from '@/features/legal/legal';
import { LEGAL_CHECK_ORDER } from '@/features/legal/order';

/** Everything about staying on the right side of the law, in one place for staff and the owner, in English or Hindi. */
export default function LegalPage() {
  const { data, isLoading, error, refetch } = useLegalOverview();
  const isAdmin = useIsAdmin();
  const tx = useLegalText();
  if (isLoading) return <PageLoader />;
  if (error || !data) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const date = (iso?: string | null) => (iso ? formatLegalDate(iso, tx.lang) : '—');
  const byCheck = new Map<string, typeof data.products>();
  for (const p of data.products) byCheck.set(p.legalCheck, [...(byCheck.get(p.legalCheck) ?? []), p]);
  const unmarked = (byCheck.get('none') ?? []).filter((p) => p.isActive);
  const productName = (p: (typeof data.products)[number]) => `${pick(p.name, tx.lang)}${p.isActive ? '' : ` ${tx.hidden}`}`;

  return (
    <div className="space-y-6">
      <PageHeader icon={<IconShieldCheck />} title={tx.pageTitle} description={tx.pageDesc} actions={<LangSwitch />} />

      {isAdmin && data.shopGaps.length > 0 && (
        <Alert variant="warning">
          <IconAlertTriangle />
          <AlertTitle>{tx.gapsTitle}</AlertTitle>
          <AlertDescription>
            {tx.missing}: {data.shopGaps.map((g) => tx.gaps[g] ?? g).join(', ')}.{' '}
            <Link to="/settings" className="font-medium underline">
              {tx.openSettings}
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {data.awaitingCheck.length > 0 && (
        <Card className="border-warning/60 bg-warning/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IconAlertTriangle className="size-5 text-amber-600" /> {tx.waitingTitle(data.awaitingCheck.length)}
            </CardTitle>
            <CardDescription>{tx.waitingDesc}</CardDescription>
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
                        <Badge key={k} variant="outline">
                          {data.checks[k] ? pick(data.checks[k].label, tx.lang) : k}
                        </Badge>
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
              <CardTitle>{tx.productsTitle}</CardTitle>
              <CardDescription>{tx.productsDesc}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {LEGAL_CHECK_ORDER.map((kind) => {
                const check = data.checks[kind];
                const products = byCheck.get(kind) ?? [];
                return (
                  <section key={kind} className="space-y-2 rounded-xl border p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold">{pick(check.label, tx.lang)}</h3>
                      <Badge variant={RISK_BADGE[check.risk]}>{tx.risk[check.risk]}</Badge>
                      {check.staffReview && <Badge variant="info">{tx.checkBefore}</Badge>}
                    </div>
                    <p className="flex flex-wrap gap-1.5">
                      {products.length ? (
                        products.map((p) =>
                          isAdmin ? (
                            <Link key={p._id} to={`/products/${p._id}`}>
                              <Badge variant={p.isActive ? 'soft' : 'outline'}>{productName(p)}</Badge>
                            </Link>
                          ) : (
                            <Badge key={p._id} variant={p.isActive ? 'soft' : 'outline'}>
                              {productName(p)}
                            </Badge>
                          ),
                        )
                      ) : (
                        <span className="text-muted-foreground">{tx.noProducts}</span>
                      )}
                    </p>
                    <p>
                      <span className="font-medium">{tx.customerDeclares} </span>“{pick(check.declaration, tx.lang)}”
                    </p>
                    <div>
                      <p className="font-medium">{tx.staffCheck}</p>
                      <ul className="list-disc space-y-0.5 pl-5">
                        {check.staffChecks.map((s) => (
                          <li key={s.en}>{pick(s, tx.lang)}</li>
                        ))}
                      </ul>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {tx.law}: {check.law}
                    </p>
                  </section>
                );
              })}
              {unmarked.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {tx.noCheck}: {unmarked.map((p) => pick(p.name, tx.lang)).join(', ')}.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <IconGavel className="size-5 text-primary" /> {tx.rulesTitle}
              </CardTitle>
              <CardDescription>
                {tx.rulesCardDesc(date(data.rules.acceptedAt), tx.every[data.rules.every])}
                {data.rules.every !== 'change' && data.rules.validUntil && ` ${tx.nextDue(formatLegalDate(data.rules.validUntil, tx.lang, true))}`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                {data.staffRules.map((r) => (
                  <li key={r.en}>{pick(r, tx.lang)}</li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{tx.policiesTitle}</CardTitle>
              <CardDescription>{tx.policiesDesc(data.version)}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {POLICY_PATHS.map((path) => (
                <Button key={path} variant="outline" className="w-full justify-between" asChild>
                  <a href={policyUrl(path)} target="_blank" rel="noreferrer">
                    {tx.policies[path]} <IconExternalLink />
                  </a>
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{tx.filesTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>{tx.filesId(data.retention.idDocumentDays)}</p>
              <p>{tx.filesOther(data.retention.orderFileDays)}</p>
              <p>{tx.filesUnused}</p>
              {isAdmin && (
                <p className="pt-1">
                  <Link to="/settings" className="font-medium underline">
                    {tx.changeSettings}
                  </Link>
                </p>
              )}
            </CardContent>
          </Card>

          {isAdmin && data.staff && (
            <Card>
              <CardHeader>
                <CardTitle>{tx.staffTitle}</CardTitle>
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
                        <Badge variant={u.role === 'delivery' ? 'outline' : 'warning'}>{u.role === 'delivery' ? tx.notNeeded : tx.notYet}</Badge>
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
                <CardTitle>{tx.checklistTitle}</CardTitle>
                <CardDescription>{tx.checklistDesc}</CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                  {tx.checklist.map((c) => (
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
