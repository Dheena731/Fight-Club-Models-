import { useState } from 'react';
import { exitLocked } from '../../../shared/rpg/adventure.js';
import FieldIcon from './FieldIcon';
import CompanionArt from './CompanionArt';

const shortcuts = [
  ['map', 'Map', 'M'],
  ['team', 'Team', 'T'],
  ['journal', 'Journal', 'J'],
  ['locker', 'Locker', 'L'],
  ['menu', 'Menu', 'Esc'],
];

function Compass() {
  return (
    <svg viewBox="0 0 48 48" className="field-compass" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#c98434" stroke="#2b1d32" strokeWidth="3" />
      <circle cx="24" cy="23" r="19" stroke="#ffe68a" strokeWidth="3" fill="#303246" />
      <path d="M24 6v5m0 24v5M7 23h5m24 0h5" stroke="#ffdb70" strokeWidth="2.5" />
      <path fill="#ffe8a9" d="m16 15 8 4 8-4-4 8 4 8-8-4-8 4 4-8z" />
      <g transform="rotate(32 24 23)" stroke="#2b1d32" strokeLinejoin="round" strokeWidth="1.4">
        <path d="m24 6 6 17H18z" fill="#ff614b" />
        <path d="m24 40 6-17H18z" fill="#fffcdf" />
        <circle cx="24" cy="23" r="3" fill="#ffcd53" />
      </g>
    </svg>
  );
}

export function FieldHeader({ region, subtitle, open, title, objective, route, clearRoute }) {
  return (
    <header className="field-hud">
      <div className="field-place">
        <button className="field-name" onClick={() => open('map')} aria-label={'View map of ' + region}>
          <Compass />
          <span>
            {region}
            {subtitle && <small>{subtitle}</small>}
          </span>
        </button>
        <div className="field-quest">
          <button className="field-lead" aria-label="View current objective" onClick={() => open('objective')}>
            <span className="field-gem" aria-hidden="true" />
            <span>
              <strong>{title}</strong>
              <span className="field-task">{objective}</span>
            </span>
            <span className="field-chevron" aria-hidden="true" />
          </button>
          <div className="journey-destination" hidden={!route}>
            {route ? (
              <>
                <button className="field-route" onClick={() => open('map')}>
                  <strong>To {route.name}</strong>
                  <span>
                    {route.blocked
                      ? 'Route locked'
                      : route.arrived
                        ? 'Destination reached'
                        : route.direction + ' · ' + route.next.name}
                  </span>
                </button>
                <button className="field-clear" onClick={clearRoute} aria-label="Clear tracked destination">
                  ×
                </button>
              </>
            ) : (
              'Choose your route'
            )}
          </div>
        </div>
      </div>
      <nav className="field-shortcuts" aria-label="Adventure menu">
        {shortcuts.map(([name, label, key]) => (
          <button
            key={name}
            className={'field-' + name + (name === 'menu' ? ' journey-brand-button' : '')}
            title={label + ' (' + key + ')'}
            aria-label={name === 'menu' ? 'Open Cogimon menu' : label}
            onClick={() => open(name)}
          >
            <span className="field-medal">
              <FieldIcon name={name} />
            </span>
            <span className="field-label">{label}</span>
          </button>
        ))}
      </nav>
    </header>
  );
}

const directions = [
  ['up', 0, -1, 0],
  ['right', 1, 0, 90],
  ['down', 0, 1, 180],
  ['left', -1, 0, 270],
];

function DirectionPad({ hold, release, move, paused }) {
  const [pressed, setPressed] = useState(null);
  function steer(event, name) {
    if (name === pressed) return;
    release(event);
    setPressed(name);
    const next = directions.find(([id]) => id === name);
    if (next) hold(event, next[1], next[2]);
  }
  function slide(event) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = event.currentTarget.parentElement.getBoundingClientRect();
    const dx = event.clientX - box.left - box.width / 2;
    const dy = event.clientY - box.top - box.height / 2;
    const distance = Math.max(Math.abs(dx), Math.abs(dy));
    if (distance < box.width / 9 || distance > box.width * 0.75) steer(event, null);
    else if (Math.abs(dx) > Math.abs(dy)) steer(event, dx > 0 ? 'right' : 'left');
    else steer(event, dy > 0 ? 'down' : 'up');
  }
  function stop(event) {
    release(event);
    setPressed(null);
  }
  return (
    <div className="journey-dpad" role="group" aria-label="Movement controls">
      {directions.map(([name, dx, dy, angle]) => (
        <button
          key={name}
          className={name}
          aria-label={'Move ' + name}
          data-held={pressed === name}
          disabled={paused}
          onPointerDown={e => {
            if (e.button === 0) steer(e, name);
          }}
          onPointerMove={slide}
          onPointerUp={stop}
          onPointerCancel={stop}
          onLostPointerCapture={stop}
          onClick={e => {
            if (e.detail === 0) move(dx, dy);
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            style={{ transform: 'rotate(' + angle + 'deg)' }}
            aria-hidden="true"
          >
            <path d="M10 5h4v3h3v3h3v4h-5v-2H9v2H4v-4h3V8h3z" fill="currentColor" />
          </svg>
        </button>
      ))}
    </div>
  );
}

function ActionArt({ kind }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" shapeRendering="crispEdges">
      {kind === 'run' ? (
        <>
          <path fill="#322237" d="M11 3h9v7h-2v4h-2v3h-2v3H2v-5h3v-2h3v-2h3z" />
          <path fill="#fffbda" d="M13 5h5v4h-2v4h-2v3H5v-1h4v-2h2v-2h2zM4 17h9v1H4zM3 5h7v2H3zM6 8h4v2H6z" />
          <path fill="#ffcc51" d="M12 8h5v2h-5zM9 12h4v2H9z" />
        </>
      ) : kind === 'traverse' ? (
        <>
          <path fill="#332139" d="M2 18h5v-4h5v-4h5V6h5v15H2z" />
          <path fill="#fff4c7" d="M2 16h4v-4h5V8h5V4h6v3h-4v4h-5v4H8v4H2z" />
        </>
      ) : (
        <>
          <path fill="#34213a" d="M5 3h14v2h3v12h-3v2h-8v2H8v2H5v-5H2V5h3z" />
          <path fill="#fff9d9" d="M6 5h12v2h2v8h-2v2h-8v2H7v-3H4V7h2z" />
          <path fill="#43273a" d="M6 10h3v3H6zm5 0h3v3h-3zm5 0h2v3h-2z" />
        </>
      )}
    </svg>
  );
}

export function FieldControls({
  state,
  companion,
  skin,
  nearby,
  traversal,
  traversalLabel,
  running,
  toggleRun,
  dispatch,
  open,
  ...pad
}) {
  const locked = nearby?.transport && exitLocked(state, nearby);
  const action =
    { npc: 'Talk', exit: locked ? 'Check' : 'Enter', pickup: 'Take', enemy: 'Battle', rest: 'Rest' }[nearby?.type] ||
    'Interact';
  const health = companion.hp / companion.maxHp;
  return (
    <footer className="field-controls">
      <DirectionPad {...pad} />
      <button
        className="field-partner"
        onClick={() => open('team')}
        aria-label={'View team, ' + companion.name + ', ' + companion.hp + ' of ' + companion.maxHp + ' HP'}
      >
        <CompanionArt id={companion.id} skinId={skin} />
        <span className="field-stats">
          <strong>
            {companion.name}
            <small>Lv. {companion.level}</small>
          </strong>
          <span className="field-health">
            <b>HP</b>
            <span>
              <i
                style={{
                  width: health * 100 + '%',
                  backgroundColor: health <= 0.25 ? '#fc6253' : health < 0.5 ? '#ffca44' : '#73e4a1',
                }}
              />
            </span>
            {companion.hp}/{companion.maxHp}
          </span>
        </span>
      </button>
      <div className={'field-actions' + (traversal && nearby ? ' has-crossing' : '')}>
        <button
          className="journey-run-control"
          disabled={pad.paused}
          aria-pressed={running}
          onClick={toggleRun}
          title="Toggle running (Shift)"
        >
          <span className="field-cap">
            <ActionArt kind="run" />
          </span>
          <span className="field-label">Run</span>
        </button>
        {(!traversal || nearby) && (
          <button
            className="journey-interact"
            disabled={!nearby || pad.paused}
            title={nearby ? action + ' (E)' : 'Move closer to interact'}
            onClick={() => dispatch({ type: 'INTERACT' })}
          >
            <span className="field-cap">
              <ActionArt />
            </span>
            <span className="field-label">{action}</span>
          </button>
        )}
        {traversal && (
          <button className="journey-traverse" disabled={pad.paused} onClick={() => dispatch({ type: 'TRAVERSE' })}>
            <span className="field-cap">
              <ActionArt kind="traverse" />
            </span>
            <span className="field-label">{traversalLabel}</span>
          </button>
        )}
      </div>
      {(traversal || nearby) && !pad.paused && (
        <div className="journey-nearby">
          <kbd>{traversal ? 'Space' : 'E'}</kbd>
          <span>
            {traversal ? (
              traversal.label || traversalLabel
            ) : nearby.transport ? (
              <>
                <strong>
                  {locked ? 'Closed' : 'Open'} · {nearby.name}
                </strong>
                {locked && (
                  <small>
                    {nearby.transport === 'ferry'
                      ? 'Repair the mill bearing to reopen this route.'
                      : 'Return Sela’s lens to reopen this route.'}
                  </small>
                )}
              </>
            ) : (
              nearby.name
            )}
          </span>
        </div>
      )}
    </footer>
  );
}
