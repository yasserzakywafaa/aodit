import { Box, Button, Stack, Typography } from "@mui/material";

import { useTranslation } from "react-i18next";

export type ErrorFallbackVariant = "page" | "section";

interface ErrorFallbackProps {
  variant?: ErrorFallbackVariant;
  /** Section only: render the section again. */
  onRetry?: () => void;
}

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
        sx={{ alignItems: "center", justifyContent: "center", py: 4 }}
      >
        <Typography variant="body1" sx={{ color: "text.secondary" }}>
          {t("errorFallback.section")}
        </Typography>
        {onRetry && (
          <Button variant="outlined" onClick={onRetry}>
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
        minHeight: "60vh",
        px: 3,
        py: 8,
      }}
    >
      <Typography variant="h3" component="h1">
        {t("errorFallback.title")}
      </Typography>
      <Typography
        variant="body1"
        sx={{ mt: 2, maxWidth: 520, color: "text.secondary" }}
      >
        {t("errorFallback.body")}
      </Typography>
      <Stack direction="row" spacing={2} sx={{ mt: 4 }}>
        <Button variant="contained" onClick={() => window.location.reload()}>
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
