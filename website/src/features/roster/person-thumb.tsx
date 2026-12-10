import { IconCamera } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { Person } from './api';

/** A person's photo (or an empty slot) that opens the camera/upload dialog. */
export function PersonThumb({ person, onClick, className }: { person: Person; onClick: () => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t(person.hasPhoto ? 'roster.changePhoto' : 'roster.addPhoto', { name: person.name })}
      className={cn(
        'group relative grid aspect-[3/4] w-10 shrink-0 place-items-center overflow-hidden rounded-md shadow-card',
        person.hasPhoto ? 'bg-muted' : 'border-dashed border-primary/50 bg-primary/5 text-primary',
        className,
      )}
    >
      {person.photoUrl ? <img src={person.photoUrl} alt="" loading="lazy" className="size-full object-cover" /> : <IconCamera className="size-4" />}
      <span className="absolute inset-0 hidden place-items-center bg-black/40 text-white group-hover:grid">
        <IconCamera className="size-4" />
      </span>
    </button>
  );
}
