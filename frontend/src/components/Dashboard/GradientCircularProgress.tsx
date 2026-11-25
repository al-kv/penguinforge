import type React from 'react';

interface GradientCircularProgressProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  gradientColors?: [string, string];
  trackColor?: string;
}

export default function GradientCircularProgress({
  value,
  size = 100,
  strokeWidth = 6,
  gradientColors = ['#a1a1aa', '#14b8a6'],
  trackColor = 'rgba(255, 255, 255, 0.1)'
}: GradientCircularProgressProps): React.ReactElement {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (value / 100) * circumference;
  const center = size / 2;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <defs>
        <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={gradientColors[0]} />
          <stop offset="100%" stopColor={gradientColors[1]} />
        </linearGradient>
      </defs>
      
      {/* Background track */}
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={trackColor}
        strokeWidth={strokeWidth}
      />
      
      {/* Progress arc */}
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke="url(#progressGradient)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={`${progress} ${circumference}`}
        strokeDashoffset={0}
        transform={`rotate(-90 ${center} ${center})`}
        style={{
          filter: 'drop-shadow(0 0 6px rgba(255, 45, 117, 0.4))'
        }}
      />
      
      {/* Center value */}
      <text
        x={center}
        y={center}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--text-primary)"
        fontSize={size * 0.25}
        fontWeight="bold"
      >
        {value}%
      </text>
    </svg>
  );
}
