import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';

const SecurityContext = createContext();

const HASH_STORAGE_KEY = 'nexus_vault_master_hash_v2';
const UNLOCKED_SESSION_KEY = 'nexus_vault_is_unlocked_v2';
const FAILED_ATTEMPTS_KEY = 'nexus_security_failed_attempts_v2';
const LOCKOUT_UNTIL_KEY = 'nexus_security_lockout_until_v2';
const AUDIT_LOG_KEY = 'nexus_security_audit_log_v2';
const IDLE_LOCK_MS = 45 * 60 * 1000; // 45-minute inactivity auto-lock

export const MAX_ATTEMPTS = 5;

// Master cryptographic SHA-256 authorization hash
export const DEFAULT_PASSCODE_HASH = '46a399f4f39798dbc8d9351c157d6d757c19c4b4d1022ec5bbe00b86434b8711';

// Pure-JS RFC 6234 SHA-256 fallback so local HTTP LAN testing (http://192.168.x.x) still computes real SHA-256
function sha256Fallback(ascii) {
  const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words = [];
  const asciiBitLength = ascii.length * 8;

  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  ascii += '\x80';
  while ((ascii.length % 64) - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    if (j >> 8) return '';
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

// Universal SHA-256 helper (Web Crypto in HTTPS/localhost, RFC fallback on LAN HTTP)
export async function computeSHA256(str) {
  try {
    if (window.crypto && window.crypto.subtle) {
      const buffer = new TextEncoder().encode(str);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below if Web Crypto restricted on non-HTTPS origin
  }
  const utf8Str = unescape(encodeURIComponent(str));
  return sha256Fallback(utf8Str);
}

export function SecurityProvider({ children }) {
  const [passcodeHash, setPasscodeHash] = useState(() => {
    return localStorage.getItem(HASH_STORAGE_KEY) || DEFAULT_PASSCODE_HASH;
  });

  const [isUnlocked, setIsUnlocked] = useState(() => {
    return sessionStorage.getItem(UNLOCKED_SESSION_KEY) === 'true';
  });

  const [isSecretModalOpen, setIsSecretModalOpen] = useState(false);
  const [isAdminStudioOpen, setIsAdminStudioOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [authError, setAuthError] = useState('');

  const [failedAttempts, setFailedAttempts] = useState(() => {
    try {
      return parseInt(localStorage.getItem(FAILED_ATTEMPTS_KEY) || '0', 10);
    } catch {
      return 0;
    }
  });

  const [lockoutUntil, setLockoutUntil] = useState(() => {
    try {
      return parseInt(localStorage.getItem(LOCKOUT_UNTIL_KEY) || '0', 10);
    } catch {
      return 0;
    }
  });

  const [lockoutSecondsLeft, setLockoutSecondsLeft] = useState(() => {
    try {
      const storedUntil = parseInt(localStorage.getItem(LOCKOUT_UNTIL_KEY) || '0', 10);
      const diff = storedUntil - Date.now();
      return diff > 0 ? Math.ceil(diff / 1000) : 0;
    } catch {
      return 0;
    }
  });

  const [securityAuditLogs, setSecurityAuditLogs] = useState(() => {
    try {
      const logs = localStorage.getItem(AUDIT_LOG_KEY);
      return logs ? JSON.parse(logs) : [];
    } catch {
      return [];
    }
  });

  const tapTimesRef = useRef([]);

  const addSecurityLog = useCallback((event, details, severity = 'info') => {
    const entry = {
      id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      iso: new Date().toISOString(),
      event,
      details,
      severity
    };
    setSecurityAuditLogs((prev) => {
      const updated = [entry, ...prev.slice(0, 49)];
      try {
        localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const clearSecurityLogs = useCallback(() => {
    setSecurityAuditLogs([]);
    try {
      localStorage.removeItem(AUDIT_LOG_KEY);
    } catch {}
  }, []);

  // Synchronize lockout state across browser tabs
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === LOCKOUT_UNTIL_KEY) {
        const nextUntil = parseInt(e.newValue || '0', 10);
        setLockoutUntil(nextUntil);
      } else if (e.key === FAILED_ATTEMPTS_KEY) {
        setFailedAttempts(parseInt(e.newValue || '0', 10));
      } else if (e.key === HASH_STORAGE_KEY && e.newValue) {
        setPasscodeHash(e.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Live countdown timer for security lockout (only calls setState inside interval or async tick)
  useEffect(() => {
    if (!lockoutUntil) return;
    const tick = () => {
      const diffMs = lockoutUntil - Date.now();
      if (diffMs > 0) {
        setLockoutSecondsLeft(Math.ceil(diffMs / 1000));
      } else {
        setLockoutSecondsLeft(0);
        setLockoutUntil(0);
        try {
          localStorage.removeItem(LOCKOUT_UNTIL_KEY);
        } catch {}
      }
    };
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  // Sync session state
  useEffect(() => {
    sessionStorage.setItem(UNLOCKED_SESSION_KEY, String(isUnlocked));
  }, [isUnlocked]);

  const lockVault = useCallback(() => {
    setIsUnlocked(false);
    setIsAdminStudioOpen(false);
    sessionStorage.setItem(UNLOCKED_SESSION_KEY, 'false');
    addSecurityLog('Vault Locked', 'Session locked and switched to read-only visitor mode.', 'info');
  }, [addSecurityLog]);

  // Auto-lock Admin session after inactivity
  useEffect(() => {
    if (!isUnlocked) return;
    let idleTimer = setTimeout(() => {
      lockVault();
    }, IDLE_LOCK_MS);

    const resetTimer = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        lockVault();
      }, IDLE_LOCK_MS);
    };

    const events = ['mousedown', 'keydown', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [isUnlocked, lockVault]);

  // Global Keyboard Secret Trigger: Ctrl + Shift + L (or Cmd + Shift + L)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
        e.preventDefault();
        setAuthError('');
        setIsSecretModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Mobile / Touch Secret Trigger: 5 rapid taps on logo within 2 seconds
  const handleLogoTap = () => {
    const now = Date.now();
    tapTimesRef.current = [...tapTimesRef.current.filter((t) => now - t < 2000), now];

    if (tapTimesRef.current.length >= 5) {
      tapTimesRef.current = [];
      setAuthError('');
      setIsSecretModalOpen(true);
    }
  };

  const resetLockoutState = () => {
    setFailedAttempts(0);
    setLockoutUntil(0);
    setLockoutSecondsLeft(0);
    localStorage.removeItem(FAILED_ATTEMPTS_KEY);
    localStorage.removeItem(LOCKOUT_UNTIL_KEY);
  };

  /** Records a failed passcode verification attempt and applies progressive backoff. */
  const recordFailedAttempt = (actionLabel = 'Authentication') => {
    const nextFailCount = failedAttempts + 1;
    setFailedAttempts(nextFailCount);
    localStorage.setItem(FAILED_ATTEMPTS_KEY, String(nextFailCount));

    if (nextFailCount >= MAX_ATTEMPTS) {
      const lockMinutes = nextFailCount > MAX_ATTEMPTS ? 15 : 5;
      const lockTimestamp = Date.now() + lockMinutes * 60 * 1000;
      setLockoutUntil(lockTimestamp);
      setLockoutSecondsLeft(lockMinutes * 60);
      localStorage.setItem(LOCKOUT_UNTIL_KEY, String(lockTimestamp));

      addSecurityLog(
        'CRITICAL LOCKOUT TRIGGERED',
        `${actionLabel} brute-force defense active: ${nextFailCount} failed attempts. Locked for ${lockMinutes} minutes.`,
        'critical'
      );
      return `🚨 Access Blocked: Repeated failed attempts. System locked out for ${lockMinutes} minutes.`;
    }

    if (nextFailCount >= 3) {
      const cooldownSeconds = nextFailCount === 4 ? 120 : 30;
      const cooldownTimestamp = Date.now() + cooldownSeconds * 1000;
      setLockoutUntil(cooldownTimestamp);
      setLockoutSecondsLeft(cooldownSeconds);
      localStorage.setItem(LOCKOUT_UNTIL_KEY, String(cooldownTimestamp));

      addSecurityLog(
        'Security Penalty Cooldown',
        `${actionLabel} attempt ${nextFailCount}/${MAX_ATTEMPTS} failed. ${cooldownSeconds}s penalty cooldown imposed.`,
        'warning'
      );
      return `⚠️ Invalid Passcode. Cooldown penalty: wait ${cooldownSeconds}s before next attempt.`;
    }

    const remaining = MAX_ATTEMPTS - nextFailCount;
    addSecurityLog(
      `${actionLabel} Failed`,
      `Invalid passcode entered. Attempt ${nextFailCount} of ${MAX_ATTEMPTS}.`,
      'warning'
    );
    return `Invalid Master Passcode. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`;
  };

  // Secure unlock with progressive exponential backoff rate limiting
  const unlockVault = async (enteredPasscode) => {
    if (lockoutUntil > Date.now()) {
      const secs = Math.ceil((lockoutUntil - Date.now()) / 1000);
      setAuthError(`🚨 CYBER LOCKOUT ACTIVE: Too many failed attempts. Wait ${secs}s.`);
      return false;
    }

    if (!enteredPasscode) {
      setAuthError('Please enter your Secret Passcode.');
      return false;
    }

    const enteredHash = await computeSHA256(enteredPasscode.trim());

    if (enteredHash === passcodeHash) {
      setIsUnlocked(true);
      sessionStorage.setItem(UNLOCKED_SESSION_KEY, 'true');
      setIsSecretModalOpen(false);
      setAuthError('');
      resetLockoutState();

      addSecurityLog('Vault Unlocked', 'Master SHA-256 authorization verified successfully.', 'success');

      if (pendingAction && typeof pendingAction === 'function') {
        pendingAction();
        setPendingAction(null);
      }
      return true;
    }

    setAuthError(recordFailedAttempt('Vault Unlock'));
    return false;
  };

  const updatePasscode = async (currentPasscode, newPasscode) => {
    if (lockoutUntil > Date.now()) {
      const secs = Math.ceil((lockoutUntil - Date.now()) / 1000);
      return {
        success: false,
        error: `Locked out due to repeated attempts. Wait ${secs}s.`
      };
    }

    const currentHash = await computeSHA256((currentPasscode || '').trim());
    if (currentHash !== passcodeHash) {
      return {
        success: false,
        error: recordFailedAttempt('Passcode Update')
      };
    }
    if (!newPasscode || newPasscode.trim().length < 6) {
      return { success: false, error: 'New passcode must be at least 6 characters.' };
    }
    const newHash = await computeSHA256(newPasscode.trim());
    setPasscodeHash(newHash);
    localStorage.setItem(HASH_STORAGE_KEY, newHash);
    resetLockoutState();
    addSecurityLog('Passcode Changed', 'Master cryptographic hash updated successfully.', 'success');
    return { success: true };
  };

  const requireAuth = (action) => {
    if (isUnlocked) {
      action();
    } else {
      setPendingAction(() => action);
      setAuthError('');
      setIsSecretModalOpen(true);
    }
  };

  return (
    <SecurityContext.Provider
      value={{
        isUnlocked,
        lockVault,
        unlockVault,
        updatePasscode,
        requireAuth,
        isSecretModalOpen,
        setIsSecretModalOpen,
        isAdminStudioOpen,
        setIsAdminStudioOpen,
        authError,
        setAuthError,
        handleLogoTap,
        failedAttempts,
        maxAttempts: MAX_ATTEMPTS,
        isLockedOut: lockoutSecondsLeft > 0,
        lockoutSecondsLeft,
        securityAuditLogs,
        clearSecurityLogs
      }}
    >
      {children}
    </SecurityContext.Provider>
  );
}

export const useSecurity = () => useContext(SecurityContext);
