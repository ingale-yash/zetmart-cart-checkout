import { useId } from 'react';
import styles from './Field.module.css';

/**
 * Labelled form control with inline error, wired for accessibility.
 * @param {{ label: string, error?: string, hint?: string, as?: 'input'|'select'|'textarea',
 *   registration: object, children?: React.ReactNode, optional?: boolean } & Record<string, any>} props
 */
export function Field({
  label,
  error,
  hint,
  as = 'input',
  registration,
  children,
  optional,
  className = '',
  ...rest
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const Control = as;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`${styles.field} ${className}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {optional ? <span className={styles.optional}> (optional)</span> : null}
      </label>
      <Control
        id={id}
        className={`${styles.control} ${error ? styles.invalid : ''}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...registration}
        {...rest}
      >
        {children}
      </Control>
      {hint && !error ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
