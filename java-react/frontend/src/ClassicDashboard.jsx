export default function ClassicDashboard({ data }) {
  return (
    <div className="classic">
      <h2>Dashboard <span className="tag">classic</span></h2>
      {!data ? (
        <p>No data from the backend.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Item</th><th>Status</th><th>Owner</th></tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id}><td>{r.name}</td><td>{r.status}</td><td>{r.owner}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
