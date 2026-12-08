import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import './HomePage.css';

const BASE = import.meta.env.BASE_URL;

export default function HomePage() {
  const [showSample, setShowSample] = useState(false);
  const playerRef = useRef(null);

  useEffect(() => {
    if (showSample) playerRef.current?.focus();
  }, [showSample]);

  return (
    <div className="homepage">
      <header className="home-header home-wrap">
        <a className="home-brand" href={BASE}>
          <span className="home-brand-mark"><Icon name="logo" size={22} /></span>
          <span>Clipfuse</span>
        </a>
        <nav className="home-nav" aria-label="Main navigation">
          <a className="home-nav-link" href="#workflow">How it works</a>
          <a className="home-nav-cta" href="#studio">Open Studio <Icon name="northeast" size={15} /></a>
        </nav>
      </header>

      <main className="home-wrap">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <p className="home-category">Text-to-video studio</p>
            <h1 id="home-title">Make it<br /><em>move.</em></h1>
            <p className="home-description">Start with a creative brief. Set the frame and pacing, then render a short film you can share.</p>
            <a className="home-primary" href="#studio">Enter Studio <Icon name="arrow" size={19} /></a>
          </div>
          <figure className="home-feature">
            <div className="home-screen">
              {showSample ? (
                <video ref={playerRef} src={`${BASE}studio/desert-run.webm`} controls autoPlay playsInline aria-label="Desert Run sample sequence" />
              ) : (
                <>
                  <img src={`${BASE}studio/desert-2.webp`} width="768" height="432" alt="A copper sports car rounds a canyon bend at dusk." fetchPriority="high" />
                  <button type="button" className="home-play" aria-label="Play Desert Run sample" onClick={() => setShowSample(true)}>
                    <Icon name="play" size={17} /> Play sample
                  </button>
                </>
              )}
            </div>
            <figcaption>
              <span>Desert Run</span>
              <span className="home-feature-meta">Studio sample <span aria-hidden="true">/</span> 00:12</span>
            </figcaption>
          </figure>
        </section>

        <section id="workflow" className="home-workflow" aria-labelledby="workflow-title">
          <h2 id="workflow-title">From brief to MP4.</h2>
          <div className="workflow-grid">
            <article><h3>Write the brief</h3><p>Describe the scene, the action, and how you want the camera to move.</p></article>
            <article><h3>Set the frame</h3><p>Choose landscape, portrait, or square. Pick your scene count and how the shots join.</p></article>
            <article><h3>Review the render</h3><p>Watch the result in Studio or download the MP4 from your Library.</p></article>
          </div>
        </section>
      </main>
    </div>
  );
}
