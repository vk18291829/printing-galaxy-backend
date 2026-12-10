import { IconBrandWhatsapp, IconCamera, IconCopy, IconLink, IconTrash, IconUser, IconUsersGroup } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { confirmAction } from '@/components/common/confirm-dialog';
import { Spinner } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api, getErrorMessage } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { LINK_HOURS, useRosterForm, type LinkMode, type PersonKind } from './api';

interface RosterLink {
  _id: string;
  label: string;
  mode?: LinkMode;
  expiresAt: string;
  photosTaken: number;
  peopleAdded?: number;
  token?: string;
}

const linkUrl = (token: string) => `${window.location.origin}/p/${token}`;
const MODE_ICON: Record<LinkMode, ReactNode> = { photos: <IconCamera />, teacher: <IconUsersGroup />, self: <IconUser /> };

/**
 * Share a link, no account needed. The school chooses who fills it in and how long it works:
 *  - teacher: a class teacher adds one section's students and their photos
 *  - self: each student (or staff member) fills in only their own details, from the school's form
 *  - photos: a teacher photographs people already on the list
 * Links can be switched off here at any time.
 */
export function ShareLinkDialog({
  kind,
  cls,
  section,
  modes,
  onClose,
}: {
  kind: PersonKind;
  cls?: string;
  section?: string;
  /** The kinds of link offered here, first one picked. */
  modes?: LinkMode[];
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const offered = (modes ?? ['photos']).filter((m) => m !== 'teacher' || (kind === 'student' && cls && section));
  const [mode, setMode] = useState<LinkMode>(offered[0] ?? 'photos');
  const [hours, setHours] = useState<number>(168);
  const [created, setCreated] = useState<RosterLink | null>(null);
  const form = useRosterForm(kind);
  const links = useQuery({ queryKey: ['roster-links'], queryFn: async () => (await api.get<RosterLink[]>('/institution/roster/links')).data });
  const create = useMutation({
    mutationFn: async () => (await api.post<RosterLink>('/institution/roster/links', { kind, class: cls, section, mode, hours })).data,
    onSuccess: (link) => {
      setCreated(link);
      void queryClient.invalidateQueries({ queryKey: ['roster-links'] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  const revoke = useMutation({
    mutationFn: (id: string) => api.delete(`/institution/roster/links/${id}`),
    onSuccess: () => {
      toast.success(t('photoLink.revoked'));
      void queryClient.invalidateQueries({ queryKey: ['roster-links'] });
    },
  });

  const scope = kind === 'staff' ? t('roster.scopeStaff') : cls ? t('roster.scopeClass', { cls: `${cls}${section ? `-${section}` : ''}` }) : t('roster.scopeAll');
  const url = created?.token ? linkUrl(created.token) : null;
  const message = url ? t(`links.message.${mode}`, { scope, url }) : '';
  const usesForm = mode !== 'photos';

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[95dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-brand-navy">{t('links.title', { scope })}</DialogTitle>
          <DialogDescription>{t('links.desc')}</DialogDescription>
        </DialogHeader>

        {url ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-muted/50 p-3 font-mono text-xs break-all shadow-card">{url}</div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success(t('photoLink.copied')))}>
                <IconCopy /> {t('photoLink.copy')}
              </Button>
              <Button className="bg-[#25D366] text-white hover:bg-[#1ebe5b]" asChild>
                <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
                  <IconBrandWhatsapp /> WhatsApp
                </a>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('links.worksUntil', { date: formatDate(created!.expiresAt, i18n.language) })} {t('photoLink.onlyOnce')}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {offered.length > 1 && (
              <fieldset className="space-y-2">
                <legend className="mb-1.5 text-sm font-semibold text-brand-navy">{t('links.whoFills')}</legend>
                {offered.map((m) => (
                  <label
                    key={m}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition-colors',
                      mode === m ? 'border-primary bg-primary/5' : 'hover:bg-accent/50',
                    )}
                  >
                    <input type="radio" name="link-mode" className="sr-only" checked={mode === m} onChange={() => setMode(m)} />
                    <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg [&_svg]:size-5', mode === m ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                      {MODE_ICON[m]}
                    </span>
                    <span>
                      <span className="block font-semibold text-brand-navy">{t(`links.mode.${m}.${kind}`)}</span>
                      <span className="block text-muted-foreground">{t(`links.modeDesc.${m}.${kind}`)}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="link-hours">{t('links.validFor')}</Label>
              <Select value={String(hours)} onValueChange={(v) => setHours(Number(v))}>
                <SelectTrigger id="link-hours" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LINK_HOURS.map((h) => (
                    <SelectItem key={h} value={String(h)}>
                      {h < 24 ? t('links.hours', { count: h }) : t('links.days', { count: h / 24 })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {usesForm && form.data && (
              <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
                {form.data.saved ? t('links.formSaved', { count: form.data.fields.length }) : t('links.formDefault')}{' '}
                <Link to={`/institution/students/form?kind=${kind}`} className="font-medium text-primary underline" onClick={onClose}>
                  {t('links.editForm')}
                </Link>
              </p>
            )}

            <Button variant="brand" size="lg" className="w-full" onClick={() => create.mutate()} disabled={create.isPending}>
              {create.isPending ? <Spinner className="size-4 text-current" /> : <IconLink />} {t('links.create')}
            </Button>
          </div>
        )}

        {(links.data?.length ?? 0) > 0 && (
          <div>
            <p className="mb-2 text-sm font-semibold text-brand-navy">{t('photoLink.active')}</p>
            <ul className="divide-y rounded-xl text-sm shadow-card">
              {links.data!.map((l) => (
                <li key={l._id} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {l.label} · {t(`links.short.${l.mode ?? 'photos'}`)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t('links.info', { added: l.peopleAdded ?? 0, photos: l.photosTaken, date: formatDate(l.expiresAt, i18n.language) })}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={() =>
                      void confirmAction({
                        tone: 'danger',
                        title: t('confirm.revokeLinkTitle'),
                        description: t('confirm.revokeLinkDesc', { label: l.label }),
                        confirmLabel: t('photoLink.revoke'),
                        action: () => revoke.mutateAsync(l._id),
                      })
                    }
                    disabled={revoke.isPending}
                  >
                    <IconTrash /> {t('photoLink.revoke')}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
