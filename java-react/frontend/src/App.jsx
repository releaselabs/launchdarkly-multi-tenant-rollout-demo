import { useEffect, useMemo, useState } from 'react';
import { useBoolVariation, useInitializationStatus, useLDClient } from '@launchdarkly/react-sdk';
import { FLAG_NEW_DASHBOARD_UI } from './flags.js';
import { buildContext, tenants, personas } from './context.js';
import MissingKey from './MissingKey.jsx';
import ClassicDashboard from './ClassicDashboard.jsx';
import NewDashboard from './NewDashboard.jsx';
import RolloutView from './RolloutView.jsx';

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

export default function App() {
  const [tenantKey, setTenantKey] = useState(tenants[0].key);
  const [personaId, setPersonaId] = useState(personas[0].id);
  const [health, setHealth] = useState(null); // null = not checked yet, false = backend not reachable
  const [dashboard, setDashboard] = useState(null);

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

  // Load dashboard data from the backend. The backend evaluates its own flag for the same context.
  useEffect(() => {
    if (!health || !health.sdkKeyConfigured) return undefined;
    let cancelled = false;
    const load = () =>
      postJson('/api/dashboard', context)
        .then((d) => !cancelled && setDashboard(d))
        .catch(() => !cancelled && setDashboard(null));
    load();
    const timer = setInterval(load, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [context, health]);

  if (health && !health.sdkKeyConfigured) return <MissingKey missing={['LD_SDK_KEY']} />;

  return (
    <div className="page">
      <header>
        <h1>Tenant dashboard</h1>
        <div className="pickers">
          <label>
            Tenant
            <select value={tenantKey} onChange={(e) => setTenantKey(e.target.value)}>
              {tenants.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.key} ({t.tier})
                </option>
              ))}
            </select>
          </label>
          <label>
            Signed in as
            <select value={personaId} onChange={(e) => setPersonaId(e.target.value)}>
              {personas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {health === false && (
        <p className="notice">The backend is not reachable. Start it, then reload this page.</p>
      )}
      {status === 'failed' && (
        <p className="notice">The React SDK could not connect to LaunchDarkly. Check the client-side ID.</p>
      )}

      <main>
        <section className="panel wide">
          {status === 'initializing' ? (
            <p>Connecting to LaunchDarkly...</p>
          ) : showNewDashboard ? (
            <NewDashboard data={dashboard} />
          ) : (
            <ClassicDashboard data={dashboard} />
          )}
        </section>

        <section className="panel">
          <h2>Flag results for this context</h2>
          <table className="kv">
            <tbody>
              <tr>
                <td>React flag <code>{FLAG_NEW_DASHBOARD_UI}</code></td>
                <td><Pill on={showNewDashboard} /></td>
              </tr>
              <tr>
                <td>Backend flag <code>{dashboard?.flagKey ?? 'platform-dashboard-v2-api'}</code></td>
                <td>{dashboard ? <Pill on={dashboard.flagValue} /> : 'no data'}</td>
              </tr>
            </tbody>
          </table>
          <h2>Context sent to LaunchDarkly</h2>
          <pre>{JSON.stringify(context, null, 2)}</pre>
        </section>

        <section className="panel full">
          <RolloutView enabled={Boolean(health && health.sdkKeyConfigured)} selected={tenantKey} onSelect={setTenantKey} />
        </section>
      </main>
    </div>
  );
}

export function Pill({ on }) {
  return <span className={on ? 'pill on' : 'pill off'}>{on ? 'ON' : 'OFF'}</span>;
}
