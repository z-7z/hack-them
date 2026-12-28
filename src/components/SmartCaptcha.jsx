import { useEffect, useRef, useState } from 'react';
import {
  checkGridChallenge,
  checkSmartAnswer,
  makeGridChallenge,
  makeSmartChallenge,
} from '../captcha.js';

/* Smart custom captcha (no external service):
   Stage 1 — adaptive math/sequence challenge with a human-timing check
             (answers submitted in under 700ms are treated as bot-like
             and regenerated harder).
   Stage 2 — visual 3x3 grid: select every matching tile.
   Passing both calls onPass(). Wrong answers regenerate with rising
   difficulty (attempt counter). Cloudflare Turnstile can be layered
   in front of this later. */
export function SmartCaptcha({ onPass }) {
  const [stage, setStage] = useState('smart'); // smart | grid
  const [attempts, setAttempts] = useState(0);
  const [smart, setSmart] = useState(() => makeSmartChallenge({ attempt: 0 }));
  const [grid, setGrid] = useState(null);
  const [answer, setAnswer] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [error, setError] = useState('');
  const shownAtRef = useRef(Date.now());

  useEffect(() => {
    shownAtRef.current = Date.now();
  }, [smart, grid]);

  const failSmart = (message) => {
    const next = attempts + 1;
    setAttempts(next);
    setSmart(makeSmartChallenge({ attempt: next }));
    setAnswer('');
    setError(message);
  };

  const submitSmart = (e) => {
    e.preventDefault();
    if (Date.now() - shownAtRef.current < 700) {
      failSmart('Too fast — please solve it carefully.');
      return;
    }
    if (!checkSmartAnswer(smart, answer)) {
      failSmart('Wrong answer — here is a new one.');
      return;
    }
    setError('');
    setGrid(makeGridChallenge({ attempt: attempts }));
    setSelected(new Set());
    setStage('grid');
  };

  const toggleTile = (index) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const submitGrid = () => {
    if (checkGridChallenge(grid, [...selected])) {
      onPass();
      return;
    }
    const next = attempts + 1;
    setAttempts(next);
    setGrid(makeGridChallenge({ attempt: next }));
    setSelected(new Set());
    setError('Wrong selection — new grid, try again.');
  };

  if (stage === 'grid' && grid) {
    return (
      <div className="captcha-box">
        <p className="captcha-prompt">
          {grid.prompt} <span aria-hidden="true">{grid.category.emoji}</span>
        </p>
        <div className="captcha-grid" role="group" aria-label={grid.prompt}>
          {grid.tiles.map((tile, i) => (
            <button
              key={i}
              type="button"
              className={selected.has(i) ? 'captcha-tile selected' : 'captcha-tile'}
              aria-pressed={selected.has(i)}
              onClick={() => toggleTile(i)}
            >
              <span aria-hidden="true">{tile.emoji}</span>
            </button>
          ))}
        </div>
        {error && <p className="alert alert-error">{error}</p>}
        <button type="button" className="btn btn-primary btn-block" onClick={submitGrid}>
          Verify selection
        </button>
        <p className="muted small center">Step 2 of 2 — prove you're human.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submitSmart} className="captcha-box form">
      <p className="captcha-prompt">{smart.prompt}</p>
      <label className="field">
        <span className="field-label">Your answer</span>
        <input
          className="input"
          type="number"
          inputMode="numeric"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="0"
          autoComplete="off"
          required
        />
      </label>
      {error && <p className="alert alert-error">{error}</p>}
      <button type="submit" className="btn btn-primary btn-block">
        Continue
      </button>
      <p className="muted small center">Step 1 of 2 — prove you're human.</p>
    </form>
  );
}
