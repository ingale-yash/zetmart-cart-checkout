import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertIcon, CheckIcon, CloseIcon, InfoIcon } from './icons.jsx';
import styles from './Toast.module.css';

const ToastContext = createContext(null);
const DEFAULT_DURATION = 4500;
const MAX_TOASTS = 4;

/**
 * App-wide toast notifications rendered in an aria-live region so screen
 * readers announce cart updates and errors.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const show = useCallback(
    (type, message, { action, duration = DEFAULT_DURATION } = {}) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-(MAX_TOASTS - 1)), { id, type, message, action }]);
      if (duration > 0) setTimeout(() => dismiss(id), duration);
      return id;
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (message, opts) => show('success', message, opts),
      error: (message, opts) => show('error', message, { duration: 7000, ...opts }),
      info: (message, opts) => show('info', message, opts),
      dismiss,
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={`${styles.region} no-print`} role="region" aria-label="Notifications">
        <ol aria-live="polite" aria-relevant="additions" className={styles.list}>
          {toasts.map((t) => (
            <li
              key={t.id}
              className={`${styles.toast} ${styles[t.type]}`}
              role={t.type === 'error' ? 'alert' : 'status'}
            >
              <span className={styles.icon}>
                {t.type === 'success' ? (
                  <CheckIcon size={18} />
                ) : t.type === 'error' ? (
                  <AlertIcon size={18} />
                ) : (
                  <InfoIcon size={18} />
                )}
              </span>
              <span className={styles.message}>{t.message}</span>
              {t.action ? (
                <button
                  type="button"
                  className={styles.action}
                  onClick={() => {
                    t.action.onClick();
                    dismiss(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              ) : null}
              <button
                type="button"
                className={styles.close}
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
              >
                <CloseIcon size={16} />
              </button>
            </li>
          ))}
        </ol>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
