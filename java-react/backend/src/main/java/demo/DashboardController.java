package demo;

import com.launchdarkly.sdk.LDContext;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class DashboardController {
  private final FlagService flags;
  private final SampleData sampleData;

  public DashboardController(FlagService flags, SampleData sampleData) {
    this.flags = flags;
    this.sampleData = sampleData;
  }

  /** Lets the React app show a clear screen when the SDK key is missing. */
  @GetMapping("/health")
  public Map<String, Object> health() {
    return Map.of("sdkKeyConfigured", flags.isConfigured(), "initialized", flags.isInitialized());
  }

  /** Dashboard data for the signed-in user. The request body is the context the React app uses. */
  @PostMapping("/dashboard")
  public Map<String, Object> dashboard(@RequestBody Map<String, Object> body) {
    LDContext context = FlagService.toContext(body);
    boolean newApi = flags.isOn(Flags.NEW_DASHBOARD_API, context);

    List<Map<String, Object>> rows = SampleData.dashboardRows();
    Map<String, Object> response = new LinkedHashMap<>();
    response.put("flagKey", Flags.NEW_DASHBOARD_API);
    response.put("flagValue", newApi);
    response.put("version", newApi ? "v2" : "v1");
    response.put("rows", rows);
    if (newApi) {
      // New behaviour: the summary the new dashboard needs.
      long healthy = rows.stream().filter(r -> "Healthy".equals(r.get("status"))).count();
      response.put("summary", Map.of("total", rows.size(), "healthy", healthy, "attention", rows.size() - healthy));
    }
    return response;
  }

  /** Rollout view for the evaluator: what both flags return for every sample tenant. */
  @GetMapping("/rollout")
  public Map<String, Object> rollout() {
    List<Map<String, Object>> result = new ArrayList<>();
    for (Map<String, Object> tenant : sampleData.tenants()) {
      LDContext context = FlagService.toContext(sampleData.adminContextBody(tenant));
      Map<String, Object> cluster = sampleData.cluster((String) tenant.get("cluster"));
      Map<String, Object> row = new LinkedHashMap<>();
      row.put("key", tenant.get("key"));
      row.put("tier", tenant.get("tier"));
      row.put("designPartner", tenant.get("designPartner"));
      row.put("region", cluster.get("region"));
      row.put("cluster", cluster.get("key"));
      row.put("api", flags.isOn(Flags.NEW_DASHBOARD_API, context));
      row.put("ui", flags.isOn(Flags.NEW_DASHBOARD_UI, context));
      result.add(row);
    }
    return Map.of("tenants", result);
  }
}
