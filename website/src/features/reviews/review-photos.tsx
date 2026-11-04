import { IconCamera, IconChevronLeft, IconChevronRight, IconX } from '@tabler/icons-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Spinner } from '@/components/common/states';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { uploadFile } from '@/features/uploads/upload-file';
import { cn } from '@/lib/utils';
import type { ReviewPhoto } from '@/types/api';

export const MAX_REVIEW_PHOTOS = 5;
const MAX_BYTES = 5 * 1024 * 1024;
/** Longest side after shrinking: sharp on any screen, light on mobile data. */
const MAX_SIDE = 1600;

/** Phone photos are often 4–10 MB; send a resized JPEG instead (the original if the browser can't). */
async function shrinkPhoto(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'review.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}

/** A photo in the form: uploaded (has `file`) or still uploading (local preview only). */
export type DraftPhoto = ReviewPhoto | { key: string; url: string; uploading: true };

export const isUploaded = (p: DraftPhoto): p is ReviewPhoto => !('uploading' in p);

/** Thumbnails of the review's photos with an "Add photo" tile; each pick uploads straight away. */
export function ReviewPhotoPicker({ photos, onChange }: { photos: DraftPhoto[]; onChange: (update: (prev: DraftPhoto[]) => DraftPhoto[]) => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const room = MAX_REVIEW_PHOTOS - photos.length;

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (files.length > room) toast.error(t('reviews.photosMax', { count: MAX_REVIEW_PHOTOS }));
    for (const file of files.slice(0, room)) {
      if (!file.type.startsWith('image/')) {
        toast.error(t('reviews.photoInvalid'));
        continue;
      }
      const key = crypto.randomUUID();
      const preview = URL.createObjectURL(file);
      onChange((prev) => [...prev, { key, url: preview, uploading: true }]);
      void (async () => {
        try {
          const small = await shrinkPhoto(file);
          if (small.size > MAX_BYTES) throw new Error('too large');
          const uploaded = await uploadFile(small, { purpose: 'review' });
          onChange((prev) => prev.map((p) => ('key' in p && p.key === key ? { file: uploaded._id, url: uploaded.publicUrl ?? preview } : p)));
        } catch {
          toast.error(t('reviews.photoFailed'));
          onChange((prev) => prev.filter((p) => !('key' in p && p.key === key)));
        }
      })();
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((p) => (
        <div key={isUploaded(p) ? p.file : p.key} className="relative size-20 overflow-hidden rounded-xl border bg-secondary">
          <img src={p.url} alt="" className={cn('size-full object-cover', !isUploaded(p) && 'opacity-50')} />
          {isUploaded(p) ? (
            <button
              type="button"
              onClick={() => onChange((prev) => prev.filter((x) => !isUploaded(x) || x.file !== p.file))}
              className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
              aria-label={t('common.remove')}
            >
              <IconX className="size-3.5" />
            </button>
          ) : (
            <span className="absolute inset-0 grid place-items-center">
              <Spinner className="size-5 text-brand-navy" />
            </span>
          )}
        </div>
      ))}
      {room > 0 && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex size-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed bg-card text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          <IconCamera className="size-5" />
          {t('reviews.addPhoto')}
        </button>
      )}
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} />
    </div>
  );
}

/** A review's photos as small tiles; tapping one opens it full size, with arrows between them. */
export function ReviewPhotoStrip({ photos }: { photos: ReviewPhoto[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<number | null>(null);
  if (!photos.length) return null;
  const step = (d: number) => setOpen((i) => (i === null ? i : (i + d + photos.length) % photos.length));

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {photos.map((p, i) => (
          <button
            key={p.file}
            type="button"
            onClick={() => setOpen(i)}
            className="size-16 overflow-hidden rounded-lg border bg-secondary transition-opacity hover:opacity-85 sm:size-20"
            aria-label={t('reviews.viewPhoto', { n: i + 1 })}
          >
            <img src={p.url} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        ))}
      </div>
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogTitle className="sr-only">{t('reviews.photos')}</DialogTitle>
          {open !== null && (
            <div className="relative">
              <img src={photos[open]!.url} alt="" className="mx-auto max-h-[75dvh] w-auto rounded-xl object-contain" />
              {photos.length > 1 && (
                <>
                  <button type="button" onClick={() => step(-1)} className="absolute top-1/2 left-2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white hover:bg-black/75" aria-label={t('reviews.prevPhoto')}>
                    <IconChevronLeft className="size-5" />
                  </button>
                  <button type="button" onClick={() => step(1)} className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white hover:bg-black/75" aria-label={t('reviews.nextPhoto')}>
                    <IconChevronRight className="size-5" />
                  </button>
                  <p className="mt-2 text-center text-xs text-muted-foreground tabular-nums">
                    {open + 1} / {photos.length}
                  </p>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
