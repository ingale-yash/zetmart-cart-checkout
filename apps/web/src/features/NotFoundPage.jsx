import { StatusView } from '../components/ui/StatusView.jsx';
import { useDocumentTitle } from '../lib/useDocumentTitle.js';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="container page">
      <StatusView
        title="Page not found"
        description="The page you're looking for doesn't exist or has moved."
        action={{ label: 'Go to products', to: '/products' }}
      />
    </div>
  );
}
