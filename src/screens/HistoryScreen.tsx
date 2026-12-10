import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ThumbsDown, ThumbsUp } from 'lucide-react';
import { OutfitModelViewer } from '../components/ModelViewer';
import type { ClothingItem, UserProfile, WornLogEntry } from '../types/closet';

interface HistoryScreenProps {
  items: ClothingItem[];
  history: WornLogEntry[];
  profile: UserProfile;
  onUpdateHistoryFeedback: (date: string, feedback: 'up' | 'down') => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  items,
  history,
  profile,
  onUpdateHistoryFeedback,
}) => {
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(
    history[0]?.date ?? null
  );

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const historyByDate = useMemo(
    () => new Map(history.map((h) => [h.date, h])),
    [history]
  );

  const selectedDay = selectedDate ? historyByDate.get(selectedDate) ?? null : null;

  const selectedOutfitItems = useMemo(() => {
    if (!selectedDay) return [];
    return selectedDay.itemIds
      .map((id) => itemMap.get(id))
      .filter((i): i is ClothingItem => Boolean(i));
  }, [selectedDay, itemMap]);

  const viewDate = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + monthOffset);
    return d;
  }, [monthOffset]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();

  const monthLabel = viewDate.toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const calendarCells: Array<{ day: number; dateStr: string } | null> = [];
  for (let i = 0; i < firstWeekday; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarCells.push({ day: d, dateStr: iso });
  }

  return (
    <div className="space-y-6">
      {/* Quiet Editorial Header */}
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight">
          History
        </h1>
        <p className="text-sm text-[#6B6B6B] dark:text-[#9CA3AF] mt-1 tabular-nums">
          {history.length} {history.length === 1 ? 'outfit' : 'outfits'} logged ·{' '}
          {items.length} {items.length === 1 ? 'item' : 'items'} in your closet
        </p>
      </div>

      {/* Main Split: Calendar + Selected Day Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 editorial-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl font-medium">{monthLabel}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m - 1)}
                aria-label="Previous month"
                className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] flex items-center justify-center hover:bg-[#F6F5F3] dark:hover:bg-[#232327] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m + 1)}
                aria-label="Next month"
                className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] flex items-center justify-center hover:bg-[#F6F5F3] dark:hover:bg-[#232327] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, i) => {
              if (!cell) {
                return <div key={`empty-${i}`} className="aspect-square" />;
              }
              const log = historyByDate.get(cell.dateStr);
              const firstItem = log?.itemIds[0]
                ? itemMap.get(log.itemIds[0])
                : undefined;
              const isSelected = selectedDay?.date === cell.dateStr;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => log && setSelectedDate(log.date)}
                  disabled={!log}
                  className={`aspect-square rounded-xl border p-1 flex flex-col items-center justify-between transition-colors overflow-hidden ${
                    log
                      ? isSelected
                        ? 'border-[#1F3D36] bg-[#1F3D36]/10 dark:border-[#4E8C7D] dark:bg-[#4E8C7D]/20'
                        : 'border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] hover:border-[#1F3D36]/50'
                      : 'border-transparent text-[#6B6B6B]/60 dark:text-[#9CA3AF]/50 cursor-default'
                  }`}
                >
                  <span className="text-[11px] font-medium tabular-nums">
                    {cell.day}
                  </span>
                  {log && (
                    firstItem?.imageDataUrl ? (
                      <img
                        src={firstItem.imageDataUrl}
                        alt={log.outfitName}
                        className="w-6 h-6 object-contain rounded-sm"
                      />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1F3D36] dark:bg-[#4E8C7D] mb-1" />
                    )
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Outfit Card */}
        <div className="lg:col-span-6 editorial-card p-5 space-y-4">
          {selectedDay ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] capitalize tabular-nums">
                    {selectedDay.date} · {selectedDay.occasion}
                  </p>
                  <h3 className="font-editorial text-2xl font-medium mt-0.5">
                    {selectedDay.outfitName}
                  </h3>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateHistoryFeedback(selectedDay.date, 'up')}
                    aria-label="Like past outfit"
                    className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center transition-colors ${
                      selectedDay.feedback === 'up'
                        ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                        : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B]'
                    }`}
                  >
                    <ThumbsUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateHistoryFeedback(selectedDay.date, 'down')}
                    aria-label="Dislike past outfit"
                    className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center transition-colors ${
                      selectedDay.feedback === 'down'
                        ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111]'
                        : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B]'
                    }`}
                  >
                    <ThumbsDown className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <OutfitModelViewer
                items={selectedOutfitItems}
                model={profile.model}
                compact
              />
            </>
          ) : (
            <div className="py-12 text-center space-y-2">
              <h3 className="font-editorial text-xl font-medium">
                No outfit selected
              </h3>
              <p className="text-sm text-[#6B6B6B] dark:text-[#9CA3AF] max-w-xs mx-auto">
                Select a highlighted date on the calendar, or log an outfit from Today.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
