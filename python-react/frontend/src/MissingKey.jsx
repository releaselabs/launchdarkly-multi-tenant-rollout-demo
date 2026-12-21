const HELP = {
  VITE_LD_CLIENT_SIDE_ID: 'Client-side ID, used by the React app in the browser.',
  LD_SDK_KEY: 'Server-side SDK key, used only by the backend.',
};

export default function MissingKey({ missing }) {
  return (
    <div className="missing">
      <h1>LaunchDarkly key missing</h1>
      <p>The demo cannot start until these values are set in the <code>.env</code> file at the repository root:</p>
      <ul>
        {missing.map((name) => (
          <li key={name}>
            <code>{name}</code>: {HELP[name]}
          </li>
        ))}
      </ul>
      <ol>
        <li>Copy <code>.env.example</code> to <code>.env</code>.</li>
        <li>In LaunchDarkly, open <strong>Settings &gt; SDK keys</strong> and copy the values for your environment.</li>
        <li>Paste them into <code>.env</code>, then restart the backend and the React app.</li>
      </ol>
    </div>
  );
}
