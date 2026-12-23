import { Avatar, Box, Button, Tooltip, Typography } from "@mui/material";

import { AvatarStack } from "src/components/shared/motion/AvatarStack";
import { MODELS_TO_TEST_OPTIONS } from "src/shared/constants/aoditFramework";
import { useDashboardReportContext } from "../store/Provider";
import { Trans, useTranslation } from "react-i18next";

const ModelsToTestSection = () => {
  const { t } = useTranslation("report");
  const {
    store: {
      state: { report },
      setReport,
    },
  } = useDashboardReportContext();

  const modelsToTest = report?.modelsToTest ?? [];

  const toggleModelTest = (model: string) => {
    if (!report) return;
    const next = modelsToTest.includes(model)
      ? modelsToTest.filter((m) => m !== model)
      : [...modelsToTest, model];
    setReport({ ...report, modelsToTest: next });
  };

  return (
    <>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 2,
          minHeight: 32,
          mb: 1.5,
        }}
      >
        <Typography variant="h6" color="primary">
          {t("configSections.modelsToTest")}
        </Typography>
        {/* The selection at a glance; hover fans it out. */}
        {modelsToTest.length > 0 && (
          <AvatarStack label={t("configSections.modelsToTest")} size={28}>
            {modelsToTest.map((model) => (
              <Tooltip key={model} title={model}>
                <Avatar
                  variant="square"
                  role="img"
                  aria-label={model}
                  sx={{
                    width: 28,
                    height: 28,
                    fontSize: 11,
                    fontWeight: 600,
                    bgcolor: "primary.main",
                    color: "background.default",
                  }}
                >
                  {model.slice(0, 2)}
                </Avatar>
              </Tooltip>
            ))}
          </AvatarStack>
        )}
      </Box>
      <Typography
        variant="body2"
        sx={{
          color: "text.secondary",
          mb: 1.5,
        }}
      >
        <Trans
          i18nKey="configSections.modelsToTestHelp"
          ns="report"
          components={{ strong: <strong className="text-underline" /> }}
        />
      </Typography>
      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", mb: 3 }}>
        {MODELS_TO_TEST_OPTIONS.map((model) => {
          const selected = modelsToTest.includes(model);
          return (
            <Button
              key={model}
              variant={selected ? "contained" : "outlined"}
              color="primary"
              onClick={() => toggleModelTest(model)}
              sx={{
                minWidth: 120,
                py: 1.5,
                textTransform: "uppercase",
                fontWeight: 600,
                fontSize: "0.85rem",
              }}
            >
              {model}
            </Button>
          );
        })}
      </Box>
    </>
  );
};

export default ModelsToTestSection;
