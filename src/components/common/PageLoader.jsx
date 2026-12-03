import { useEffect, useState } from 'react';
import CapyMark from '../ice/CapyMark';
import './PageLoader.css';

/* Shown while a page's code is downloading: the capybara drawing itself.
   Appears only after a short wait, so fast loads never flash anything. */
export default function PageLoader({ full = false }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={`page-loader${full ? ' full' : ''}`} aria-busy="true" aria-label="…">
      {show && <CapyMark className="page-loader-capy" />}
    </div>
  );
}
