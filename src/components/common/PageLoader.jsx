import { useEffect, useState } from 'react';

/* Shown while a page's code is downloading. Appears only after a short wait,
   so fast loads never flash a spinner. */
export default function PageLoader({ full = false }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      style={{
        minHeight: full ? '100vh' : '60vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
      }}
      aria-busy="true"
    >
      {show && <div className="loader spin" />}
    </div>
  );
}
