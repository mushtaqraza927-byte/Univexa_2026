import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface AppearanceSettingCardProps {
  onToggleNotify?: (isDark: boolean) => void;
}

export const AppearanceSettingCard: React.FC<AppearanceSettingCardProps> = ({
  onToggleNotify,
}) => {
  const { isDark, toggleTheme } = useTheme();

  const handleToggle = () => {
    const nextIsDark = !isDark;
    toggleTheme();
    onToggleNotify?.(nextIsDark);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-slate-950">Appearance</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Choose how Univexa looks on this device.
        </p>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
            {isDark ? <Moon className="h-4 w-4 text-blue-600" /> : <Sun className="h-4 w-4 text-amber-500" />}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">Dark Mode</p>
            <p className="text-xs text-slate-500">
              {isDark
                ? 'Dark theme is enabled for comfortable viewing in low light.'
                : 'Switch to a darker color theme for reduced eye strain.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          aria-label="Toggle Dark Mode"
          onClick={handleToggle}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 ${
            isDark ? 'bg-blue-600' : 'bg-slate-300'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
              isDark ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </div>
  );
};
