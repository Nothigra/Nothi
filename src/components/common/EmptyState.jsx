/* The one "nothing here yet" block of the site: the capybara, a title, one line, one button. */
import { Link } from 'react-router';
import LivingCapy from '../capy/LivingCapy';
import './EmptyState.css';

export default function EmptyState({ mood = 'sleep', title, text, action, to, onClick, icon: Icon, plain = false, children }) {
  return (
    <div className={`empty-state${plain ? ' plain' : ''}`}>
      <div className="empty-state-art">{Icon ? <span className="empty-state-ic"><Icon size={26} strokeWidth={1.7} /></span> : <LivingCapy mood={mood} size={78} />}</div>
      {title && <h3 className="empty-state-title">{title}</h3>}
      {text && <p className="empty-state-text">{text}</p>}
      {action && (to
        ? <Link to={to} className="btn btn-primary">{action}</Link>
        : <button type="button" className="btn btn-primary" onClick={onClick}>{action}</button>)}
      {children}
    </div>
  );
}
