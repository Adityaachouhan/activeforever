import { useParams, Link, Navigate } from 'react-router-dom';
import { ChevronRight, MessageSquare, HelpCircle, ArrowRight, Info, DollarSign } from 'lucide-react';
import { useRaceCategory } from '@/lib/queries';
import { CATEGORY_SUBPAGES, CATEGORY_SUBPAGE_LABELS } from '@/types';

export default function RaceCategoryPage() {
  const { slug, subpage } = useParams();
  const { category, loading } = useRaceCategory(slug);
  const activeSubpage = subpage || 'registration-dates';

  if (loading) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-amber-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!category) {
    return <Navigate to="/events" replace />;
  }

  if (!CATEGORY_SUBPAGES.includes(activeSubpage as typeof CATEGORY_SUBPAGES[number])) {
    return <Navigate to={`/race-categories/${slug}/registration-dates`} replace />;
  }

  const content = (category.subpages as Record<string, string>)?.[activeSubpage] || 'Content for this section will be available soon.';
  const feesTable = (category.fees_table as { applicant_type: string; fee_inr: number }[]) || [];

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Content */}
      <div className="container-max py-6 sm:py-10 pb-24 lg:pb-10">
        <div className="mb-5 sm:mb-8">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-ink-500 mb-2">
            <Link to="/events" className="hover:text-amber-600 transition-colors">Events</Link>
            <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="text-ink-900 font-semibold truncate">{category.name}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-ink-950 font-display">
            {category.name}
          </h1>
          <p className="mt-1 sm:mt-1.5 text-ink-500 text-xs sm:text-sm font-semibold uppercase tracking-wider">
            {CATEGORY_SUBPAGE_LABELS[activeSubpage]}
          </p>
        </div>

        {/* Horizontal scrollable subpage tabs on mobile & tablet */}
        <div className="lg:hidden sticky top-16 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2.5 bg-ink-50/95 backdrop-blur-md border-y border-ink-200/70 mb-5">
          <nav aria-label={`${category.name} sections`} className="flex gap-2 overflow-x-auto scrollbar-hide">
            {CATEGORY_SUBPAGES.map((sp) => {
              const isActive = sp === activeSubpage;
              return (
                <Link
                  key={sp}
                  to={`/race-categories/${slug}/${sp}`}
                  className={`inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-all shrink-0 ${
                    isActive
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'bg-white border border-ink-200/80 text-ink-600 hover:border-amber-300 hover:text-amber-700'
                  }`}
                >
                  {CATEGORY_SUBPAGE_LABELS[sp]}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 lg:gap-8">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block lg:col-span-1">
            <div className="sticky top-24">
              <div className="card p-2">
                <h3 className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-ink-400">
                  {category.name}
                </h3>
                <nav className="space-y-0.5">
                  {CATEGORY_SUBPAGES.map((sp) => {
                    const isActive = sp === activeSubpage;
                    const isNested = sp === 'runners-information';
                    return (
                      <Link
                        key={sp}
                        to={`/race-categories/${slug}/${sp}`}
                        className={`flex items-center justify-between px-4 py-2.5 rounded-xl text-sm transition-all ${
                          isActive
                            ? 'bg-amber-50 text-amber-700 font-semibold'
                            : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900 font-medium'
                        }`}
                      >
                        <span className={isNested ? 'pl-3' : ''}>{CATEGORY_SUBPAGE_LABELS[sp]}</span>
                        {isActive && <ChevronRight className="h-4 w-4 shrink-0" />}
                      </Link>
                    );
                  })}
                </nav>
              </div>

              {/* Register CTA */}
              <div className="card p-5 mt-4 bg-gradient-to-br from-amber-500 to-amber-600 text-white">
                <h3 className="font-display font-bold text-lg mb-1">Ready to Run?</h3>
                <p className="text-sm text-amber-50 mb-4">Register for an upcoming event now.</p>
                <Link to="/register" className="inline-flex items-center gap-2 rounded-full bg-white text-amber-700 px-5 py-2.5 text-sm font-semibold hover:bg-amber-50 transition-colors">
                  Register Now <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <div className="lg:col-span-3 space-y-5">
            <div className="card p-5 sm:p-8 lg:p-10">
              {/* Section Header */}
              <div className="flex items-center gap-3 mb-5 sm:mb-6 pb-4 sm:pb-6 border-b border-ink-100">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 shrink-0">
                  {activeSubpage === 'application-fees' ? <DollarSign className="h-5 w-5" /> : <Info className="h-5 w-5" />}
                </div>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-ink-900">
                  {CATEGORY_SUBPAGE_LABELS[activeSubpage]}
                </h2>
              </div>

              {/* Content Body */}
              {activeSubpage === 'application-fees' ? (
                <div>
                  <p className="text-sm sm:text-base text-ink-600 leading-relaxed mb-5 sm:mb-6">{content}</p>
                  {feesTable.length > 0 && (
                    <div className="overflow-x-auto rounded-2xl border border-ink-100">
                      <table className="w-full min-w-[280px]">
                        <thead>
                          <tr className="bg-ink-900 text-white">
                            <th className="px-4 sm:px-6 py-3 sm:py-4 text-left font-semibold text-xs sm:text-sm">Applicant Type</th>
                            <th className="px-4 sm:px-6 py-3 sm:py-4 text-right font-semibold text-xs sm:text-sm">Fee (INR)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {feesTable.map((row, i) => (
                            <tr key={i} className={i % 2 === 0 ? 'bg-ink-50' : 'bg-white'}>
                              <td className="px-4 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm font-medium text-ink-700">{row.applicant_type}</td>
                              <td className="px-4 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm font-bold text-ink-900 text-right whitespace-nowrap">
                                Rs. {row.fee_inr.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <div className="prose prose-sm max-w-none">
                  <p className="text-sm sm:text-base text-ink-600 leading-relaxed whitespace-pre-line">{content}</p>
                </div>
              )}
            </div>

            {/* Mobile & Tablet Register CTA Card */}
            <div className="lg:hidden card p-5 sm:p-6 bg-gradient-to-br from-amber-500 to-amber-600 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-lg mb-0.5">Ready to Run?</h3>
                <p className="text-sm text-amber-50">Register for an upcoming event now.</p>
              </div>
              <Link to="/register" className="btn bg-white text-amber-700 px-5 py-2.5 text-sm font-semibold hover:bg-amber-50 w-full sm:w-auto shrink-0">
                Register Now <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Floating help button */}
      <Link
        to="/contact"
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 sm:right-6 z-40 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-ink-900 text-amber-500 shadow-card-hover hover:scale-105 transition-transform"
        aria-label="Contact Us"
      >
        <HelpCircle className="h-5 w-5 sm:h-6 sm:w-6" />
      </Link>

      {/* Left side tab (desktop only so it never overlaps mobile/tablet text) */}
      <Link
        to="/events"
        className="hidden xl:block fixed left-0 top-1/2 -translate-y-1/2 z-40 group"
      >
        <div className="flex items-center gap-2 rounded-r-2xl bg-amber-500 text-white px-4 py-3 shadow-card hover:bg-amber-600 transition-colors">
          <MessageSquare className="h-4 w-4" />
          <span className="text-xs font-semibold tracking-wide uppercase whitespace-nowrap">Ask a Question</span>
        </div>
      </Link>
    </div>
  );
}
