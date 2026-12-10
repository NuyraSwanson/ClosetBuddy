import React from 'react';
import {
  MANNEQUIN_BODY_TYPES,
  MannequinSvg,
  OFFICIAL_MONK_HEX,
} from './ModelViewer';
import {
  FRAME_OPTIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  MONK_SKIN_TONES,
  type BodyType,
  type ModelConfig,
} from '../types/closet';

interface ModelCustomizerProps {
  model: ModelConfig;
  onChange: (next: ModelConfig) => void;
  showSaveButton?: boolean;
  onSaveComplete?: () => void;
}

function formatHeightFeet(cm: number): string {
  const totalInches = Math.round(cm / 2.54);
  const ft = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${cm} cm (${ft}'${inches}")`;
}

export const ModelCustomizer: React.FC<ModelCustomizerProps> = ({
  model,
  onChange,
  showSaveButton = false,
  onSaveComplete,
}) => {
  const update = (patch: Partial<ModelConfig>) => {
    onChange({ ...model, ...patch, configured: true });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      {/* Live 3:4 Faceless Mannequin Preview */}
      <div className="md:col-span-4 space-y-2.5">
        <div className="w-full max-w-[260px] mx-auto aspect-[3/4] rounded-2xl overflow-hidden bg-[#F6F5F3] border border-[#E7E5E1] dark:border-[#2A2A2E] shadow-[0_8px_24px_rgba(17,17,17,0.06)] flex items-center justify-center">
          <MannequinSvg model={model} className="w-full h-full" />
        </div>
        <p className="text-[11px] text-[#6B6B6B] dark:text-[#9CA3AF] text-center tabular-nums">
          {formatHeightFeet(model.heightCm)}
        </p>
      </div>

      {/* Controls */}
      <div className="md:col-span-8 space-y-5">
        {/* Official Monk Skin Tone Scale (1–10) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#111111] dark:text-[#F4F4F2]">
              Skin tone
            </span>
            <span className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] tabular-nums">
              Monk {model.monkSkinTone}/10
            </span>
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {MONK_SKIN_TONES.map((tone) => {
              const active = model.monkSkinTone === tone.id;
              const hex = OFFICIAL_MONK_HEX[tone.id] || tone.hex;
              return (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() => update({ monkSkinTone: tone.id })}
                  title={tone.label}
                  aria-label={`Skin tone ${tone.label}`}
                  className={`h-10 rounded-xl border transition-transform ${
                    active
                      ? 'ring-2 ring-[#1F3D36] dark:ring-[#4E8C7D] ring-offset-2 ring-offset-white dark:ring-offset-[#18181A] scale-105 border-[#111111]'
                      : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Proportional Body Type Silhouette Cards (6 types matching preview) */}
        <div>
          <span className="block text-xs font-medium text-[#111111] dark:text-[#F4F4F2] mb-2">
            Body type
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {MANNEQUIN_BODY_TYPES.map((bt) => {
              const active = model.bodyType === bt.id;
              return (
                <button
                  key={bt.id}
                  type="button"
                  onClick={() => update({ bodyType: bt.id as BodyType })}
                  className={`rounded-xl border p-3 flex flex-col items-center text-center gap-1.5 transition-colors ${
                    active
                      ? 'border-[#1F3D36] dark:border-[#4E8C7D] bg-[#1F3D36]/5 dark:bg-[#4E8C7D]/15 text-[#111111] dark:text-[#F4F4F2]'
                      : 'border-[#E7E5E1] dark:border-[#2A2A2E] bg-white dark:bg-[#18181A] text-[#6B6B6B] dark:text-[#9CA3AF]'
                  }`}
                >
                  <MannequinSvg
                    model={{ ...model, bodyType: bt.id as BodyType }}
                    silhouetteOnly
                    className="h-14 w-auto"
                  />
                  <span className="text-xs font-semibold text-[#111111] dark:text-[#F4F4F2]">
                    {bt.label}
                  </span>
                  <span className="text-[11px] leading-tight">
                    {bt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Frame + Height */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="block text-xs font-medium text-[#111111] dark:text-[#F4F4F2] mb-2">
              Frame
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F6F5F3] dark:bg-[#0E0E0F] border border-[#E7E5E1] dark:border-[#2A2A2E]">
              {FRAME_OPTIONS.map((f) => {
                const active = model.frame === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => update({ frame: f.id })}
                    className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white dark:bg-[#18181A] text-[#111111] dark:text-[#F4F4F2] shadow-xs'
                        : 'text-[#6B6B6B] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="model-height-slider"
                className="text-xs font-medium text-[#111111] dark:text-[#F4F4F2]"
              >
                Height
              </label>
              <span className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] tabular-nums">
                {formatHeightFeet(model.heightCm)}
              </span>
            </div>
            <input
              id="model-height-slider"
              type="range"
              min={150}
              max={200}
              step={1}
              value={model.heightCm}
              onChange={(e) => update({ heightCm: Number(e.target.value) })}
              className="w-full accent-[#1F3D36] dark:accent-[#4E8C7D] h-2 bg-[#E7E5E1] dark:bg-[#2A2A2E] rounded-lg cursor-pointer mt-2"
            />
          </div>
        </div>

        {/* Hair Silhouette & Color */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="block text-xs font-medium text-[#111111] dark:text-[#F4F4F2] mb-2">
              Hair silhouette
            </span>
            <div className="flex flex-wrap gap-1.5">
              {HAIR_STYLES.map((hs) => {
                const active = model.hairStyle === hs.id;
                return (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => update({ hairStyle: hs.id })}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F] dark:border-[#4E8C7D]'
                        : 'bg-white dark:bg-[#18181A] border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {hs.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#111111] dark:text-[#F4F4F2] mb-2">
              Hair color
            </span>
            <div className="flex flex-wrap gap-2">
              {HAIR_COLORS.map((hc) => {
                const active = model.hairColor === hc.id;
                return (
                  <button
                    key={hc.id}
                    type="button"
                    onClick={() => update({ hairColor: hc.id })}
                    title={hc.label}
                    aria-label={`Hair color ${hc.label}`}
                    className={`w-9 h-9 rounded-xl border transition-transform ${
                      active
                        ? 'ring-2 ring-[#1F3D36] dark:ring-[#4E8C7D] ring-offset-2 ring-offset-white dark:ring-offset-[#18181A] scale-105 border-[#111111]'
                        : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                    }`}
                    style={{ backgroundColor: hc.hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {showSaveButton && onSaveComplete && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onSaveComplete}
              className="w-full sm:w-auto min-h-[44px] px-6 rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-sm font-medium hover:opacity-95 transition-opacity"
            >
              Save model preferences
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
