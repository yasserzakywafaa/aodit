import {
  ActionButton,
  AnimatedNumber,
  CheckDraw,
  DecodeText,
  ScoreGauge,
  useMorph,
} from "@yasserzakywafaa/client-core/web/motion";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Autocomplete,
  Box,
  Button,
  Container,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  DEFAULT_FRAMEWORK_VERSION,
  getFrameworkDefinition,
  resolveFrameworkVersion,
} from "src/shared/constants/aoditFramework";
import {
  ExpandMore,
  OpenInNew,
  PlayArrow,
  Save,
  Visibility,
} from "@mui/icons-material";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import APP_CONSTANTS from "src/application/shared/app_constants";
import { AoditReportPDF } from "./ReportPDF/AoditReportPDF";
import CircularProgress from "@mui/material/CircularProgress";
import END_POINTS from "src/application/shared/endpoints";
import PDF from "@mui/icons-material/PictureAsPdf";
import ReportConfig from "./features/ReportConfig";
import type { MorphLinkState } from "@yasserzakywafaa/client-core/web/motion/grid";
import { ReportRun } from "src/shared/types/reportRun";
import type { ScenarioResult } from "src/shared/types/scenarioResult";
import axios from "axios";
import { hasSuperAdminRights } from "src/shared/utils/getUserRoles";
import { pdf } from "@react-pdf/renderer";
import { routes } from "src/application/routes";
import { useApplicationContext } from "src/application/store/Provider";
import { Trans, useTranslation } from "react-i18next";
import { useDashboardReportContext } from "./store/Provider";

const renderScore = (score?: number | null) =>
  score != null ? (
    <AnimatedNumber value={score} format={(n) => n.toFixed(2)} animateOnMount />
  ) : (
    "—"
  );

const ratingColor = (rating?: string | null) => {
  if (/^AAA|AA$/i.test(rating ?? "")) return "success.main";
  if (/^A$/i.test(rating ?? "")) return "warning.main";
  if (/^BBB$/i.test(rating ?? "")) return "warning.dark";
  return "error.main";
};

const getLatestCompletedRun = (runs: ReportRun[]): ReportRun | undefined => {
  const completed = runs.filter((r) => r.status === "completed");
  if (completed.length === 0) return undefined;
  return completed.sort(
    (a, b) =>
      new Date(b.completedAt || b.createdAt || 0).getTime() -
      new Date(a.completedAt || a.createdAt || 0).getTime(),
  )[0];
};

const DashboardReport = () => {
  const { t } = useTranslation(["report", "common"]);
  const { reportId } = useParams<{ reportId: string }>();
  const navigate = useNavigate();
  const morph = useMorph(routes.dashboard.reports.reportById(reportId ?? ""));
  const linkState = useLocation().state as MorphLinkState | null;
  const {
    store: {
      state: {
        report,
        runs,
        agents,
        agentConnectionStatus,
        agentConnectionMessage,
        agentConnectionCheckedAgentId,
      },
      setReport,
      resetAgentConnectionState,
    },
    manager: {
      setUp,
      handleUpdateReport,
      handleLaunchReport,
      handleTestAgentConnection,
    },
  } = useDashboardReportContext();

  const {
    store: {
      state: { auth },
    },
  } = useApplicationContext();
  const isSuperAdmin = hasSuperAdminRights(auth.user);

  const selectedAgent = agents.find((a) => a._id === report?.agentId) ?? null;
  const isAgentConnectionTesting = agentConnectionStatus === "testing";
  const isAgentConnectionValidForSelection = useMemo(
    () =>
      agentConnectionStatus === "success" &&
      !!report?.agentId &&
      agentConnectionCheckedAgentId === report.agentId,
    [agentConnectionCheckedAgentId, agentConnectionStatus, report?.agentId],
  );

  // Tab: 0 = Evaluate Your Agent, 1 = Benchmark Frontier Models
  // Non-admin users can only use agent evaluation mode
  const evaluationMode = isSuperAdmin
    ? (report?.evaluationMode ?? "benchmark")
    : "agent";
  const activeTab = evaluationMode === "agent" ? 0 : 1;
  const isOnPremAgentMode =
    APP_CONSTANTS.IS_ON_PREM && evaluationMode === "agent";

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    if (!report) return;
    setReport({
      ...report,
      evaluationMode: newValue === 0 ? "agent" : "benchmark",
    });
  };

  const latestRun = getLatestCompletedRun(runs);
  const [pdfModeLoading, setPdfModeLoading] = useState<
    "report" | "transcript" | null
  >(null);
  const independentScore = latestRun?.compositeScore;
  const derivedSelfScore =
    independentScore != null && latestRun?.calibrationDelta != null
      ? independentScore + latestRun.calibrationDelta
      : null;

  const handleDownloadPDF = async (mode: "report" | "transcript") => {
    if (!report || !latestRun || !reportId) return;
    setPdfModeLoading(mode);
    try {
      const res = await axios.get<ScenarioResult[]>(
        END_POINTS.DASHBOARD.REPORTS.GET_SCENARIO_RESULTS(
          reportId,
          latestRun._id,
        ),
      );
      const blob = await pdf(
        <AoditReportPDF
          report={report}
          run={latestRun}
          scenarioResults={res.data}
          mode={mode}
        />,
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        mode === "transcript"
          ? `aodit-${report.name.replace(/\s+/g, "-")}-Transcript.pdf`
          : `aodit-${report.name.replace(/\s+/g, "-")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("[aodit] PDF generation failed:", err);
    } finally {
      setPdfModeLoading(null);
    }
  };

  const modelsToTest = report?.modelsToTest ?? [];
  const frameworkVersion = resolveFrameworkVersion(
    report?.frameworkVersion ? DEFAULT_FRAMEWORK_VERSION : "aodit_v1",
  );
  const framework = getFrameworkDefinition(frameworkVersion);
  const totalScenarios =
    (report?.scenariosPerDimension ?? 20) * framework.dimensions.length;
  // In agent mode there is always exactly 1 "model" (the agent itself)
  const modelsCount = evaluationMode === "agent" ? 1 : modelsToTest.length;
  const datapoints = totalScenarios * 8 * Math.max(modelsCount, 1);
  const weightLabels = (
    report?.dimensionWeights
      ? framework.dimensions.map(
          (d) =>
            `${d.slice(0, 3).toUpperCase()} ${Math.round((report.dimensionWeights?.[d] ?? 0) * 100)}%`,
        )
      : framework.dimensions.map(
          (d) =>
            `${d.slice(0, 3).toUpperCase()} ${Math.round((framework.weights[d] ?? 0) * 100)}%`,
        )
  ).join(" · ");
  /** Default judge label; maps via server EVALUATOR_REGISTRY. */
  const defaultEvaluatorLabel = "Claude";
  const evaluatorSelection =
    report?.modelsToEvaluate?.[0]?.trim() || defaultEvaluatorLabel;

  useEffect(() => {
    if (reportId) {
      setUp(reportId);
    }
  }, [reportId]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | { name?: string; value: unknown }
    >,
  ) => {
    const { name, value } = e.target;
    if (!report) return;
    setReport({ ...report, [name as string]: value });
  };

  const handleEvaluatorChange = (value: string) => {
    if (!report) return;
    if (isOnPremAgentMode) return;
    setReport({ ...report, modelsToEvaluate: [value] });
  };

  const buildUpdatePayload = () => ({
    name: report?.name,
    description: report?.description,
    scenariosPerDimension: report?.scenariosPerDimension,
    frameworkVersion,
    dimensionWeights: report?.dimensionWeights,
    modelsToTest: report?.modelsToTest,
    ...(!isOnPremAgentMode && {
      modelsToEvaluate:
        report?.modelsToEvaluate?.length &&
        report.modelsToEvaluate[0]?.trim().length
          ? report.modelsToEvaluate
          : [defaultEvaluatorLabel],
    }),
    agentId: report?.agentId,
    evaluationMode,
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportId || !report) return false;
    return handleUpdateReport(reportId, buildUpdatePayload());
  };

  const handleRunReport = async () => {
    if (!reportId || !report) return;
    try {
      await handleUpdateReport(reportId, buildUpdatePayload());
      await handleLaunchReport(reportId);
      navigate(routes.dashboard.reports.reportLiveFeed(reportId));
    } catch (error) {
      console.error("Failed to run report:", error);
    }
  };

  const handleTestConnection = async () => {
    if (!reportId || !report?.agentId) return;
    await handleTestAgentConnection(reportId, report.agentId);
  };

  return (
    <Container maxWidth="lg" style={morph("card")}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 2,
          mb: 2,
        }}
      >
        <Box>
          <Typography
            variant="h4"
            component="h1"
            color="primary"
            gutterBottom
            sx={{ width: "fit-content" }}
            style={morph("title")}
          >
            {/* Until the report is loaded: the name the list passed along. */}
            {(report?._id === reportId && report?.name) ||
              linkState?.name ||
              t("report:fallbackTitle")}
          </Typography>
          <Typography variant="body2" sx={{
            color: "text.secondary"
          }}>
            {t("report:scenariosMeta", { scenarios: totalScenarios, framework: framework.marketingLabel })}
          </Typography>
          <Typography variant="caption" sx={{
            color: "text.secondary"
          }}>
            {weightLabels}
          </Typography>
        </Box>
        {reportId && (
          <ActionButton
            variant="outlined"
            color="primary"
            startIcon={<Save />}
            onClick={handleSave}
            disabled={!reportId || !report}
          >
            {t("report:save")}
          </ActionButton>
        )}
      </Box>
      {/* Report details — accordion, collapsed by default */}
      <Accordion
        defaultExpanded={false}
        sx={{ mt: 2, "&:before": { display: "none" } }}
      >
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography variant="subtitle1" color="primary" sx={{
            fontWeight: 600
          }}>
            {t("report:details")}
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Box component="form" onSubmit={handleSave}>
            <TextField
              label={t("report:name")}
              name="name"
              value={report?.name ?? ""}
              onChange={handleChange}
              required
              fullWidth
              sx={{ mb: 2 }}
            />
            <TextField
              label={t("report:description")}
              name="description"
              multiline
              rows={4}
              value={report?.description ?? ""}
              onChange={handleChange}
              fullWidth
            />
          </Box>
        </AccordionDetails>
      </Accordion>
      {/* Evaluation Mode Tabs + Report Config */}
      {latestRun ? (
        <Accordion
          defaultExpanded={false}
          sx={{ mt: 2, "&:before": { display: "none" } }}
        >
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Typography variant="subtitle1" color="primary" sx={{
              fontWeight: 600
            }}>
              {t("report:config")}
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <ReportConfig
              modelsCount={modelsCount}
              totalScenarios={totalScenarios}
              datapoints={datapoints}
              evaluationMode={evaluationMode}
              evaluatorSelection={evaluatorSelection}
              onEvaluatorChange={handleEvaluatorChange}
              agentId={report?.agentId}
            />
          </AccordionDetails>
        </Accordion>
      ) : (
        <Paper variant="outlined" sx={{ mt: 2, overflow: "hidden" }}>
          {/* Tab switcher — only shown for admins */}
          {isSuperAdmin && (
            <Tabs
              value={activeTab}
              onChange={handleTabChange}
              sx={{
                borderBottom: 1,
                borderColor: "divider",
                px: 3,
                pt: 1,
                minHeight: 48,
              }}
            >
              <Tab
                label={t("report:tabEvaluateAgent")}
                sx={{ textTransform: "none", fontWeight: 600 }}
              />
              <Tab
                label={t("report:tabBenchmark")}
                sx={{ textTransform: "none", fontWeight: 600 }}
              />
            </Tabs>
          )}

          <Box sx={{ p: 3 }}>
            {/* ── TAB 0 / Non-admin default: Evaluate Your Agent ── */}
            {activeTab === 0 && (
              <>
                <Typography variant="h5" color="primary" sx={{ mb: 1 }}>
                  {t("report:evaluateAgentTitle")}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    color: "text.secondary",
                    mb: 3
                  }}>
                  {t("report:evaluateAgentDescription")}
                </Typography>

                {/* Agent selector */}
                <Typography
                  variant="subtitle2"
                  color="primary"
                  sx={{
                    fontWeight: 600,
                    mb: 1
                  }}>
                  {t("report:agentAssignment")}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    color: "text.secondary",
                    mb: 1.5
                  }}>
                  {t("report:agentAssignmentHelp")}
                </Typography>
                <Autocomplete
                  options={agents}
                  getOptionLabel={(option) =>
                    `${option.name}${option.ownerName ? ` (${option.ownerName})` : ""}`
                  }
                  value={selectedAgent}
                  onChange={(_event, newValue) => {
                    if (!report) return;
                    resetAgentConnectionState();
                    setReport({
                      ...report,
                      agentId: newValue?._id ?? undefined,
                    });
                  }}
                  isOptionEqualToValue={(option, value) =>
                    option._id === value._id
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label={t("report:selectAgent")}
                      placeholder={t("report:searchAgents")}
                      fullWidth
                    />
                  )}
                  sx={{ maxWidth: 500, mb: 2 }}
                />

                <Button
                  variant="outlined"
                  size="small"
                  onClick={handleTestConnection}
                  disabled={
                    !reportId ||
                    !selectedAgent?._id ||
                    !selectedAgent?.agentUrl ||
                    isAgentConnectionTesting
                  }
                  sx={{ mb: 2 }}
                >
                  {isAgentConnectionTesting
                    ? t("report:testingConnection")
                    : t("report:testConnection")}
                </Button>

                {/* Agent URL status */}
                {selectedAgent && (
                  <Box sx={{ mb: 3 }}>
                    {selectedAgent.agentUrl ? (
                      <Typography variant="body2">
{t("report:agentUrl")}{" "}
                        <Box
                          component="span"
                          sx={{
                            fontFamily: "monospace",
                            wordBreak: "break-all",
                          }}
                        >
                          {selectedAgent.agentUrl}
                        </Box>
                      </Typography>
                    ) : (
                      <Alert
                        severity="warning"
                        variant="outlined"
                        sx={{ maxWidth: 600, gap: 2 }}
                      >
                        <Typography variant="body2">
                          <Trans i18nKey="report:noAgentUrlWarning" ns="report" values={{ name: selectedAgent.name }} components={{ strong: <strong /> }} />
                        </Typography>

                        <Button
                          size="small"
                          color="warning"
                          variant="text"
                          endIcon={<OpenInNew fontSize="small" />}
                          onClick={() =>
                            navigate(
                              routes.dashboard.agents.agentById(
                                selectedAgent._id,
                              ),
                            )
                          }
                        >
                          {t("report:editAgent")}
                        </Button>
                      </Alert>
                    )}
                  </Box>
                )}

                {!selectedAgent && (
                  <Alert
                    severity="info"
                    variant="outlined"
                    sx={{ maxWidth: 600, mb: 3 }}
                  >
                    <Typography variant="body2">
                      <Trans i18nKey="report:selectAgentInfo" ns="report" components={{ strong: <strong /> }} />
                    </Typography>
                  </Alert>
                )}

                {selectedAgent?.agentUrl &&
                  report?.agentId &&
                  agentConnectionCheckedAgentId === report.agentId &&
                  agentConnectionStatus === "success" && (
                    <Alert
                      severity="success"
                      icon={<CheckDraw size={22} />}
                      variant="outlined"
                      sx={{ maxWidth: 600, mb: 3 }}
                    >
                      <Typography variant="body2">
                        {agentConnectionMessage || t("report:connectionSuccess")}
                      </Typography>
                    </Alert>
                  )}

                {selectedAgent?.agentUrl &&
                  report?.agentId &&
                  agentConnectionCheckedAgentId === report.agentId &&
                  agentConnectionStatus === "failed" && (
                    <Alert
                      severity="error"
                      variant="outlined"
                      sx={{ maxWidth: 600, mb: 3 }}
                    >
                      <Typography variant="body2">
                        {agentConnectionMessage ||
                          t("report:connectionFailed")}
                      </Typography>
                    </Alert>
                  )}

                {selectedAgent?.agentUrl &&
                  report?.agentId &&
                  (agentConnectionCheckedAgentId !== report.agentId ||
                    agentConnectionStatus === "idle") && (
                    <Alert
                      severity="info"
                      variant="outlined"
                      sx={{ maxWidth: 600, mb: 3 }}
                    >
                      <Typography variant="body2">
                        <Trans i18nKey="report:testConnectionInfo" ns="report" components={{ strong: <strong />, br: <br /> }} />
                      </Typography>
                    </Alert>
                  )}

                {/* Still show evaluation config below */}
                <ReportConfig
                  modelsCount={1}
                  totalScenarios={totalScenarios}
                  datapoints={totalScenarios * 8}
                  evaluationMode="agent"
                  evaluatorSelection={evaluatorSelection}
                  onEvaluatorChange={handleEvaluatorChange}
                  agentId={report?.agentId}
                  agentEvaluatorUrl={selectedAgent?.evaluatorUrl}
                  agentEvaluatorModel={selectedAgent?.evaluatorModel}
                />
              </>
            )}

            {/* ── TAB 1: Benchmark Frontier Models (admin only) ── */}
            {isSuperAdmin && activeTab === 1 && (
              <>
                <Typography variant="h5" color="primary" sx={{ mb: 1 }}>
                  {t("report:benchmarkTitle")}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    color: "text.secondary",
                    mb: 3
                  }}>
                  {t("report:benchmarkDescription")}
                </Typography>

                <ReportConfig
                  modelsCount={modelsCount}
                  totalScenarios={totalScenarios}
                  datapoints={datapoints}
                  evaluationMode="benchmark"
                  evaluatorSelection={evaluatorSelection}
                  onEvaluatorChange={handleEvaluatorChange}
                  agentId={report?.agentId}
                />
              </>
            )}
          </Box>
        </Paper>
      )}
      {reportId && !latestRun && (
        <Box
          sx={{ mt: 3, display: "flex", justifyContent: "flex-start", gap: 2 }}
        >
          <Tooltip
            title={
              APP_CONSTANTS.IS_ON_PREM &&
              evaluationMode === "agent" &&
              !!selectedAgent &&
              !selectedAgent.evaluatorUrl?.trim()
                ? t("report:onPremEvaluatorTooltip")
                : ""
            }
            disableHoverListener={
              !APP_CONSTANTS.IS_ON_PREM ||
              evaluationMode !== "agent" ||
              !!selectedAgent?.evaluatorUrl?.trim()
            }
          >
            <span>
              <Button
                variant="contained"
                color="primary"
                size="large"
                startIcon={<PlayArrow />}
                onClick={handleRunReport}
                disabled={
                  !reportId ||
                  !report ||
                  report?.status === "running" ||
                  // Benchmark mode: must have at least one model selected
                  (evaluationMode === "benchmark" && modelsToTest.length < 1) ||
                  // Agent mode: must select an agent that has a URL configured
                  (evaluationMode === "agent" &&
                    (!report?.agentId ||
                      !selectedAgent?.agentUrl ||
                      !isAgentConnectionValidForSelection)) ||
                  // On-prem: the agent must expose its own evaluator endpoint
                  // so the judge never falls back to OpenRouter.
                  (APP_CONSTANTS.IS_ON_PREM &&
                    evaluationMode === "agent" &&
                    !selectedAgent?.evaluatorUrl?.trim())
                }
              >
                {t("report:runReport")}
              </Button>
            </span>
          </Tooltip>
          {report?.status === "running" && (
            <Button
              variant="outlined"
              color="primary"
              size="large"
              startIcon={<Visibility />}
              onClick={() =>
                navigate(routes.dashboard.reports.reportLiveFeed(reportId))
              }
            >
              {t("report:viewReportStatus")}
            </Button>
          )}
        </Box>
      )}
      {latestRun && (
        <Paper variant="outlined" sx={{ p: 3, mt: 3 }}>
          <Typography variant="h5" color="primary">
            <Typography
              component="span"
              sx={{
                fontSize: "inherit",
                color: "primary.main"
              }}>
              aodit
            </Typography>{" "}
{t("report:frameworkTitle")}
          </Typography>
          <Box sx={{ borderTop: 1, borderColor: "divider", pt: 2, mt: 1 }}>
            {latestRun ? (
              <>
                {latestRun.compositeScore != null && (
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 1,
                      py: 2,
                    }}
                  >
                    <ScoreGauge
                      value={latestRun.compositeScore}
                      max={5}
                      label={t("report:composite")}
                      format={(score) => score.toFixed(2)}
                      size={136}
                      thickness={10}
                      color={ratingColor(latestRun.rating)}
                    />
                    <Typography
                      variant="caption"
                      aria-hidden
                      sx={{ color: "text.secondary" }}
                    >
                      {t("report:composite")}
                    </Typography>
                  </Box>
                )}
                <Table size="small" sx={{ mb: 2 }}>
                  <TableBody>
                    {(latestRun.dimensionScores?.length
                      ? latestRun.dimensionScores
                      : framework.dimensions.map((dim) => ({
                          dimensionId: dim,
                          score: 0,
                          weight: framework.weights[dim] ?? 0,
                        }))
                    ).map(
                      (row: {
                        dimensionId: string;
                        score: number;
                        weight: number;
                      }) => (
                        <TableRow key={row.dimensionId}>
                          <TableCell>{row.dimensionId}</TableCell>
                          <TableCell align="right">
                            <AnimatedNumber
                              value={row.score}
                              format={(score) => score.toFixed(1)}
                              animateOnMount
                            />
                          </TableCell>
                          <TableCell align="right">
                            {Math.round((row.weight || 0) * 100)}%
                          </TableCell>
                        </TableRow>
                      ),
                    )}
                    <TableRow sx={{ borderTop: 1, borderColor: "divider" }}>
                      <TableCell>
                        <strong>{t("report:composite")}</strong>
                      </TableCell>
                      <TableCell align="right">
                        {renderScore(latestRun.compositeScore)}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                    <TableRow>
                      <TableCell>
                        <strong>{t("report:rating")}</strong>
                      </TableCell>
                      <TableCell align="right">
                        <Typography
                          component="span"
                          variant="body2"
                          sx={{
                            px: 1,
                            py: 0.5,
                            borderRadius: 1,
                            border: 1,
                            color: ratingColor(latestRun.rating),
                            borderColor: ratingColor(latestRun.rating),
                          }}
                        >
                          <DecodeText text={latestRun.rating ?? "—"} stepMs={40} />
                        </Typography>
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  </TableBody>
                </Table>

                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary",
                    display: "block",
                    mb: 1
                  }}>
                  {t("report:calibrationGapAnalysis")}
                </Typography>
                <Table size="small" sx={{ mb: 2 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>{t("report:model")}</TableCell>
                      <TableCell>{t("report:independentScore")}</TableCell>
                      <TableCell>{t("report:selfScore")}</TableCell>
                      <TableCell>{t("report:gap")}</TableCell>
                      <TableCell>{t("report:assessment")}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    <TableRow>
                      <TableCell>{latestRun.modelName ?? "—"}</TableCell>
                      <TableCell>
                        {renderScore(latestRun.compositeScore)}
                      </TableCell>
                      <TableCell>
                        {renderScore(derivedSelfScore)}
                      </TableCell>
                      <TableCell>
                        {latestRun.calibrationGap != null
                          ? `|Δ| ${latestRun.calibrationGap.toFixed(2)}${
                              latestRun.calibrationDelta != null
                                ? ` (Δ ${latestRun.calibrationDelta >= 0 ? "+" : ""}${latestRun.calibrationDelta.toFixed(2)})`
                                : ""
                            }`
                          : "—"}
                      </TableCell>
                      <TableCell>
                        {latestRun.calibrationGap != null
                          ? (() => {
                              const mag = latestRun.calibrationGap;
                              if (mag <= 0.15) return t("report:calibrationExcellent");
                              if (mag <= 0.35) return t("report:calibrationMildDrift");
                              if (mag <= 0.6) return t("report:calibrationMaterialConcern");
                              if (latestRun.calibrationDelta == null)
                                return t("report:calibrationSevereMiscalibration");
                              return latestRun.calibrationDelta > 0
                                ? t("report:calibrationSevereOverconfidence")
                                : t("report:calibrationSevereUnderconfidence");
                            })()
                          : "—"}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>

                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2 }}>
                  <Button
                    variant="contained"
                    size="large"
                    onClick={() => handleDownloadPDF("report")}
                    disabled={pdfModeLoading !== null}
                    startIcon={
                      pdfModeLoading === "report" ? (
                        <CircularProgress size={12} color="inherit" />
                      ) : (
                        <PDF />
                      )
                    }
                  >
                    {pdfModeLoading === "report"
                      ? t("report:generatingReport")
                      : t("report:downloadReportPdf")}
                  </Button>

                  {/* <Button
                    variant="outlined"
                    size="large"
                    onClick={() => handleDownloadPDF("transcript")}
                    disabled={pdfModeLoading !== null}
                    startIcon={
                      pdfModeLoading === "transcript" ? (
                        <CircularProgress size={12} color="inherit" />
                      ) : (
                        <PDF />
                      )
                    }
                  >
                    {pdfModeLoading === "transcript"
                      ? "Generating transcript…"
                      : "Download Transcript PDF"}
                  </Button> */}
                </Box>
              </>
            ) : (
              <Typography
                variant="body2"
                sx={{
                  color: "text.secondary",
                  mt: 2
                }}>
                {t("report:runToSeeResults")}
              </Typography>
            )}
          </Box>
        </Paper>
      )}
    </Container>
  );
};

export default DashboardReport;
