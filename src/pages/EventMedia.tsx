import { useEffect, useState, useRef, useCallback } from 'react';
import { Play, X, Film, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useReveal } from '@/lib/hooks';
import { api } from '@/lib/api';

interface EventPhoto {
  id: number | string;
  src: string;
  caption: string;
  event_name?: string;
  year?: number;
}

const EVENT_MEDIA = [
  {
    id: 1,
    title: 'Jamshedpur Night Run 2024 – Highlights',
    event: 'Jamshedpur Night Run',
    year: 2024,
    type: 'video',
    thumbnail: '',
    duration: '4:32',
    description: 'Relive the electrifying atmosphere of our flagship night run with 10,000+ participants.',
  },
  {
    id: 2,
    title: 'Marathon Finish Line Moments 2024',
    event: 'Jamshedpur Marathon',
    year: 2024,
    type: 'video',
    thumbnail: '',
    duration: '6:15',
    description: 'The raw emotion of crossing the finish line — tears, smiles, and pure triumph.',
  },
  {
    id: 3,
    title: 'Cyclothon 2024 – Full Ride',
    event: 'Active Forever Cyclothon',
    year: 2024,
    type: 'video',
    thumbnail: '',
    duration: '8:02',
    description: 'Follow our riders through the scenic streets of Jamshedpur in this epic cyclothon.',
  },
  {
    id: 4,
    title: 'Yoga Day Celebration 2024',
    event: 'International Yoga Day',
    year: 2024,
    type: 'video',
    thumbnail: '',
    duration: '5:44',
    description: 'Thousands gather for a sunrise yoga session at Jubilee Park.',
  },
  {
    id: 5,
    title: 'Half Marathon 2023 – Race Day Film',
    event: 'Jamshedpur Half Marathon',
    year: 2023,
    type: 'video',
    thumbnail: '',
    duration: '7:20',
    description: 'A cinematic recap of our half marathon featuring elite and amateur runners alike.',
  },
  {
    id: 6,
    title: 'Dream Run 2023 – Family Moments',
    event: 'Dream Run',
    year: 2023,
    type: 'video',
    thumbnail: '',
    duration: '3:58',
    description: 'Families, kids, and first-timers share the joy of running together.',
  },
];

export default function EventMedia() {
  const [activeTab, setActiveTab] = useState<'videos' | 'photos'>('videos');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [photos, setPhotos] = useState<EventPhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(true);

  const { ref, visible } = useReveal<HTMLDivElement>();
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    api
      .from('event_media')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          console.error('Could not load event media:', error);
          setLoadingPhotos(false);
          return;
        }
        setPhotos((data || []).map((image: {
          id: string;
          image_url: string;
          caption: string | null;
          event_name: string | null;
          year: number;
        }) => ({
          id: image.id,
          src: image.image_url,
          caption: image.caption || image.event_name || 'Event photo',
          event_name: image.event_name || '',
          year: image.year,
        })));
        setLoadingPhotos(false);
      });
  }, []);

  const closeLightbox = () => setLightboxIndex(null);
  const prevPhoto = useCallback(() => {
    setLightboxIndex((prev) => (prev === null || photos.length === 0 ? null : (prev - 1 + photos.length) % photos.length));
  }, [photos.length]);
  const nextPhoto = useCallback(() => {
    setLightboxIndex((prev) => (prev === null || photos.length === 0 ? null : (prev + 1) % photos.length));
  }, [photos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') nextPhoto();
      if (e.key === 'ArrowLeft') prevPhoto();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, nextPhoto, prevPhoto]);

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Page Title */}
      <div className="bg-white pt-6 sm:pt-8 pb-4">
        <div className="container-max">
          <span className="eyebrow text-amber-600 mb-2">
            <Film className="h-4 w-4" /> News & Media
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-ink-950 font-display">Event Media</h1>
          <p className="mt-1.5 sm:mt-2 text-sm sm:text-base text-ink-500 max-w-2xl">
            Watch highlights, race films, and photos from all Active Forever events.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-ink-100 sticky top-16 lg:top-20 z-40">
        <div className="container-max flex gap-2 py-2.5">
          {(['videos', 'photos'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex-1 sm:flex-initial min-h-[44px] px-5 sm:px-6 py-2.5 rounded-xl font-semibold text-sm capitalize transition-all ${
                activeTab === tab
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-ink-500 hover:bg-ink-50 hover:text-ink-800'
              }`}
            >
              {tab === 'videos' ? '🎬 Videos' : '🖼️ Photos'}
            </button>
          ))}
        </div>
      </div>

      <div ref={ref} className={`container-max py-8 sm:py-12 reveal ${visible ? 'is-visible' : ''}`}>
        {/* Videos Grid */}
        {activeTab === 'videos' && (
          <>
            <div className="flex items-center gap-3 mb-6 sm:mb-8">
              <span className="eyebrow"><Film className="h-4 w-4" /> Event Films</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 lg:gap-8">
              {EVENT_MEDIA.map((media) => (
                <div
                  key={media.id}
                  className="card overflow-hidden group cursor-pointer hover:shadow-card-hover hover:-translate-y-1 transition-all duration-300"
                  onClick={() => setPlayingId(playingId === media.id ? null : media.id)}
                >
                  <div className="relative aspect-[16/10] sm:aspect-auto sm:h-48 overflow-hidden bg-ink-900">
                    {media.thumbnail && (
                      <img
                        src={media.thumbnail}
                        alt={media.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                        loading="lazy"
                      />
                    )}
                    <div className="absolute inset-0 bg-ink-950/40 group-hover:bg-ink-950/60 transition-colors flex items-center justify-center">
                      <div className="h-14 w-14 rounded-full bg-white/20 backdrop-blur-sm border border-white/40 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Play className="h-6 w-6 text-white fill-white ml-0.5" />
                      </div>
                    </div>
                    {/* Duration badge */}
                    <span className="absolute bottom-3 right-3 bg-ink-950/80 text-white text-xs font-semibold px-2 py-1 rounded-lg">
                      {media.duration}
                    </span>
                    {/* Year badge */}
                    <span className="absolute top-3 left-3 bg-amber-500 text-white text-xs font-bold px-2 py-1 rounded-lg flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> {media.year}
                    </span>
                  </div>
                  <div className="p-4 sm:p-5">
                    <span className="text-xs font-semibold text-amber-600 uppercase tracking-wide">{media.event}</span>
                    <h3 className="text-ink-900 font-display font-bold mt-1 mb-2">{media.title}</h3>
                    <p className="text-sm text-ink-500 leading-relaxed">{media.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Photos Grid */}
        {activeTab === 'photos' && (
          <>
            <div className="flex items-center gap-3 mb-6 sm:mb-8">
              <span className="eyebrow">🖼️ Event Photos</span>
            </div>
            {loadingPhotos ? (
              <div className="flex justify-center py-12">
                <div className="h-8 w-8 rounded-full border-4 border-amber-500 border-t-transparent animate-spin" />
              </div>
            ) : photos.length === 0 ? (
              <div className="card p-8 sm:p-10 text-center text-ink-500">
                No event photos uploaded yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {photos.map((photo, i) => (
                  <button
                    key={`${photo.id}-${i}`}
                    type="button"
                    onClick={() => setLightboxIndex(i)}
                    className="group relative overflow-hidden rounded-2xl aspect-[4/3] sm:aspect-auto sm:h-48 w-full hover:shadow-card-hover transition-all text-left"
                  >
                    <img
                      src={photo.src}
                      alt={photo.caption}
                      className="h-full w-full object-cover transition-transform duration-500 lg:group-hover:scale-110"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink-950/75 via-ink-950/10 to-transparent lg:bg-none lg:bg-ink-950/0 lg:group-hover:bg-ink-950/50 transition-colors" />
                    {photo.caption && (
                      <p className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-3 sm:left-3 sm:right-3 text-white text-[11px] sm:text-xs font-semibold line-clamp-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                        {photo.caption}
                      </p>
                    )}
                    {photo.year && (
                      <span className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 bg-ink-950/70 text-white text-[11px] sm:text-xs font-semibold px-2 py-0.5 sm:py-1 rounded-lg">
                        {photo.year}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Photo Lightbox */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Event photo viewer"
          className="fixed inset-0 z-[100] bg-ink-950/95 flex flex-col items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          onClick={closeLightbox}
          onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            if (dx > 50) prevPhoto();
            else if (dx < -50) nextPhoto();
            touchStartX.current = null;
          }}
        >
          <button
            type="button"
            aria-label="Close lightbox"
            onClick={(e) => { e.stopPropagation(); closeLightbox(); }}
            className="absolute top-4 right-4 sm:top-6 sm:right-6 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <X className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={(e) => { e.stopPropagation(); prevPhoto(); }}
            className="hidden sm:flex absolute left-4 md:left-6 top-1/2 -translate-y-1/2 h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <img
            src={photos[lightboxIndex].src}
            alt={photos[lightboxIndex].caption}
            className="max-h-[70dvh] sm:max-h-[78dvh] max-w-[94vw] sm:max-w-[78vw] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            aria-label="Next photo"
            onClick={(e) => { e.stopPropagation(); nextPhoto(); }}
            className="hidden sm:flex absolute right-4 md:right-6 top-1/2 -translate-y-1/2 h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
          <div className="mt-4 sm:mt-5 flex flex-col items-center gap-3 text-center max-w-md px-4" onClick={(e) => e.stopPropagation()}>
            <p className="text-white text-xs sm:text-sm font-medium">{photos[lightboxIndex].caption}</p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                aria-label="Previous photo"
                onClick={prevPhoto}
                className="sm:hidden flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white active:bg-white/20"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <p className="text-ink-300 text-xs font-medium">{lightboxIndex + 1} / {photos.length}</p>
              <button
                type="button"
                aria-label="Next photo"
                onClick={nextPhoto}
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
