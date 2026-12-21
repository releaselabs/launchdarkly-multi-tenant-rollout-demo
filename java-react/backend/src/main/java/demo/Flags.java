package demo;

/** Flag keys used by this app. Keep them in one place so they are easy to find and remove. */
public final class Flags {
  /** Backend flag. It is the prerequisite of the React flag. */
  public static final String NEW_DASHBOARD_API = "platform-dashboard-v2-api";

  /** React flag. Evaluated here only for the rollout view shown to the evaluator. */
  public static final String NEW_DASHBOARD_UI = "platform-dashboard-v2-ui";

  private Flags() {}
}
