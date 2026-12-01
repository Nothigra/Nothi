import { useTranslation } from 'react-i18next';
import { usePageTitle } from '../lib/pageTitle';
import EmptyState from '../components/common/EmptyState';
import tx from '../lib/tx';

export default function NotFoundPage() {
  usePageTitle('Page not found');
  useTranslation(); // re-render when the language changes
  return (
    <div className="container" style={{ maxWidth: 640, padding: '96px 16px' }}>
      <EmptyState plain title={tx('Page Not Found')} text={tx('The page you are looking for doesn\'t exist or has been moved.')} action={tx('Back to Home')} to="/" />
    </div>
  );
}
