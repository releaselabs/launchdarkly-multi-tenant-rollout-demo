import sample from '../../../sample-data/contexts.json';

export const tenants = sample.tenants;
export const personas = sample.personas;
const clusters = Object.fromEntries(sample.clusters.map((c) => [c.key, c]));

// Builds the LaunchDarkly multi-context for the signed-in user.
// In a real app these values come from the session, the tenant record and the deployment.
export function buildContext(tenantKey, personaId) {
  const tenant = tenants.find((t) => t.key === tenantKey) ?? tenants[0];
  const persona = personas.find((p) => p.id === personaId) ?? personas[0];
  const cluster = clusters[tenant.cluster];
  return {
    kind: 'multi',
    user: {
      key: `usr-${tenant.key.slice(4)}-${persona.id}`,
      role: persona.role,
      internal: persona.internal,
    },
    tenant: {
      key: tenant.key,
      name: tenant.name,
      tier: tenant.tier,
      designPartner: tenant.designPartner,
    },
    cluster: {
      key: cluster.key,
      region: cluster.region,
      cloud: cluster.cloud,
    },
  };
}
