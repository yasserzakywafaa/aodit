import { Box, Button, Stack, Typography } from "@mui/material";
import { DataGrid, GridPaginationModel } from "@mui/x-data-grid";

import { createMorphRow } from "@yasserzakywafaa/client-core/web/motion/grid";
import { dataGridStyle } from "src/application/shared/themes";
import { getDashboardReportsDataGridConfig } from "./features/dataGridConfig";
import { routes } from "src/application/routes";
import { useDashboardReportsContext } from "./store/Provider";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

const MorphRow = createMorphRow(routes.dashboard.reports.reportById);

const DashboardReports = () => {
  const { t } = useTranslation("dashboard");
  const navigate = useNavigate();
  const {
    store: {
      state: { isFetching, reports, paging },
    },
    manager: { setUp, handleGetReportsByPage },
  } = useDashboardReportsContext();

  const config = getDashboardReportsDataGridConfig(reports, t);

  const handlePaginationModelChange = (model: GridPaginationModel) => {
    const pageNumber = model.page + 1;
    const pageSize = model.pageSize;
    handleGetReportsByPage(pageNumber, pageSize);
  };

  const handleCreateReportClick = () => {
    navigate(routes.dashboard.reports.create);
  };

  useEffect(() => {
    setUp();
  }, []);

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Stack spacing={2}>
          <Typography variant="h4" component="h1" color="primary" gutterBottom>
            {t("reports.title")}
          </Typography>
          <Typography
            variant="body1"
            sx={{
              color: "text.secondary",
              mb: 3
            }}>
            {paging.totalCount
              ? t("reports.totalCount", { count: paging.totalCount })
              : t("reports.subtitle")}
          </Typography>
        </Stack>

        <Box sx={{
          alignSelf: "center"
        }}>
          <Button
            variant="contained"
            color="primary"
            size="large"
            onClick={handleCreateReportClick}
          >
            {t("reports.createReport")}
          </Button>
        </Box>
      </Box>
      <Box sx={{ overflowX: "auto", position: "relative", width: "100%" }}>
        <DataGrid
          showToolbar
          rows={config.rows}
          columns={config.columns}
          paginationMode="server"
          rowCount={paging.totalCount || 0}
          paginationModel={{
            page: (paging.pageNumber || 1) - 1,
            pageSize: paging.pageSize || 10,
          }}
          onPaginationModelChange={handlePaginationModelChange}
          pageSizeOptions={[10, 20, 50, 100]}
          disableRowSelectionOnClick
          disableAutosize
          disableColumnResize
          loading={isFetching}
          slots={{ row: MorphRow }}
          sx={(theme) => dataGridStyle(theme)}
        />
      </Box>
    </Box>
  );
};

export default DashboardReports;
