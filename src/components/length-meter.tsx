
'use client';

import { useMemo } from 'react';
import { estimatePixelWidth } from '@/lib/pixel-width';
import { cn } from '@/lib/utils';

type MeterType = 'title' | 'description';

interface LengthConfig {
  chars: {
    tooShort: number;
    acceptableShort: number;
    optimalStart: number;
    optimalEnd: number;
    acceptableLong: number;
    tooLong: number;
  };
  pixels: {
    tooShort: number;
    acceptableShort: number;
    optimalStart: number;
    optimalEnd: number;
    acceptableLong: number;
    tooLong: number;
  };
}

const config: Record<MeterType, LengthConfig> = {
  title: {
    chars: {
      tooShort: 29,
      acceptableShort: 49,
      optimalStart: 50,
      optimalEnd: 60,
      acceptableLong: 65,
      tooLong: 66,
    },
    pixels: {
      tooShort: 199,
      acceptableShort: 299,
      optimalStart: 300,
      optimalEnd: 571,
      acceptableLong: 600,
      tooLong: 601,
    },
  },
  description: {
    chars: {
      tooShort: 119,
      acceptableShort: 139,
      optimalStart: 140,
      optimalEnd: 160,
      acceptableLong: 165,
      tooLong: 166,
    },
    pixels: {
      tooShort: 429,
      acceptableShort: 699,
      optimalStart: 700,
      optimalEnd: 923,
      acceptableLong: 960,
      tooLong: 961,
    },
  },
};

function getMeterColor(value: number, type: 'chars' | 'pixels', lengthConfig: LengthConfig): string {
  const c = lengthConfig[type];
  if (value < c.optimalStart) return 'bg-yellow-400';
  if (value >= c.optimalStart && value <= c.optimalEnd) return 'bg-green-500';
  if (value > c.optimalEnd && value <= c.acceptableLong) return 'bg-yellow-400';
  return 'bg-red-500';
}

function getProgress(value: number, type: 'chars' | 'pixels', lengthConfig: LengthConfig): number {
    const c = lengthConfig[type];
    const totalRange = c.tooLong - 0;
    const progress = (value / totalRange) * 100;
    return Math.min(progress, 100);
}


export function LengthMeter({ text, type }: { text: string, type: MeterType }) {
  const lengthConfig = config[type];

  const charCount = text.length;
  const pixelWidth = useMemo(() => estimatePixelWidth(text), [text]);

  const charColor = getMeterColor(charCount, 'chars', lengthConfig);
  const pixelColor = getMeterColor(pixelWidth, 'pixels', lengthConfig);
  
  const charProgress = getProgress(charCount, 'chars', lengthConfig);
  const pixelProgress = getProgress(pixelWidth, 'pixels', lengthConfig);

  return (
    <div className="w-full space-y-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
            <span className="w-16 shrink-0">{charCount} Chars</span>
            <div className="h-2 w-full rounded-full bg-muted">
                <div className={cn("h-full rounded-full", charColor)} style={{ width: `${charProgress}%` }} />
            </div>
        </div>
         <div className="flex items-center gap-2">
            <span className="w-16 shrink-0">{pixelWidth}px</span>
            <div className="h-2 w-full rounded-full bg-muted">
                <div className={cn("h-full rounded-full", pixelColor)} style={{ width: `${pixelProgress}%` }} />
            </div>
        </div>
    </div>
  );
}
