import type React from 'react';

interface DonutChartProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  gradientColors?: [string, string];
  centerText?: string;
  centerSubtext?: string;
}

export default function DonutChart({
  value,
  size = 140,
  strokeWidth = 10,
  gradientColors = ['#a1a1aa', '#14b8a6'],
  centerText,
  centerSubtext
}: DonutChartProps): React.ReactElement {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (Math.min(value, 100) / 100) * circumference;
  const center = size / 2;
  
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <defs>
        <linearGradient id="donutGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={gradientColors[0]} />
          <stop offset="100%" stopColor={gradientColors[1]} />
        </linearGradient>
        <filter id="donutGlow">
          <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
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
        stroke="url(#donutGradient)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={`${progress} ${circumference}`}
        strokeDashoffset={0}
        transform={`rotate(-90 ${center} ${center})`}
        filter="url(#donutGlow)"
      />
      
      {/* Center text */}
      {centerText && (
        <text
          x={center}
          y={center - (centerSubtext ? 5 : 0)}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="var(--text-primary)"
          fontSize={size * 0.22}
          fontWeight="bold"
        >
          {centerText}
        </text>
      )}
      
      {centerSubtext && (
        <text
          x={center}
          y={center + 15}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="var(--text-secondary)"
          fontSize={size * 0.1}
        >
          {centerSubtext}
        </text>
      )}
    </svg>
  );
}
