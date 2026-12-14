import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';

const panel = /^\/admin(?:\/|$)/.test(location.pathname);
const Screen = panel ? lazy(() => import('./Admin')) : lazy(() => import('./site'));
if (panel) {
  document.title = 'Painel imobiliário';
  document.querySelector('link[rel="canonical"]')?.remove();
  const tag = document.createElement('meta');
  tag.name = 'robots';
  tag.content = 'noindex,nofollow';
  document.head.appendChild(tag);
}
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Suspense fallback={null}>
      <Screen />
    </Suspense>
  </React.StrictMode>,
);
