import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Search,
  Download,
  Eye,
  X,
  Check,
  Clock,
  Ban,
  ChevronDown,
  Filter,
  RotateCcw,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { Registration } from '@/types';

interface EventOption {
  id: string;
  name: string;
}

interface EventCategoryOption {
  id: string;
  event_id: string;
  name: string;
  distance_km: number;
  sort_order: number;
}

const STANDARD_TSHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
const ALL_TSHIRT_FILTER_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'] as const;
const INITIAL_VISIBLE_ROWS = 25;

function formatFeesInr(amount: number): string {
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(1).replace(/\.0$/, '')}Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

function getPaymentBadge(reg: Registration): { label: string; className: string } {
  if (reg.status === 'cancelled') {
    return { label: 'Cancelled', className: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200' };
  }
  if (reg.status === 'confirmed' || reg.payment_status === 'paid') {
    return { label: 'Paid', className: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200' };
  }
  return { label: 'Pending', className: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200' };
}

function normalizeGender(gender?: string | null): 'male' | 'female' | 'other' {
  const g = (gender || '').trim().toLowerCase();
  if (g === 'male' || g === 'm') return 'male';
  if (g === 'female' || g === 'f') return 'female';
  return 'other';
}

function formatGenderLabel(gender?: string | null): string {
  const g = (gender || '').trim().toLowerCase();
  if (!g) return '—';
  return g.charAt(0).toUpperCase() + g.slice(1);
}

function sharePercent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export default function AdminRegistrations() {
  const [regs, setRegs] = useState<Registration[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [eventCategories, setEventCategories] = useState<EventCategoryOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [eventFilter, setEventFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [sizeFilter, setSizeFilter] = useState('all');
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_ROWS);

  const [viewReg, setViewReg] = useState<Registration | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const modalCloseRef = useRef<HTMLButtonElement | null>(null);

  const load = useCallback(async () => {
    const [{ data: regData }, { data: eventData }, { data: catData }] = await Promise.all([
      api.from('registrations').select('*').order('created_at', { ascending: false }),
      api.from('events').select('id, name').order('name'),
      api.from('event_categories').select('id, event_id, name, distance_km, sort_order').order('sort_order'),
    ]);

    setRegs((regData as Registration[]) || []);
    setEvents((eventData as EventOption[]) || []);
    setEventCategories((catData as EventCategoryOption[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleLimit(INITIAL_VISIBLE_ROWS);
  }, [eventFilter, search, genderFilter, sizeFilter]);

  // Modal keyboard & focus management
  useEffect(() => {
    if (!viewReg) {
      setStatusNotice(null);
      return;
    }

    modalCloseRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewReg(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewReg]);

  const updateStatus = async (reg: Registration, status: 'confirmed' | 'pending' | 'cancelled') => {
    const { error } = await api.from('registrations').update({ status }).eq('id', reg.id);
    if (error) {
      setStatusNotice('Could not update status. Please try again.');
      return;
    }
    setRegs((prev) => prev.map((r) => (r.id === reg.id ? { ...r, status } : r)));
    if (viewReg?.id === reg.id) {
      setViewReg({ ...viewReg, status });
    }
    setStatusNotice(`Registration marked as ${status}.`);
  };

  // Registrations scoped to the selected event
  const eventRegs = useMemo(() => {
    if (eventFilter === 'all') return regs;
    return regs.filter((r) => r.event_id === eventFilter);
  }, [regs, eventFilter]);

  const cancelledCount = useMemo(
    () => eventRegs.filter((r) => r.status === 'cancelled').length,
    [eventRegs]
  );

  // Active (non-cancelled) registrations used for KPI, T-shirt, and category stats
  const activeEventRegs = useMemo(
    () => eventRegs.filter((r) => r.status !== 'cancelled'),
    [eventRegs]
  );

  // Top KPI metrics
  const kpis = useMemo(() => {
    let male = 0;
    let female = 0;
    let other = 0;
    let fees = 0;

    for (const r of activeEventRegs) {
      const g = normalizeGender(r.gender);
      if (g === 'male') male += 1;
      else if (g === 'female') female += 1;
      else other += 1;

      if (
        r.status === 'confirmed' ||
        r.payment_status === 'paid' ||
        r.payment_status === 'dev-bypassed'
      ) {
        fees += Number(r.amount_paid) || 0;
      }
    }

    return {
      total: activeEventRegs.length,
      male,
      female,
      other,
      fees,
    };
  }, [activeEventRegs]);

  // T-shirt distribution (size x gender)
  const tshirtStats = useMemo(() => {
    const counts = new Map<string, { male: number; female: number; total: number }>();

    for (const size of STANDARD_TSHIRT_SIZES) {
      counts.set(size, { male: 0, female: 0, total: 0 });
    }

    for (const r of activeEventRegs) {
      const rawSize = (r.tshirt_size || '').trim().toUpperCase();
      const sizeKey = rawSize || 'Unspecified';
      const current = counts.get(sizeKey) || { male: 0, female: 0, total: 0 };
      const g = normalizeGender(r.gender);
      if (g === 'male') current.male += 1;
      else if (g === 'female') current.female += 1;
      current.total += 1;
      counts.set(sizeKey, current);
    }

    const orderedKeys: string[] = [...STANDARD_TSHIRT_SIZES];
    for (const [key, val] of counts.entries()) {
      if (!orderedKeys.includes(key) && val.total > 0) {
        orderedKeys.push(key);
      }
    }

    const rows = orderedKeys.map((size) => {
      const data = counts.get(size) || { male: 0, female: 0, total: 0 };
      return { size, ...data };
    });

    const maxRowTotal = rows.reduce((max, row) => Math.max(max, row.total), 0);
    const totalMale = rows.reduce((sum, row) => sum + row.male, 0);
    const totalFemale = rows.reduce((sum, row) => sum + row.female, 0);
    const grandTotal = rows.reduce((sum, row) => sum + row.total, 0);

    return { rows, maxRowTotal, totalMale, totalFemale, grandTotal };
  }, [activeEventRegs]);

  // Race category breakdown
  const categoryStats = useMemo(() => {
    const counts = new Map<string, number>();

    if (eventFilter !== 'all') {
      const configuredCats = eventCategories
        .filter((c) => c.event_id === eventFilter)
        .sort((a, b) => a.sort_order - b.sort_order);
      for (const cat of configuredCats) {
        counts.set(cat.name, 0);
      }
    }

    for (const r of activeEventRegs) {
      const name = (r.category_name || '').trim() || 'Uncategorized';
      counts.set(name, (counts.get(name) || 0) + 1);
    }

    const list = Array.from(counts.entries()).map(([name, count]) => ({ name, count }));

    if (eventFilter === 'all') {
      list.sort((a, b) => b.count - a.count);
    }

    return list;
  }, [activeEventRegs, eventCategories, eventFilter]);

  // Filtered rows for Recent registrations table & CSV export
  const filteredRegs = useMemo(() => {
    const q = search.trim().toLowerCase();

    return eventRegs.filter((r) => {
      if (genderFilter !== 'all' && normalizeGender(r.gender) !== genderFilter) {
        return false;
      }

      if (sizeFilter !== 'all') {
        const regSize = (r.tshirt_size || '').trim().toUpperCase();
        if (regSize !== sizeFilter) return false;
      }

      if (q) {
        const fullName = `${r.first_name} ${r.middle_name || ''} ${r.last_name}`
          .replace(/\s+/g, ' ')
          .toLowerCase();
        const matches =
          fullName.includes(q) ||
          (r.email || '').toLowerCase().includes(q) ||
          (r.mobile || '').toLowerCase().includes(q) ||
          (r.registration_id || '').toLowerCase().includes(q) ||
          (r.city || '').toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [eventRegs, genderFilter, sizeFilter, search]);

  const visibleRegs = useMemo(
    () => filteredRegs.slice(0, visibleLimit),
    [filteredRegs, visibleLimit]
  );

  const hasTableFilters = Boolean(search.trim()) || genderFilter !== 'all' || sizeFilter !== 'all';

  const resetTableFilters = () => {
    setSearch('');
    setGenderFilter('all');
    setSizeFilter('all');
  };

  const exportCSV = () => {
    const headers = [
      'Reg ID',
      'BIB',
      'Name',
      'Email',
      'Mobile',
      'Gender',
      'City',
      'Event',
      'Race Category',
      'Type',
      'T-Shirt Size',
      'Blood Group',
      'Status',
      'Payment Status',
      'Amount',
      'IIA Member',
      'IIA Membership No.',
      'Date',
    ];
    const rows = filteredRegs.map((r) => [
      r.registration_id,
      r.bib_number || '',
      `${r.first_name} ${r.last_name}`.trim(),
      r.email,
      r.mobile,
      formatGenderLabel(r.gender),
      r.city,
      r.event_name,
      r.category_name,
      r.participation_type,
      r.tshirt_size || '',
      r.blood_group || '',
      r.status,
      r.payment_status,
      r.amount_paid,
      r.iia_member === null ? '' : r.iia_member ? 'Yes' : 'No',
      r.iia_membership_number || '',
      new Date(r.created_at).toLocaleString('en-IN'),
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div
        className="min-h-full bg-white p-6 lg:p-8 flex flex-col items-center justify-center gap-3"
        role="status"
        aria-live="polite"
      >
        <div className="h-8 w-8 rounded-full border-4 border-amber-500 border-t-transparent animate-spin" />
        <p className="text-sm text-ink-500">Loading registrations...</p>
      </div>
    );
  }

  return (
    <main className="min-h-full bg-white p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
        {/* Top Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-display font-bold text-ink-900 tracking-tight">
              Registrations
            </h1>
            <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
              Overview of runner sign-ups, T-shirt sizes, race categories, and payments
            </p>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] sm:flex sm:flex-wrap md:flex-nowrap items-center gap-2.5 w-full md:w-auto shrink-0">
            <div className="relative min-w-0 sm:min-w-[200px] md:max-w-[260px]">
              <label htmlFor="event-scope-select" className="sr-only">
                Filter dashboard by event
              </label>
              <select
                id="event-scope-select"
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="w-full appearance-none truncate rounded-xl border border-ink-200 bg-white pl-3.5 pr-9 py-2.5 text-sm font-medium text-ink-900 hover:border-ink-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer transition-colors"
              >
                <option value="all">All events</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500"
              />
            </div>

            <button
              type="button"
              onClick={exportCSV}
              disabled={filteredRegs.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-3.5 sm:px-4 py-2.5 text-sm font-medium text-ink-800 whitespace-nowrap shrink-0 hover:bg-ink-50 hover:border-ink-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download aria-hidden="true" className="h-4 w-4 text-ink-600" />
              <span>Export CSV</span>
            </button>
          </div>
        </header>

        {/* Top 4 KPI Stat Cards */}
        <section aria-label="Registration summary" className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <div className="min-w-0 rounded-xl bg-ink-50/80 border border-ink-100/80 p-3.5 sm:px-5 sm:py-4">
            <div className="text-xs font-medium text-ink-600 truncate">Total registrations</div>
            <div className="mt-1.5 text-xl sm:text-2xl lg:text-[28px] font-display font-bold text-ink-900 leading-tight tabular-nums">
              {kpis.total.toLocaleString('en-IN')}
            </div>
            <div className="mt-1 text-[11px] sm:text-xs text-ink-500 leading-snug">
              {cancelledCount > 0
                ? `${cancelledCount.toLocaleString('en-IN')} cancelled excluded`
                : kpis.other > 0
                  ? `Includes ${kpis.other.toLocaleString('en-IN')} other`
                  : 'Active participants'}
            </div>
          </div>

          <div className="min-w-0 rounded-xl bg-ink-50/80 border border-ink-100/80 p-3.5 sm:px-5 sm:py-4">
            <div className="text-xs font-medium text-ink-600 truncate">Male</div>
            <div className="mt-1.5 text-xl sm:text-2xl lg:text-[28px] font-display font-bold text-ink-900 leading-tight tabular-nums">
              {kpis.male.toLocaleString('en-IN')}
            </div>
            <div className="mt-1 text-[11px] sm:text-xs text-ink-500">
              {sharePercent(kpis.male, kpis.total)}% of total
            </div>
          </div>

          <div className="min-w-0 rounded-xl bg-ink-50/80 border border-ink-100/80 p-3.5 sm:px-5 sm:py-4">
            <div className="text-xs font-medium text-ink-600 truncate">Female</div>
            <div className="mt-1.5 text-xl sm:text-2xl lg:text-[28px] font-display font-bold text-ink-900 leading-tight tabular-nums">
              {kpis.female.toLocaleString('en-IN')}
            </div>
            <div className="mt-1 text-[11px] sm:text-xs text-ink-500">
              {sharePercent(kpis.female, kpis.total)}% of total
            </div>
          </div>

          <div
            className="min-w-0 rounded-xl bg-ink-50/80 border border-ink-100/80 p-3.5 sm:px-5 sm:py-4"
            title={`Exact fees collected: ₹${kpis.fees.toLocaleString('en-IN')}`}
          >
            <div className="text-xs font-medium text-ink-600 truncate">Fees collected</div>
            <div className="mt-1.5 text-xl sm:text-2xl lg:text-[28px] font-display font-bold text-ink-900 leading-tight tabular-nums truncate">
              {formatFeesInr(kpis.fees)}
            </div>
            <div className="mt-1 text-[11px] sm:text-xs text-ink-500 truncate">
              {kpis.fees >= 100_000
                ? `Exact: ₹${kpis.fees.toLocaleString('en-IN')}`
                : 'Confirmed & paid'}
            </div>
          </div>
        </section>

        {/* T-shirt distribution (size x gender) */}
        <section
          aria-labelledby="tshirt-dist-heading"
          className="rounded-2xl border border-ink-200/80 bg-white p-4 sm:p-6 shadow-[0_1px_2px_rgba(14,26,48,0.03)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-4">
            <h2
              id="tshirt-dist-heading"
              className="text-base font-display font-semibold text-ink-900"
            >
              T-shirt distribution (size x gender)
            </h2>
            <span className="text-xs text-ink-500">
              Sized across {tshirtStats.grandTotal.toLocaleString('en-IN')} active registrations
            </span>
          </div>

          {/* Mobile view (<640px): stacked size bars with male/female breakdown */}
          <div className="sm:hidden space-y-3">
            {tshirtStats.rows.map((row) => {
              const pct =
                tshirtStats.maxRowTotal > 0
                  ? Math.round((row.total / tshirtStats.maxRowTotal) * 100)
                  : 0;
              const shareOfAll = sharePercent(row.total, tshirtStats.grandTotal);

              return (
                <div key={row.size} className="rounded-xl bg-ink-50/60 border border-ink-100 p-3">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center rounded-md bg-white px-2 py-0.5 text-xs font-bold text-ink-900 ring-1 ring-ink-200/80">
                      {row.size}
                    </span>
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="text-sm font-semibold text-ink-900">
                        {row.total.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs font-medium text-ink-500">
                        ({shareOfAll}%)
                      </span>
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={shareOfAll}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${row.size} size share: ${shareOfAll}% of registrations`}
                    className="h-2 w-full rounded-full bg-ink-200/70 overflow-hidden mb-2"
                  >
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-ink-600 tabular-nums">
                    <span>Male: {row.male.toLocaleString('en-IN')}</span>
                    <span>Female: {row.female.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              );
            })}

            <div className="rounded-xl bg-ink-100/70 border border-ink-200/80 px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-ink-900 tabular-nums">
              <span>Total ({tshirtStats.grandTotal.toLocaleString('en-IN')})</span>
              <span className="text-ink-700">
                M: {tshirtStats.totalMale.toLocaleString('en-IN')} · F: {tshirtStats.totalFemale.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Tablet & Web view (>=640px): full table */}
          <div className="hidden sm:block overflow-x-auto">
            <table
              className="w-full text-sm"
              aria-label="T-shirt size distribution by gender"
            >
              <thead>
                <tr className="border-b border-ink-200/80 text-xs font-semibold text-ink-500">
                  <th scope="col" className="py-2.5 pr-3 md:pr-4 text-left w-16 md:w-20 lg:w-24">
                    Size
                  </th>
                  <th scope="col" className="py-2.5 px-3 md:px-4 text-right w-16 md:w-20 lg:w-24">
                    Male
                  </th>
                  <th scope="col" className="py-2.5 px-3 md:px-4 text-right w-16 md:w-20 lg:w-24">
                    Female
                  </th>
                  <th scope="col" className="py-2.5 px-3 md:px-4 text-right w-16 md:w-20 lg:w-24">
                    Total
                  </th>
                  <th scope="col" className="py-2.5 pl-4 md:pl-6 text-left min-w-[140px] md:min-w-[180px]">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {tshirtStats.rows.map((row) => {
                  const pct =
                    tshirtStats.maxRowTotal > 0
                      ? Math.round((row.total / tshirtStats.maxRowTotal) * 100)
                      : 0;
                  const shareOfAll = sharePercent(row.total, tshirtStats.grandTotal);

                  return (
                    <tr key={row.size} className="text-ink-800 hover:bg-ink-50/40 transition-colors">
                      <td className="py-3 pr-3 md:pr-4 font-semibold text-ink-900">{row.size}</td>
                      <td className="py-3 px-3 md:px-4 text-right tabular-nums text-ink-700">
                        {row.male.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 md:px-4 text-right tabular-nums text-ink-700">
                        {row.female.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 md:px-4 text-right tabular-nums font-medium text-ink-900">
                        {row.total.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 pl-4 md:pl-6">
                        <div className="flex items-center gap-3">
                          <div
                            role="progressbar"
                            aria-valuenow={shareOfAll}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`${row.size} size share: ${shareOfAll}% of registrations`}
                            className="h-2 flex-1 rounded-full bg-ink-100 overflow-hidden"
                            title={`${shareOfAll}% of total (${row.total.toLocaleString('en-IN')})`}
                          >
                            <div
                              className="h-full rounded-full bg-blue-600 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-9 text-right text-xs font-medium tabular-nums text-ink-500">
                            {shareOfAll}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-t border-ink-200 bg-ink-50/60 font-semibold text-ink-900">
                  <td className="py-3 pr-3 md:pr-4">Total</td>
                  <td className="py-3 px-3 md:px-4 text-right tabular-nums">
                    {tshirtStats.totalMale.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 md:px-4 text-right tabular-nums">
                    {tshirtStats.totalFemale.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 md:px-4 text-right tabular-nums">
                    {tshirtStats.grandTotal.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 pl-4 md:pl-6" />
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Race category */}
        <section
          aria-labelledby="race-category-heading"
          className="rounded-2xl border border-ink-200/80 bg-white p-4 sm:p-6 shadow-[0_1px_2px_rgba(14,26,48,0.03)]"
        >
          <h2
            id="race-category-heading"
            className="text-base font-display font-semibold text-ink-900 mb-4"
          >
            Race category
          </h2>

          {categoryStats.length === 0 ? (
            <p className="text-sm text-ink-500 py-3">No category registrations yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {categoryStats.map((cat) => (
                <div
                  key={cat.name}
                  className="min-w-0 rounded-xl bg-ink-50/80 border border-ink-100/80 px-4 py-3.5 sm:px-5 sm:py-4"
                >
                  <div className="text-xs font-medium text-ink-600 truncate" title={cat.name}>
                    {cat.name}
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-xl sm:text-2xl lg:text-[26px] font-display font-bold text-ink-900 leading-tight tabular-nums">
                      {cat.count.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-ink-500 tabular-nums shrink-0">
                      {sharePercent(cat.count, kpis.total)}% of total
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent registrations */}
        <section
          aria-labelledby="recent-regs-heading"
          className="rounded-2xl border border-ink-200/80 bg-white p-4 sm:p-6 shadow-[0_1px_2px_rgba(14,26,48,0.03)]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h2
              id="recent-regs-heading"
              className="text-base font-display font-semibold text-ink-900"
            >
              Recent registrations
            </h2>
            <span className="text-xs font-medium text-ink-500">
              Showing {visibleRegs.length.toLocaleString('en-IN')} of{' '}
              {filteredRegs.length.toLocaleString('en-IN')}{' '}
              {filteredRegs.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          {/* Search & filters */}
          <div className="flex flex-col md:flex-row gap-2.5 mb-5">
            <div className="flex-1 min-w-0 relative">
              <label htmlFor="reg-search-input" className="sr-only">
                Search registrations by name, email, mobile, registration ID, or city
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500"
              />
              <input
                id="reg-search-input"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, mobile, ID, city"
                className="w-full rounded-xl border border-ink-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 hover:border-ink-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-nowrap gap-2.5 shrink-0">
              <div className="relative min-w-0 sm:w-36">
                <label htmlFor="reg-gender-filter" className="sr-only">
                  Filter by gender
                </label>
                <select
                  id="reg-gender-filter"
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-ink-200 bg-white pl-3.5 pr-8 py-2.5 text-sm text-ink-800 hover:border-ink-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer transition-colors"
                >
                  <option value="all">All genders</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500"
                />
              </div>

              <div className="relative min-w-0 sm:w-32">
                <label htmlFor="reg-size-filter" className="sr-only">
                  Filter by T-shirt size
                </label>
                <select
                  id="reg-size-filter"
                  value={sizeFilter}
                  onChange={(e) => setSizeFilter(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-ink-200 bg-white pl-3.5 pr-8 py-2.5 text-sm text-ink-800 hover:border-ink-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer transition-colors"
                >
                  <option value="all">All sizes</option>
                  {ALL_TSHIRT_FILTER_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500"
                />
              </div>

              {hasTableFilters && (
                <button
                  type="button"
                  onClick={resetTableFilters}
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-ink-200 bg-ink-50 px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 transition-colors"
                  title="Clear search and dropdown filters"
                >
                  <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {filteredRegs.length === 0 ? (
            <div className="py-12 text-center rounded-xl bg-ink-50/50 border border-dashed border-ink-200 px-4">
              <Filter aria-hidden="true" className="h-9 w-9 text-ink-400 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-ink-700">No matching registrations found</p>
              <p className="text-xs text-ink-500 mt-1">
                Try adjusting your search query or filter selections.
              </p>
              {hasTableFilters && (
                <button
                  type="button"
                  onClick={resetTableFilters}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3.5 py-2 text-xs font-semibold text-ink-800 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors"
                >
                  <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile & Small Tablet view (<768px): responsive card grid */}
              <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-3">
                {visibleRegs.map((r) => {
                  const badge = getPaymentBadge(r);
                  const fullName = `${r.first_name} ${r.last_name}`.trim();
                  const metaItems = [
                    formatGenderLabel(r.gender),
                    r.tshirt_size ? `Size ${r.tshirt_size}` : null,
                    r.city || null,
                  ].filter((item): item is string => Boolean(item && item !== '—'));

                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setViewReg(r)}
                      className="w-full text-left rounded-xl border border-ink-200/80 bg-ink-50/40 hover:bg-ink-50 p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-ink-900 truncate">
                            {fullName}
                          </div>
                          <div className="text-xs font-medium text-ink-700 truncate mt-0.5">
                            {r.category_name || '—'}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium shrink-0 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      {metaItems.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-600">
                          {metaItems.map((item, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center rounded-md bg-white px-2 py-0.5 ring-1 ring-ink-200/70"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 pt-2.5 border-t border-ink-200/60 flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-[11px] text-ink-500 truncate">
                          {r.registration_id}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-blue-700 shrink-0">
                          <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                          Details
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Tablet & Web view (>=768px): data table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm" aria-label="Recent runner registrations">
                  <thead>
                    <tr className="border-b border-ink-200/80 text-xs font-semibold text-ink-500">
                      <th scope="col" className="py-2.5 pr-3 xl:pr-4 text-left">
                        Name
                      </th>
                      <th scope="col" className="py-2.5 px-2.5 xl:px-4 text-left">
                        Race
                      </th>
                      <th scope="col" className="py-2.5 px-2.5 xl:px-4 text-left">
                        Gender
                      </th>
                      <th scope="col" className="py-2.5 px-2.5 xl:px-4 text-left">
                        Size
                      </th>
                      <th scope="col" className="py-2.5 px-2.5 xl:px-4 text-left">
                        City
                      </th>
                      <th scope="col" className="py-2.5 px-2.5 xl:px-4 text-left">
                        Payment
                      </th>
                      <th scope="col" className="py-2.5 pl-2 text-right w-12">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {visibleRegs.map((r) => {
                      const badge = getPaymentBadge(r);
                      const fullName = `${r.first_name} ${r.last_name}`.trim();

                      return (
                        <tr
                          key={r.id}
                          onClick={() => setViewReg(r)}
                          className="cursor-pointer hover:bg-ink-50/70 transition-colors"
                        >
                          <td className="py-3.5 pr-3 xl:pr-4 max-w-[150px] lg:max-w-[180px] xl:max-w-[230px]">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewReg(r);
                              }}
                              className="block w-full truncate text-left font-medium text-ink-900 hover:text-blue-700 focus-visible:outline-none focus-visible:underline"
                              title={fullName}
                            >
                              {fullName}
                            </button>
                          </td>
                          <td
                            className="py-3.5 px-2.5 xl:px-4 text-ink-700 max-w-[140px] lg:max-w-[170px] xl:max-w-[220px] truncate"
                            title={r.category_name}
                          >
                            {r.category_name}
                          </td>
                          <td className="py-3.5 px-2.5 xl:px-4 text-ink-700 whitespace-nowrap">
                            {formatGenderLabel(r.gender)}
                          </td>
                          <td className="py-3.5 px-2.5 xl:px-4 text-ink-700 whitespace-nowrap">
                            {r.tshirt_size || '—'}
                          </td>
                          <td
                            className="py-3.5 px-2.5 xl:px-4 text-ink-700 max-w-[100px] lg:max-w-[130px] truncate"
                            title={r.city || undefined}
                          >
                            {r.city || '—'}
                          </td>
                          <td className="py-3.5 px-2.5 xl:px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-3.5 pl-2 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewReg(r);
                              }}
                              className="inline-flex items-center justify-center p-1.5 rounded-lg text-ink-500 hover:text-ink-900 hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors"
                              aria-label={`View details for ${fullName}`}
                              title="View registration details"
                            >
                              <Eye aria-hidden="true" className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filteredRegs.length > visibleRegs.length && (
                <div className="mt-4 pt-4 border-t border-ink-100 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + INITIAL_VISIBLE_ROWS)}
                    className="rounded-xl border border-ink-200 bg-white px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors"
                  >
                    Show {Math.min(INITIAL_VISIBLE_ROWS, filteredRegs.length - visibleRegs.length)} more
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredRegs.length)}
                    className="rounded-xl px-3 py-2 text-xs font-medium text-ink-500 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors"
                  >
                    Show all ({filteredRegs.length.toLocaleString('en-IN')})
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Registration Details Modal */}
      {viewReg && (
        <div
          className="fixed inset-0 z-[100] bg-ink-950/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setViewReg(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reg-details-title"
            className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5 border-b border-ink-100 bg-white shrink-0">
              <div className="min-w-0">
                <h2 id="reg-details-title" className="text-base sm:text-lg font-display font-bold text-ink-900">
                  Registration Details
                </h2>
                <p className="text-xs text-ink-500 mt-0.5">
                  Registered on {new Date(viewReg.created_at).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                ref={modalCloseRef}
                type="button"
                onClick={() => setViewReg(null)}
                className="btn-ghost p-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                aria-label="Close registration details"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 sm:space-y-6">
              {/* IDs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="rounded-xl bg-ink-50 p-3.5 sm:p-4">
                  <div className="text-xs text-ink-500 font-semibold uppercase">Registration ID</div>
                  <div className="font-mono font-bold text-ink-900 mt-1 break-all">
                    {viewReg.registration_id}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50 p-3.5 sm:p-4">
                  <div className="text-xs text-amber-700 font-semibold uppercase">BIB Number</div>
                  <div className="font-mono font-bold text-amber-800 mt-1 break-all">
                    {viewReg.bib_number || 'TBD'}
                  </div>
                </div>
              </div>

              {/* Photo */}
              {viewReg.photo_url && (
                <div>
                  <h3 className="font-semibold text-ink-800 mb-2">Uploaded Photo</h3>
                  <img
                    src={viewReg.photo_url}
                    alt={`${viewReg.first_name} ${viewReg.last_name}`}
                    className="h-24 w-24 rounded-xl object-cover border-2 border-ink-100"
                  />
                </div>
              )}

              {/* Personal Info */}
              <div>
                <h3 className="font-semibold text-ink-800 mb-3">Personal Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  {[
                    [
                      'Name',
                      `${viewReg.first_name} ${viewReg.middle_name || ''} ${viewReg.last_name}`
                        .replace(/\s+/g, ' ')
                        .trim(),
                    ],
                    ['Email', viewReg.email],
                    ['Mobile', viewReg.mobile],
                    ['Gender', formatGenderLabel(viewReg.gender)],
                    ['DOB', viewReg.dob],
                    ['Blood Group', viewReg.blood_group || 'N/A'],
                    ['T-Shirt Size', viewReg.tshirt_size || 'N/A'],
                    ['Nationality', viewReg.nationality],
                    [
                      'Address',
                      `${viewReg.address}, ${viewReg.city}, ${viewReg.state} ${viewReg.pincode}`,
                    ],
                  ].map(([label, value], i) => (
                    <div key={i} className="min-w-0">
                      <div className="text-xs text-ink-500 font-semibold">{label}</div>
                      <div className="text-ink-800 font-medium break-words">{value}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Event Info */}
              <div>
                <h3 className="font-semibold text-ink-800 mb-3">Event &amp; Participation</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="text-xs text-ink-500 font-semibold">Event</div>
                    <div className="text-ink-800 font-medium break-words">{viewReg.event_name}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-ink-500 font-semibold">Category</div>
                    <div className="text-ink-800 font-medium break-words">{viewReg.category_name}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-ink-500 font-semibold">Participation</div>
                    <div className="text-ink-800 font-medium capitalize break-words">
                      {viewReg.participation_type.replace('-', ' ')}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-ink-500 font-semibold">Amount</div>
                    <div className="text-ink-900 font-bold">₹{viewReg.amount_paid}</div>
                  </div>
                </div>
              </div>

              {viewReg.iia_member !== null && (
                <div>
                  <h3 className="font-semibold text-ink-800 mb-3">IIA Membership</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="text-xs text-ink-500 font-semibold">IIA Member</div>
                      <div className="text-ink-800 font-medium">
                        {viewReg.iia_member ? 'Yes' : 'No'}
                      </div>
                    </div>
                    {viewReg.iia_member && (
                      <div className="min-w-0">
                        <div className="text-xs text-ink-500 font-semibold">Membership No.</div>
                        <div className="text-ink-800 font-medium break-all">
                          {viewReg.iia_membership_number}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Emergency Contacts */}
              <div>
                <h3 className="font-semibold text-ink-800 mb-3">Emergency Contacts</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 rounded-xl bg-ink-50 p-3">
                    <span className="font-medium text-ink-800 break-words">
                      {viewReg.emergency_contact_1_name}
                    </span>
                    <span className="text-ink-600 break-words">
                      {viewReg.emergency_contact_1_mobile} ({viewReg.emergency_contact_1_relation})
                    </span>
                  </div>
                  {viewReg.emergency_contact_2_name && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 rounded-xl bg-ink-50 p-3">
                      <span className="font-medium text-ink-800 break-words">
                        {viewReg.emergency_contact_2_name}
                      </span>
                      <span className="text-ink-600 break-words">
                        {viewReg.emergency_contact_2_mobile} ({viewReg.emergency_contact_2_relation})
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Status */}
              <div>
                <h3 className="font-semibold text-ink-800 mb-3">Status Management</h3>
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateStatus(viewReg, 'confirmed')}
                    aria-pressed={viewReg.status === 'confirmed'}
                    className={`btn text-xs sm:text-sm py-2.5 px-3 min-w-[96px] flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 ${
                      viewReg.status === 'confirmed'
                        ? 'bg-green-600 text-white'
                        : 'bg-green-50 text-green-800 hover:bg-green-100'
                    }`}
                  >
                    <Check aria-hidden="true" className="h-4 w-4 shrink-0" /> Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(viewReg, 'pending')}
                    aria-pressed={viewReg.status === 'pending'}
                    className={`btn text-xs sm:text-sm py-2.5 px-3 min-w-[96px] flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 ${
                      viewReg.status === 'pending'
                        ? 'bg-amber-600 text-white'
                        : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    <Clock aria-hidden="true" className="h-4 w-4 shrink-0" /> Pending
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(viewReg, 'cancelled')}
                    aria-pressed={viewReg.status === 'cancelled'}
                    className={`btn text-xs sm:text-sm py-2.5 px-3 min-w-[96px] flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 ${
                      viewReg.status === 'cancelled'
                        ? 'bg-red-600 text-white'
                        : 'bg-red-50 text-red-800 hover:bg-red-100'
                    }`}
                  >
                    <Ban aria-hidden="true" className="h-4 w-4 shrink-0" /> Cancel
                  </button>
                </div>

                {statusNotice && (
                  <p role="status" aria-live="polite" className="text-xs text-emerald-700 font-medium mt-2.5">
                    {statusNotice}
                  </p>
                )}

                {viewReg.payment_status === 'dev-bypassed' && (
                  <p className="text-xs text-amber-700 font-medium mt-2.5">
                    DEV MODE: Payment gateway not yet live. This registration was auto-confirmed.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
