import { Link, useParams } from 'react-router-dom';
import { Calendar, MapPin, Clock, Users, ArrowRight, CheckCircle, ChevronDown, ChevronUp, Medal, Shirt, Tag, Coffee } from 'lucide-react';
import { useState } from 'react';
import { useEvent } from '@/lib/queries';

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

const FAQS = [
  { q: 'Is there a cut-off time?', a: 'Yes, the course cut-off time varies by category. Please refer to the race category information page for details.' },
  { q: 'Are there baggage facilities?', a: 'Yes, baggage counters are available near the start area. You will receive a baggage tag with your BIB.' },
  { q: 'Can I transfer my registration to someone else?', a: 'No, entries are non-transferable as per our entry rules and regulations.' },
  { q: 'What is the refund policy?', a: 'Refunds are processed as per the refund policy. Please refer to the BIB Surrender section for details.' },
];

export default function EventDetail() {
  const { slug } = useParams();
  const { event, loading } = useEvent(slug);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  if (loading) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-amber-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-ink-900 mb-2">Event Not Found</h1>
          <Link to="/events" className="btn-primary">Back to Events</Link>
        </div>
      </div>
    );
  }

  const isRegistrationOpen = event.status === 'open';

  const registrationCard = (
    <div className="card p-6">
      <div className="mb-4">
        <span className={`badge ${isRegistrationOpen ? 'bg-green-100 text-green-700' : 'bg-ink-100 text-ink-500'}`}>
          {event.status === 'open' ? 'Registration Open' : event.status}
        </span>
      </div>
      <h3 className="text-lg font-display font-bold text-ink-900 mb-2">Register for this Event</h3>
      <p className="text-sm text-ink-500 mb-6">
        {isRegistrationOpen
          ? 'Complete your registration in a few simple steps.'
          : 'Registration is currently closed for this event.'}
      </p>

      {isRegistrationOpen ? (
        <Link
          to={`/register/${event.slug}`}
          className="btn-primary w-full mb-3"
        >
          Register Now <ArrowRight className="h-4 w-4" />
        </Link>
      ) : (
        <button disabled className="btn-primary w-full mb-3 opacity-50 cursor-not-allowed">
          Registration Closed
        </button>
      )}

      {event.reg_close_date && (
        <p className="text-xs text-ink-400 text-center">
          Closes on {formatDate(event.reg_close_date)}
        </p>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-ink-50">
      <div className={`container-max py-6 sm:py-10 ${isRegistrationOpen ? 'pb-24 lg:pb-10' : ''}`}>
        <div className="mb-6 sm:mb-8">
          <Link to="/events" className="text-sm font-medium text-ink-500 hover:text-amber-600 transition-colors mb-2.5 inline-flex items-center min-h-[36px]">
            ← All Events
          </Link>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold text-ink-950 font-display mb-3 sm:mb-4 max-w-3xl text-balance">
            {event.name}
          </h1>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs sm:text-sm text-ink-600">
            <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4 text-amber-500 shrink-0" /> {formatDate(event.date)}</span>
            <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-amber-500 shrink-0" /> {event.venue}, {event.city}</span>
            <span className="flex items-center gap-1.5"><Users className="h-4 w-4 text-amber-500 shrink-0" /> {event.categories?.length || 0} Categories</span>
          </div>
        </div>
        {/* Registration Card at top on mobile & tablet */}
        <div className="lg:hidden mb-6 sm:mb-8">
          {registrationCard}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-5 sm:space-y-8">
            {/* About */}
            <section className="card p-5 sm:p-6 lg:p-8">
              <h2 className="text-xl sm:text-2xl font-display font-bold text-ink-900 mb-3 sm:mb-4">About This Event</h2>
              <p className="text-sm sm:text-base text-ink-600 leading-relaxed">{event.description}</p>
            </section>

            {/* What You'll Get */}
            <section className="card p-5 sm:p-6 lg:p-8">
              <h2 className="text-xl sm:text-2xl font-display font-bold text-ink-900 mb-1.5 sm:mb-2">What You'll Get</h2>
              <p className="text-ink-500 text-xs sm:text-sm mb-5 sm:mb-6">Every registered participant receives the following exclusive goodies:</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                {/* Finisher Medal */}
                <div className="flex flex-col items-center text-center p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-amber-50 to-white border border-amber-100 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                  <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-amber-100 flex items-center justify-center mb-2.5 sm:mb-3">
                    <Medal className="h-5 w-5 sm:h-6 sm:w-6 text-amber-500" />
                  </div>
                  <span className="font-semibold text-ink-900 text-xs sm:text-sm">Finisher Medal</span>
                  <span className="text-[11px] sm:text-xs text-ink-400 mt-0.5 sm:mt-1">For every finisher</span>
                </div>
                {/* T-Shirt */}
                <div className="flex flex-col items-center text-center p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-teal-50 to-white border border-teal-100 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                  <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-teal-100 flex items-center justify-center mb-2.5 sm:mb-3">
                    <Shirt className="h-5 w-5 sm:h-6 sm:w-6 text-teal-600" />
                  </div>
                  <span className="font-semibold text-ink-900 text-xs sm:text-sm">T-Shirt</span>
                  <span className="text-[11px] sm:text-xs text-ink-400 mt-0.5 sm:mt-1">Official event tee</span>
                </div>
                {/* BIB */}
                <div className="flex flex-col items-center text-center p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-violet-50 to-white border border-violet-100 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                  <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-violet-100 flex items-center justify-center mb-2.5 sm:mb-3">
                    <Tag className="h-5 w-5 sm:h-6 sm:w-6 text-violet-600" />
                  </div>
                  <span className="font-semibold text-ink-900 text-xs sm:text-sm">BIB</span>
                  <span className="text-[11px] sm:text-xs text-ink-400 mt-0.5 sm:mt-1">Your race number</span>
                </div>
                {/* Refreshment */}
                <div className="flex flex-col items-center text-center p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-orange-50 to-white border border-orange-100 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                  <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-orange-100 flex items-center justify-center mb-2.5 sm:mb-3">
                    <Coffee className="h-5 w-5 sm:h-6 sm:w-6 text-orange-500" />
                  </div>
                  <span className="font-semibold text-ink-900 text-xs sm:text-sm">Refreshment</span>
                  <span className="text-[11px] sm:text-xs text-ink-400 mt-0.5 sm:mt-1">Post-race goodies</span>
                </div>
              </div>
            </section>

            {/* Categories */}
            <section className="card p-5 sm:p-6 lg:p-8">
              <h2 className="text-xl sm:text-2xl font-display font-bold text-ink-900 mb-4 sm:mb-6">Race Categories & Pricing</h2>
              <div className="space-y-3">
                {event.categories?.map((cat) => (
                  <div key={cat.id} className="flex items-start sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl border border-ink-100 hover:border-amber-200 hover:bg-amber-50/50 transition-all">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-ink-900 text-sm sm:text-base">{cat.name}</h3>
                      <p className="text-xs sm:text-sm text-ink-500">{cat.distance_km} km {cat.description && `· ${cat.description}`}</p>
                    </div>
                    <div className="text-right shrink-0">
                      {cat.price_inr > 0 ? (
                        <>
                          <div className="font-bold text-ink-900 text-sm sm:text-base">Rs. {cat.price_inr}</div>
                          {cat.virtual_price_inr > 0 && (
                            <div className="text-xs text-teal-600">Virtual: Rs. {cat.virtual_price_inr}</div>
                          )}
                        </>
                      ) : (
                        <div className="font-bold text-teal-600 text-sm sm:text-base">Free</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Rules */}
            <section className="card p-5 sm:p-6 lg:p-8">
              <h2 className="text-xl sm:text-2xl font-display font-bold text-ink-900 mb-4">Rules & Guidelines</h2>
              <ul className="space-y-3">
                {[
                  'Participants must carry a valid government-issued photo ID.',
                  'BIB must be worn on the front and visible at all times during the race.',
                  'Entries are non-transferable and non-refundable.',
                  'Participants must follow instructions of race officials and volunteers.',
                  'Hydration stations are available every 2 km along the route.',
                  'Medical support teams are stationed throughout the course.',
                ].map((rule, i) => (
                  <li key={i} className="flex items-start gap-3 text-ink-600">
                    <CheckCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                    <span className="text-sm">{rule}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* FAQs */}
            <section className="card p-5 sm:p-6 lg:p-8">
              <h2 className="text-xl sm:text-2xl font-display font-bold text-ink-900 mb-4 sm:mb-6">Frequently Asked Questions</h2>
              <div className="space-y-3">
                {FAQS.map((faq, i) => (
                  <div key={i} className="rounded-xl border border-ink-100 overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={openFaq === i}
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="flex w-full min-h-[44px] items-center justify-between gap-3 p-4 text-left hover:bg-ink-50 transition-colors"
                    >
                      <span className="font-semibold text-ink-800 text-sm">{faq.q}</span>
                      {openFaq === i ? <ChevronUp className="h-4 w-4 text-ink-400 shrink-0" /> : <ChevronDown className="h-4 w-4 text-ink-400 shrink-0" />}
                    </button>
                    {openFaq === i && (
                      <div className="px-4 pb-4 text-sm text-ink-600 animate-slide-down">{faq.a}</div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-6">
              {/* Registration Card (desktop) */}
              <div className="hidden lg:block">
                {registrationCard}
              </div>

              {/* Event Info */}
              <div className="card p-5 sm:p-6">
                <h3 className="text-lg font-display font-bold text-ink-900 mb-4">Event Information</h3>
                <div className="space-y-4 text-sm">
                  <div className="flex items-start gap-3">
                    <Calendar className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-ink-700">Date</div>
                      <div className="text-ink-500">{formatDate(event.date)}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <MapPin className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-ink-700">Venue</div>
                      <div className="text-ink-500">{event.venue}, {event.city}, {event.state}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Clock className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-ink-700">Event Type</div>
                      <div className="text-ink-500 capitalize">{event.event_type.replace('-', ' ')}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky mobile & tablet CTA bar */}
      {isRegistrationOpen && (
        <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 backdrop-blur-md border-t border-ink-100 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(14,26,48,0.08)]">
          <div className="mx-auto max-w-3xl flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Registration Open</div>
              <div className="text-sm font-display font-bold text-ink-900 truncate">{event.name}</div>
            </div>
            <Link to={`/register/${event.slug}`} className="btn-primary shrink-0 px-5 py-2.5 text-sm">
              Register Now <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
