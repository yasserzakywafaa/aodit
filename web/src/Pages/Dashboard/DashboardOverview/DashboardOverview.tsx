import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Card,
  CardContent,
  Grid,
  Typography,
} from "@mui/material";
import {
  AdminPanelSettings as AdminPanelSettingsIcon,
  Dashboard as DashboardIcon,
  ExpandMore as ExpandMoreIcon,
} from "@mui/icons-material";

import { AnimatedNumber } from "src/components/shared/motion/AnimatedNumber";
import { hasAdminRights } from "src/shared/utils/getUserRoles";
import { routes } from "src/application/routes";
import { useApplicationContext } from "src/application/store/Provider";
import { useDashboardOverviewContext } from "./store/Provider";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

interface StatCardProps {
  title: string;
  value: number | null;
  description: string;
  path: string;
  isAdminCard?: boolean;
}

const DashboardOverview = () => {
  const { t } = useTranslation("dashboard");
  const navigate = useNavigate();
  const {
    store: {
      state: {
        userReportsCount,
        userAgentsCount,
        allReportsCount,
        allAgentsCount,
        allDemosCount,
      },
    },
    manager: { setUp },
  } = useDashboardOverviewContext();
  const {
    store: {
      state: {
        auth: { user },
      },
    },
  } = useApplicationContext();
  const isAdmin = hasAdminRights(user);

  const handleCardClick = (path: string) => {
    navigate(path);
  };

  const renderStatCard = ({
    title,
    value,
    description,
    path,
    isAdminCard = false,
  }: StatCardProps) => (
    <Card
      onClick={() => handleCardClick(path)}
      sx={{
        cursor: "pointer",
        border: isAdminCard ? "1px solid" : "none",
        borderColor: isAdminCard ? "warning.main" : "transparent",
      }}
    >
      <CardContent>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            mb: 2,
          }}
        >
          <DashboardIcon
            color={isAdminCard ? "warning" : "primary"}
            sx={{ mr: 1 }}
          />
          <Typography variant="h6">{title}</Typography>
        </Box>
        <Typography
          variant="h4"
          color={isAdminCard ? "warning.main" : "primary"}
        >
          {value !== null ? <AnimatedNumber value={value} animateOnMount /> : "--"}
        </Typography>
        <Typography
          variant="body2"
          sx={{
            color: "text.secondary",
          }}
        >
          {description}
        </Typography>
      </CardContent>
    </Card>
  );

  useEffect(() => {
    setUp();
  }, []);

  const userName = user
    ? `${user.name.givenName} ${user.name.familyName}`
    : "";

  return (
    <Box>
      <Box>
        <Typography variant="h4" component="h1" color="primary" gutterBottom>
          {t("overview.welcomeBack", { name: userName })}
        </Typography>
      </Box>
      <Typography
        variant="subtitle1"
        sx={{
          color: "text.secondary",
          mb: 2,
        }}
      >
        {t("overview.subtitle")}
      </Typography>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6 }}>
          {renderStatCard({
            title: t("overview.myReports"),
            value: userReportsCount,
            description: t("overview.myReportsDescription"),
            path: routes.dashboard.reports.base,
          })}
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          {renderStatCard({
            title: t("overview.myAgents"),
            value: userAgentsCount,
            description: t("overview.myAgentsDescription"),
            path: routes.dashboard.agents.base,
          })}
        </Grid>
      </Grid>
      {isAdmin && (
        <Box sx={{ mt: 4 }}>
          <Accordion defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon color="warning" />}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                }}
              >
                <AdminPanelSettingsIcon color="warning" />
                <Typography
                  variant="h6"
                  sx={{
                    color: "warning.main",
                  }}
                >
                  {t("overview.admin")}
                </Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  {renderStatCard({
                    title: t("overview.allReports"),
                    value: allReportsCount,
                    description: t("overview.allReportsDescription"),
                    path: routes.dashboard.admin.reports.base,
                    isAdminCard: true,
                  })}
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  {renderStatCard({
                    title: t("overview.allAgents"),
                    value: allAgentsCount,
                    description: t("overview.allAgentsDescription"),
                    path: routes.dashboard.admin.agents.base,
                    isAdminCard: true,
                  })}
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  {renderStatCard({
                    title: t("overview.allDemos"),
                    value: allDemosCount,
                    description: t("overview.allDemosDescription"),
                    path: routes.dashboard.admin.demos.base,
                    isAdminCard: true,
                  })}
                </Grid>
              </Grid>
            </AccordionDetails>
          </Accordion>
        </Box>
      )}
    </Box>
  );
};

export default DashboardOverview;
