import type React from 'react';
import { useId } from 'react';
import logo from '../logo/Penguinforgelogonofon.png';

interface LogoWithCircleProps {
  size?: number;
  className?: string;
}

export default function LogoWithCircle({ size = 120, className = '' }: LogoWithCircleProps): React.ReactElement {
  const gradientId = useId()
  const inset = Math.max(6, Math.round(size * 0.12))
  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }}>
      {/* Gradient circle border */}
      <svg 
        viewBox="0 0 100 100" 
        className="absolute inset-0 w-full h-full"
        style={{ transform: 'rotate(-90deg)' }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ff2d75" />
            <stop offset="50%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#a1a1aa" />
          </linearGradient>
        </defs>
        <circle
          cx="50"
          cy="50"
          r="48"
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="3.5"
        />
      </svg>
      
      {/* Logo image container */}
      <div
        className="absolute flex items-center justify-center overflow-hidden rounded-full bg-slate-950/40 dark:bg-black/35"
        style={{ inset }}
      >
        <img 
          src={logo} 
          alt="Penguinforge Logo"
          className="w-full h-full object-cover object-center"
        />
      </div>
    </div>
  );
}
