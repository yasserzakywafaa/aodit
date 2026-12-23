const APP_CONSTANTS = {
  DESIGN: {
    LOCAL_STORAGE_APP_THEME: "appTheme",
  },
  // Variables
  DEV_CLIENT_PORT: import.meta.env.REACT_APP_PORT,
  DEV_SERVER_PORT: import.meta.env.REACT_APP_SERVER_PORT,
  DEV_API_URL: import.meta.env.REACT_APP_DEV_API_URL,
  PROD_API_URL: import.meta.env.REACT_APP_PROD_API_URL,

  // Environment
  IS_LOCAL: import.meta.env.REACT_APP_ENV === "local",
  IS_DEV: import.meta.env.REACT_APP_ENV === "development",
  IS_PROD: import.meta.env.REACT_APP_ENV === "production",
  IS_ON_PREM: import.meta.env.REACT_APP_ON_PREM === "true",

  // Tracking
  GOOGLE_ANALYTICS_ID: import.meta.env.REACT_APP_GOOGLE_ANALYTICS_ID,

  // Public contact address (same as the SwissLII website).
  CONTACT_EMAIL: "info@swisslii.com",

  // Others
  LOCAL_STORAGE: {
    SW_RELOAD_ONCE: "SW_RELOAD_ONCE",
    TOKEN: "token",
    USER: "user",
    AUTHENTICATED: "isAuthenticated",
    COOKIE_CONSENT: "cookieConsent",
  },
  MAX_APP_LIMIT_FREE: 4,
  MAX_APP_LIMIT_LITE: 20,
  MAX_APP_LIMIT_BASIC: 50,
  MAX_APP_LIMIT_ESSENTIAL: 100,
  MAX_APP_LIMIT_PREMIUM: 500,
  // App Main URL
  APP_URL:
    import.meta.env.REACT_APP_ENV === "local" ||
    import.meta.env.REACT_APP_ENV === "development"
      ? "https://dev.aodit.ai"
      : "https://www.aodit.ai",

  // Docs URL
  APP_DOCS_LINK:
    import.meta.env.REACT_APP_ENV === "local" ||
    import.meta.env.REACT_APP_ENV === "development"
      ? "https://docs-dev.aodit.ai"
      : "https://docs.aodit.ai",

  // Featured report PDF (public, shared assets: <bucket>/aodit/assets/reports/)
  FEATURED_REPORT_PDF_URL:
    "https://swisslii-aodit.s3.eu-central-1.amazonaws.com/aodit/assets/reports/AODIT-Banking-AI-Risk-Assessment-2026-Q1.pdf",
  FINMA_OFFICIAL_NOTICE_PDF_URL:
    "https://www.finma.ch/en/~/media/finma/dokumente/dokumentencenter/myfinma/4dokumentation/finma-aufsichtsmitteilungen/20241218-finma-aufsichtsmitteilung-08-2024.pdf?sc_lang=en&hash=AA85AC0A19240FFFA14E4692BF385651",
};

export default APP_CONSTANTS;
