import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import './ProviderSettingsPage.css';

const API = '/api/settings/providers';

function ProviderForm({ provider, config, pending, update }) {
  const isGemini = provider === 'gemini';
  const name = isGemini ? 'Gemini' : 'Wan2GP';
  const [key, setKey] = useState('');
  const [url, setUrl] = useState(config.url ?? '');
  const status = !config.configured
    ? 'Setup needed'
    : config.source === 'browser' ? 'Saved for this browser' : 'Server default';
  const canSave = isGemini
    ? Boolean(key.trim())
    : Boolean(url.trim() || config.serverUrl) && Boolean(key.trim() || url.trim() !== (config.url ?? ''));

  async function save(event) {
    event.preventDefault();
    const data = await update(provider, isGemini ? { apiKey: key } : { apiKey: key, url: url.trim() });
    if (!data) return;
    setKey('');
    setUrl(data[provider].url ?? '');
  }

  async function clear() {
    const data = await update(provider);
    if (!data) return;
    setKey('');
    setUrl(data[provider].url ?? '');
  }

  return (
    <form className="panel provider-card" onSubmit={save} aria-labelledby={`${provider}-heading`}>
      <div className="provider-card-header">
        <div>
          <h2 id={`${provider}-heading`}>{name}</h2>
          <p>{isGemini ? 'Plans the scenes for each brief.' : 'Generates the video clips for each scene.'}</p>
        </div>
        <span className={config.configured ? 'provider-status provider-status--configured' : 'provider-status'}>{status}</span>
      </div>

      <dl className="provider-model">
        <dt>Model</dt>
        <dd>{config.model}</dd>
      </dl>

      {!isGemini && (
        <label className="provider-field">
          <span>Wan2GP endpoint URL</span>
          <input
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder={config.serverUrl ?? 'https://your-wan2gp-endpoint.example'}
            required={!config.serverUrl}
            maxLength={2048}
            spellCheck={false}
          />
        </label>
      )}

      <label className="provider-field">
        <span>{name} API key</span>
        <input
          type="password"
          autoComplete="new-password"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder={(isGemini ? config.configured : config.keyPresent) ? 'Enter a replacement key' : 'Paste your API key'}
          required={isGemini}
          maxLength={2048}
          spellCheck={false}
        />
      </label>

      {!isGemini && <p className="provider-hint">The key is optional for a keyless endpoint. Leave it blank to keep a browser key already saved for the same URL.</p>}

      <div className="provider-actions">
        <button className="button button--primary" type="submit" disabled={Boolean(pending) || !canSave}>
          {pending === provider ? 'Updating…' : `Save ${name}`}
        </button>
        {config.source === 'browser' && (
          <button className="button button--secondary" type="button" disabled={Boolean(pending)} onClick={clear}>
            Clear saved settings
          </button>
        )}
      </div>
    </form>
  );
}

export default function ProviderSettingsPage({ onUpdate }) {
  const [providers, setProviders] = useState(null);
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState(null);
  const inFlight = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(API, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load provider settings.');
        setProviders(await response.json());
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setNotice({ error: true, text: 'Could not load provider settings. Reload the page to retry.' });
      });

    return () => controller.abort();
  }, []);

  async function update(provider, fields) {
    if (inFlight.current) return null;

    inFlight.current = true;
    setPending(provider);
    setNotice(null);
    try {
      const response = await fetch(`${API}/${provider}`, {
        method: fields ? 'PUT' : 'DELETE',
        ...(fields && {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fields),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.gemini || !data?.wan2gp) {
        setNotice({ error: true, text: data?.error || 'Could not update provider settings.' });
        return null;
      }

      setProviders(data);
      onUpdate();
      const name = provider === 'gemini' ? 'Gemini' : 'Wan2GP';
      setNotice({ text: fields ? `${name} settings saved for this browser.` : `${name} browser settings cleared.` });
      return data;
    } catch {
      setNotice({ error: true, text: 'Could not connect to the server. Try again in a moment.' });
      return null;
    } finally {
      setPending(null);
      inFlight.current = false;
    }
  }

  return (
    <section className="provider-settings" aria-labelledby="settings-title">
      <header className="page-heading">
        <div>
          <h1 id="settings-title">Settings</h1>
          <p>Connect your providers to generate videos in Studio.</p>
        </div>
        <a className="text-link" href="#studio">Open Studio <Icon name="arrow" size={15} /></a>
      </header>

      <p className="provider-session-note">
        Keys are kept in server memory for this browser for up to 24 hours or until the server restarts. Studio uses server defaults whenever you clear a browser override.
      </p>

      {notice && <p className={notice.error ? 'inline-error' : 'provider-notice'} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      {providers ? (
        <div className="provider-grid">
          <ProviderForm provider="gemini" config={providers.gemini} pending={pending} update={update} />
          <ProviderForm provider="wan2gp" config={providers.wan2gp} pending={pending} update={update} />
        </div>
      ) : !notice && <p role="status">Loading provider settings…</p>}
    </section>
  );
}
