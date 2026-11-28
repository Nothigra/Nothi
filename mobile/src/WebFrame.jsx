import { useEffect, useState } from 'react';
import { CapyMark } from './components/ui';
import './styles/frame.css';

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(id); }, []);
  return <span>{now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>;
}

/** Computer view: the real app running inside a phone, with a short note beside it. */
export default function WebFrame() {
  const fr = (navigator.language || 'fr').toLowerCase().startsWith('fr');
  const src = `${location.pathname}${location.search ? location.search + '&' : '?'}frame=1${location.hash}`;
  return (
    <div className="wf">
      <div className="wf-glow" aria-hidden="true" />
      <aside className="wf-note">
        <div className="wf-brand"><CapyMark size={34} stroke={3} /> <b>nothi</b></div>
        <h1>{fr ? 'L\'appli Nothi' : 'The Nothi app'}</h1>
        <p>{fr
          ? 'Voici l\'appli telle qu\'elle sera sur le téléphone. Tout marche : tu peux te connecter, chercher, ouvrir un asset, écrire à un créateur.'
          : 'This is the app as it runs on a phone. Everything works: sign in, search, open an asset, message a creator.'}</p>
        <ul>
          <li>{fr ? 'Clique et fais glisser comme avec un doigt' : 'Click and drag like a finger'}</li>
          <li>{fr ? 'Sur ton téléphone, ouvre ce même lien' : 'On your phone, open this same link'}</li>
        </ul>
      </aside>
      <div className="wf-phone">
        <div className="wf-screen">
          <div className="wf-status"><Clock /><span className="wf-icons"><i /><i /><i /></span></div>
          <span className="wf-island" />
          <iframe title="Nothi app" src={src} allow="clipboard-write; web-share" />
        </div>
      </div>
    </div>
  );
}
