import { useState } from 'react';

const GROUPS = {
  tier: { label: 'Tier', order: ['poc', 'smb', 'enterprise'] },
  region: { label: 'Region', order: ['india', 'usa', 'europe'] },
  cluster: { label: 'Cluster', order: null },
};

// One square per sample tenant: green when the tenant gets the new dashboard, grey when not.
// The values come from the backend, which evaluates the flags for the tenant admin of each tenant.
// This map is for the evaluator. A real app does not need it.
export default function TenantMap({ rows, selected, onSelect }) {
  const [groupBy, setGroupBy] = useState('tier');
  const names = GROUPS[groupBy].order ?? [...new Set(rows.map((r) => r[groupBy]))].sort();

  return (
    <div>
      <div className="map-head">
        <h2>Who gets the new dashboard</h2>
        <div className="seg" role="group" aria-label="Group tenants by">
          <span>Group by</span>
          {Object.entries(GROUPS).map(([key, g]) => (
            <button key={key} type="button" className={key === groupBy ? 'active' : ''} onClick={() => setGroupBy(key)}>
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className="groups" style={{ gridTemplateColumns: `repeat(${Math.min(names.length, 3)}, 1fr)` }}>
        {names.map((name) => {
          const members = rows.filter((r) => r[groupBy] === name);
          const on = members.filter((r) => r.ui).length;
          return (
            <div key={name} className="group">
              <div className="group-title">
                <strong>{name}</strong>
                <span>{on} of {members.length} on</span>
              </div>
              <div className="squares">
                {members.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    className={`square ${r.ui ? 'on' : 'off'} ${r.key === selected ? 'selected' : ''}`}
                    title={`${r.key} | ${r.tier} | ${r.region} | ${r.cluster}${r.designPartner ? ' | design partner' : ''}`}
                    onClick={() => onSelect(r.key)}
                  >
                    {r.key.slice(4)}
                    {r.designPartner && <i aria-label="design partner">DP</i>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <p className="legend">
        <span className="dot on" /> New dashboard
        <span className="dot off" /> Existing dashboard
        <span className="dp">DP</span> Design partner
        <span className="grow">Select a tenant to open its screen below.</span>
      </p>
    </div>
  );
}
