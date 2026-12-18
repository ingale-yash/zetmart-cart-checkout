import { Spinner } from '../ui/Spinner.jsx';

export function PageLoader() {
  return (
    <div
      className="container page"
      style={{ display: 'flex', justifyContent: 'center', paddingTop: 96 }}
    >
      <Spinner size={28} label="Loading page" />
    </div>
  );
}
