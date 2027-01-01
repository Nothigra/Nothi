import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { AppProvider } from './lib/app';
import { I18nProvider } from './lib/i18n';
import App from './App';
import WebFrame from './WebFrame';
import './styles/app.css';
import '../../src/pages/HomePage.css';
import './styles/v7.css';
import './styles/site.css';

/* global __WEB__ */
const inFrame = window.self !== window.top;
// On a computer, the viewing copy shows the app inside a phone.
const showFrame = __WEB__ && !inFrame && window.matchMedia('(min-width: 720px)').matches;
if (inFrame) document.documentElement.classList.add('in-frame');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {showFrame ? <WebFrame /> : (
      <I18nProvider>
        <AppProvider>
          <HashRouter>
            <App />
          </HashRouter>
        </AppProvider>
      </I18nProvider>
    )}
  </StrictMode>,
);
