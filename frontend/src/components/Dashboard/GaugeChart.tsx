import type React from 'react';

interface GaugeChartProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  gradientColors?: [string, string];
  label?: string;
  sublabel?: string;
}

export default function GaugeChart({
  value,
  max = 100,
  size = 120,
  strokeWidth = 8,
  gradientColors = ['#a1a1aa', '#14b8a6'],
  label,
  sublabel
}: GaugeChartProps): React.ReactElement {
  const percentage = Math.min((value / max) * 100, 100);
  const radius = (size - strokeWidth) / 2;
  const center = size / 2;
  
  // Дуга 240 градусов (от -210 до 30 градусов)
  const startAngle = -210;
  const endAngle = 30;
  const arcAngle = endAngle - startAngle;
  const progressAngle = startAngle + (arcAngle * percentage) / 100;
  
  const polarToCartesian = (angle: number) => {
    const rad = (angle * Math.PI) / 180;
    return {
      x: center + radius * Math.cos(rad),
      y: center + radius * Math.sin(rad)
    };
  };
  
  const describeArc = (start: number, end: number) => {
    const startPt = polarToCartesian(end);
    const endPt = polarToCartesian(start);
    const largeArcFlag = end - start <= 180 ? '0' : '1';
    
    return [
      'M', startPt.x, startPt.y,
      'A', radius, radius, 0, largeArcFlag, 0, endPt.x, endPt.y
    ].join(' ');
  };
  
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <defs>
        <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={gradientColors[0]} />
          <stop offset="100%" stopColor={gradientColors[1]} />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      
      {/* Background track */}
      <path
        d={describeArc(startAngle, endAngle)}
        fill="none"
        stroke="var(--glass-border)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      
      {/* Progress arc */}
      <path
        d={describeArc(startAngle, progressAngle)}
        fill="none"
        stroke="url(#gaugeGradient)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        filter="url(#glow)"
      />
      
      {/* Center text */}
      <text
        x={center}
        y={center + 8}
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize={size * 0.28}
        fontWeight="bold"
      >
        {Math.round(percentage)}%
      </text>
      
      {label && (
        <text
          x={center}
          y={center + size * 0.25}
          textAnchor="middle"
          fill="var(--text-secondary)"
          fontSize={size * 0.12}
        >
          {label}
        </text>
      )}
    </svg>
  );
}
