import { useEffect, useState } from 'react';
import { Pill } from './App.jsx';

// Shows, for every sample tenant, what the flags return. The backend evaluates both flags
// with the server-side SDK, so this view is for the evaluator, not something a real app needs.
export default function RolloutView({ enabled, selected, onSelect }) {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    const load = () =>
      fetch('/api/rollout')
        .then((r) => r.json())
        .then((d) => !cancelled && setRows(d.tenants))
        .catch(() => {});
    load();
    const timer = setInterval(load, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [enabled]);

  const on = rows.filter((r) => r.ui).length;
  return (
    <div>
      <h2>
        Rollout view: {on} of {rows.length} sample tenants get the new dashboard
        {rows.length > 0 && ` (${Math.round((on / rows.length) * 100)}%)`}
      </h2>
      <p className="hint">Evaluated for the tenant admin of each tenant. Refreshes every 3 seconds. Select a row to switch tenant.</p>
      <table className="rollout">
        <thead>
          <tr>
            <th>Tenant ID</th><th>Tier</th><th>Design partner</th><th>Region</th><th>Cluster</th>
            <th>Backend flag</th><th>React flag</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={r.key === selected ? 'selected' : ''} onClick={() => onSelect(r.key)}>
              <td>{r.key}</td><td>{r.tier}</td><td>{r.designPartner ? 'yes' : ''}</td>
              <td>{r.region}</td><td>{r.cluster}</td>
              <td><Pill on={r.api} /></td><td><Pill on={r.ui} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
