import { IconCamera, IconCopy, IconId, IconLink, IconPencil, IconPlus, IconTrash, IconUsers } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { confirmAction } from '@/components/common/confirm-dialog';
import { PageBanner } from '@/components/common/page-banner';
import { PageNav } from '@/components/common/page-nav';
import { EmptyState, ErrorState, PageLoader } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useClasses, useDeletePerson, useRoster, type Person } from '@/features/roster/api';
import { PersonDialog } from '@/features/roster/person-dialog';
import { PersonThumb } from '@/features/roster/person-thumb';
import { PhotoDialog } from '@/features/roster/photo-dialog';
import { ShareLinkDialog } from '@/features/roster/share-link-dialog';
import { useDocumentTitle } from '@/hooks/use-document-title';

/** One section's students: add them one by one, take photos, or send the class teacher a link. */
export default function SectionPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { classId = '', section = '' } = useParams();
  const classes = useClasses();
  const roster = useRoster('student');
  const remove = useDeletePerson();
  const [editing, setEditing] = useState<Person | null | 'new'>(null);
  const [photoFor, setPhotoFor] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const cls = classes.data?.classes.find((c) => c._id === classId);
  const scope = cls ? `${cls.name}-${section}` : section;
  useDocumentTitle(t('classes.sectionTitle', { cls: cls?.name ?? '', section }));

  const people = useMemo(
    () => (roster.data?.items ?? []).filter((p) => cls && p.class === cls.name && p.section === section),
    [roster.data, cls, section],
  );

  if (classes.isLoading || roster.isLoading) return <PageLoader />;
  if (classes.error || roster.error) {
    return <ErrorState error={classes.error ?? roster.error} onRetry={() => void Promise.all([classes.refetch(), roster.refetch()])} />;
  }
  if (!cls || !cls.sections.some((s) => s.name === section)) {
    return (
      <div className="container-page py-10">
        <EmptyState
          icon={<IconUsers />}
          title={t('classes.notFound')}
          action={<Button onClick={() => navigate('/institution/students/classes')}>{t('classes.title')}</Button>}
        />
      </div>
    );
  }

  const done = people.filter((p) => p.hasPhoto).length;
  const firstMissing = people.find((p) => !p.hasPhoto);
  const place = { cls: cls.name, section };

  const orderCards = () =>
    navigate(
      `/institution/orders/new?${new URLSearchParams({
        product: 'student-id-card',
        qty: String(people.length),
        note: t('roster.cardsNote', { scope: t('roster.scopeClass', { cls: scope }), count: people.length }),
      })}`,
    );

  const copyPageLink = () => void navigator.clipboard.writeText(window.location.href).then(() => toast.success(t('photoLink.copied')));

  const confirmRemove = (p: Person) =>
    void confirmAction({
      tone: 'danger',
      title: t('roster.removeTitle', { name: p.name }),
      description: t('roster.removeDesc', { code: p.code }),
      confirmLabel: t('roster.remove'),
      action: () => remove.mutateAsync(p._id),
      successTitle: t('roster.removed'),
    });

  return (
    <div className="container-page py-8 sm:py-10">
      <PageNav
        items={[
          { label: t('nav.dashboard'), to: '/institution' },
          { label: t('roster.title'), to: '/institution/students' },
          { label: t('classes.title'), to: '/institution/students/classes' },
          { label: t('classes.classSection', { cls: cls.name, section }) },
        ]}
      />
      <PageBanner
        className="mb-6"
        icon={<IconUsers />}
        eyebrow={t('roster.classN', { cls: cls.name })}
        title={t('roster.sectionN', { section })}
        description={t('classes.sectionDesc')}
        actions={
          <>
            <Button variant="outline" onClick={() => setSharing(true)}>
              <IconLink /> {t('classes.teacherLink')}
            </Button>
            <Button variant="outline" onClick={copyPageLink}>
              <IconCopy /> {t('classes.copyPageLink')}
            </Button>
            {people.length > 0 && (
              <Button variant="navy" onClick={orderCards}>
                <IconId /> {t('roster.orderCards', { count: people.length })}
              </Button>
            )}
            <Button variant="brand" onClick={() => setEditing('new')}>
              <IconPlus /> {t('roster.addStudent')}
            </Button>
          </>
        }
      />

      {people.length === 0 ? (
        <EmptyState
          icon={<IconUsers />}
          title={t('classes.sectionEmpty')}
          description={t('classes.sectionEmptyDesc')}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="brand" onClick={() => setEditing('new')}>
                <IconPlus /> {t('roster.addStudent')}
              </Button>
              <Button variant="outline" onClick={() => setSharing(true)}>
                <IconLink /> {t('classes.teacherLink')}
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <Card className="mb-5 py-4">
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex-1">
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold text-brand-navy">{t('roster.photoProgress', { done, total: people.length })}</span>
                  <span className="text-muted-foreground">{t('roster.missingCount', { count: people.length - done })}</span>
                </div>
                <Progress value={(done / people.length) * 100} />
              </div>
              {firstMissing && (
                <Button variant="navy" onClick={() => setPhotoFor(firstMissing._id)}>
                  <IconCamera /> {t('roster.takePhotos')}
                </Button>
              )}
            </CardContent>
          </Card>

          <ul className="grid gap-2 md:grid-cols-2">
            {people.map((p) => (
              <li key={p._id} className="flex items-center gap-3 rounded-xl bg-card p-2.5 shadow-card">
                <PersonThumb person={p} onClick={() => setPhotoFor(p._id)} className="w-12" />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEditing(p)}>
                  <p className="truncate font-semibold text-brand-navy">{p.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[p.rollNo && `${t('roster.roll')} ${p.rollNo}`, p.fatherName, p.dob].filter(Boolean).join(' · ')}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">{p.code}</p>
                </button>
                <Button variant="ghost" size="icon" className="size-9" onClick={() => setEditing(p)} aria-label={t('roster.edit')}>
                  <IconPencil />
                </Button>
                <Button variant="ghost" size="icon" className="size-9 text-destructive" onClick={() => confirmRemove(p)} aria-label={t('roster.remove')}>
                  <IconTrash />
                </Button>
              </li>
            ))}
          </ul>

          <Button variant="outline" className="mt-4 w-full border-dashed" onClick={() => setEditing('new')}>
            <IconPlus /> {t('classes.addToSection', { cls: cls.name, section })}
          </Button>
        </>
      )}

      {editing && <PersonDialog kind="student" person={editing === 'new' ? null : editing} place={place} onClose={() => setEditing(null)} />}
      {sharing && <ShareLinkDialog kind="student" cls={cls.name} section={section} modes={['teacher', 'self', 'photos']} onClose={() => setSharing(false)} />}
      {photoFor && <PhotoDialog people={people} personId={photoFor} onPersonChange={setPhotoFor} onClose={() => setPhotoFor(null)} />}
    </div>
  );
}
