import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, SwitchCamera, Trash2, X } from 'lucide-react';
import {
  analyzeClothingImage,
  compressImageDataUrl,
} from '../services/geminiClient';
import type { GeminiAnalyzedTags } from '../types/closet';

export interface CapturedQueueEntry {
  tempId: string;
  imageDataUrl: string;
  imageHash?: string;
  status: 'analyzing' | 'ready' | 'error';
  tags?: GeminiAnalyzedTags;
  error?: string;
}

interface AddScreenProps {
  onFinishBatch: (entries: CapturedQueueEntry[]) => void;
  onCancel: () => void;
}

export const AddScreen: React.FC<AddScreenProps> = ({
  onFinishBatch,
  onCancel,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'denied'>(
    'starting'
  );
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );
  const [flashActive, setFlashActive] = useState(false);
  const [queue, setQueue] = useState<CapturedQueueEntry[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      setCameraState('starting');
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState('denied');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraState('active');
      } catch {
        if (!cancelled) {
          setCameraState('denied');
        }
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [facingMode]);

  const enqueueImage = async (rawDataUrl: string) => {
    const compressed = await compressImageDataUrl(rawDataUrl, 900, 0.84);
    const tempId = `cap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const entry: CapturedQueueEntry = {
      tempId,
      imageDataUrl: compressed,
      status: 'analyzing',
    };
    setQueue((prev) => [...prev, entry]);

    try {
      const result = await analyzeClothingImage(compressed);
      setQueue((prev) =>
        prev.map((q) =>
          q.tempId === tempId
            ? {
                ...q,
                status: 'ready',
                tags: result.tags,
                imageHash: result.imageHash,
              }
            : q
        )
      );
    } catch (err: unknown) {
      setQueue((prev) =>
        prev.map((q) =>
          q.tempId === tempId
            ? {
                ...q,
                status: 'error',
                error:
                  err instanceof Error
                    ? err.message
                    : 'Auto-tagging failed; you can assign tags manually.',
              }
            : q
        )
      );
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);

    setFlashActive(true);
    setTimeout(() => setFlashActive(false), 160);

    enqueueImage(dataUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          enqueueImage(reader.result);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const removeQueued = (tempId: string) => {
    setQueue((prev) => prev.filter((q) => q.tempId !== tempId));
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0E0E0F] text-[#F4F4F2] flex flex-col">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 z-20">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close camera"
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#18181A] border border-[#2A2A2E] flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center">
          <p className="text-sm font-medium">Add garments</p>
          <p className="text-xs text-[#9CA3AF]">
            Capture multiple pieces, then select Done
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
          }
          aria-label="Switch camera"
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#18181A] border border-[#2A2A2E] flex items-center justify-center"
        >
          <SwitchCamera className="w-4 h-4" />
        </button>
      </div>

      {/* Viewfinder */}
      <div className="relative flex-1 mx-4 rounded-2xl overflow-hidden border border-[#2A2A2E] bg-[#18181A] flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`w-full h-full object-cover ${
            cameraState === 'active' ? 'block' : 'hidden'
          }`}
        />

        {flashActive && (
          <div className="absolute inset-0 bg-white/80 z-30 pointer-events-none" />
        )}

        {cameraState !== 'active' && (
          <div className="p-6 text-center max-w-sm space-y-4 z-10">
            <div className="w-12 h-12 rounded-2xl border border-[#2A2A2E] bg-[#0E0E0F] mx-auto flex items-center justify-center">
              <Camera className="w-5 h-5 text-[#9CA3AF]" />
            </div>
            <div>
              <h2 className="font-editorial text-xl font-medium">
                {cameraState === 'denied'
                  ? 'Camera access unavailable'
                  : 'Initializing camera...'}
              </h2>
              <p className="text-sm text-[#9CA3AF] mt-1">
                {cameraState === 'denied'
                  ? 'Upload one or multiple garment photos from your device instead.'
                  : 'Preparing viewfinder...'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-5 rounded-xl bg-[#1F3D36] text-white text-sm font-medium inline-flex items-center gap-2"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Upload photos</span>
            </button>
          </div>
        )}

        {cameraState === 'active' && (
          <div className="absolute inset-6 pointer-events-none rounded-2xl border border-dashed border-white/50 flex items-end justify-center pb-4">
            <span className="px-3 py-1 rounded-lg bg-black/55 text-xs text-white/90">
              Frame one item per shot
            </span>
          </div>
        )}
      </div>

      {/* Bottom Queue & Shutter */}
      <div className="p-4 space-y-3 bg-[#0E0E0F]">
        {queue.length > 0 && (
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {queue.map((entry) => (
              <div
                key={entry.tempId}
                className="relative shrink-0 w-16 h-20 rounded-xl border border-[#2A2A2E] overflow-hidden bg-[#18181A]"
              >
                <img
                  src={entry.imageDataUrl}
                  alt="Captured garment preview"
                  className="w-full h-full object-cover"
                />
                {entry.status === 'analyzing' && (
                  <div className="absolute inset-0 animate-editorial-shimmer flex items-center justify-center">
                    <span className="text-[10px] font-medium bg-black/70 px-1.5 py-0.5 rounded">
                      Tagging
                    </span>
                  </div>
                )}
                {entry.status === 'ready' && (
                  <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#1F3D36] text-white flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeQueued(entry.tempId)}
                  aria-label="Remove captured photo"
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-4 max-w-md mx-auto w-full">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-xl border border-[#2A2A2E] bg-[#18181A] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ImagePlus className="w-4 h-4" />
            <span>Upload</span>
          </button>

          <button
            type="button"
            onClick={handleCapturePhoto}
            disabled={cameraState !== 'active'}
            aria-label="Capture photo"
            className="w-16 h-16 rounded-full bg-white text-[#111111] ring-4 ring-white/25 flex items-center justify-center disabled:opacity-35 transition-opacity"
          >
            <Camera className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={() => onFinishBatch(queue)}
            disabled={queue.length === 0}
            className="min-h-[44px] px-5 rounded-xl bg-[#1F3D36] text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            <span>Done ({queue.length})</span>
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />
    </div>
  );
};
