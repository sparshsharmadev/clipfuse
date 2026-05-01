import React, { useState } from 'react';

const EXAMPLES = [
  'A 2-minute cinematic Nike ad with athletes training in dramatic slow motion',
  'A dreamy travel montage through Tokyo neon-lit streets at night',
  'An epic product reveal for a futuristic electric sports car',
  'A calming aerial tour through Swiss Alps at golden hour',
];

export default function PromptInput({ onSubmit }) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    await onSubmit(prompt.trim());
  };

  return (
    <div className="prompt-section">
      <form onSubmit={handleSubmit} className="prompt-form glass-card">
        <label htmlFor="prompt-input" className="prompt-label">
          Describe your video
        </label>

        <textarea
          id="prompt-input"
          className="prompt-textarea"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value.slice(0, 500))}
          placeholder='e.g. "Make a 2-minute cinematic ad with athletes training in dramatic lighting"'
          rows={4}
          disabled={loading}
        />

        <div className="prompt-footer">
          <span className="char-count" data-near-limit={prompt.length > 400}>
            {prompt.length} / 500
          </span>
          <button
            type="submit"
            className="btn btn-primary btn-generate"
            disabled={!prompt.trim() || loading}
            id="generate-btn"
          >
            {loading ? (
              <span className="btn-loading">
                <span className="spinner" />
                Starting…
              </span>
            ) : (
              'Generate Video'
            )}
          </button>
        </div>
      </form>

      <div className="examples">
        <span className="examples-label">Examples</span>
        <div className="examples-grid">
          {EXAMPLES.map((ex, i) => (
            <button
              key={i}
              className="example-chip"
              onClick={() => setPrompt(ex)}
              disabled={loading}
              type="button"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
