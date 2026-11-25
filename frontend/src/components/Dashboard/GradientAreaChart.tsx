import type React from 'react';
import { useRef, useEffect, useState } from 'react';

interface GradientAreaChartProps {
  data: number[];
  height?: number;
}

export default function GradientAreaChart({
  data,
  height = 120,
}: GradientAreaChartProps): React.ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(300);
  
  useEffect(() => {
    if (containerRef.current) {
      setWidth(containerRef.current.offsetWidth);
    }
    const handleResize = () => {
      if (containerRef.current) {
        setWidth(containerRef.current.offsetWidth);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const max = Math.max(...data, 1);
  const min = Math.min(...data);
  const range = max - min || 1;
  
  const points = data.map((value, index) => {
    const x = (index / (data.length - 1)) * width;
    const y = height - ((value - min) / range) * (height - 24) - 12;
    return { x, y, value };
  });

  const linePath = points.reduce((acc, point, index, arr) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const prev = arr[index - 1];
    const cpX1 = prev.x + (point.x - prev.x) / 3;
    const cpX2 = prev.x + 2 * (point.x - prev.x) / 3;
    return `${acc} C ${cpX1} ${prev.y}, ${cpX2} ${point.y}, ${point.x} ${point.y}`;
  }, '');

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  return (
    <div ref={containerRef} className="w-full">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <defs>
        <linearGradient id="areaFill" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#a1a1aa" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="lineStroke" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#5eead4" />
          <stop offset="50%" stopColor="#a1a1aa" />
          <stop offset="100%" stopColor="#14b8a6" />
        </linearGradient>
        <filter id="softGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>
      
      <path d={areaPath} fill="url(#areaFill)" />
      
      <path
        d={linePath}
        fill="none"
        stroke="url(#lineStroke)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#softGlow)"
      />
      
      {points.map((point, index) => (
        <g key={index}>
          <circle
            cx={point.x}
            cy={point.y}
            r={index === points.length - 1 ? 5 : 3}
            fill="white"
            stroke="#a1a1aa"
            strokeWidth="2"
          />
          {index === points.length - 1 && (
            <circle cx={point.x} cy={point.y} r="2" fill="#14b8a6" />
          )}
        </g>
      ))}
    </svg>
    </div>
  );
}
