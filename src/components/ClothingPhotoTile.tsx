import React, { useState } from 'react';
import { Shirt } from 'lucide-react';
import type { ClothingItem } from '../types/closet';

interface ClothingPhotoTileProps {
  item: ClothingItem;
  aspect?: '4/5' | 'square';
  className?: string;
}

export const ClothingPhotoTile: React.FC<ClothingPhotoTileProps> = ({
  item,
  aspect = '4/5',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-[#F6F5F3] dark:bg-[#18181A] border border-[#E7E5E1] dark:border-[#2A2A2E] flex items-center justify-center p-3 ${
        aspect === 'square' ? 'aspect-square' : 'aspect-[4/5]'
      } ${className}`}
    >
      {item.imageDataUrl && !imgError ? (
        <img
          src={item.imageDataUrl}
          alt={item.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain rounded-lg drop-shadow-[0_10px_18px_rgba(17,17,17,0.08)]"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-center text-[#6B6B6B] dark:text-[#9CA3AF]">
          <Shirt className="w-8 h-8 stroke-[1.5]" />
          <span className="text-xs font-medium line-clamp-2">{item.name}</span>
        </div>
      )}

      {item.needsWashing && (
        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-white/90 dark:bg-[#0E0E0F]/90 border border-[#E7E5E1] dark:border-[#2A2A2E] text-[11px] font-medium text-[#6B6B6B] dark:text-[#9CA3AF]">
          In laundry
        </span>
      )}
    </div>
  );
};
