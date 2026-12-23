export interface PasswordRuleResult {
  id: 'length' | 'uppercase' | 'lowercase' | 'number' | 'special';
  label: string;
  met: boolean;
}

export const getPasswordChecks = (password: string): PasswordRuleResult[] => [
  {
    id: 'length',
    label: 'At least 8 characters',
    met: password.length >= 8,
  },
  {
    id: 'uppercase',
    label: 'At least one uppercase letter (A–Z)',
    met: /[A-Z]/.test(password),
  },
  {
    id: 'lowercase',
    label: 'At least one lowercase letter (a–z)',
    met: /[a-z]/.test(password),
  },
  {
    id: 'number',
    label: 'At least one number (0–9)',
    met: /[0-9]/.test(password),
  },
  {
    id: 'special',
    label: 'At least one special character (e.g. @, #, $, %)',
    met: /[^a-zA-Z0-9\s]/.test(password),
  },
];

export const validatePasswordStrength = (password: string): string | null => {
  if (!password) return 'Please enter a password.';
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one number.';
  }
  if (!/[^a-zA-Z0-9\s]/.test(password)) {
    return 'Password must include at least one special character (e.g. @, #, $, %).';
  }
  return null;
};

export const parseRecoveryErrorMessage = (params: {
  error?: string | null;
  errorCode?: string | null;
  errorDescription?: string | null;
}): string => {
  const code = (params.errorCode || '').trim().toLowerCase();
  const err = (params.error || '').trim().toLowerCase();
  const desc = (params.errorDescription || '').replace(/\+/g, ' ').trim();
  const combined = `${code} ${err} ${desc}`.toLowerCase();

  if (
    code === 'otp_expired' ||
    combined.includes('expired') ||
    combined.includes('already been used') ||
    combined.includes('invalid or has expired')
  ) {
    return 'This password reset link is invalid, expired, or has already been used. Please request a new reset email.';
  }
  if (code === 'access_denied' || combined.includes('invalid token') || combined.includes('bad_oauth_state')) {
    return desc || 'This authentication or recovery link is invalid or has expired. Please try again.';
  }
  return desc || 'Authentication failed. Please try again.';
};

export const getPasswordRecoveryRedirectUrl = (
  configuredOrigin?: string | null,
  fallbackOrigin?: string | null
): string | undefined => {
  const raw = (configuredOrigin || fallbackOrigin || '').trim();
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
    return undefined;
  } catch {
    return undefined;
  }
};
