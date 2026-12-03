import { Link } from 'react-router';
import { NiPacks, NiServices } from '../icons/NothiIcons';
import tx from '../../lib/tx';

/* Assets or Services: the first thing in the filter band, so services are never missed */
export default function KindSwitch({ active = 'assets', hrefFor }) {
  const items = [
    { id: 'assets', label: tx('Assets'), icon: NiPacks },
    { id: 'services', label: tx('Services'), icon: NiServices },
  ];
  return (
    <div className="kind" data-k={active} role="tablist" aria-label={tx('What to browse')}>
      <i className="kind-k" aria-hidden="true" />
      {items.map(({ id, label, icon: Icon }) => (
        <Link key={id} to={hrefFor(id)} role="tab" aria-selected={active === id} className={active === id ? 'on' : ''}>
          <Icon size={17} />{label}
        </Link>
      ))}
    </div>
  );
}
