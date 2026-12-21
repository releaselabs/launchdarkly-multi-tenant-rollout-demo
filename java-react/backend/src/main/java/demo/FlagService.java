package demo;

import com.launchdarkly.sdk.ContextKind;
import com.launchdarkly.sdk.LDContext;
import com.launchdarkly.sdk.server.LDClient;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** Owns the single LaunchDarkly client for the application. */
@Service
public class FlagService {
  private static final Logger log = LoggerFactory.getLogger(FlagService.class);

  private final LDClient client;

  public FlagService(@Value("${LD_SDK_KEY:}") String sdkKey) {
    if (sdkKey.isBlank()) {
      log.warn("LD_SDK_KEY is not set. Add it to the .env file at the repository root and restart.");
      this.client = null;
    } else {
      // Create the client once. It keeps a streaming connection and receives flag changes as they happen.
      this.client = new LDClient(sdkKey);
      log.info("LaunchDarkly client initialized: {}", client.isInitialized());
    }
  }

  public boolean isConfigured() {
    return client != null;
  }

  public boolean isInitialized() {
    return client != null && client.isInitialized();
  }

  /** Evaluates a boolean flag. Returns the fallback when no key is set or LaunchDarkly cannot be reached. */
  public boolean isOn(String flagKey, LDContext context) {
    return client != null && client.boolVariation(flagKey, context, false);
  }

  /**
   * Builds the multi-context from the three parts the React app sends: user, tenant and cluster.
   * The backend must send the same keys and attributes as the React app so both flags agree.
   */
  @SuppressWarnings("unchecked")
  public static LDContext toContext(Map<String, Object> body) {
    Map<String, Object> user = (Map<String, Object>) body.get("user");
    Map<String, Object> tenant = (Map<String, Object>) body.get("tenant");
    Map<String, Object> cluster = (Map<String, Object>) body.get("cluster");

    LDContext userContext = LDContext.builder(ContextKind.of("user"), (String) user.get("key"))
        .set("role", (String) user.get("role"))
        .set("internal", Boolean.TRUE.equals(user.get("internal")))
        .build();

    LDContext tenantContext = LDContext.builder(ContextKind.of("tenant"), (String) tenant.get("key"))
        .name((String) tenant.get("name"))
        .set("tier", (String) tenant.get("tier"))
        .set("designPartner", Boolean.TRUE.equals(tenant.get("designPartner")))
        .build();

    LDContext clusterContext = LDContext.builder(ContextKind.of("cluster"), (String) cluster.get("key"))
        .set("region", (String) cluster.get("region"))
        .set("cloud", (String) cluster.get("cloud"))
        .build();

    return LDContext.createMulti(userContext, tenantContext, clusterContext);
  }

  @PreDestroy
  public void close() throws IOException {
    if (client != null) {
      client.close(); // sends any pending analytics events
    }
  }
}
