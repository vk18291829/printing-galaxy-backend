import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Spinner } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api, getErrorMessage } from '@/lib/api-client';
import type { Person } from './api';
import { FormFieldInput, type LinkForm } from './self-fill';

/**
 * A class teacher adds a student to their section (or corrects one they added) from the school's
 * link, without an account. The details asked are the school's own form.
 */
export function LinkPersonDialog({
  token,
  scope,
  form,
  person,
  onSaved,
  onClose,
}: {
  token: string;
  scope: string;
  form: LinkForm;
  person?: Person | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const blank = () => Object.fromEntries(form.fields.map((f) => [f.key, ''])) as Record<string, string>;
  const [values, setValues] = useState<Record<string, string>>(() =>
    person ? { ...blank(), ...Object.fromEntries(form.fields.map((f) => [f.key, person[f.key] ?? ''])) } : blank(),
  );
  const [saving, setSaving] = useState(false);

  const submit = (another: boolean) => async (e?: FormEvent) => {
    e?.preventDefault();
    const missing = form.fields.find((f) => f.required && !values[f.key]?.trim());
    if (missing) return toast.error(t('selfFill.fill', { field: t(`roster.fields.${missing.key}`) }));
    setSaving(true);
    try {
      const saved = person
        ? (await api.patch<Person>(`/roster-links/${token}/people/${person._id}`, values)).data
        : (await api.post<Person>(`/roster-links/${token}/people`, values)).data;
      toast.success(t(person ? 'roster.updated' : 'roster.added', { name: saved.name, code: saved.code }));
      onSaved();
      if (another) setValues(blank());
      else onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[95dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-brand-navy">{person ? t('roster.editTitle', { code: person.code }) : t('roster.addStudent')}</DialogTitle>
          <DialogDescription>{form.note ? `${scope} · ${form.note}` : scope}</DialogDescription>
        </DialogHeader>
        <form id="link-person-form" onSubmit={(e) => void submit(false)(e)} className="grid gap-4 sm:grid-cols-2">
          {form.fields.map((f) => (
            <FormFieldInput key={f.key} field={f} kind="student" value={values[f.key] ?? ''} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
          ))}
        </form>
        <DialogFooter className="gap-2">
          {!person && (
            <Button type="button" variant="outline" disabled={saving} onClick={() => void submit(true)()}>
              {t('roster.saveAndAdd')}
            </Button>
          )}
          <Button type="submit" form="link-person-form" variant="brand" disabled={saving}>
            {saving && <Spinner className="size-4 text-current" />} {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
