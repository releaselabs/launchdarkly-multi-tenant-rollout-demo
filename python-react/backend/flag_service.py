"""Owns the single LaunchDarkly client for the application."""

import logging
import os

import ldclient
from ldclient import Context
from ldclient.config import Config

log = logging.getLogger("demo")

_client = None


def start():
    """Creates the client once. It keeps a streaming connection and receives flag changes as they happen."""
    global _client
    sdk_key = os.environ.get("LD_SDK_KEY", "").strip()
    if not sdk_key:
        log.warning("LD_SDK_KEY is not set. Add it to the .env file at the repository root and restart.")
        return
    ldclient.set_config(Config(sdk_key))
    _client = ldclient.get()
    log.info("LaunchDarkly client initialized: %s", _client.is_initialized())


def is_configured():
    return _client is not None


def is_initialized():
    return _client is not None and _client.is_initialized()


def is_on(flag_key, context):
    """Evaluates a boolean flag. Returns the fallback when no key is set or LaunchDarkly cannot be reached."""
    return _client is not None and bool(_client.variation(flag_key, context, False))


def to_context(body):
    """Builds the multi-context from the three parts the React app sends: user, tenant and cluster.

    The backend must send the same keys and attributes as the React app so both flags agree.
    """
    user, tenant, cluster = body["user"], body["tenant"], body["cluster"]

    user_context = (
        Context.builder(user["key"])
        .kind("user")
        .set("role", user.get("role"))
        .set("internal", bool(user.get("internal")))
        .build()
    )
    tenant_context = (
        Context.builder(tenant["key"])
        .kind("tenant")
        .name(tenant.get("name"))
        .set("tier", tenant.get("tier"))
        .set("designPartner", bool(tenant.get("designPartner")))
        .build()
    )
    cluster_context = (
        Context.builder(cluster["key"])
        .kind("cluster")
        .set("region", cluster.get("region"))
        .set("cloud", cluster.get("cloud"))
        .build()
    )
    return Context.create_multi(user_context, tenant_context, cluster_context)


def close():
    if _client is not None:
        _client.close()  # sends any pending analytics events
