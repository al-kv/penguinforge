import type React from 'react';

interface LogoProps {
  size?: number;
  className?: string;
}

export default function Logo({ size = 40, className = '' }: LogoProps): React.ReactElement {
  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }}>
      {/* Gradient border wrapper */}
      <div
        className="absolute inset-0 rounded-xl"
        style={{
          padding: '2px',
          background: 'linear-gradient(135deg, rgba(255,45,117,0.90), rgba(168,85,247,0.75), rgba(59,130,246,0.70))',
          WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
      
      {/* Logo container with glass effect */}
      <div className="absolute inset-[2px] rounded-xl glass-panel flex items-center justify-center overflow-hidden">
        {/* Penguin SVG Logo */}
        <svg 
          viewBox="0 0 100 100" 
          className="w-[85%] h-[85%]"
          fill="none"
        >
          {/* Penguin body */}
          <ellipse cx="50" cy="55" rx="25" ry="32" fill="#1e3a5f" />
          
          {/* White belly */}
          <ellipse cx="50" cy="60" rx="15" ry="20" fill="white" />
          
          {/* Head */}
          <circle cx="50" cy="32" r="18" fill="#1e3a5f" />
          
          {/* White face patch */}
          <ellipse cx="50" cy="35" rx="10" ry="12" fill="white" />
          
          {/* Eyes */}
          <circle cx="46" cy="30" r="2" fill="#1e3a5f" />
          <circle cx="54" cy="30" r="2" fill="#1e3a5f" />
          
          {/* Eye highlights */}
          <circle cx="47" cy="29" r="0.8" fill="white" />
          <circle cx="55" cy="29" r="0.8" fill="white" />
          
          {/* Beak */}
          <path d="M50 35 L45 40 L50 38 L55 40 Z" fill="#a1a1aa" />
          
          {/* Hammer (in right wing) */}
          <rect x="65" y="45" width="6" height="20" rx="1" fill="#a1a1aa" transform="rotate(-30 68 55)" />
          <rect x="60" y="38" width="16" height="10" rx="2" fill="#94a3b8" transform="rotate(-30 68 43)" />
          
          {/* Anvil base */}
          <path d="M30 82 L70 82 L65 88 L35 88 Z" fill="#a1a1aa" />
          <rect x="38" y="75" width="24" height="8" rx="2" fill="#a1a1aa" />
          
          {/* Feet */}
          <ellipse cx="38" cy="85" rx="8" ry="4" fill="#a1a1aa" />
          <ellipse cx="62" cy="85" rx="8" ry="4" fill="#a1a1aa" />
          
          {/* Decorative wrench */}
          <path d="M75 65 L80 60 L82 62 L77 67 Z" fill="#64748b" />
          <circle cx="78" cy="63" r="4" fill="#64748b" />
        </svg>
      </div>
    </div>
  );
}
