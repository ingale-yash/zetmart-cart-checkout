import { MinusIcon, PlusIcon } from './icons.jsx';
import styles from './QtyStepper.module.css';

/**
 * Accessible quantity stepper (−/+ buttons around a live value).
 * @param {{ value: number, min?: number, max: number, onChange: (n: number) => void,
 *   label: string, size?: 'sm'|'md', disabled?: boolean }} props
 */
export function QtyStepper({
  value,
  min = 1,
  max,
  onChange,
  label,
  size = 'md',
  disabled = false,
}) {
  const canDecrement = !disabled && value > min;
  const canIncrement = !disabled && value < max;

  return (
    <div
      className={`${styles.stepper} ${styles[size]}`}
      role="group"
      aria-label={`Quantity for ${label}`}
    >
      <button
        type="button"
        className={styles.btn}
        onClick={() => canDecrement && onChange(value - 1)}
        disabled={!canDecrement}
        aria-label={`Decrease quantity of ${label}`}
      >
        <MinusIcon size={16} />
      </button>
      <output
        className={`${styles.value} mono`}
        aria-live="polite"
        aria-label={`Quantity ${value}`}
      >
        {value}
      </output>
      <button
        type="button"
        className={styles.btn}
        onClick={() => canIncrement && onChange(value + 1)}
        disabled={!canIncrement}
        aria-label={`Increase quantity of ${label}`}
      >
        <PlusIcon size={16} />
      </button>
    </div>
  );
}
