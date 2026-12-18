import { AlertIcon, BoxIcon } from './icons.jsx';
import { Button } from './Button.jsx';
import styles from './StatusView.module.css';

/**
 * Centered empty / error state with an optional action.
 * @param {{ tone?: 'empty'|'error', title: string, description?: string,
 *   action?: { label: string, to?: string, onClick?: () => void } }} props
 */
export function StatusView({ tone = 'empty', title, description, action }) {
  return (
    <div className={`${styles.wrap} ${styles[tone]}`} role={tone === 'error' ? 'alert' : undefined}>
      <span className={styles.icon}>
        {tone === 'error' ? <AlertIcon size={28} /> : <BoxIcon size={28} />}
      </span>
      <h2 className={styles.title}>{title}</h2>
      {description ? <p className={styles.description}>{description}</p> : null}
      {action ? (
        <Button
          variant={tone === 'error' ? 'secondary' : 'primary'}
          to={action.to}
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}
