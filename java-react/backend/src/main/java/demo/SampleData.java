package demo;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Loads the shared sample tenants and clusters used by the rollout view. */
@Component
public class SampleData {
  private final List<Map<String, Object>> tenants;
  private final Map<String, Map<String, Object>> clusters = new HashMap<>();

  @SuppressWarnings("unchecked")
  public SampleData(@Value("${demo.sample-data}") String path, ObjectMapper mapper) throws IOException {
    Map<String, Object> data = mapper.readValue(new File(path), Map.class);
    this.tenants = (List<Map<String, Object>>) data.get("tenants");
    for (Map<String, Object> c : (List<Map<String, Object>>) data.get("clusters")) {
      clusters.put((String) c.get("key"), c);
    }
  }

  public List<Map<String, Object>> tenants() {
    return tenants;
  }

  public Map<String, Object> cluster(String key) {
    return clusters.get(key);
  }

  /** The context body for the tenant admin of a sample tenant, in the same shape the React app sends. */
  public Map<String, Object> adminContextBody(Map<String, Object> tenant) {
    String tenantKey = (String) tenant.get("key");
    Map<String, Object> user = Map.of(
        "key", "usr-" + tenantKey.substring(4) + "-admin", "role", "admin", "internal", false);
    Map<String, Object> body = new HashMap<>();
    body.put("user", user);
    body.put("tenant", tenant);
    body.put("cluster", cluster((String) tenant.get("cluster")));
    return body;
  }

  public static List<Map<String, Object>> dashboardRows() {
    List<Map<String, Object>> rows = new ArrayList<>();
    String[] status = {"Healthy", "Healthy", "Needs attention", "Healthy", "Needs attention", "Healthy"};
    for (int i = 0; i < status.length; i++) {
      rows.add(Map.of("id", i + 1, "name", "Item " + (i + 1), "status", status[i], "owner", "Team " + (char) ('A' + i % 3)));
    }
    return rows;
  }
}
