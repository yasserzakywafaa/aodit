import {
  Honeypot,
  Turnstile,
  useFormStartedAt,
} from "@yasserzakywafaa/client-core/web/security";
import {
  Notify,
  ToastTypes,
} from "src/components/shared/Notification/Notification";
import { fontFamilyPlayfairDisplay, grey } from "src/application/shared/themes";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import END_POINTS from "src/application/shared/endpoints";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import axios from "axios";
import { trackEvent } from "src/shared/utils/ga4";
import { useAppResolvedThemeMode } from "src/application/hooks/useAppResolvedThemeMode";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TURNSTILE_SITE_KEY: string = import.meta.env.REACT_APP_TURNSTILE_SITE_KEY ?? "";

interface SubscribeSectionProps {
  variant?: "default" | "compact";
  id?: string;
}

interface SubscribeSecurityState {
  turnstileToken: string;
  website: string;
  startedAt: number;
}

const SubscribeSection = ({
  variant = "default",
  id = "subscribe",
}: SubscribeSectionProps) => {
  const { t } = useTranslation("page");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [security, setSecurity] = useState<SubscribeSecurityState>({
    turnstileToken: "",
    website: "",
    startedAt: 0,
  });
  const { startedAt } = useFormStartedAt();
  const mode = useAppResolvedThemeMode();

  useEffect(() => {
    if (startedAt) setSecurity((current) => ({ ...current, startedAt }));
  }, [startedAt]);

  const updateSecurity = (patch: Partial<SubscribeSecurityState>) =>
    setSecurity((current) => ({ ...current, ...patch }));

  const renderSecurity = () => (
    <>
      <Honeypot
        value={security.website}
        onChange={(website) => updateSecurity({ website })}
      />
      {TURNSTILE_SITE_KEY && (
        <Box sx={{ minHeight: 65, display: "flex", justifyContent: "center", mt: 1 }}>
          <Turnstile
            key={turnstileKey}
            siteKey={TURNSTILE_SITE_KEY}
            action="lead-magnet"
            theme={mode}
            size="flexible"
            onToken={(turnstileToken) => updateSecurity({ turnstileToken })}
            onExpire={() => updateSecurity({ turnstileToken: "" })}
            onError={() => updateSecurity({ turnstileToken: "" })}
          />
        </Box>
      )}
    </>
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      Notify({
        content: t("subscribe.errors.empty"),
        type: ToastTypes.Error,
      });
      return;
    }
    if (!emailRegex.test(trimmed)) {
      Notify({
        content: t("subscribe.errors.invalid"),
        type: ToastTypes.Error,
      });
      return;
    }
    if (TURNSTILE_SITE_KEY && !security.turnstileToken) {
      Notify({
        content: t("subscribe.errors.generic"),
        type: ToastTypes.Error,
      });
      return;
    }
    setLoading(true);
    try {
      const response = await axios.post(
        END_POINTS.LEAD_MAGNET.SUBSCRIBE,
        { email: trimmed, ...security },
        { headers: { "Content-Type": "application/json" } },
      );
      const message =
        response.data?.message || t("subscribe.success");
      Notify({ content: message, type: ToastTypes.Success });
      trackEvent("lead_magnet_submit", {
        source: "subscribe_section",
      });
      setEmail("");
    } catch (error) {
      if (axios.isAxiosError(error) && error.response) {
        const message =
          error.response.data?.message ||
          error.response.data?.error ||
          t("subscribe.errors.generic");
        Notify({ content: message, type: ToastTypes.Error });
      } else {
        Notify({
          content: t("subscribe.errors.generic"),
          type: ToastTypes.Error,
        });
      }
    } finally {
      setLoading(false);
      updateSecurity({ turnstileToken: "", website: "", startedAt: Date.now() });
      setTurnstileKey((key) => key + 1);
    }
  };

  const inputHeight = 40;

  const formSx = {
    display: "flex",
    alignItems: "stretch",
    gap: 0,
    width: "100%",
    maxWidth: 600,
    mx: "auto",
    "& .MuiOutlinedInput-root": {
      fontSize: 12,
      minHeight: inputHeight,
      height: inputHeight,
      border: "1px solid",
      borderRight: "none",
      color: "text.primary",
      "& fieldset": { border: "none" },
    },
    "& .MuiInputBase-input": {
      py: 0,
      height: "100%",
      boxSizing: "border-box",
    },
    "& .MuiInputBase-input::placeholder": { color: grey, opacity: 1 },
    "& .MuiButton-root": {
      minHeight: inputHeight,
      height: inputHeight,
    },
  };

  const renderCompact = () => (
    <Box
      component="section"
      sx={{
        py: { xs: 4, md: 5 },
        px: { xs: 3, md: 6 },
        borderTop: "1px solid",
        borderBottom: "1px solid",
        borderColor: "divider",
        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1),
      }}
    >
      <Box
        sx={{
          mx: "auto",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "center",
          gap: 2,
        }}
      >
        <Typography
          sx={{
            textTransform: "uppercase",
            color: "primary.main",
          }}
        >
          {t("subscribe.stayInformed")}
        </Typography>
        <Box
          component="form"
          onSubmit={handleSubmit}
          sx={{ ...formSx, mx: 0 }}
        >
          <TextField
            fullWidth
            name="email"
            placeholder={t("subscribe.emailPlaceholder")}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            size="small"
            disabled={loading}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            startIcon={
              loading ? (
                <CircularProgress size={12} color="inherit" />
              ) : undefined
            }
          >
            {loading ? t("subscribe.requesting") : t("subscribe.subscribe")}
          </Button>
        </Box>
        {renderSecurity()}
      </Box>
    </Box>
  );

  if (variant === "compact") {
    return renderCompact();
  }

  return (
    <Box
      id={id}
      component="section"
      sx={{
        py: { xs: 8, md: 14 },
        px: { xs: 3, md: 6 },
        borderTop: "1px solid",
        borderColor: "divider",
        bgcolor: "background.default",
      }}
    >
      <Box
        sx={{
          maxWidth: 640,
          mx: "auto",
          textAlign: "center",
          px: { xs: 3, md: 5 },
          py: { xs: 4, md: 6 },
          border: `1px solid`,
          borderLeft: "4px solid",
          borderLeftColor: "primary.main",
        }}
      >
        <Typography
          sx={{
            textTransform: "uppercase",
            color: "primary.main",
            mb: 3,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
          }}
        >
          <Box
            component="span"
            sx={{ width: 24, height: 1, bgcolor: "primary.main" }}
          />
          {t("subscribe.stayInformedTitle")}
        </Typography>

        <Typography
          component="h2"
          sx={{
            fontFamily: fontFamilyPlayfairDisplay,
            fontSize: {
              xs: "clamp(1.75rem, 4vw, 2.5rem)",
              md: "clamp(36px, 4vw, 52px)",
            },
            fontWeight: 300,
            mb: 2,
            color: "text.primary",
            lineHeight: 1.2,
          }}
        >
          Receive{" "}
          <Box
            component="em"
            sx={{ fontStyle: "italic", color: "primary.main" }}
          >
            {t("subscribe.titleEmphasis")}
          </Box>{" "}
          {t("subscribe.titleSuffix")}
        </Typography>

        <Typography
          sx={{ color: "text.secondary", fontSize: 15, mb: 5, lineHeight: 1.6 }}
        >
          {t("subscribe.subtitle")}
        </Typography>

        <Box component="form" onSubmit={handleSubmit} sx={formSx}>
          <TextField
            fullWidth
            name="email"
            placeholder={t("subscribe.emailPlaceholder")}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            size="small"
            disabled={loading}
          />

          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            startIcon={
              loading ? (
                <CircularProgress size={12} color="inherit" />
              ) : undefined
            }
          >
            {loading ? t("subscribe.requesting") : t("subscribe.subscribe")}
          </Button>
        </Box>
        {renderSecurity()}

        <Typography sx={{ mt: 3, color: "text.secondary" }}>
          {t("subscribe.institutional")}
        </Typography>
      </Box>
    </Box>
  );
};

export default SubscribeSection;
