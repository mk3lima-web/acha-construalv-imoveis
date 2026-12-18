import { useEffect, useRef } from 'react';

type Identity = {
  initialize(options: {
    client_id: string;
    nonce: string;
    callback: (result: { credential: string }) => void;
    auto_select: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
};
export type GoogleSettings = { clientId: string; nonce: string };

export function GooglePanel({
  settings,
  verify,
}: {
  settings: GoogleSettings;
  verify: (credential: string) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const handler = useRef(verify);
  handler.current = verify;
  useEffect(() => {
    const container = node.current!;
    let active = true;
    function render() {
      if (!active) return;
      const google = (window as Window & { google?: { accounts: { id: Identity } } }).google;
      if (!google) return;
      container.replaceChildren();
      google.accounts.id.initialize({
        client_id: settings.clientId,
        nonce: settings.nonce,
        auto_select: false,
        callback: (result) => {
          if (active) handler.current(result.credential);
        },
      });
      google.accounts.id.renderButton(container, {
        theme: 'outline',
        size: 'large',
        locale: 'pt-BR',
        text: 'continue_with',
        width: Math.min(390, container.clientWidth),
      });
    }
    let script = document.getElementById('google-panel-auth') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'google-panel-auth';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      document.head.appendChild(script);
    }
    const fail = () => {
      if (active) container.textContent = 'O Google não carregou. Abra no navegador e recarregue a página.';
    };
    const timeout = window.setTimeout(() => {
      if (!container.childElementCount) fail();
    }, 10000);
    script.addEventListener('load', render);
    script.addEventListener('error', fail);
    render();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      script.removeEventListener('load', render);
      script.removeEventListener('error', fail);
    };
  }, [settings.clientId, settings.nonce]);
  return <div ref={node} className="mt-3" style={{ minHeight: 42 }} />;
}
