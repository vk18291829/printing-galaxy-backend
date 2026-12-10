import { IconCamera, IconCircleCheck, IconClockHour4, IconPlus } from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { DobPicker } from '@/components/common/dob-picker';
import { Spinner } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api, API_URL, getErrorMessage } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { FormField, PersonKind, PhotoRule, RosterField } from './api';
import { PhotoDialog } from './photo-dialog';

export interface LinkForm {
  fields: FormField[];
  photo: PhotoRule;
  note?: string;
}

export interface SelfFillLink {
  institution?: string;
  label: string;
  expiresAt: string;
  kind: PersonKind;
  class?: string;
  section?: string;
  form: LinkForm;
  /** Classes (and their sections) a student can choose from, when the link is not for one section. */
  classes?: { name: string; sections: string[] }[];
}

interface Entry {
  _id: string;
  code: string;
  name: string;
  entryKey: string;
  hasPhoto: boolean;
}

const WIDE: RosterField[] = ['name', 'address'];

/** One form field from the school's details form. */
export function FormFieldInput({ field, value, onChange, kind }: { field: FormField; value: string; onChange: (v: string) => void; kind: PersonKind }) {
  const { t } = useTranslation();
  const id = `sf-${field.key}`;
  return (
    <div className={cn('space-y-1.5', WIDE.includes(field.key) && 'sm:col-span-2')}>
      <Label htmlFor={id}>
        {t(`roster.fields.${field.key}`)}
        {field.required && <span className="text-destructive"> *</span>}
      </Label>
      {field.key === 'dob' ? (
        <DobPicker id={id} value={value} onChange={onChange} minAge={kind === 'staff' ? 18 : 2} maxAge={kind === 'staff' ? 80 : 30} />
      ) : (
        <Input
          id={id}
          type={field.key === 'phone' ? 'tel' : 'text'}
          inputMode={field.key === 'phone' || field.key === 'rollNo' ? 'numeric' : undefined}
          value={value}
          maxLength={field.key === 'name' ? 120 : 200}
          required={field.required}
          onChange={(e) => onChange(e.target.value)}
          className="h-11"
        />
      )}
    </div>
  );
}

/**
 * A self-fill link: each student (or staff member) fills in only their own details from the
 * school's form, then adds a photo. Nobody sees anyone else's details.
 */
export function SelfFill({ token, link }: { token: string; link: SelfFillLink }) {
  const { t, i18n } = useTranslation();
  const blank = () => Object.fromEntries(link.form.fields.map((f) => [f.key, ''])) as Record<string, string>;
  const [values, setValues] = useState(blank);
  const [cls, setCls] = useState(link.class ?? '');
  const [section, setSection] = useState(link.section ?? '');
  const [saving, setSaving] = useState(false);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [taking, setTaking] = useState(false);

  const choices = link.classes ?? [];
  const chooseClass = link.kind === 'student' && !link.section;
  const sections = choices.find((c) => c.name === cls)?.sections ?? [];
  const photoNeeded = link.form.photo === 'required' && entry && !entry.hasPhoto;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const missing = link.form.fields.find((f) => f.required && !values[f.key]?.trim());
    if (missing) return toast.error(t('selfFill.fill', { field: t(`roster.fields.${missing.key}`) }));
    if (chooseClass && (!cls.trim() || (choices.length > 0 && sections.length > 0 && !section))) return toast.error(t('selfFill.chooseClass'));
    setSaving(true);
    try {
      const { data } = await api.post<Omit<Entry, 'hasPhoto'>>(`/roster-links/${token}/people`, { ...values, class: cls || undefined, section: section || undefined });
      setEntry({ ...data, hasPhoto: false });
      if (link.form.photo !== 'off') setTaking(true);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const savePhoto = async (_p: unknown, blob: Blob) => {
    const res = await fetch(`${API_URL}/roster-links/${token}/people/${entry!._id}/photo`, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg', 'x-entry-key': entry!.entryKey },
      body: blob,
    });
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.error?.message ?? t('photoLink.failed'));
    setEntry((e) => e && { ...e, hasPhoto: true });
  };

  const again = () => {
    setEntry(null);
    setValues(blank());
    if (!link.class) setCls('');
    if (!link.section) setSection('');
  };

  return (
    <div className="container-page max-w-2xl py-6 sm:py-10">
      <p className="text-sm font-semibold text-primary">{link.institution}</p>
      <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">{t(link.kind === 'staff' ? 'selfFill.titleStaff' : 'selfFill.title')}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{link.label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
        <IconClockHour4 className="size-4" /> {t('photoLink.expires', { date: formatDate(link.expiresAt, i18n.language) })}
      </p>

      {entry ? (
        <Card className="mt-6">
          <CardContent className="space-y-4 py-2 text-center">
            {photoNeeded ? (
              <>
                <IconCamera className="mx-auto size-10 text-primary" />
                <p className="text-lg font-semibold text-brand-navy">{t('selfFill.photoNow', { name: entry.name })}</p>
                <p className="text-sm text-muted-foreground">{t('selfFill.photoRequired')}</p>
              </>
            ) : (
              <>
                <IconCircleCheck className="mx-auto size-12 text-success" />
                <p className="text-lg font-semibold text-brand-navy">{t('selfFill.thanks', { name: entry.name })}</p>
                <p className="text-sm text-muted-foreground">{t('selfFill.code', { code: entry.code })}</p>
              </>
            )}
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              {link.form.photo !== 'off' && (
                <Button variant={photoNeeded ? 'brand' : 'outline'} size="lg" onClick={() => setTaking(true)}>
                  <IconCamera /> {t(entry.hasPhoto ? 'selfFill.changePhoto' : 'selfFill.addPhoto')}
                </Button>
              )}
              {!photoNeeded && (
                <Button variant="outline" size="lg" onClick={again}>
                  <IconPlus /> {t('selfFill.another')}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="mt-6 space-y-5">
          {link.form.note && <p className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm text-brand-navy">{link.form.note}</p>}
          <Card>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {chooseClass && choices.length === 0 && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="sf-class">
                      {t('roster.fields.class')}
                      <span className="text-destructive"> *</span>
                    </Label>
                    <Input id="sf-class" value={cls} onChange={(e) => setCls(e.target.value)} maxLength={40} className="h-11" placeholder={t('classes.classPlaceholder')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sf-section">{t('roster.fields.section')}</Label>
                    <Input id="sf-section" value={section} onChange={(e) => setSection(e.target.value)} maxLength={40} className="h-11" placeholder={t('selfFill.sectionPlaceholder')} />
                  </div>
                </>
              )}
              {chooseClass && choices.length > 0 && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="sf-class">
                      {t('roster.fields.class')}
                      <span className="text-destructive"> *</span>
                    </Label>
                    <Select value={cls} onValueChange={(v) => { setCls(v); setSection(''); }} disabled={Boolean(link.class)}>
                      <SelectTrigger id="sf-class" className="h-11 w-full">
                        <SelectValue placeholder={t('selfFill.pickClass')} />
                      </SelectTrigger>
                      <SelectContent>
                        {choices.map((c) => (
                          <SelectItem key={c.name} value={c.name}>
                            {t('roster.classN', { cls: c.name })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {sections.length > 0 && (
                    <div className="space-y-1.5">
                      <Label htmlFor="sf-section">
                        {t('roster.fields.section')}
                        <span className="text-destructive"> *</span>
                      </Label>
                      <Select value={section} onValueChange={setSection}>
                        <SelectTrigger id="sf-section" className="h-11 w-full">
                          <SelectValue placeholder={t('selfFill.pickSection')} />
                        </SelectTrigger>
                        <SelectContent>
                          {sections.map((s) => (
                            <SelectItem key={s} value={s}>
                              {t('roster.sectionN', { section: s })}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </>
              )}
              {link.form.fields.map((f) => (
                <FormFieldInput key={f.key} field={f} kind={link.kind} value={values[f.key] ?? ''} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
              ))}
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">{t('selfFill.privacy')}</p>
          <Button type="submit" variant="brand" size="lg" className="w-full" disabled={saving}>
            {saving && <Spinner className="size-4 text-current" />} {t(link.form.photo === 'off' ? 'selfFill.submit' : 'selfFill.next')}
          </Button>
        </form>
      )}

      {taking && entry && (
        <PhotoDialog
          people={[{ _id: entry._id, code: entry.code, name: entry.name, kind: link.kind, hasPhoto: entry.hasPhoto }]}
          personId={entry._id}
          onPersonChange={(id) => !id && setTaking(false)}
          onClose={() => setTaking(false)}
          onSave={savePhoto}
        />
      )}
    </div>
  );
}
