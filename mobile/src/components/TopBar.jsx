/* The top of the website on a phone: the capybara in its glass, the search, the buttons on the right. */
import { useNavigate } from 'react-router';
import { NiMessages, NiSearch } from '../../../src/components/icons/NothiIcons';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { fetchMessages, toConversations, useQuery } from '../lib/data';
import { tap } from '../lib/native';
import { CapyMark } from './ui';
import { CartButton } from './Cart';

/** onSearch: what the small search does · search: is it on screen (the big one of the page is out of sight) */
export function TopLeft({ search = false, onSearch }) {
  const nav = useNavigate();
  const { t } = useT();
  return (
    <>
      <button type="button" className="tb-capy" aria-label="Nothi" onClick={() => { tap(); nav('/'); }}><CapyMark size={27} stroke={3.1} /></button>
      {onSearch && <button type="button" className={`tb-search ${search ? 'on' : ''}`} tabIndex={search ? 0 : -1} aria-hidden={!search} onClick={() => { tap(); onSearch(); }}><NiSearch size={17} />{t('tb.search')}</button>}
    </>
  );
}

export function TopRight() {
  const nav = useNavigate();
  const { t } = useT();
  const { user } = useApp();
  const me = user?.id;
  const q = useQuery(`msgs:${me}`, () => fetchMessages(me), { enabled: !!me });
  const unread = q.data && me ? toConversations(q.data, me).reduce((n, c) => n + c.unread, 0) : 0;
  return (
    <div className="tb-right">
      <button type="button" className="icon-btn cart-btn" aria-label={`${t('tab.inbox')} (${unread})`} onClick={() => { tap(); nav('/inbox'); }}>
        <NiMessages size={20} />{unread > 0 && <i className="badge">{unread > 9 ? '9+' : unread}</i>}
      </button>
      <CartButton />
    </div>
  );
}
