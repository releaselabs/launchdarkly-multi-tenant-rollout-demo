import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createLDReactProvider } from '@launchdarkly/react-sdk';
import App from './App.jsx';
import MissingKey from './MissingKey.jsx';
import { buildContext, tenants, personas } from './context.js';
import './styles.css';

const clientSideId = import.meta.env.VITE_LD_CLIENT_SIDE_ID;
const root = createRoot(document.getElementById('root'));

if (!clientSideId) {
  root.render(<MissingKey missing={['VITE_LD_CLIENT_SIDE_ID']} />);
} else {
  // Create the provider once, at the entry point, with the first context.
  const LDProvider = createLDReactProvider(clientSideId, buildContext(tenants[0].key, personas[0].id));
  root.render(
    <StrictMode>
      <LDProvider>
        <App />
      </LDProvider>
    </StrictMode>,
  );
}
