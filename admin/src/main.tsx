import React from 'react';
import ReactDOM from 'react-dom/client';

import badgeUrl from '../../assets/icon.png';
import App from './App';
import './i18n';
import './styles.css';

const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? document.createElement('link');
favicon.rel = 'icon';
favicon.href = badgeUrl;
document.head.append(favicon);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
