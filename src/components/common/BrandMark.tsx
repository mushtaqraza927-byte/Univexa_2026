import React, { useState } from 'react';
import { BookOpen, Briefcase, Code2, GraduationCap, Users } from 'lucide-react';

interface UnivexaLogoProps {
  showTagline?: boolean;
  darkSurface?: boolean;
  size?: 'sm' | 'md';
  onClick?: () => void;
}

export const UnivexaLogo: React.FC<UnivexaLogoProps> = ({
  showTagline = false,
  darkSurface = false,
  size = 'md',
  onClick,
}) => {
  const [imgError, setImgError] = useState(false);

  const iconBox = size === 'sm' ? 'h-7 w-7 sm:h-8 sm:w-8' : 'h-8 w-8 sm:h-10 sm:w-10';
  const titleSize = size === 'sm' ? 'text-base sm:text-lg' : 'text-base sm:text-xl';

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-2 sm:gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg min-w-0"
    >
      <div
        className={`${iconBox} shrink-0 flex items-center justify-center rounded-xl ${
          darkSurface ? 'bg-white/95 p-1' : 'bg-white border border-slate-200/80 p-1 shadow-xs'
        }`}
      >
        {!imgError ? (
          <img
            src="/assets/aistudio/Modern_Blue_Ribbon_U_Logo_bace9dca.png"
            alt="Univexa logo"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
            <path
              d="M7 7v11a9 9 0 0018 0V7"
              fill="none"
              stroke="#1d4ed8"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx="24" cy="5.5" r="2.5" fill="#0f172a" />
          </svg>
        )}
      </div>

      <div className="min-w-0">
        <span
          className={`block font-display font-bold tracking-tight leading-none whitespace-nowrap ${titleSize} ${
            darkSurface ? 'text-white' : 'text-slate-950'
          }`}
        >
          Univexa
        </span>
        {showTagline && (
          <span
            className={`mt-0.5 hidden sm:block text-xs font-medium tracking-tight whitespace-nowrap ${
              darkSurface ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            Connect. Collaborate. Create.
          </span>
        )}
      </div>
    </button>
  );
};

interface EcosystemNode {
  id: string;
  label: string;
  caption: string;
  angleClass: string;
  bgClass: string;
  iconColor: string;
  Icon: React.FC<{ className?: string }>;
}

const ECOSYSTEM_NODES: EcosystemNode[] = [
  {
    id: 'community',
    label: 'Intercollege Network',
    caption: 'Connects students across Indian campuses into one collaborative peer network.',
    angleClass: 'top-1 left-1/2 -translate-x-1/2 -translate-y-1/2',
    bgClass: 'bg-blue-600 text-white border-blue-500',
    iconColor: 'text-white',
    Icon: Users,
  },
  {
    id: 'resources',
    label: 'Study Materials',
    caption: 'Centralizes verified notes, lab manuals, and question banks across departments.',
    angleClass: 'top-1/2 right-1 translate-x-1/2 -translate-y-1/2',
    bgClass: 'bg-rose-600 text-white border-rose-500',
    iconColor: 'text-white',
    Icon: BookOpen,
  },
  {
    id: 'careers',
    label: 'Placements & Career Pilot',
    caption: 'Bridges skill gaps with CareerPilot roadmaps, resume reviews, and placement alerts.',
    angleClass: 'bottom-1 left-1/2 -translate-x-1/2 translate-y-1/2',
    bgClass: 'bg-amber-500 text-white border-amber-400',
    iconColor: 'text-white',
    Icon: Briefcase,
  },
  {
    id: 'projects',
    label: 'Projects & Hackathons',
    caption: 'Matches cross-college teammates for hackathons, research, and real-world builds.',
    angleClass: 'top-1/2 left-1 -translate-x-1/2 -translate-y-1/2',
    bgClass: 'bg-emerald-600 text-white border-emerald-500',
    iconColor: 'text-white',
    Icon: Code2,
  },
];

export const DynamicEcosystemLogo: React.FC<{
  onSelectPillar?: (id: string) => void;
}> = ({ onSelectPillar }) => {
  const [activeNodeId, setActiveNodeId] = useState<string>('community');
  const activeNode = ECOSYSTEM_NODES.find((n) => n.id === activeNodeId) ?? ECOSYSTEM_NODES[0];

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-56 w-56 sm:h-64 sm:w-64 items-center justify-center">
        {/* Soft background halo */}
        <div
          className="absolute inset-4 rounded-full bg-gradient-to-br from-blue-100/70 via-slate-100/40 to-violet-100/60 blur-xl"
          aria-hidden="true"
        />

        {/* SVG dashed bridge lines connecting fragmented nodes to center */}
        <svg
          viewBox="0 0 240 240"
          className="absolute inset-0 h-full w-full pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="120"
            cy="120"
            r="96"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1.25"
            strokeDasharray="4 5"
          />
          <circle
            cx="120"
            cy="120"
            r="64"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="1"
          />
          <line x1="120" y1="24" x2="120" y2="216" stroke="#dbeafe" strokeWidth="1.5" />
          <line x1="24" y1="120" x2="216" y2="120" stroke="#dbeafe" strokeWidth="1.5" />
        </svg>

        {/* Slowly rotating orbital ring with 4 counter-rotating ecosystem nodes */}
        <div className="animate-orbit absolute inset-4 rounded-full">
          {ECOSYSTEM_NODES.map((node) => {
            const isSelected = node.id === activeNodeId;
            const NodeIcon = node.Icon;
            return (
              <div key={node.id} className={`absolute ${node.angleClass}`}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveNodeId(node.id)}
                  onFocus={() => setActiveNodeId(node.id)}
                  onClick={() => {
                    setActiveNodeId(node.id);
                    onSelectPillar?.(node.id);
                  }}
                  aria-label={node.label}
                  className={`animate-orbit-reverse flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-md transition-transform duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    node.bgClass
                  } ${isSelected ? 'scale-115 ring-4 ring-blue-500/20' : 'hover:scale-110'}`}
                >
                  <NodeIcon className={`h-5 w-5 ${node.iconColor}`} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Central unified hub */}
        <div className="relative z-10 flex h-24 w-24 flex-col items-center justify-center rounded-full border border-slate-200 bg-white shadow-lg">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-slate-900 via-blue-900 to-blue-700 text-white shadow-inner">
            <GraduationCap className="h-6 w-6" />
          </div>
          <span className="mt-1 text-[10px] font-semibold tracking-wide text-slate-600">
            ONE HUB
          </span>
        </div>
      </div>

      {/* Dynamic interactive readout explaining the problem-to-solution bridge */}
      <div className="mt-3 min-h-[42px] max-w-md text-center px-4">
        <p className="text-xs font-semibold text-blue-700">{activeNode.label}</p>
        <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">{activeNode.caption}</p>
      </div>
    </div>
  );
};
