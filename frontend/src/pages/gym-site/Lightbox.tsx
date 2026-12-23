import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { ImageCarousel, type CarouselImage } from '../../components/ImageCarousel';

export default function Lightbox({ images, start, onClose }: { images: CarouselImage[]; start: number; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return createPortal(
    <div role="dialog" aria-modal aria-label="Gym photos" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4">
      <button type="button" autoFocus aria-label="Close gallery" onClick={onClose} className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 text-white hover:bg-white/10">
        <X className="h-5 w-5" />
      </button>
      <ImageCarousel images={images} startIndex={start} fit="contain" className="h-[75vh] w-full max-w-5xl bg-transparent!" />
    </div>,
    document.body,
  );
}
