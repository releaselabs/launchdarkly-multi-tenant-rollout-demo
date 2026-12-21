import { useEffect, useMemo, useState } from 'react';
import { useBoolVariation, useInitializationStatus, useLDClient } from '@launchdarkly/react-sdk';
import { FLAG_NEW_DASHBOARD_UI } from './flags.js';
import { STACK_LABEL } from './stack.js';
import { buildContext, tenants, personas } from './context.js';
import MissingKey from './MissingKey.jsx';
import ClassicDashboard from './ClassicDashboard.jsx';
import NewDashboard from './NewDashboard.jsx';
import TenantMap from './TenantMap.jsx';

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

// Calls load() now and every 3 seconds while enabled.
function usePolling(load, enabled, deps) {
  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    const run = () => load(() => cancelled);
    run();
    const timer = setInterval(run, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);
}

export default function App() {
  const [tenantKey, setTenantKey] = useState(tenants[0].key);
  const [personaId, setPersonaId] = useState(personas[0].id);
  const [health, setHealth] = useState(null); // null = not checked yet, false = backend not reachable
  const [dashboard, setDashboard] = useState(null);
  const [rows, setRows] = useState([]);

  const context = useMemo(() => buildContext(tenantKey, personaId), [tenantKey, personaId]);
  const ldClient = useLDClient();
  const { status } = useInitializationStatus();

  // The React flag. It has the backend flag as a prerequisite in LaunchDarkly.
  const showNewDashboard = useBoolVariation(FLAG_NEW_DASHBOARD_UI, false);

  // Tell LaunchDarkly when the signed-in user, tenant or cluster changes.
  useEffect(() => {
    ldClient?.identify(context);
  }, [ldClient, context]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth(false));
  }, []);

  const ready = Boolean(health && health.sdkKeyConfigured);

  // Dashboard data for the selected tenant. The backend evaluates its own flag for the same context.
  usePolling(
    (cancelled) =>
      postJson('/api/dashboard', context)
        .then((d) => !cancelled() && setDashboard(d))
        .catch(() => !cancelled() && setDashboard(null)),
    ready,
    [context],
  );

  // Flag results for all sample tenants, for the map.
  usePolling(
    (cancelled) =>
      fetch('/api/rollout')
        .then((r) => r.json())
        .then((d) => !cancelled() && setRows(d.tenants))
        .catch(() => {}),
    ready,
    [],
  );

  if (health && !health.sdkKeyConfigured) return <MissingKey missing={['LD_SDK_KEY']} />;

  const on = rows.filter((r) => r.ui).length;
  const percent = rows.length ? Math.round((on / rows.length) * 100) : 0;
  const backendOn = rows.filter((r) => r.api).length;
  const tenant = tenants.find((t) => t.key === tenantKey);

  const internal = personaId === 'internal';

  return (
    <div className="page">
      <header>
        <h1>New dashboard rollout</h1>
        <span className="stack">{STACK_LABEL}</span>
      </header>

      {health === false && (
        <p className="notice">The backend is not reachable. Start it, then reload this page.</p>
      )}
      {status === 'failed' && (
        <p className="notice">The React SDK could not connect to LaunchDarkly. Check the client-side ID.</p>
      )}

      <section className="panel">
        <div className="count">
          <strong>{on}</strong> of {rows.length} tenants get the new dashboard
          <span className="percent">{percent}%</span>
        </div>
        <div className="bar"><div style={{ width: `${percent}%` }} /></div>
        {rows.length > 0 && backendOn === 0 && (
          <p className="notice">The backend flag is off, so the new dashboard is off for everyone.</p>
        )}
        <TenantMap rows={rows} selected={tenantKey} onSelect={setTenantKey} />
      </section>

      <section className="panel">
        <div className={`verdict ${showNewDashboard ? 'on' : 'off'}`}>
          <span>
            {status === 'initializing'
              ? 'Connecting to LaunchDarkly...'
              : `${tenantKey} gets the ${showNewDashboard ? 'NEW' : 'EXISTING'} dashboard`}
            <small>{tenant.tier} | {context.cluster.region} | {context.cluster.key}</small>
          </span>
          <label className="check">
            <input
              type="checkbox"
              checked={internal}
              onChange={(e) => setPersonaId(e.target.checked ? 'internal' : personas[0].id)}
            />
            View as internal user
          </label>
        </div>

        <details>
          <summary>Show this tenant's dashboard and the technical details</summary>
          {status !== 'initializing' &&
            (showNewDashboard ? <NewDashboard data={dashboard} /> : <ClassicDashboard data={dashboard} />)}
          <table className="kv">
            <tbody>
              <tr>
                <td>React flag <code>{FLAG_NEW_DASHBOARD_UI}</code>, evaluated in the browser</td>
                <td><Pill on={showNewDashboard} /></td>
              </tr>
              <tr>
                <td>Backend flag {dashboard?.flagKey && <code>{dashboard.flagKey}</code>}, evaluated in the backend</td>
                <td>{dashboard ? <Pill on={dashboard.flagValue} /> : 'no data'}</td>
              </tr>
            </tbody>
          </table>
          <p className="hint">Context sent to LaunchDarkly by the browser and the backend:</p>
          <pre>{JSON.stringify(context, null, 2)}</pre>
        </details>
      </section>
    </div>
  );
}

function Pill({ on }) {
  return <span className={on ? 'pill on' : 'pill off'}>{on ? 'ON' : 'OFF'}</span>;
}
