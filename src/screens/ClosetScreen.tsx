import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { ClothingPhotoTile } from '../components/ClothingPhotoTile';
import {
  CATEGORY_OPTIONS,
  COLOR_SWATCHES,
  SEASON_OPTIONS,
  type ClothingCategory,
  type ClothingItem,
  type Season,
} from '../types/closet';

interface ClosetScreenProps {
  items: ClothingItem[];
  onUpdateItem: (item: ClothingItem) => void;
  onDeleteItem: (id: string) => void;
  onGoToAdd: () => void;
}

export const ClosetScreen: React.FC<ClosetScreenProps> = ({
  items,
  onUpdateItem,
  onDeleteItem,
  onGoToAdd,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ClothingCategory | 'all'>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [seasonFilter, setSeasonFilter] = useState<Season | 'all'>('all');
  const [formalityFilter, setFormalityFilter] = useState<number | 'all'>('all');
  const [showWashOnly, setShowWashOnly] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ClothingItem | null>(null);

  const availableColors = useMemo(() => {
    const set = new Set(items.map((i) => i.primaryColor));
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (colorFilter !== 'all' && item.primaryColor !== colorFilter) return false;
      if (seasonFilter !== 'all' && !item.seasons.includes(seasonFilter)) return false;
      if (formalityFilter !== 'all' && item.formality !== formalityFilter) return false;
      if (showWashOnly && !item.needsWashing) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${item.name} ${item.primaryColor} ${item.material} ${item.subcategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    items,
    categoryFilter,
    colorFilter,
    seasonFilter,
    formalityFilter,
    showWashOnly,
    search,
  ]);

  const handleToggleWash = (item: ClothingItem) => {
    const updated = { ...item, needsWashing: !item.needsWashing };
    onUpdateItem(updated);
    if (selectedItem?.id === item.id) {
      setSelectedItem(updated);
    }
  };

  return (
    <div className="space-y-6">
      {/* Quiet Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight">
            Closet
          </h1>
          <p className="text-sm text-[#6B6B6B] dark:text-[#9CA3AF] mt-1 tabular-nums">
            {items.length} {items.length === 1 ? 'item' : 'items'} in your closet
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToAdd}
          className="min-h-[42px] px-4 rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-sm font-medium inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Add item</span>
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="editorial-card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B6B6B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search garments, fabrics, colors..."
              aria-label="Search closet items"
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] text-sm placeholder:text-[#6B6B6B]"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowWashOnly((v) => !v)}
            className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              showWashOnly
                ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B] dark:text-[#9CA3AF]'
            }`}
          >
            Laundry ({items.filter((i) => i.needsWashing).length})
          </button>
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
              categoryFilter === 'all'
                ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111]'
                : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B] dark:text-[#9CA3AF]'
            }`}
          >
            All
          </button>
          {CATEGORY_OPTIONS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                categoryFilter === cat.id
                  ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111]'
                  : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B] dark:text-[#9CA3AF]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Secondary Select Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by season"
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value as Season | 'all')}
            className="min-h-[36px] px-3 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] text-xs font-medium"
          >
            <option value="all">All seasons</option>
            {SEASON_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by color"
            value={colorFilter}
            onChange={(e) => setColorFilter(e.target.value)}
            className="min-h-[36px] px-3 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] text-xs font-medium"
          >
            <option value="all">All colors</option>
            {availableColors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by formality"
            value={formalityFilter}
            onChange={(e) =>
              setFormalityFilter(
                e.target.value === 'all' ? 'all' : Number(e.target.value)
              )
            }
            className="min-h-[36px] px-3 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] text-xs font-medium"
          >
            <option value="all">All formality</option>
            <option value="1">1 · Casual</option>
            <option value="2">2 · Relaxed</option>
            <option value="3">3 · Smart casual</option>
            <option value="4">4 · Tailored</option>
            <option value="5">5 · Formal</option>
          </select>

          {(categoryFilter !== 'all' ||
            colorFilter !== 'all' ||
            seasonFilter !== 'all' ||
            formalityFilter !== 'all' ||
            showWashOnly ||
            search) && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setColorFilter('all');
                setSeasonFilter('all');
                setFormalityFilter('all');
                setShowWashOnly(false);
                setSearch('');
              }}
              className="min-h-[36px] px-2.5 text-xs font-medium text-[#1F3D36] dark:text-[#4E8C7D] hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Product Photo Grid */}
      {filteredItems.length === 0 ? (
        <div className="editorial-card p-10 text-center space-y-3">
          <h2 className="font-editorial text-xl font-medium">
            {items.length === 0 ? 'Your closet is empty' : 'No matching garments'}
          </h2>
          <p className="text-sm text-[#6B6B6B] dark:text-[#9CA3AF]">
            {items.length === 0
              ? 'Photograph or upload garments to begin curating your wardrobe.'
              : 'Adjust your filters or add a new item.'}
          </p>
          <button
            type="button"
            onClick={onGoToAdd}
            className="min-h-[44px] px-5 rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-sm font-medium inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add garment</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {filteredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedItem(item)}
              className="text-left group focus-visible:outline-none"
            >
              <ClothingPhotoTile
                item={item}
                className="group-hover:border-[#1F3D36]/50 dark:group-hover:border-[#4E8C7D]/60 transition-colors"
              />
              <div className="mt-2 space-y-0.5 px-0.5">
                <p className="text-sm font-medium text-[#111111] dark:text-[#F4F4F2] line-clamp-1">
                  {item.name}
                </p>
                <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] line-clamp-1">
                  {item.primaryColor} · {item.material}
                  {item.waterproof ? ' · Waterproof' : ''}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Item Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="editorial-card w-full sm:max-w-md rounded-b-none sm:rounded-b-2xl p-6 space-y-5 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] capitalize">
                  {selectedItem.category} · {selectedItem.subcategory}
                </p>
                <h2 className="font-editorial text-2xl font-medium mt-0.5">
                  {selectedItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close item details"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-w-[240px] mx-auto">
              <ClothingPhotoTile item={selectedItem} />
            </div>

            {/* Editable Chips */}
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1.5">
                  Category
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        const updated = { ...selectedItem, category: c.id };
                        setSelectedItem(updated);
                        onUpdateItem(updated);
                      }}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border ${
                        selectedItem.category === c.id
                          ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                          : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1.5">
                  Color
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.name}
                      type="button"
                      onClick={() => {
                        const updated = { ...selectedItem, primaryColor: sw.name };
                        setSelectedItem(updated);
                        onUpdateItem(updated);
                      }}
                      className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 ${
                        selectedItem.primaryColor === sw.name
                          ? 'border-[#1F3D36] bg-[#1F3D36]/10 dark:border-[#4E8C7D]'
                          : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-[#E7E5E1]"
                        style={{ backgroundColor: sw.hex }}
                      />
                      {sw.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1">
                    Formality ({selectedItem.formality}/5)
                  </p>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          const updated = { ...selectedItem, formality: n };
                          setSelectedItem(updated);
                          onUpdateItem(updated);
                        }}
                        className={`flex-1 min-h-[36px] rounded-lg text-xs font-medium border ${
                          selectedItem.formality === n
                            ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                            : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1">
                    Warmth ({selectedItem.warmth}/5)
                  </p>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          const updated = { ...selectedItem, warmth: n };
                          setSelectedItem(updated);
                          onUpdateItem(updated);
                        }}
                        className={`flex-1 min-h-[36px] rounded-lg text-xs font-medium border ${
                          selectedItem.warmth === n
                            ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                            : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E7E5E1] dark:border-[#2A2A2E]">
              <button
                type="button"
                onClick={() => handleToggleWash(selectedItem)}
                className={`flex-1 min-h-[42px] rounded-xl border text-xs font-medium ${
                  selectedItem.needsWashing
                    ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                    : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                }`}
              >
                {selectedItem.needsWashing ? 'Mark as clean' : 'Mark for laundry'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteItem(selectedItem.id);
                  setSelectedItem(null);
                }}
                aria-label="Delete item"
                className="min-h-[42px] px-4 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] text-xs font-medium text-red-600 dark:text-red-400 inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
