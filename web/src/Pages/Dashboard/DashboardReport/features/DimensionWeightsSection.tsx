import { Box, Slider, Typography } from "@mui/material";

import { AODIT_DIMENSIONS } from "src/shared/constants/aoditFramework";
import { AnimatedNumber } from "src/components/shared/motion/AnimatedNumber";
import type { AoditDimensionId } from "src/shared/constants/aoditFramework";
import { useDashboardReportContext } from "../store/Provider";
import { weightSum } from "./weightSum";
import { Trans, useTranslation } from "react-i18next";

const DimensionWeightsSection = () => {
  const { t } = useTranslation("report");
  const {
    store: {
      state: { report },
      setReport,
    },
  } = useDashboardReportContext();

  const total = weightSum(report?.dimensionWeights);
  const weightsOk = Math.abs(total - 1) < 0.001;

  return (
    <>
      <Typography
        variant="h6"
        color="primary"
        sx={{
          mb: 1,
        }}
      >
        <Trans i18nKey="configSections.dimensionWeights" ns="report" />
      </Typography>
      <Typography
        variant="body2"
        sx={{
          color: "text.secondary",
          mb: 1.5,
        }}
      >
        {t("configSections.dimensionWeightsHelp")}
      </Typography>
      <Box sx={{ px: 1, mb: 3 }}>
        {AODIT_DIMENSIONS.map((dim) => (
          <Box
            key={dim}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 2,
              mb: 1.5,
            }}
          >
            <Typography
              variant="body2"
              sx={{
                fontWeight: 500,
                minWidth: 120,
              }}
            >
              {dim.toUpperCase()}
            </Typography>
            <Slider
              value={Math.round((report?.dimensionWeights?.[dim] ?? 0.2) * 100)}
              min={5}
              max={50}
              valueLabelDisplay="auto"
              valueLabelFormat={(v) => `${v}%`}
              onChange={(_, value) => {
                if (!report) return;
                const next = {
                  ...report.dimensionWeights,
                  [dim as AoditDimensionId]: (value as number) / 100,
                };
                setReport({ ...report, dimensionWeights: next });
              }}
              sx={{ flex: 1 }}
            />
            <Typography
              component="code"
              variant="body1"
              sx={{
                minWidth: 36,
                border: "1px solid",
                borderColor: "divider",
                padding: 1,
              }}
            >
              <AnimatedNumber
                value={Math.round((report?.dimensionWeights?.[dim] ?? 0.2) * 100)}
                format={(percent) => `${percent}%`}
              />
            </Typography>
          </Box>
        ))}
      </Box>
      <Box
        sx={{
          mb: 3,
          py: 1,
          border: 1,
          borderColor: weightsOk ? "success.main" : "error.main",
          bgcolor: "transparent",
          color: weightsOk ? "success.main" : "error.main",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          maxWidth: 150,
          ml: "auto",
        }}
      >
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            color: "inherit",
          }}
        >
          {t("configSections.total", { percent: Math.round(total * 100) })}
        </Typography>
        {!weightsOk && (
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              color: "inherit",
            }}
          >
            {t("configSections.totalMustEqual")}
          </Typography>
        )}
      </Box>
    </>
  );
};

export default DimensionWeightsSection;
