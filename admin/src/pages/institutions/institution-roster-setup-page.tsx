import { IconArrowDown, IconArrowUp, IconCopy, IconDeviceFloppy, IconLink, IconPlus, IconTrash } from '@tabler/icons-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { confirmAction } from '@/components/common/confirm-dialog';
import { WEBSITE_URL } from '@/components/common/link-picker';
import { ErrorState, PageLoader, Spinner } from '@/components/common/states';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useInstitution } from '@/features/management/api';
import {
  FIELD_LABELS,
  FORM_FIELDS,
  LINK_HOURS,
  useRosterSetup,
  type ClassSummary,
  type LinkMode,
  type PersonKind,
  type PhotoRule,
  type RosterForm,
} from '@/features/roster/api';
import { getErrorMessage } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

type Setup = ReturnType<typeof useRosterSetup>;

const MODE_LABEL: Record<LinkMode, string> = {
  teacher: 'Class teacher fills the section',
  self: 'Each person fills their own',
  photos: 'Photos only',
};
const MODE_HINT: Record<LinkMode, string> = {
  teacher: 'The teacher adds the section’s students and photos.',
  self: 'Each student (or staff member) fills in only their own details and photo. Nobody sees anyone else’s.',
  photos: 'For people already on the list: only photos are added.',
};
const PHOTO_LABEL: Record<PhotoRule, string> = { required: 'Photo required', optional: 'Photo optional', off: 'No photo' };
const hoursLabel = (h: number) => (h < 24 ? `${h} hours` : h === 24 ? '1 day' : `${h / 24} days`);
const linkUrl = (token: string) => `${WEBSITE_URL.replace(/\/$/, '')}/p/${token}`;

/* ── Details form ── */

function FormCard({ kind, setKind, setup }: { kind: PersonKind; setKind: (k: PersonKind) => void; setup: Setup }) {
  const form = setup.form.data;
  const rowsOf = (f: RosterForm) => [
    ...f.fields.map((x) => ({ ...x, on: true })),
    ...FORM_FIELDS[kind].filter((k) => !f.fields.some((x) => x.key === k)).map((key) => ({ key, required: false, on: false })),
  ];
  const [items, setItems] = useState(() => (form ? rowsOf(form) : []));
  const [photo, setPhoto] = useState<PhotoRule>(form?.photo ?? 'optional');
  const [note, setNote] = useState(form?.note ?? '');
  useEffect(() => {
    if (!form) return;
    setItems(rowsOf(form));
    setPhoto(form.photo);
    setNote(form.note ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  const update = (i: number, patch: Partial<(typeof items)[number]>) => setItems((l) => l.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i: number, by: number) =>
    setItems((l) => {
      const next = [...l];
      const [it] = next.splice(i, 1);
      next.splice(i + by, 0, it!);
      return next;
    });
  const save = () =>
    setup.saveForm.mutate(
      { kind, fields: items.filter((i) => i.on).map(({ key, required }) => ({ key, required })), photo, note: note.trim() || undefined },
      { onSuccess: () => toast.success('Details form saved'), onError: (e) => toast.error(getErrorMessage(e)) },
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-2">
          <span>1 · Details form</span>
          {form && <Badge variant={form.saved ? 'success' : 'warning'}>{form.saved ? 'Saved' : 'Suggested, not saved'}</Badge>}
        </CardTitle>
        <CardDescription>What the school’s links ask. Class and section come from the link or the school’s classes.</CardDescription>
        <div className="inline-flex w-fit rounded-xl bg-secondary p-1">
          {(['student', 'staff'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cn('h-8 rounded-lg px-4 text-sm font-medium', kind === k ? 'bg-card text-primary' : 'text-muted-foreground hover:text-foreground')}
            >
              {k === 'student' ? 'Student form' : 'Staff form'}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!form ? (
          <Spinner className="size-5" />
        ) : (
          <>
            <ul className="divide-y rounded-xl border">
              {items.map((it, i) => (
                <li key={it.key} className={cn('flex flex-wrap items-center gap-3 px-3 py-2', !it.on && 'bg-muted/40')}>
                  <Switch checked={it.on} disabled={it.key === 'name'} onCheckedChange={(on) => update(i, { on, required: on && it.required })} aria-label={`Ask ${FIELD_LABELS[it.key]}`} />
                  <span className={cn('min-w-0 flex-1 text-sm font-medium', !it.on && 'text-muted-foreground')}>{FIELD_LABELS[it.key]}</span>
                  {it.on && (
                    <>
                      <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Checkbox checked={it.required} disabled={it.key === 'name'} onCheckedChange={(v) => update(i, { required: v === true })} /> Required
                      </label>
                      <span className="flex">
                        <Button variant="ghost" size="icon" className="size-7" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                          <IconArrowUp />
                        </Button>
                        <Button variant="ghost" size="icon" className="size-7" disabled={!items[i + 1]?.on} onClick={() => move(i, 1)} aria-label="Move down">
                          <IconArrowDown />
                        </Button>
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <div className="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)]">
              <div className="space-y-1.5">
                <Label>Photo</Label>
                <Select value={photo} onValueChange={(v) => setPhoto(v as PhotoRule)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['required', 'optional', 'off'] as const).map((r) => (
                      <SelectItem key={r} value={r}>
                        {PHOTO_LABEL[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="form-note">Note at the top of the form</Label>
                <Textarea id="form-note" rows={1} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Write names as in school records" />
              </div>
            </div>
            <Button onClick={save} disabled={setup.saveForm.isPending}>
              {setup.saveForm.isPending ? <Spinner className="size-4 text-current" /> : <IconDeviceFloppy />} Save {kind} form
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Classes and sections ── */

function ClassRow({ id, cls, setup, onLink }: { id: string; cls: ClassSummary; setup: Setup; onLink: (section: string) => void }) {
  const [section, setSection] = useState('');
  const add = (e: FormEvent) => {
    e.preventDefault();
    const name = section.trim().toUpperCase();
    if (!name) return;
    setup.addSection.mutate({ classId: cls._id, name }, { onSuccess: () => setSection(''), onError: (err) => toast.error(getErrorMessage(err)) });
  };
  return (
    <div className="space-y-2 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">
          Class {cls.name} <span className="text-sm font-normal text-muted-foreground">· {cls.students} students</span>
        </p>
        {cls.students === 0 && (
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-destructive"
            aria-label={`Remove class ${cls.name}`}
            onClick={() =>
              void confirmAction({
                tone: 'danger',
                title: `Remove class ${cls.name}?`,
                description: 'Only empty classes can be removed.',
                confirmLabel: 'Remove',
                action: () => setup.removeClass.mutateAsync(cls._id),
                successTitle: 'Class removed',
              })
            }
          >
            <IconTrash />
          </Button>
        )}
      </div>
      <ul className="flex flex-wrap gap-2">
        {cls.sections.map((s) => (
          <li key={s.name} className="flex items-center overflow-hidden rounded-lg border text-sm">
            <Link
              to={`/institutions/${id}/students?${new URLSearchParams({ class: cls.name, section: s.name })}`}
              className="px-2.5 py-1.5 hover:bg-accent"
              title="Open this section's students"
            >
              <span className="font-semibold">{cls.name}-{s.name}</span> <span className="text-muted-foreground">{s.students}</span>
            </Link>
            <button type="button" className="border-l px-2 py-1.5 text-primary hover:bg-accent" onClick={() => onLink(s.name)} aria-label={`Link for ${cls.name}-${s.name}`}>
              <IconLink className="size-4" />
            </button>
            {s.students === 0 && (
              <button
                type="button"
                className="border-l px-2 py-1.5 text-destructive hover:bg-accent"
                aria-label={`Remove section ${s.name}`}
                onClick={() => setup.removeSection.mutate({ classId: cls._id, name: s.name }, { onError: (err) => toast.error(getErrorMessage(err)) })}
              >
                <IconTrash className="size-4" />
              </button>
            )}
          </li>
        ))}
        {cls.sections.length === 0 && <li className="text-sm text-muted-foreground">No sections yet.</li>}
      </ul>
      <form onSubmit={add} className="flex gap-2">
        <Input value={section} onChange={(e) => setSection(e.target.value)} maxLength={40} placeholder="New section, e.g. A" className="h-9" />
        <Button type="submit" variant="outline" size="sm" className="h-9" disabled={!section.trim()}>
          <IconPlus /> Section
        </Button>
      </form>
    </div>
  );
}

function ClassesCard({ id, setup, onLink }: { id: string; setup: Setup; onLink: (cls: string, section?: string) => void }) {
  const [name, setName] = useState('');
  const [sections, setSections] = useState('');
  const create = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const list = [...new Set(sections.split(/[,\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
    setup.createClass.mutate(
      { name: name.trim(), sections: list },
      {
        onSuccess: () => {
          toast.success(`Class ${name.trim()} created`);
          setName('');
          setSections('');
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  const data = setup.classes.data;
  return (
    <Card>
      <CardHeader>
        <CardTitle>2 · Classes & sections</CardTitle>
        <CardDescription>Click a section to see its students; the link button shares it with the class teacher or the students.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <form onSubmit={create} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Class, e.g. 5 or LKG" aria-label="Class name" />
          <Input value={sections} onChange={(e) => setSections(e.target.value)} maxLength={200} placeholder="Sections, e.g. A, B" aria-label="Sections" />
          <Button type="submit" disabled={!name.trim() || setup.createClass.isPending}>
            <IconPlus /> Create class
          </Button>
        </form>
        {!data ? (
          <Spinner className="size-5" />
        ) : data.classes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No classes yet.</p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {data.classes.map((c) => (
              <ClassRow key={c._id} id={id} cls={c} setup={setup} onLink={(section) => onLink(c.name, section)} />
            ))}
          </div>
        )}
        {data && data.noClass > 0 && <p className="text-xs text-muted-foreground">{data.noClass} student(s) have no class yet.</p>}
      </CardContent>
    </Card>
  );
}

/* ── Links ── */

function NewLinkDialog({ setup, preset, onClose }: { setup: Setup; preset: { kind: PersonKind; cls?: string; section?: string }; onClose: () => void }) {
  const modes: LinkMode[] = preset.kind === 'student' && preset.cls && preset.section ? ['teacher', 'self', 'photos'] : ['self', 'photos'];
  const [mode, setMode] = useState<LinkMode>(modes[0]!);
  const [hours, setHours] = useState(168);
  const [url, setUrl] = useState<string | null>(null);
  const scope = preset.kind === 'staff' ? 'All staff' : preset.cls ? `Class ${preset.cls}${preset.section ? `-${preset.section}` : ''}` : 'All students';
  const create = () =>
    setup.createLink.mutate(
      { kind: preset.kind, class: preset.cls, section: preset.section, mode, hours },
      { onSuccess: (link) => link.token && setUrl(linkUrl(link.token)), onError: (e) => toast.error(getErrorMessage(e)) },
    );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New link · {scope}</DialogTitle>
          <DialogDescription>No account needed to open it. Send it to the school; it stops working when the time is up or when switched off.</DialogDescription>
        </DialogHeader>
        {url ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-muted/50 p-3 font-mono text-xs break-all">{url}</div>
            <Button className="w-full" onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success('Link copied'))}>
              <IconCopy /> Copy link
            </Button>
            <p className="text-xs text-muted-foreground">For safety the full link is shown only once. You can always make a new one.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              {modes.map((m) => (
                <label key={m} className={cn('flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm', mode === m ? 'border-primary bg-primary/5' : 'hover:bg-accent/50')}>
                  <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} className="mt-1 accent-[var(--primary)]" />
                  <span>
                    <span className="block font-semibold">{MODE_LABEL[m]}</span>
                    <span className="text-muted-foreground">{MODE_HINT[m]}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label>Link works for</Label>
              <Select value={String(hours)} onValueChange={(v) => setHours(Number(v))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LINK_HOURS.map((h) => (
                    <SelectItem key={h} value={String(h)}>
                      {hoursLabel(h)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={create} disabled={setup.createLink.isPending}>
              {setup.createLink.isPending ? <Spinner className="size-4 text-current" /> : <IconLink />} Create link
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function LinksCard({ setup, onNew }: { setup: Setup; onNew: (kind: PersonKind) => void }) {
  const links = setup.links.data ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-2">
          <span>3 · Active links</span>
          <span className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => onNew('student')}>
              <IconPlus /> Students link
            </Button>
            <Button size="sm" variant="outline" onClick={() => onNew('staff')}>
              <IconPlus /> Staff link
            </Button>
          </span>
        </CardTitle>
        <CardDescription>Links made by the school or by the shop. Each works until the time chosen when it was made.</CardDescription>
      </CardHeader>
      <CardContent>
        {links.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active links.</p>
        ) : (
          <ul className="divide-y rounded-xl border text-sm">
            {links.map((l) => (
              <li key={l._id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{l.label}</span> <Badge variant="soft">{MODE_LABEL[l.mode ?? 'photos']}</Badge>
                  <span className="block text-xs text-muted-foreground">
                    {l.peopleAdded ?? 0} added · {l.photosTaken} photos · until {formatDate(l.expiresAt, 'en', true)}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  onClick={() =>
                    void confirmAction({
                      tone: 'danger',
                      title: 'Switch off this link?',
                      description: `${l.label}: anyone with the link can no longer use it.`,
                      confirmLabel: 'Switch off',
                      action: () => setup.revokeLink.mutateAsync(l._id),
                      successTitle: 'Link switched off',
                    })
                  }
                >
                  <IconTrash /> Switch off
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** One school's details form, classes and sections, and links, set up by the shop for the school. */
export default function InstitutionRosterSetupPage() {
  const { id = '' } = useParams();
  const { data: institution } = useInstitution(id);
  useBreadcrumbLabel(institution?.name, `/institutions/${id}`);
  const [kind, setKind] = useState<PersonKind>('student');
  const setup = useRosterSetup(id, kind);
  const [linkFor, setLinkFor] = useState<{ kind: PersonKind; cls?: string; section?: string } | null>(null);

  if (setup.classes.isLoading) return <PageLoader />;
  if (setup.classes.error) return <ErrorState error={setup.classes.error} onRetry={() => void setup.classes.refetch()} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-brand-navy sm:text-[1.75rem] dark:text-foreground">Classes, form & links</h1>
        <p className="text-sm text-muted-foreground">
          {institution?.name} · set up the details form first, then classes and sections, then share links for teachers or students to fill in.
        </p>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <FormCard kind={kind} setKind={setKind} setup={setup} />
        <div className="space-y-5">
          <ClassesCard id={id} setup={setup} onLink={(cls, section) => setLinkFor({ kind: 'student', cls, section })} />
          <LinksCard setup={setup} onNew={(k) => setLinkFor({ kind: k })} />
        </div>
      </div>
      {linkFor && <NewLinkDialog setup={setup} preset={linkFor} onClose={() => setLinkFor(null)} />}
    </div>
  );
}
