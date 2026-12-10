import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { DobPicker } from '@/components/common/dob-picker';
import { Spinner } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getErrorMessage } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { KIND_FIELDS, useSavePerson, type Person, type PersonKind, type RosterField } from './api';

const WIDE: RosterField[] = ['name', 'address'];

/**
 * Add or edit one person. "Save & add another" keeps the class and section, so a missed
 * student can be added to the end of a class quickly. Opened from a section's page, the class and
 * section are filled in and not asked again.
 */
export function PersonDialog({
  kind,
  person,
  place,
  onClose,
}: {
  kind: PersonKind;
  person?: Person | null;
  place?: { cls: string; section: string };
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSavePerson();
  const fields = KIND_FIELDS[kind].filter((f) => !place || (f !== 'class' && f !== 'section'));
  const blank = () => Object.fromEntries(fields.map((f) => [f, ''])) as Record<RosterField, string>;
  const [values, setValues] = useState<Record<RosterField, string>>(() =>
    person ? { ...blank(), ...Object.fromEntries(fields.map((f) => [f, person[f] ?? ''])) } : blank(),
  );
  const set = (f: RosterField, v: string) => setValues((s) => ({ ...s, [f]: v }));

  const submit = (another: boolean) => (e?: FormEvent) => {
    e?.preventDefault();
    if (!values.name.trim()) return toast.error(t('roster.nameRequired'));
    save.mutate(
      { id: person?._id, kind, fields: place ? { ...values, class: place.cls, section: place.section } : values },
      {
        onSuccess: (saved) => {
          toast.success(t(person ? 'roster.updated' : 'roster.added', { name: saved.name, code: saved.code }));
          if (another) setValues({ ...blank(), class: values.class, section: values.section, session: values.session });
          else onClose();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[95dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-brand-navy">
            {person ? t('roster.editTitle', { code: person.code }) : t(kind === 'staff' ? 'roster.addStaff' : 'roster.addStudent')}
          </DialogTitle>
          {place && <p className="text-sm text-muted-foreground">{t('classes.classSection', { cls: place.cls, section: place.section })}</p>}
        </DialogHeader>
        <form id="person-form" onSubmit={submit(false)} className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => (
            <div key={f} className={cn('space-y-1.5', WIDE.includes(f) && 'sm:col-span-2')}>
              <Label htmlFor={`f-${f}`}>
                {t(`roster.fields.${f}`)}
                {f === 'name' && <span className="text-destructive"> *</span>}
              </Label>
              {f === 'dob' ? (
                <DobPicker id="f-dob" value={values.dob} onChange={(v) => set('dob', v)} minAge={kind === 'staff' ? 18 : 2} maxAge={kind === 'staff' ? 80 : 30} />
              ) : (
              <Input
                id={`f-${f}`}
                type={f === 'phone' ? 'tel' : 'text'}
                inputMode={f === 'phone' ? 'numeric' : undefined}
                value={values[f]}
                maxLength={f === 'name' ? 120 : 200}
                autoFocus={f === 'name'}
                onChange={(e) => set(f, e.target.value)}
              />
              )}
            </div>
          ))}
        </form>
        <DialogFooter className="gap-2">
          {!person && (
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => submit(true)()}>
              {t('roster.saveAndAdd')}
            </Button>
          )}
          <Button type="submit" form="person-form" variant="brand" disabled={save.isPending}>
            {save.isPending && <Spinner className="size-4 text-current" />} {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
