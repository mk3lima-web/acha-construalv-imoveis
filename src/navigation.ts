export function navigate(href: string, { replace = false, scroll = true } = {}) {
  const current = new URL(location.href);
  const target = new URL(href, location.origin);
  if (target.origin !== location.origin) return;
  // Category routes must retain the campaign attribution read by ContactForm.
  current.searchParams.forEach((value, key) => {
    if (key.startsWith('utm_') && !target.searchParams.has(key)) target.searchParams.set(key, value);
  });
  const destination = `${target.pathname}${target.search}${target.hash}`;
  if (replace) history.replaceState(history.state, '', destination);
  else {
    const fromCatalog = /\/imoveis$/.test(current.pathname) && /\/imovel\//.test(target.pathname);
    history.pushState(fromCatalog ? { catalogReturn: `${current.pathname}${current.search}` } : {}, '', destination);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
  if (!scroll) return;
  const hash = target.hash;
  const reduced = document.documentElement.dataset.motion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }), 25);
  else window.scrollTo({ top: 0, behavior: 'instant' });
}
