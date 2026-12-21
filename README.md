# Multi-tenant feature rollout with LaunchDarkly

Two small reference apps that release a new dashboard to tenants in a controlled way, using LaunchDarkly feature flags:

| Stack | Folder | Backend | React app |
|---|---|---|---|
| Java 21 + React 18.3 | `java-react/` | Spring Boot, port 8080 | port 5173 |
| Python 3.14 + React 19 | `python-react/` | Flask, port 8000 | port 5174 |

Both stacks behave the same and use the same context and sample data. Each stack has its own pair of flags, so one app can be released, rolled back or tested without affecting the other.

## Contents

1. [What the demo shows](#1-what-the-demo-shows)
2. [Run the demo](#2-run-the-demo)
3. [How it works](#3-how-it-works)
4. [Integrate LaunchDarkly into your app](#4-integrate-launchdarkly-into-your-app)
5. [Set up LaunchDarkly](#5-set-up-launchdarkly)
6. [Try it](#6-try-it)
7. [Flag cleanup](#7-flag-cleanup)
8. [Troubleshooting](#8-troubleshooting)
9. [Project structure](#9-project-structure)
10. [What has been tested](#10-what-has-been-tested)
11. [Further reading](#further-reading)

## 1. What the demo shows

In each app a new dashboard is released behind two flags:

| Flag | Evaluated in | Role |
|---|---|---|
| React flag | React app (client-side ID) | Shows the new dashboard. Carries all targeting and rollout rules. |
| Backend flag | Backend (server-side SDK key) | Turns on the new API response. It is the prerequisite of the React flag. |

Each stack has its own pair, so there are four flags in total:

| Stack | React flag | Backend flag |
|---|---|---|
| Java 21 + React 18.3 | `platform-dashboard-v2-ui` | `platform-dashboard-v2-api` |
| Python 3.14 + React 19 | `ais-dashboard-v2-ui` | `ais-dashboard-v2-api` |

A change to one stack's flags does not affect the other stack. The rest of this document uses the Java stack's keys in examples; for the Python stack use the `ais-` keys.

With these flags you can:

- Release by tenant tier: `poc`, then `smb`, then `enterprise`.
- Release to one region or one cluster first.
- Turn the feature on for one tenant, then off, without affecting other tenants.
- Release to internal users and design partners first.
- Run a canary by percentage of tenants: 10%, 20%, 100%.
- Give a tenant access that expires on a date.
- Turn the feature off for everyone at once.
- Make the React flag depend on the backend flag.
- See how many evaluations each variation received.
- See why a live flag is not ready for cleanup.

No step needs a redeploy or a restart.

## 2. Run the demo

You need Node.js 20 or later, plus Java 21 and Maven for the Java stack, or Python 3.14 for the Python stack. You can run one stack or both.

### Step 1: Add your LaunchDarkly keys

1. Copy `.env.example` to `.env` at the repository root.
2. In LaunchDarkly, open **Settings > SDK keys** and find your environment.
3. Copy the **SDK key** into `LD_SDK_KEY` and the **Client-side ID** into `VITE_LD_CLIENT_SIDE_ID`.

```
LD_SDK_KEY=sdk-...
VITE_LD_CLIENT_SIDE_ID=...
```

One `.env` serves both stacks. It is ignored by git. The SDK key is read only by the backends. The React apps receive only the client-side ID, which is not a secret.

If a key is missing, the app shows a "LaunchDarkly key missing" screen that names the missing value.

### Step 2: Start the Java + React stack

Backend:

```bash
cd java-react/backend
mvn spring-boot:run
```

React app, in a second terminal:

```bash
cd java-react/frontend
npm install
npm run dev
```

Open http://localhost:5173.

### Step 3: Start the Python + React stack

Backend:

```bash
cd python-react/backend
python3.14 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

React app, in a second terminal:

```bash
cd python-react/frontend
npm install
npm run dev
```

Open http://localhost:5174.

### Finding your way around the screen

The screen answers one question: who gets the new dashboard. It has two parts.

- **Count and squares** (top): how many of the 30 sample tenants get the new dashboard, then one square per tenant, green when it gets the new dashboard and grey when it does not. Group the squares by tier, region or cluster to match the rule you are testing. It refreshes every 3 seconds. A notice appears when the backend flag is off for everyone.
- **One tenant** (bottom): select a square. One line says whether that tenant gets the new or the existing dashboard. Tick **View as internal user** to check an internal user instead of the tenant's admin. Open **Show technical details** to see the value of each flag and the exact context sent to LaunchDarkly.

The new dashboard is a stand-in for the feature being released. The demo does not draw it; it reports who would get it.

In this document "rollout view" means the count and the squares.

## 3. How it works

The apps describe who is using them with one LaunchDarkly multi-context made of three kinds:

```json
{
  "kind": "multi",
  "user":    { "key": "usr-1001-admin", "role": "admin", "internal": false },
  "tenant":  { "key": "tnt-1001", "name": "Sample Tenant 01", "tier": "poc", "designPartner": false },
  "cluster": { "key": "cl-aws-in-01", "region": "india", "cloud": "aws" }
}
```

| Kind | Key | Attributes | Used for |
|---|---|---|---|
| `user` | User ID | `role`, `internal` | Internal users first; access by role |
| `tenant` | Tenant ID | `tier`, `designPartner` | Tier rollout; one tenant on or off; design partners; percentage of tenants |
| `cluster` | Cluster ID | `region`, `cloud` | Region by region or cluster by cluster |

The React app and the backend send the same context, so both flags are evaluated for the same user, tenant and cluster.

The flow on each page load:

1. The React app evaluates its React flag and reports whether the tenant gets the new or the existing dashboard.
2. The React app calls the backend with the same context.
3. The backend evaluates its backend flag and returns the new or the classic response.
4. When a flag changes in LaunchDarkly, both SDKs receive the change over their streaming connection and the screen updates without a reload.

Because the backend flag is the prerequisite of the React flag, the new dashboard is never shown to a context for which the new API is off.

The sample tenants, clusters and user types live in `sample-data/contexts.json`: 30 tenants, 10 per tier, across 6 clusters in 3 regions, with 3 design partners. Replace these with your own values when you wire the flags into a real app.

## 4. Integrate LaunchDarkly into your app

### React

Install the SDK:

```bash
npm install @launchdarkly/react-sdk
```

Create the provider once at the entry point (`src/main.jsx`):

```jsx
import { createLDReactProvider } from '@launchdarkly/react-sdk';

const LDProvider = createLDReactProvider(import.meta.env.VITE_LD_CLIENT_SIDE_ID, context);

root.render(
  <LDProvider>
    <App />
  </LDProvider>,
);
```

Read the flag and tell LaunchDarkly when the context changes (`src/App.jsx`):

```jsx
import { useBoolVariation, useLDClient } from '@launchdarkly/react-sdk';

const showNewDashboard = useBoolVariation('platform-dashboard-v2-ui', false);
const ldClient = useLDClient();

useEffect(() => {
  ldClient?.identify(context);
}, [ldClient, context]);
```

The second argument of `useBoolVariation` is the fallback value. It is what the app shows if LaunchDarkly cannot be reached, so keep it as the existing behaviour.

### Java

Add the dependency (`pom.xml`):

```xml
<dependency>
  <groupId>com.launchdarkly</groupId>
  <artifactId>launchdarkly-java-server-sdk</artifactId>
  <version>7.9.1</version>
</dependency>
```

Create one client for the whole application and evaluate the flag (`FlagService.java`):

```java
LDClient client = new LDClient(sdkKey);

LDContext context = LDContext.createMulti(
    LDContext.builder(ContextKind.of("user"), userId).set("role", role).set("internal", internal).build(),
    LDContext.builder(ContextKind.of("tenant"), tenantId).set("tier", tier).set("designPartner", designPartner).build(),
    LDContext.builder(ContextKind.of("cluster"), clusterId).set("region", region).set("cloud", cloud).build());

boolean newApi = client.boolVariation("platform-dashboard-v2-api", context, false);
```

### Python

Install the SDK:

```bash
pip install launchdarkly-server-sdk
```

Create one client for the whole application and evaluate the flag (`flag_service.py`):

```python
import ldclient
from ldclient import Context
from ldclient.config import Config

ldclient.set_config(Config(sdk_key))
client = ldclient.get()

context = Context.create_multi(
    Context.builder(user_id).kind("user").set("role", role).set("internal", internal).build(),
    Context.builder(tenant_id).kind("tenant").set("tier", tier).set("designPartner", design_partner).build(),
    Context.builder(cluster_id).kind("cluster").set("region", region).set("cloud", cloud).build(),
)

new_api = client.variation("ais-dashboard-v2-api", context, False)
```

### Rules that apply to all three

- Create the client once and reuse it. Do not create a client per request.
- Send the same keys and attributes from the React app and the backend.
- Keep flag keys in one file (`flags.js`, `Flags.java`, `flags.py`) so they are easy to find and remove.
- Never put the server-side SDK key in the React app.

## 5. Set up LaunchDarkly

Do this once, in the environment whose keys are in `.env`.

### 5.1 Flags

Create four boolean flags, two per stack. Mark all as temporary.

| Flag key | Used by | Client-side SDK availability | Variations |
|---|---|---|---|
| `platform-dashboard-v2-api` | Java backend | On ("SDKs using Client-side ID") | `true` / `false` |
| `platform-dashboard-v2-ui` | React 18.3 app | On ("SDKs using Client-side ID") | `true` / `false` |
| `ais-dashboard-v2-api` | Python backend | On ("SDKs using Client-side ID") | `true` / `false` |
| `ais-dashboard-v2-ui` | React 19 app | On ("SDKs using Client-side ID") | `true` / `false` |

If you run only one stack, create only its two flags.

All flags must be available to client-side SDKs. LaunchDarkly requires this of a prerequisite flag when the dependent flag is used by a client-side SDK.

For every flag set "If targeting is off, serve" to `false`.

### 5.2 Prerequisite

1. Open `platform-dashboard-v2-ui`, **Targeting** tab.
2. Add a prerequisite: flag `platform-dashboard-v2-api`, variation `true`.
3. Save.
4. Repeat for `ais-dashboard-v2-ui` with prerequisite `ais-dashboard-v2-api`.

### 5.3 Backend flag

1. Open `platform-dashboard-v2-api`.
2. Set the default rule to serve `true`.
3. Turn the flag on.
4. Repeat for `ais-dashboard-v2-api`.

The backend flag stays on for everyone. All targeting is done on the React flag.

### 5.4 Context kinds

`tenant` and `cluster` appear under **Contexts > Context kinds** after the app has run once. You can also create them by hand with those exact keys.

### 5.5 Segments

Each stack has its own pair of rule-based segments, so a change to one stack's segments does not affect the other. Create the pair for the stack you are running:

| Stack | Segment key | Rule |
|---|---|---|
| Java | `platform-internal-users` | context kind `user`, attribute `internal`, is one of `true` |
| Java | `platform-design-partners` | context kind `tenant`, attribute `designPartner`, is one of `true` |
| Python | `ais-internal-users` | context kind `user`, attribute `internal`, is one of `true` |
| Python | `ais-design-partners` | context kind `tenant`, attribute `designPartner`, is one of `true` |

### 5.6 React flag

Turn `platform-dashboard-v2-ui` and `ais-dashboard-v2-ui` on with the default rule serving `false`. Each test in the next section adds one rule above the default rule.

## 6. Try it

Run each step on the React flag of the stack you are testing (`platform-dashboard-v2-ui` or `ais-dashboard-v2-ui`), watch that app's rollout view, then remove the rule before the next step. The other stack's app does not change.

| # | What to do in LaunchDarkly | What you see in the app |
|---|---|---|
| 1 | Add a rule: `tenant` `tier` is one of `poc`, serve `true`. Then add `smb`, then `enterprise`. | 10 tenants on, then 20, then 30. |
| 2 | Add a rule: `cluster` `region` is one of `india`, serve `true`. Then try `cluster` key is one of `cl-aws-us-01`. | The 10 tenants in that region are on. Then the 5 tenants in that cluster. |
| 3 | Target the individual `tenant` context `tnt-1003`, serve `true`. Then remove it. | Only `tnt-1003` is on. Then none. |
| 4 | Add a rule: context is in either of that stack's two segments, serve `true`. | The 3 design partners are on in the rollout view. Tick **View as internal user**: the result line says NEW for any tenant. |
| 5 | Set the default rule to a percentage rollout by `tenant`: 10% `true`. Then 20%, then 100%. Repeat with a progressive rollout. | The count never drops, grows as the percentage grows and reaches 30. With 30 sample tenants the share is approximate, and 10% can be none. |
| 6 | Target the individual `tenant` context `tnt-1003` and schedule its removal a few minutes ahead. | `tnt-1003` is on, then turns off at the scheduled time with no further action. |
| 7 | Turn the React flag off. | Every square turns grey and the count shows 0 of 30 within moments, with no reload. |
| 8 | With the React flag serving `true` to all, turn that stack's backend flag (`platform-dashboard-v2-api` or `ais-dashboard-v2-api`) off. | Every square turns grey and the count shows the backend flag is off. Turn it on again and the squares return. |
| 9 | Open the flag's **Monitoring** tab. | The evaluations chart shows the count for each variation. |
| 10 | Start to archive each flag and read the archive checks. | See [Flag cleanup](#7-flag-cleanup). |

In a percentage or progressive rollout, choose `tenant` as the context kind. Every user of a tenant then gets the same result.

## 7. Flag cleanup

LaunchDarkly tells you why a flag is or is not ready to be removed.

On a live flag, the archive checks show what blocks cleanup:

- The flag is a prerequisite of another flag. This applies to the backend flags and blocks archiving.
- The flag serves more than one variation. This applies to a React flag during a rollout.
- The flag was requested in the last seven days. This applies to all four while the apps run.

Only the prerequisite check blocks archiving; the other two are warnings. The archive panel shows a warning for each critical environment where the flag is not ready, so mark the environment you test in as critical first. Close the panel without archiving.

LaunchDarkly marks a flag "Ready for code removal" only when it is temporary, at least 30 days old, serving one variation with no changes for 7 days in a critical environment, has code references, and is not a prerequisite. A flag created for a short evaluation will not reach that state, so that recommendation is outside the scope of this demo.

Code references show where each flag key is used in this repository. The workflow in `.github/workflows/launchdarkly-code-references.yml` sends them to LaunchDarkly on every push to `main`. It needs:

- Repository secret `LD_ACCESS_TOKEN`: a LaunchDarkly API access token with code references write access.
- Repository variable `LD_PROJECT_KEY`: your LaunchDarkly project key.

## 8. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "LaunchDarkly key missing" screen | A value in `.env` is empty. Fill it in and restart the backend and the React app. |
| "The backend is not reachable" | The backend for that stack is not running, or is on a different port. |
| React flag always off | The flag is not available to client-side SDKs, the prerequisite is not met, or the client-side ID is from a different environment than the SDK key. |
| Backend flag on but React flag off for everyone | Expected until a rule on the React flag serves `true`. |
| Percentage rollout does not match the percentage | Expected with 30 tenants. LaunchDarkly assigns each tenant by its key, so small groups do not split exactly. |
| A rule on `tier` or `region` matches nothing | The rule uses the wrong context kind. `tier` belongs to `tenant`; `region` belongs to `cluster`. |
| Port already in use | Another process uses 8080, 8000, 5173 or 5174. Stop it, or change the port in the backend and in `vite.config.js`. |

## 9. Project structure

```
.env.example                  keys to fill in (copy to .env)
sample-data/contexts.json     sample tenants, clusters and user types
java-react/
  backend/                    Spring Boot API
    src/main/java/demo/
      Flags.java              flag keys
      FlagService.java        LaunchDarkly client and context
      DashboardController.java  API endpoints
  frontend/                   React 18.3 app (Vite)
    src/
      flags.js                flag key
      context.js              builds the context
      main.jsx                creates the LaunchDarkly provider
      App.jsx                 reads the flag, shows the result
python-react/
  backend/                    Flask API
    flags.py                  flag keys
    flag_service.py           LaunchDarkly client and context
    app.py                    API endpoints
  frontend/                   React 19 app (Vite), same source as above
```

## 10. What has been tested

Tested on macOS with Java 21, Python 3.14, Node.js 24, React 18.3.1 and React 19.1.10:

- Both backends and both React apps start and connect to LaunchDarkly.
- The "LaunchDarkly key missing" screen appears when either key is empty.
- With both flags off, every tenant gets the classic dashboard and the classic API response.
- With only the backend flag on, both backends return the new API response for all 30 tenants without a restart, and the React flag stays off.
- With the prerequisite set and both flags on, serving `true`, all 30 tenants get the new dashboard in the browser.

The steps in [Try it](#6-try-it) were run against each stack on its own flags and segments:

| # | Result |
|---|---|
| 1 | Tier rule: 10 tenants on, then 20, then 30, on both stacks. |
| 2 | Region rule: the 10 tenants in the region on. Cluster rule: the 5 tenants in the cluster on. Same on both stacks. |
| 3 | Individual tenant target: only that tenant on, then none after removal. Same on both stacks. |
| 4 | Segment rule with the stack's own segments: the 3 design partners on. An internal user gets the new dashboard on a tenant that is otherwise off. Same on both stacks. |
| 5 | Percentage rollout by `tenant` at 10%, 20%, 100%: 2, 6, 30 tenants on the Java stack and 0, 5, 30 on the Python stack. Tenants on at 10% stayed on at 20%. No restart or redeploy. Progressive rollout by `tenant` with 10%, 20% and 100% stages of one minute: 3, 6, 30 on the Java stack and 2, 5, 30 on the Python stack, each stage starting on its own. |
| 6 | Scheduled removal of a tenant target: the tenant turned off about 30 seconds after the scheduled time with no further action, on both stacks. |
| 7 | React flag off: all 30 tenants off within 2 seconds. Turning the Java stack's flag off left the Python stack at 30 until its own flag was turned off. |
| 8 | Backend flag off while the React flag served `true` to all: 0 of 30 on and the screen shows the backend-flag notice. All 30 returned when the backend flag was turned on again. Turning one stack's backend flag off left the other stack at 30. |

The percentage in step 5 is approximate with 30 tenants, and each flag picks its own tenants, so a 10% step can turn on no tenants at all.

In this run the changes were made through the LaunchDarkly API, not by clicking in the LaunchDarkly UI. The progressive rollout was set on a rule that matches every tenant, not on the default rule.

Not yet run against this build: steps 9 and 10, which are read in the LaunchDarkly UI.

## Further reading

- [React Web SDK](https://launchdarkly.com/docs/sdk/client-side/react/react-web)
- [Java SDK](https://launchdarkly.com/docs/sdk/server-side/java)
- [Python SDK](https://launchdarkly.com/docs/sdk/server-side/python)
- [Client-side, server-side and key types](https://launchdarkly.com/docs/sdk/concepts/client-side-server-side)
- [Contexts](https://launchdarkly.com/docs/home/flags/contexts) and [multi-contexts](https://launchdarkly.com/docs/home/flags/multi-contexts)
- [Targeting rules](https://launchdarkly.com/docs/home/flags/target-rules)
- [Individual targeting and scheduled removal](https://launchdarkly.com/docs/home/flags/individual-targeting)
- [Segments](https://launchdarkly.com/docs/home/flags/segments)
- [Percentage rollouts](https://launchdarkly.com/docs/home/releases/percentage-rollouts)
- [Progressive rollouts](https://launchdarkly.com/docs/home/releases/progressive-rollouts)
- [Flag prerequisites](https://launchdarkly.com/docs/home/flags/prereqs)
- [Flag evaluations](https://launchdarkly.com/docs/home/observability/flag-evaluations)
- [Flag statuses and lifecycle stages](https://launchdarkly.com/docs/home/flags/flag-status)
- [Archiving flags](https://launchdarkly.com/docs/home/flags/archive)
- [Code references](https://launchdarkly.com/docs/home/flags/code-references)
