import { createGa4Tracker } from "@yasserzakywafaa/client-core/web";
import { isServerRendering } from "@yasserzakywafaa/client-core/web/framework";
import { shouldLoadGa4, type LoadGa4Options } from "@yasserzakywafaa/client-core/web/analytics";
import APP_CONSTANTS from "src/application/shared/app_constants";

export interface Ga4PageViewParams {
  page_path: string;
  page_title: string;
  page_location: string;
}

export type AnalyticsEventName =
  | "subscribe_click"
  | "sign_up"
  | "login"
  | "nav_click"
  | "cta_click"
  | "pricing_modal_open"
  | "contact_submit"
  | "demo_start"
  | "lead_magnet_submit"
  | "scroll_depth";

export type AnalyticsEventParams = Record<
  string,
  string | number | boolean | undefined
>;

export const isGa4Enabled = (): boolean =>
  APP_CONSTANTS.IS_PROD &&
  Boolean(APP_CONSTANTS.GOOGLE_ANALYTICS_ID) &&
  !isServerRendering();

/** Read by <Analytics>: production host only, no bots, automated browsers or team browsers (?internal=1). */
export const GA4_OPTIONS: LoadGa4Options = {
  measurementId: APP_CONSTANTS.GOOGLE_ANALYTICS_ID,
  enabled: isGa4Enabled(),
  allowedHosts: ["www.aodit.ai", "aodit.ai"],
};

const ga4Tracker = createGa4Tracker({ isEnabled: isGa4Enabled });

/** False for bots, automated browsers, team browsers (?internal=1) and other hosts. */
export const isRealVisitor = (): boolean =>
  shouldLoadGa4({ ...GA4_OPTIONS, enabled: true }).allowed;

export const trackGa4PageView = ga4Tracker.trackGa4PageView;

/**
 * GA4 reads event parameters named source, medium or campaign as the session's
 * traffic source, so an event like { source: "contact_form" } showed up in GA as a
 * referrer. Send them under event_* names instead.
 */
const RESERVED_PARAMS: Record<string, string> = {
  source: "event_source",
  medium: "event_medium",
  campaign: "event_campaign",
};

const withoutReservedParams = (params: AnalyticsEventParams): AnalyticsEventParams =>
  Object.fromEntries(
    Object.entries(params).map(([key, value]) => [RESERVED_PARAMS[key] ?? key, value]),
  );

export const trackGa4Event = (
  eventName: string,
  params: AnalyticsEventParams = {},
): void => ga4Tracker.trackGa4Event(eventName, withoutReservedParams(params));

export const trackEvent = (
  event: AnalyticsEventName,
  params: AnalyticsEventParams = {},
): void => {
  trackGa4Event(event, params);
};
