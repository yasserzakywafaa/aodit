import {
  Box,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import { Delete, Edit, MoreVert } from "@mui/icons-material";

import { DashboardReportsGridFields } from "./dataGridConfig";
import DeleteReportDialog from "./deleteReportDialog";
import { GridRenderCellParams } from "@mui/x-data-grid";
import { useMorphNavigate } from "@yasserzakywafaa/client-core/web/motion/grid";
import { routes } from "src/application/routes";
import { useDashboardReportsContext } from "../store/Provider";
import { useState } from "react";
import { useTranslation } from "react-i18next";

const DataGridRowActionsMenu = (params: GridRenderCellParams) => {
  const { t } = useTranslation(["dashboard", "common"]);
  const navigate = useMorphNavigate();
  const {
    manager: { handleDeleteReport },
  } = useDashboardReportsContext();

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [reportToDelete, setReportToDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleToggleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(anchorEl ? null : event.currentTarget);
  };

  const handleOnClickViewEdit =
    (params: GridRenderCellParams<DashboardReportsGridFields>) => () => {
      navigate(routes.dashboard.reports.reportById(params.row.id), {
        name: params.row.name,
      });
      handleMenuClose();
    };

  const handleOnClickDelete =
    (params: GridRenderCellParams<DashboardReportsGridFields>) => () => {
      const report = params.row;
      setReportToDelete({
        id: report.id,
        name: report.name,
      });
      setIsDeleteDialogOpen(true);
      handleMenuClose();
    };

  const handleConfirmDelete = () => {
    if (reportToDelete) {
      handleDeleteReport(reportToDelete.id);
      setIsDeleteDialogOpen(false);
      setReportToDelete(null);
    }
  };

  const handleCloseDeleteDialog = () => {
    setIsDeleteDialogOpen(false);
    setReportToDelete(null);
  };

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "flex-end",
        alignItems: "center",
        gap: 1,
      }}
    >
      <IconButton
        size="small"
        color="primary"
        sx={(theme) => ({
          borderRadius: "0px",
          border: `1px solid ${theme.palette.primary.main}`,
        })}
        aria-haspopup="true"
        aria-controls={anchorEl ? "row-actions-menu" : undefined}
        aria-expanded={anchorEl ? "true" : undefined}
        onClick={handleToggleMenu}
      >
        <MoreVert />
      </IconButton>
      <Menu
        id="row-actions-menu"
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        onClick={handleToggleMenu}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
      >
        <MenuItem onClick={handleOnClickViewEdit(params)}>
          <Edit fontSize="small" sx={{ mr: 1 }} />
          <Typography variant="body2" sx={{ fontSize: "14px" }}>
            {t("dashboard:grid.viewEdit")}
          </Typography>
        </MenuItem>

        <Divider sx={{ my: 1 }} />

        <MenuItem
          onClick={handleOnClickDelete(params)}
          sx={{ color: "error.main" }}
        >
          <Delete fontSize="small" sx={{ mr: 1 }} />
          <Typography variant="body2" sx={{ fontSize: "14px" }}>
            {t("common:delete")}
          </Typography>
        </MenuItem>
      </Menu>
      {reportToDelete && (
        <DeleteReportDialog
          isOpen={isDeleteDialogOpen}
          onClose={handleCloseDeleteDialog}
          onConfirm={handleConfirmDelete}
          reportName={reportToDelete.name}
        />
      )}
    </Box>
  );
};

export default DataGridRowActionsMenu;
