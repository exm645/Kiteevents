import { useMemo, useState } from 'react';
import { ChevronDown, HelpCircle, Search } from 'lucide-react';
import { FAQ_CATEGORIES, type FaqCategory, type FaqItem } from '../lib/faqs';

interface FaqSectionProps {
  faqs: FaqItem[];
  title?: string;
  eyebrow?: string;
  description?: string;
  compact?: boolean;
  onContactSupport?: () => void;
}

export function FaqSection({
  faqs,
  title = 'Frequently Asked Questions',
  eyebrow = 'Help & Clarity',
  description = 'Quick answers covering booking, QR passes, postponement, rescheduling, refunds, pricing, and custom events.',
  compact = false,
  onContactSupport,
}: FaqSectionProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | FaqCategory>('all');
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  const availableCategories = useMemo(() => {
    const present = new Set(faqs.map((f) => f.category));
    return FAQ_CATEGORIES.filter((cat) => present.has(cat));
  }, [faqs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faqs.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return `${item.category} ${item.question} ${item.answer}`.toLowerCase().includes(q);
    });
  }, [faqs, search, selectedCategory]);

  return (
    <div className={compact ? 'space-y-4' : 'space-y-8'}>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-xs text-[#E9B95C] tracking-[0.16em] uppercase flex items-center gap-2">
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            {eyebrow}
          </p>
          <h2 className={compact ? 'font-display text-2xl text-[#FAF5EE]' : 'font-display text-3xl md:text-5xl font-medium text-[#FAF5EE] leading-[1.08]'}>
            {title}
          </h2>
          {!compact && <p className="text-sm text-[#B8ADA0] leading-relaxed">{description}</p>}
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search
            className="w-3.5 h-3.5 text-[#8B7E70] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search refund, QR, reschedule…"
            aria-label="Search frequently asked questions"
            className="w-full rounded-full bg-[#141210] border border-[#FAF5EE]/15 pl-9 pr-4 py-2 text-xs text-[#FAF5EE] placeholder:text-[#8B7E70] focus:border-[#E9B95C]"
          />
        </div>
      </div>

      {availableCategories.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter FAQ categories">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-full text-[11px] border transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'border-[#E9B95C] bg-[#E9B95C] text-[#0B0A09] font-semibold'
                : 'border-[#FAF5EE]/15 bg-[#141210] text-[#B8ADA0] hover:text-[#FAF5EE]'
            }`}
          >
            All ({faqs.length})
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-[11px] border transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'border-[#E9B95C] bg-[#E9B95C]/15 text-[#E9B95C] font-semibold'
                  : 'border-[#FAF5EE]/15 bg-[#141210] text-[#B8ADA0] hover:text-[#FAF5EE]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div className="divide-y divide-[#FAF5EE]/10 border border-[#FAF5EE]/12 rounded-2xl bg-[#141210]/70 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm text-[#FAF5EE]">No matching FAQ found.</p>
            <p className="text-xs text-[#8B7E70]">
              Try a different keyword or reach out through the enquiry form below.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="w-full text-left px-5 py-4 flex items-start justify-between gap-4 hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <div className="space-y-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E9B95C]/90">
                      {item.category}
                    </span>
                    <p className="text-sm sm:text-[15px] font-medium text-[#FAF5EE] leading-snug">
                      {item.question}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#E9B95C] shrink-0 mt-1 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-xs sm:text-sm text-[#B8ADA0] leading-[1.75] border-t border-[#FAF5EE]/5 pt-3 bg-[#0B0A09]/40">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {onContactSupport && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#B8ADA0]">
          <span>Still have a question or need help with a booking?</span>
          <button
            type="button"
            onClick={onContactSupport}
            className="text-[#E9B95C] hover:underline font-medium cursor-pointer"
          >
            Ask our support desk →
          </button>
        </div>
      )}
    </div>
  );
}
