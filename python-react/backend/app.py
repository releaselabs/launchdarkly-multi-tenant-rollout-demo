"""Backend for the Python + React demo. Run with: python app.py"""

import atexit
import json
import logging
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, request

import flag_service
import flags

ROOT = Path(__file__).resolve().parents[2]

# Keys are read from the .env file at the repository root.
load_dotenv(ROOT / ".env")
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

# Shared sample tenants and clusters used by the rollout view.
SAMPLE = json.loads((ROOT / "sample-data" / "contexts.json").read_text())
CLUSTERS = {c["key"]: c for c in SAMPLE["clusters"]}

app = Flask(__name__)
flag_service.start()
atexit.register(flag_service.close)


def dashboard_rows():
    status = ["Healthy", "Healthy", "Needs attention", "Healthy", "Needs attention", "Healthy"]
    return [
        {"id": i + 1, "name": f"Item {i + 1}", "status": s, "owner": f"Team {'ABC'[i % 3]}"}
        for i, s in enumerate(status)
    ]


def admin_context_body(tenant):
    """The context body for the tenant admin of a sample tenant, in the same shape the React app sends."""
    return {
        "user": {"key": f"usr-{tenant['key'][4:]}-admin", "role": "admin", "internal": False},
        "tenant": tenant,
        "cluster": CLUSTERS[tenant["cluster"]],
    }


@app.get("/api/health")
def health():
    """Lets the React app show a clear screen when the SDK key is missing."""
    return jsonify(sdkKeyConfigured=flag_service.is_configured(), initialized=flag_service.is_initialized())


@app.post("/api/dashboard")
def dashboard():
    """Dashboard data for the signed-in user. The request body is the context the React app uses."""
    context = flag_service.to_context(request.get_json())
    new_api = flag_service.is_on(flags.NEW_DASHBOARD_API, context)

    rows = dashboard_rows()
    response = {
        "flagKey": flags.NEW_DASHBOARD_API,
        "flagValue": new_api,
        "version": "v2" if new_api else "v1",
        "rows": rows,
    }
    if new_api:
        # New behaviour: the summary the new dashboard needs.
        healthy = sum(1 for r in rows if r["status"] == "Healthy")
        response["summary"] = {"total": len(rows), "healthy": healthy, "attention": len(rows) - healthy}
    return jsonify(response)


@app.get("/api/rollout")
def rollout():
    """Rollout view for the evaluator: what both flags return for every sample tenant."""
    result = []
    for tenant in SAMPLE["tenants"]:
        context = flag_service.to_context(admin_context_body(tenant))
        cluster = CLUSTERS[tenant["cluster"]]
        result.append(
            {
                "key": tenant["key"],
                "tier": tenant["tier"],
                "designPartner": tenant["designPartner"],
                "region": cluster["region"],
                "cluster": cluster["key"],
                "api": flag_service.is_on(flags.NEW_DASHBOARD_API, context),
                "ui": flag_service.is_on(flags.NEW_DASHBOARD_UI, context),
            }
        )
    return jsonify(tenants=result)


if __name__ == "__main__":
    app.run(port=8000)
