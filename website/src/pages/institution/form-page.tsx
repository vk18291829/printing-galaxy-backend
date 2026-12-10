import { IconArrowDown, IconArrowUp, IconCamera, IconDeviceFloppy, IconForms, IconUser, IconUsers } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { PageBanner } from '@/components/common/page-banner';
import { PageNav } from '@/components/common/page-nav';
import { ErrorState, PageLoader, Spinner } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { FORM_FIELDS, useRosterForm, useSaveRosterForm, type FormField, type PersonKind, type PhotoRule, type RosterForm } from '@/features/roster/api';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { getErrorMessage } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const PHOTO_RULES: PhotoRule[] = ['required', 'optional', 'off'];

/** Asked details first (in the school's order), then the ones not asked. */
function rows(kind: PersonKind, form: RosterForm) {
  const asked = form.fields.map((f) => ({ ...f, on: true }));
  const rest = FORM_FIELDS[kind].filter((k) => !form.fields.some((f) => f.key === k)).map((key) => ({ key, required: false, on: false }));
  return [...asked, ...rest];
}

function FormEditor({ kind, form }: { kind: PersonKind; form: RosterForm }) {
  const { t } = useTranslation();
  const save = useSaveRosterForm();
  const [items, setItems] = useState(() => rows(kind, form));
  const [photo, setPhoto] = useState<PhotoRule>(form.photo);
  const [note, setNote] = useState(form.note ?? '');
  useEffect(() => {
    setItems(rows(kind, form));
    setPhoto(form.photo);
    setNote(form.note ?? '');
  }, [kind, form]);

  const update = (i: number, patch: Partial<(typeof items)[number]>) => setItems((list) => list.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i: number, by: number) =>
    setItems((list) => {
      const next = [...list];
      const [it] = next.splice(i, 1);
      next.splice(i + by, 0, it!);
      return next;
    });

  const asked = items.filter((it) => it.on);
  const submit = () =>
    save.mutate(
      { kind, fields: asked.map(({ key, required }): FormField => ({ key, required })), photo, note: note.trim() || undefined },
      { onSuccess: () => toast.success(t('form.saved')), onError: (e) => toast.error(getErrorMessage(e)) },
    );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card>
        <CardHeader>
          <CardTitle className="text-brand-navy">{t('form.fieldsTitle')}</CardTitle>
          <CardDescription>{t('form.fieldsDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <ul className="divide-y rounded-xl border">
            {items.map((it, i) => {
              const isName = it.key === 'name';
              return (
                <li key={it.key} className={cn('flex flex-wrap items-center gap-3 px-3 py-2.5', !it.on && 'bg-muted/40')}>
                  <Switch
                    checked={it.on}
                    disabled={isName}
                    onCheckedChange={(on) => update(i, { on, required: on ? it.required : false })}
                    aria-label={t('form.ask', { field: t(`roster.fields.${it.key}`) })}
                  />
                  <span className={cn('min-w-0 flex-1 font-medium', !it.on && 'text-muted-foreground')}>{t(`roster.fields.${it.key}`)}</span>
                  {it.on && (
                    <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Checkbox checked={it.required} disabled={isName} onCheckedChange={(v) => update(i, { required: v === true })} />
                      {t('form.required')}
                    </label>
                  )}
                  {it.on && (
                    <span className="flex">
                      <Button variant="ghost" size="icon" className="size-8" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('form.up')}>
                        <IconArrowUp />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8" disabled={!items[i + 1]?.on} onClick={() => move(i, 1)} aria-label={t('form.down')}>
                        <IconArrowDown />
                      </Button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          <fieldset>
            <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-brand-navy">
              <IconCamera className="size-4" /> {t('form.photoTitle')}
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {PHOTO_RULES.map((rule) => (
                <label
                  key={rule}
                  className={cn('cursor-pointer rounded-xl border p-3 text-sm', photo === rule ? 'border-primary bg-primary/5 font-semibold text-brand-navy' : 'hover:bg-accent/50')}
                >
                  <input type="radio" name="photo-rule" className="sr-only" checked={photo === rule} onChange={() => setPhoto(rule)} />
                  {t(`form.photo.${rule}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <label htmlFor="form-note" className="text-sm font-semibold text-brand-navy">
              {t('form.noteTitle')}
            </label>
            <Textarea id="form-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder={t('form.notePlaceholder')} />
          </div>

          <Button variant="brand" size="lg" onClick={submit} disabled={save.isPending}>
            {save.isPending ? <Spinner className="size-4 text-current" /> : <IconDeviceFloppy />} {t('form.save')}
          </Button>
        </CardContent>
      </Card>

      {/* What the person opening the link sees. */}
      <Card className="lg:sticky lg:top-24">
        <CardHeader>
          <CardTitle className="text-base text-brand-navy">{t('form.preview')}</CardTitle>
          {note.trim() && <CardDescription>{note}</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-2.5">
          {asked.map((it) => (
            <div key={it.key}>
              <p className="mb-1 text-xs font-medium">
                {t(`roster.fields.${it.key}`)}
                {it.required && <span className="text-destructive"> *</span>}
              </p>
              <div className="h-9 rounded-lg border bg-muted/30" />
            </div>
          ))}
          {photo !== 'off' && (
            <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
              <span className="grid aspect-[3/4] w-9 place-items-center rounded-md border border-dashed">
                <IconCamera className="size-4" />
              </span>
              {t(`form.photo.${photo}`)}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * The school's details form: which details its links ask students and staff, which are required,
 * and whether a photo is needed. Set it up once before sharing links.
 */
export default function FormPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const kind: PersonKind = params.get('kind') === 'staff' ? 'staff' : 'student';
  const { data, isLoading, error, refetch } = useRosterForm(kind);
  useDocumentTitle(t('form.title'));

  return (
    <div className="container-page py-8 sm:py-10">
      <PageNav items={[{ label: t('nav.dashboard'), to: '/institution' }, { label: t('roster.title'), to: '/institution/students' }, { label: t('form.title') }]} />
      <PageBanner className="mb-6" icon={<IconForms />} title={t('form.title')} description={t('form.subtitle')} />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl bg-muted/40 p-1 shadow-card" role="tablist">
          {(['student', 'staff'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              onClick={() => setParams(k === 'staff' ? { kind: k } : {}, { replace: true })}
              className={cn('flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-semibold', kind === k ? 'bg-brand-navy text-white' : 'text-muted-foreground hover:text-foreground')}
            >
              {k === 'student' ? <IconUsers className="size-4" /> : <IconUser className="size-4" />}
              {t(k === 'student' ? 'form.studentForm' : 'form.staffForm')}
            </button>
          ))}
        </div>
        {data && <Badge variant={data.saved ? 'success' : 'warning'}>{t(data.saved ? 'form.isSaved' : 'form.notSaved')}</Badge>}
      </div>

      {isLoading ? <PageLoader /> : error || !data ? <ErrorState error={error} onRetry={() => void refetch()} /> : <FormEditor kind={kind} form={data} />}
    </div>
  );
}
