export default function NewDashboard({ data }) {
  const summary = data?.summary;
  return (
    <div className="new">
      <h2>Dashboard <span className="tag new-tag">new</span></h2>
      {!data ? (
        <p>No data from the backend.</p>
      ) : (
        <>
          {summary && (
            <div className="cards">
              <div className="card"><span>{summary.total}</span>Items</div>
              <div className="card ok"><span>{summary.healthy}</span>Healthy</div>
              <div className="card warn"><span>{summary.attention}</span>Need attention</div>
            </div>
          )}
          <div className="tiles">
            {data.rows.map((r) => (
              <div key={r.id} className={`tile ${r.status === 'Healthy' ? 'ok' : 'warn'}`}>
                <strong>{r.name}</strong>
                <em>{r.status}</em>
                <small>{r.owner}</small>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
