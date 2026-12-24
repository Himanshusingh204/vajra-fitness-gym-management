import { useId, useState } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import { uploadGymPhoto } from '../../api/gym.api';
import { errorText } from '../../utils/errorText';
import { samplePhoto, type PhotoKind } from '../../utils/samplePhoto';

type Props = { src?: string | null; name: string; kind: PhotoKind; className?: string };

/** An item's own photo, or a stand-in that suits its name. */
export default function ItemPhoto({ src, name, kind, className = 'h-12 w-12' }: Props) {
  const [broken, setBroken] = useState<string | null>(null);
  const sample = samplePhoto(name, kind);
  return (
    <span className={`photo-zoom block shrink-0 overflow-hidden rounded-lg bg-[var(--color-border)] ${className}`}>
      <img src={src && src !== broken ? src : sample} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => src && setBroken(src)} />
    </span>
  );
}

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type FieldProps = { value: string; onChange: (url: string) => void; name: string; kind: PhotoKind; gymId: string };

/** Shows the photo in a form, with a button to replace the stand-in. */
export function PhotoField({ value, onChange, name, kind, gymId }: FieldProps) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setProblem('Use a JPG, PNG or WebP picture.');
    if (file.size > 3 * 1024 * 1024) return setProblem('Use a picture smaller than 3 MB.');
    setProblem(null);
    setBusy(true);
    try {
      onChange(await uploadGymPhoto(gymId, file));
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-4">
      <ItemPhoto src={value} name={name} kind={kind} className="h-20 w-24" />
      <div className="min-w-0 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="btn-outline min-h-10 cursor-pointer px-3 text-sm has-focus-visible:ring-2 has-focus-visible:ring-[var(--color-ring)]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
            {busy ? 'Uploading…' : 'Change photo'}
            <input id={id} type="file" accept={TYPES.join(',')} className="sr-only" disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {value && <button type="button" className="min-h-10 px-2 font-semibold text-[var(--color-muted)] hover:text-[var(--color-primary)]" onClick={() => onChange('')}>Remove</button>}
        </div>
        {problem ? <p role="alert" className="mt-1 text-red-600 dark:text-red-400">{problem}</p> : <p className="mt-1 text-xs text-[var(--color-muted)]">{value ? 'Press save to keep it.' : 'Sample picture until you add yours.'}</p>}
      </div>
    </div>
  );
}
