import { IconChevronRight, IconCircleCheck, IconForms, IconLink, IconPlus, IconSchool, IconTrash, IconUsers } from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { confirmAction } from '@/components/common/confirm-dialog';
import { PageBanner } from '@/components/common/page-banner';
import { PageNav } from '@/components/common/page-nav';
import { EmptyState, ErrorState, PageLoader, Spinner } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { sectionPath, useRosterForm, useAddSection, useClasses, useCreateClass, useRemoveClass, useRemoveSection, type ClassSummary } from '@/features/roster/api';
import { ShareLinkDialog } from '@/features/roster/share-link-dialog';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { getErrorMessage } from '@/lib/api-client';
import { cn } from '@/lib/utils';

/** "A, B , c" → ["A", "B", "C"] */
const splitSections = (text: string) => [...new Set(text.split(/[,\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];

/** Step 1: the details form every link asks. */
function FormStep() {
  const { t } = useTranslation();
  const { data } = useRosterForm('student');
  if (!data) return null;
  return (
    <Link
      to="/institution/students/form"
      className={cn(
        'mb-6 flex items-center gap-3 rounded-2xl border p-4 transition-colors hover:bg-accent/50',
        data.saved ? 'bg-card' : 'border-warning/60 bg-warning/8',
      )}
    >
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', data.saved ? 'bg-success/12 text-success' : 'bg-warning/20 text-amber-700')}>
        {data.saved ? <IconCircleCheck className="size-5" /> : <IconForms className="size-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-brand-navy">{t(data.saved ? 'classes.formDone' : 'classes.formFirst')}</span>
        <span className="block text-sm text-muted-foreground">
          {data.saved ? data.fields.map((f) => t(`roster.fields.${f.key}`)).join(', ') : t('classes.formFirstDesc')}
        </span>
      </span>
      <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function CreateClassForm() {
  const { t } = useTranslation();
  const create = useCreateClass();
  const [name, setName] = useState('');
  const [sections, setSections] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error(t('classes.nameRequired'));
    create.mutate(
      { name: name.trim(), sections: splitSections(sections) },
      {
        onSuccess: () => {
          toast.success(t('classes.created', { cls: name.trim() }));
          setName('');
          setSections('');
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-brand-navy">{t('classes.createTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="class-name">{t('classes.className')}</Label>
            <Input id="class-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={t('classes.classPlaceholder')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="class-sections">{t('classes.sectionsOptional')}</Label>
            <Input id="class-sections" value={sections} onChange={(e) => setSections(e.target.value)} maxLength={200} placeholder={t('classes.sectionsPlaceholder')} />
          </div>
          <Button type="submit" variant="brand" className="h-11" disabled={create.isPending}>
            {create.isPending ? <Spinner className="size-4 text-current" /> : <IconPlus />} {t('classes.create')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ClassCard({ cls, onShare }: { cls: ClassSummary; onShare: (section: string) => void }) {
  const { t } = useTranslation();
  const addSection = useAddSection();
  const removeSection = useRemoveSection();
  const removeClass = useRemoveClass();
  const [section, setSection] = useState('');

  const add = (e: FormEvent) => {
    e.preventDefault();
    const name = section.trim().toUpperCase();
    if (!name) return;
    addSection.mutate(
      { classId: cls._id, name },
      {
        onSuccess: () => {
          toast.success(t('classes.sectionAdded', { cls: cls.name, section: name }));
          setSection('');
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <Card className="gap-4">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-xl text-brand-navy">{t('roster.classN', { cls: cls.name })}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {t('classes.summary', { count: cls.students, sections: cls.sections.length })}
          </p>
        </div>
        {cls.students === 0 && (
          <Button
            variant="ghost"
            size="icon"
            className="size-9 text-destructive"
            aria-label={t('classes.removeClass', { cls: cls.name })}
            onClick={() =>
              void confirmAction({
                tone: 'danger',
                title: t('classes.removeClass', { cls: cls.name }),
                description: t('classes.removeClassDesc'),
                confirmLabel: t('roster.remove'),
                action: () => removeClass.mutateAsync(cls._id),
                successTitle: t('classes.classRemoved'),
              })
            }
          >
            <IconTrash />
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {cls.sections.length > 0 ? (
          <ul className="divide-y rounded-xl border">
            {cls.sections.map((s) => (
              <li key={s.name} className="flex items-center gap-2 pr-2">
                <Link to={sectionPath(cls._id, s.name)} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 hover:bg-accent/60">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/8 text-base font-bold text-primary">{s.name}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-brand-navy">{t('roster.sectionN', { section: s.name })}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t('classes.sectionInfo', { count: s.students, photos: s.withPhoto })}
                    </span>
                  </span>
                  <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
                <Button variant="outline" size="sm" onClick={() => onShare(s.name)} aria-label={t('classes.teacherLinkFor', { cls: cls.name, section: s.name })}>
                  <IconLink /> <span className="hidden sm:inline">{t('classes.teacherLink')}</span>
                </Button>
                {s.students === 0 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-destructive"
                    aria-label={t('classes.removeSection', { section: s.name })}
                    onClick={() =>
                      void confirmAction({
                        tone: 'danger',
                        title: t('classes.removeSection', { section: s.name }),
                        description: t('classes.removeSectionDesc'),
                        confirmLabel: t('roster.remove'),
                        action: () => removeSection.mutateAsync({ classId: cls._id, name: s.name }),
                        successTitle: t('classes.sectionRemoved'),
                      })
                    }
                  >
                    <IconTrash />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">{t('classes.noSections')}</p>
        )}
        {cls.noSection > 0 && <p className="text-xs text-muted-foreground">{t('classes.noSectionCount', { count: cls.noSection })}</p>}
        <form onSubmit={add} className="flex gap-2">
          <Input
            value={section}
            onChange={(e) => setSection(e.target.value)}
            maxLength={40}
            placeholder={t('classes.newSection')}
            aria-label={t('classes.newSectionFor', { cls: cls.name })}
            className="h-10"
          />
          <Button type="submit" variant="outline" className="h-10 shrink-0" disabled={!section.trim() || addSection.isPending}>
            <IconPlus /> {t('classes.addSection')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

/**
 * Adding students by hand: create a class, add its sections, then open a section to fill in its
 * students. Each section has its own page and a link for its class teacher.
 */
export default function ClassesPage() {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useClasses();
  const [sharing, setSharing] = useState<{ cls: string; section: string } | null>(null);
  useDocumentTitle(t('classes.title'));

  return (
    <div className="container-page py-8 sm:py-10">
      <PageNav items={[{ label: t('nav.dashboard'), to: '/institution' }, { label: t('roster.title'), to: '/institution/students' }, { label: t('classes.title') }]} />
      <PageBanner className="mb-6" icon={<IconSchool />} title={t('classes.title')} description={t('classes.subtitle')} />

      <FormStep />
      <CreateClassForm />

      {isLoading ? (
        <PageLoader />
      ) : error || !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data.classes.length === 0 ? (
        <EmptyState icon={<IconUsers />} title={t('classes.empty')} description={t('classes.emptyDesc')} />
      ) : (
        <>
          {data.noClass > 0 && (
            <p className="mb-4 text-sm text-muted-foreground">
              {t('classes.noClassCount', { count: data.noClass })}{' '}
              <Link to="/institution/students" className="font-medium text-primary underline">
                {t('roster.title')}
              </Link>
            </p>
          )}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {data.classes.map((c) => (
              <ClassCard key={c._id} cls={c} onShare={(section) => setSharing({ cls: c.name, section })} />
            ))}
          </div>
        </>
      )}

      {sharing && <ShareLinkDialog kind="student" cls={sharing.cls} section={sharing.section} modes={['teacher', 'self', 'photos']} onClose={() => setSharing(null)} />}
    </div>
  );
}
