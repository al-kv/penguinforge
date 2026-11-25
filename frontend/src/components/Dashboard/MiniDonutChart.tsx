import type React from 'react';

interface MiniDonutChartProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  gradientColors?: [string, string];
  label?: string;
  sublabel?: string;
}

export default function MiniDonutChart({
  value,
  size = 120,
  strokeWidth = 12,
  gradientColors = ['#a1a1aa', '#14b8a6'],
  label,
  sublabel
}: MiniDonutChartProps): React.ReactElement {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (Math.min(value, 100) / 100) * circumference;
  const center = size / 2;
  
  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={`miniDonutGradient-${value}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradientColors[0]} />
            <stop offset="100%" stopColor={gradientColors[1]} />
          </linearGradient>
          <filter id={`miniDonutGlow-${value}`}>
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        
        {/* Background track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--glass-border)"
          strokeWidth={strokeWidth}
        />
        
        {/* Progress arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#miniDonutGradient-${value})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${progress} ${circumference}`}
          strokeDashoffset={0}
          transform={`rotate(-90 ${center} ${center})`}
          filter={`url(#miniDonutGlow-${value})`}
        />
        
        {/* Center text */}
        <text
          x={center}
          y={center}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="var(--text-primary)"
          fontSize={size * 0.22}
          fontWeight="bold"
        >
          {value}%
        </text>
      </svg>
      
      {label && (
        <div className="mt-2 text-center">
          <div className="text-sm font-semibold text-[var(--text-primary)]">{label}</div>
          {sublabel && <div className="text-xs text-[var(--text-secondary)]">{sublabel}</div>}
        </div>
      )}
    </div>
  );
}
