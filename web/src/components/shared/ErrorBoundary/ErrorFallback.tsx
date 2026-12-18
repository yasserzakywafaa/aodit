import { Box, Button, Stack, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";

import { useTranslation } from "react-i18next";

import { ErrorIllustration } from "./ErrorIllustration";

export type ErrorFallbackVariant = "page" | "section";

interface ErrorFallbackProps {
  variant?: ErrorFallbackVariant;
  /** Section only: render the section again. */
  onRetry?: () => void;
}

/** The main action: an offset shadow that the button presses into. */
const pressable: SxProps<Theme> = (theme) => ({
  boxShadow: `4px 4px 0 ${theme.vars.palette.primary.dark}`,
  transition: theme.transitions.create(["transform", "box-shadow"], {
    duration: theme.transitions.duration.shortest,
  }),
  "&:hover": {
    boxShadow: `2px 2px 0 ${theme.vars.palette.primary.dark}`,
    transform: "translate(2px, 2px)",
  },
  "&:active": { boxShadow: "none", transform: "translate(4px, 4px)" },
  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
});

/** What a visitor sees when part of the app fails: a message and a way on. */
export const ErrorFallback = ({
  variant = "page",
  onRetry,
}: ErrorFallbackProps) => {
  const { t } = useTranslation("common");

  if (variant === "section") {
    return (
      <Stack
        role="alert"
        direction="row"
        spacing={2}
        sx={{
          alignItems: "center",
          justifyContent: "center",
          flexWrap: "wrap",
          rowGap: 2,
          py: 4,
        }}
      >
        <ErrorIllustration variant="section" />
        <Typography variant="body1" sx={{ color: "text.secondary" }}>
          {t("errorFallback.section")}
        </Typography>
        {onRetry && (
          <Button variant="contained" onClick={onRetry} sx={pressable}>
            {t("errorFallback.retry")}
          </Button>
        )}
      </Stack>
    );
  }

  return (
    <Box
      role="alert"
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        minHeight: "70vh",
        px: 3,
        py: 8,
      }}
    >
      <ErrorIllustration />
      <Typography
        variant="overline"
        sx={{
          mt: 4,
          color: "primary.main",
          fontWeight: 700,
          letterSpacing: "0.12em",
        }}
      >
        {t("errorFallback.kicker")}
      </Typography>
      <Typography variant="h3" component="h1" sx={{ mt: 1, maxWidth: 640 }}>
        {t("errorFallback.title")}
      </Typography>
      <Typography
        variant="body1"
        sx={{ mt: 2, maxWidth: 520, color: "text.secondary" }}
      >
        {t("errorFallback.body")}
      </Typography>
      <Stack direction="row" spacing={2} sx={{ mt: 4 }}>
        <Button
          variant="contained"
          onClick={() => window.location.reload()}
          sx={pressable}
        >
          {t("errorFallback.reload")}
        </Button>
        {/* A full load: the app's state may be what broke. "/" picks the locale. */}
        <Button variant="outlined" href="/">
          {t("errorFallback.home")}
        </Button>
      </Stack>
    </Box>
  );
};
