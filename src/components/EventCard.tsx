import { Link } from 'react-router-dom';
import { Calendar, ArrowRight } from 'lucide-react';
import type { EventObj } from '@/types';

function formatEventDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function EventCard({ event }: { event: EventObj }) {
  const categoryCount = event.categories?.length || 0;

  return (
    <Link
      to={`/events/${event.slug}`}
      className="group flex flex-col h-full bg-white rounded-2xl border border-ink-100/90 hover:border-ink-200 shadow-[0_1px_3px_0_rgba(14,26,48,0.03),0_4px_12px_0_rgba(14,26,48,0.02)] hover:shadow-[0_10px_25px_-5px_rgba(14,26,48,0.08),0_4px_10px_-2px_rgba(14,26,48,0.03)] hover:-translate-y-0.5 transition-all duration-300 overflow-hidden"
    >
      {/* 1. Event Image: Fixed aspect ratio, object-fit cover, aligned with top corners */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-ink-100/70">
        {event.banner_image ? (
          <img
            src={event.banner_image}
            alt={event.name}
            className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-ink-900 via-ink-800 to-ink-900 flex items-center justify-center">
            <Calendar className="h-8 w-8 text-amber-400/60" />
          </div>
        )}
      </div>

      {/* 2. Event Information: Consistent padding and aligned slots */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between">
        <div>
          {/* Location Kicker: Clean uppercase editorial typography */}
          <div className="h-4 flex items-center mb-1.5">
            <p
              className="text-[11px] font-semibold tracking-wider uppercase text-ink-400 truncate"
              title={event.city}
            >
              {event.city}
            </p>
          </div>

          {/* Event Title */}
          <h3
            className="font-display font-bold text-base sm:text-[17px] text-ink-950 group-hover:text-amber-600 transition-colors leading-snug line-clamp-2 mb-2"
            title={event.name}
          >
            {event.name}
          </h3>

          {/* Event Date: Clean, understated format without loud badges */}
          <div className="flex items-center gap-1.5 text-xs text-ink-500 font-medium">
            <Calendar className="h-3.5 w-3.5 text-ink-400 shrink-0" />
            <span>{formatEventDate(event.date)}</span>
          </div>
        </div>

        {/* 3. Card Footer: Subtle divider, understated categories, elegant View Details */}
        <div className="mt-4 pt-3.5 border-t border-ink-100/70 flex items-center justify-between">
          <span className="text-xs font-medium text-ink-400">
            {categoryCount} {categoryCount === 1 ? 'Category' : 'Categories'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 group-hover:text-amber-700 transition-colors">
            <span>View Details</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}
