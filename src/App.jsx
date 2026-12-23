import PixelCanvas from './components/PixelCanvas.jsx';
import { content } from './content.js';

export default function App() {
  return (
    <main className="page">
      <section className="card">
        <PixelCanvas />

        <header className="nav">
          <a className="brand" href="#" aria-label={content.brand}>
            <span className="brand-mark" aria-hidden="true" />
            {content.brand}
          </a>
          <nav className="nav-links" aria-label="Primary">
            {content.navLinks.map((link) => (
              <a key={link} href="#">
                {link}
              </a>
            ))}
          </nav>
          <a className="btn btn-dark btn-small" href="#">
            {content.signUpLabel}
          </a>
        </header>

        <div className="hero">
          <h1 className="headline">
            <span className="headline-muted">{content.headlineMuted}</span>
            <span className="headline-strong">{content.headlineStrong}</span>
          </h1>
          <p className="subtext">{content.subtext}</p>
          <a className="btn btn-dark btn-cta" href="#">
            {content.ctaLabel}
          </a>
        </div>

        <footer className="logos" aria-label="Featured in">
          {content.logos.map((logo) => (
            <span key={logo} className="logo-item">
              {logo}
            </span>
          ))}
        </footer>
      </section>
    </main>
  );
}
