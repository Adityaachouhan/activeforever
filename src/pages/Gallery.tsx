import { useState, useEffect, useRef, useCallback } from 'react';
import { X, ChevronLeft, ChevronRight, Images } from 'lucide-react';
import { useGalleryAlbums } from '@/lib/queries';

export default function Gallery() {
  const { albums, loading } = useGalleryAlbums();
  const [selectedAlbum, setSelectedAlbum] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  const currentAlbum = albums.find(a => a.id === selectedAlbum);
  const lightboxMedia = currentAlbum?.media || [];

  const openLightbox = (albumId: string, index: number) => {
    setSelectedAlbum(albumId);
    setLightboxIndex(index);
  };

  const nextImage = useCallback(() => {
    setLightboxIndex((prev) => (prev === null || lightboxMedia.length === 0 ? null : (prev + 1) % lightboxMedia.length));
  }, [lightboxMedia.length]);

  const prevImage = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null || lightboxMedia.length === 0 ? null : (prev - 1 + lightboxMedia.length) % lightboxMedia.length
    );
  }, [lightboxMedia.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') nextImage();
      if (e.key === 'ArrowLeft') prevImage();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, nextImage, prevImage]);

  return (
    <div className="min-h-screen bg-ink-50">
      <div className="container-max py-6 sm:py-10">
        <div className="mb-6 sm:mb-8">
          <span className="eyebrow text-amber-600 mb-2"><Images className="h-4 w-4" /> Past Events</span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-ink-950 font-display">Gallery</h1>
          <p className="mt-1.5 sm:mt-2 text-sm sm:text-base text-ink-500 max-w-2xl">
            Relive the moments from our events across the years — night runs, marathons, cyclothons, and more.
          </p>
        </div>
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
              <div key={i} className="aspect-[4/3] sm:h-48 rounded-2xl bg-ink-100 animate-pulse" />
            ))}
          </div>
        ) : albums.length === 0 ? (
          <div className="text-center py-16 sm:py-20">
            <Images className="h-12 w-12 text-ink-300 mx-auto mb-4" />
            <p className="text-ink-500 font-medium">No gallery items yet</p>
          </div>
        ) : (
          <div className="space-y-10 sm:space-y-12">
            {albums.map((album) => (
              <div key={album.id}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-6">
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-display font-bold text-ink-900">{album.name}</h2>
                    <p className="text-xs sm:text-sm text-ink-500">{album.event_name} · {album.year}</p>
                  </div>
                  <span className="badge bg-ink-100 text-ink-600 shrink-0">{album.media?.length || 0} photos</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {album.media?.map((media, i) => (
                    <button
                      key={media.id}
                      type="button"
                      onClick={() => openLightbox(album.id, i)}
                      className="group relative overflow-hidden rounded-2xl aspect-[4/3] sm:aspect-auto sm:h-48 w-full hover:shadow-card-hover transition-all text-left"
                    >
                      <img
                        src={media.url}
                        alt={media.caption}
                        className="h-full w-full object-cover transition-transform duration-500 lg:group-hover:scale-110"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-ink-950/75 via-ink-950/10 to-transparent lg:bg-none lg:bg-ink-950/0 lg:group-hover:bg-ink-950/40 transition-colors" />
                      {media.caption && (
                        <p className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-3 sm:left-3 sm:right-3 text-white text-[11px] sm:text-xs font-medium line-clamp-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                          {media.caption}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null && currentAlbum && lightboxMedia[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Gallery image viewer"
          className="fixed inset-0 z-[100] bg-ink-950/95 flex flex-col items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-fade-in"
          onClick={() => setLightboxIndex(null)}
          onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            if (dx > 50) prevImage();
            else if (dx < -50) nextImage();
            touchStartX.current = null;
          }}
        >
          <button
            type="button"
            aria-label="Close lightbox"
            onClick={(e) => { e.stopPropagation(); setLightboxIndex(null); }}
            className="absolute top-4 right-4 sm:top-6 sm:right-6 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <X className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>

          <button
            type="button"
            aria-label="Previous image"
            onClick={(e) => { e.stopPropagation(); prevImage(); }}
            className="hidden sm:flex absolute left-4 md:left-6 top-1/2 -translate-y-1/2 h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          <img
            src={lightboxMedia[lightboxIndex].url}
            alt={lightboxMedia[lightboxIndex].caption}
            className="max-h-[70dvh] sm:max-h-[78dvh] max-w-[94vw] sm:max-w-[78vw] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />

          <button
            type="button"
            aria-label="Next image"
            onClick={(e) => { e.stopPropagation(); nextImage(); }}
            className="hidden sm:flex absolute right-4 md:right-6 top-1/2 -translate-y-1/2 h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <ChevronRight className="h-6 w-6" />
          </button>

          <div className="mt-4 sm:mt-5 flex flex-col items-center gap-3 text-center max-w-md px-4" onClick={(e) => e.stopPropagation()}>
            <p className="text-white text-xs sm:text-sm font-medium">{lightboxMedia[lightboxIndex].caption}</p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                aria-label="Previous image"
                onClick={prevImage}
                className="sm:hidden flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white active:bg-white/20"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <p className="text-ink-300 text-xs font-medium">{lightboxIndex + 1} / {lightboxMedia.length}</p>
              <button
                type="button"
                aria-label="Next image"
                onClick={nextImage}
                className="sm:hidden flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white active:bg-white/20"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
