const express = require("express")
const { validateToken } = require("../utils/auth.middleware")
const {
  activeScan,
  stopScan,
  checkDomainStatus,
  handlePauseScan,
  handleResumeScan,
  getScanDetailsById,
  getScanHistory,
  deleteScan,
  getAllScanResults,
  getScanById,
  getScanDataByType,
  getAllScanOverview,
} = require("../controllers/scanController")
const domainController = require("../controllers/domainController")
const {
  getScanState,
  setScanState,
  pauseScan,
  cancelScan,
  SCAN_STATES,
} = require("../utils/scanStateManager")
const pool = require("../config/db")
const { logger } = require("../utils/logger")

const router = express.Router()

const schema = pool.options.schema

router.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date() })
})

router.get("/scan", (req, res) => {
  res.status(200).json({
    message: "Scan endpoint hit successfully!",
    status: "working",
  })
})

router.use(validateToken)

router.post("/domain", domainController.create)

router.get("/domain/all", domainController.all)
router.get("/domain/:domainId", domainController.get)
router.put("/domain/:domainId", domainController.update)
router.delete("/domain/:domainId", domainController.delete)
router.delete("/scan/:scanId", deleteScan)

router.get("/scan-details/:id", getScanDetailsById)

router.get("/scan/history", getScanHistory)

// New UUID-based scan endpoints
router.get("/scan/all", getAllScanResults)
router.get("/scan/results/:scanId", getScanById)
router.get("/scan/:scanId/data/:dataType", getScanDataByType)
router.get("/scan/all/overview", getAllScanOverview)

router.get("/vulnerabilities/all", async (req, res) => {
  try {
    const userId = req.userId
    const query = `
    SELECT
        s.scan_id,
        s.domain_name,
        -- Access keys from the nested 'aiReport' object or fallback to top-level 'r' keys
        COALESCE(
            r -> 'aiReport' ->> 'Title',
            r ->> 'title',
            'Unknown Vulnerability Title'
        ) AS title,
        COALESCE(
            r -> 'aiReport' ->> 'Risk Description',
            'No high-level risk description available.'
        ) AS risk_description,
        COALESCE(
            r -> 'aiReport' ->> 'Description',
            r ->> 'description',
            'No detailed description available.'
        ) AS description,
        COALESCE(
            r -> 'aiReport' ->> 'Severity',
            r ->> 'severity',
            'Unknown'
        ) AS severity,
        COALESCE(
            r -> 'aiReport' ->> 'Instances',
            'N/A'
        ) AS instances,
        COALESCE(
            r -> 'aiReport' ->> 'Recommendation',
            'No solution recommended.'
        ) AS recommendation,
        COALESCE(
            r -> 'aiReport' ->> 'Reference',
            'N/A'
        ) AS reference,
        COALESCE(
            r -> 'aiReport' ->> 'Exploitation Steps',
            'No exploitation steps provided.'
        ) AS exploitation_steps,
        COALESCE(
            r -> 'aiReport' ->> 'Affected Endpoint',
            r ->> 'host',
            r ->> 'matched-at',
            'N/A'
        ) AS location,
        COALESCE(
            r -> 'aiReport' ->> 'timestamp',
            r ->> 'timestamp',
            s.created_at::text
        ) AS discovered_at,
        r ->> 'template-id' AS nuclei_template_id,
        r -> 'info' -> 'classification' ->> 'cvss-metrics' AS cvss_metrics,
        r -> 'info' -> 'classification' ->> 'cwe-id' AS cwe_id,
        r -> 'aiReport' AS full_ai_report, -- Entire AI-generated report JSON
        r AS full_nuclei_raw              -- Entire original nuclei object
    FROM
        ${schema}.scans s
    CROSS JOIN LATERAL
        jsonb_array_elements(s.nuclei::jsonb) AS n
    CROSS JOIN LATERAL
        jsonb_array_elements(COALESCE(n -> 'reports', n -> 'data')::jsonb) AS r
    WHERE
        s.user_id = $1
        AND s.nuclei IS NOT NULL
        AND jsonb_typeof(s.nuclei::jsonb) = 'array'
        AND jsonb_array_length(s.nuclei::jsonb) > 0
        AND jsonb_typeof(n) = 'object'
        AND (jsonb_typeof(n -> 'reports') = 'array' OR jsonb_typeof(n -> 'data') = 'array')
        AND jsonb_array_length(COALESCE(n -> 'reports', n -> 'data')::jsonb) > 0
        AND (jsonb_typeof(r) = 'object');
`

    logger.info(
      "Executing SQL Query (vulnerabilities/all) for user: ${userId}`:",
      query
    )
    const result = await pool.query(query, [userId])
    logger.info(
      `Successfully fetched ${result.rows.length} vulnerabilities for /vulnerabilities/all for user: ${userId}.`
    )
    res.status(200).json(result.rows)
  } catch (error) {
    logger.error("Error fetching vulnerabilities (full details):", error)
    res.status(500).json({
      error:
        "Failed to fetch vulnerabilities due to a server error. Check server logs for details.",
    })
  }
})

router.get("/vulnerabilities/summary", async (req, res) => {
  try {
    const query = `
        SELECT
            COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'critical') AS critical,
            COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'high') AS high,
            COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'medium') AS medium,
            COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'low') AS low,
            COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'info') AS info,
            COUNT(*) FILTER (
                WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'critical'
                    AND COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'high'
                    AND COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'medium'
                    AND COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'low'
                    AND COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'info'
            ) AS unknown
        FROM
            ${schema}.domains d
        CROSS JOIN LATERAL
            jsonb_array_elements(d.nuclei::jsonb) AS n
        CROSS JOIN LATERAL
            jsonb_array_elements(COALESCE(n -> 'reports', n -> 'data')::jsonb) AS r
        WHERE
            d.nuclei IS NOT NULL
            AND jsonb_typeof(d.nuclei::jsonb) = 'array'
            AND jsonb_array_length(d.nuclei::jsonb) > 0
            AND jsonb_typeof(n) = 'object'
            AND (jsonb_typeof(n -> 'reports') = 'array' OR jsonb_typeof(n -> 'data') = 'array')
            AND jsonb_array_length(COALESCE(n -> 'reports', n -> 'data')::jsonb) > 0
            AND jsonb_typeof(r) = 'object';
    `
    logger.info("Executing SQL Query (vulnerabilities/summary):", query)
    const result = await pool.query(query)
    const summary = result.rows[0]
    const formattedSummary = {
      critical: parseInt(summary.critical || "0"),
      high: parseInt(summary.high || "0"),
      medium: parseInt(summary.medium || "0"),
      low: parseInt(summary.low || "0"),
      info: parseInt(summary.info || "0"),
      unknown: parseInt(summary.unknown || "0"),
    }
    logger.info(
      "Vulnerability Summary data fetched: " + JSON.stringify(formattedSummary)
    )
    res.status(200).json(formattedSummary)
  } catch (error) {
    logger.error("Error fetching vulnerability summary:", error)
    res.status(500).json({
      error: "Failed to fetch vulnerability summary due to a server error.",
    })
  }
})

router.get("/vulnerabilities/recent", async (req, res) => {
  try {
    const query = `
            SELECT
                COALESCE(
                    r -> 'aiReport' ->> 'aiReportId',
                    r ->> 'template-id',
                    gen_random_uuid()::text
                ) AS id,
                COALESCE(
                    r -> 'aiReport' ->> 'Title',
                    r ->> 'title',
                    'Unknown Vulnerability Title'
                ) AS title,
                COALESCE(
                    r -> 'aiReport' ->> 'Severity',
                    r ->> 'severity',
                    'Unknown'
                ) AS severity,
                COALESCE(
                    r -> 'aiReport' ->> 'Affected Endpoint',
                    r ->> 'host',
                    r ->> 'matched-at',
                    'N/A'
                ) AS location,
                COALESCE(
                    r -> 'aiReport' ->> 'timestamp',
                    r ->> 'timestamp',
                    d.datetime::text
                ) AS detected,
                COALESCE(
                    r -> 'aiReport' ->> 'Description',
                    r ->> 'description',
                    'No description available.'
                ) AS description
            FROM
                ${schema}.domains d
            CROSS JOIN LATERAL
                jsonb_array_elements(d.nuclei::jsonb) AS n
            CROSS JOIN LATERAL
                jsonb_array_elements(COALESCE(n -> 'reports', n -> 'data')::jsonb) AS r
            WHERE
                d.nuclei IS NOT NULL
                AND jsonb_typeof(d.nuclei::jsonb) = 'array'
                AND jsonb_array_length(d.nuclei::jsonb) > 0
                AND jsonb_typeof(n) = 'object'
                AND (jsonb_typeof(n -> 'reports') = 'array' OR jsonb_typeof(n -> 'data') = 'array')
                AND jsonb_array_length(COALESCE(n -> 'reports', n -> 'data')::jsonb) > 0
                AND (jsonb_typeof(r) = 'object')
            ORDER BY
                COALESCE(
                    (r -> 'aiReport' ->> 'timestamp')::timestamptz,
                    (r ->> 'timestamp')::timestamptz,
                    d.datetime
                ) DESC,
                COALESCE(r -> 'aiReport' ->> 'Title', r ->> 'title') DESC
            LIMIT 5;
        `
    logger.info("Executing SQL Query (vulnerabilities/recent):", query)
    const result = await pool.query(query)

    const formattedFindings = result.rows.map((row) => ({
      ...row,
      detected: row.detected ? new Date(row.detected).toLocaleString() : "N/A",
    }))

    logger.info(
      `Successfully fetched ${formattedFindings.length} recent vulnerabilities.`
    )
    res.status(200).json(formattedFindings)
  } catch (error) {
    logger.error("Error fetching recent vulnerabilities:", error)
    res.status(500).json({
      error: "Failed to fetch recent vulnerabilities due to a server error.",
    })
  }
})

router.get("/vulnerabilities/trends", async (req, res) => {
  try {
    const query = `
            SELECT
                TO_CHAR(COALESCE(
                    (r -> 'aiReport' ->> 'timestamp')::timestamptz,
                    (r ->> 'timestamp')::timestamptz,
                    d.datetime
                ), 'YYYY-MM') AS month_year,
                TO_CHAR(COALESCE(
                    (r -> 'aiReport' ->> 'timestamp')::timestamptz,
                    (r ->> 'timestamp')::timestamptz,
                    d.datetime
                ), 'Mon') AS month,
                COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'critical') AS critical,
                COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'high') AS high,
                COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'medium') AS medium,
                COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'low') AS low,
                COUNT(*) FILTER (WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') ILIKE 'info') AS info,
                COUNT(*) FILTER (
                    WHERE COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'critical'
                        AND COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'high'
                        AND COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'medium'
                        AND COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'low'
                        AND COALESCE(r -> 'aiReport' ->> 'Severity', r ->> 'severity', 'unknown') NOT ILIKE 'info'
                ) AS unknown
            FROM
                ${schema}.domains d
            CROSS JOIN LATERAL
                jsonb_array_elements(d.nuclei::jsonb) AS n
            CROSS JOIN LATERAL
                jsonb_array_elements(COALESCE(n -> 'reports', n -> 'data')::jsonb) AS r
            WHERE
                d.nuclei IS NOT NULL
                AND jsonb_typeof(d.nuclei::jsonb) = 'array'
                AND jsonb_array_length(d.nuclei::jsonb) > 0
                AND jsonb_typeof(n) = 'object'
                AND (jsonb_typeof(n -> 'reports') = 'array' OR jsonb_typeof(n -> 'data') = 'array')
                AND jsonb_array_length(COALESCE(n -> 'reports', n -> 'data')::jsonb) > 0
                AND (jsonb_typeof(r) = 'object')
                AND (COALESCE(r -> 'aiReport' ->> 'timestamp', r ->> 'timestamp') IS NOT NULL OR d.datetime IS NOT NULL)
            GROUP BY
                month_year, month
            ORDER BY
                month_year ASC;
        `
    logger.info("Executing SQL Query (vulnerabilities/trends):", query)
    const result = await pool.query(query)

    const formattedTrends = result.rows.map((row) => ({
      month: row.month,
      critical: parseInt(row.critical || "0"),
      high: parseInt(row.high || "0"),
      medium: parseInt(row.medium || "0"),
      low: parseInt(row.low || "0"),
      info: parseInt(row.info || "0"),
      unknown: parseInt(row.unknown || "0"),
    }))

    logger.info(
      `Successfully fetched ${formattedTrends.length} vulnerability trends.`
    )
    res.status(200).json(formattedTrends)
  } catch (error) {
    logger.error("Error fetching vulnerability trends:", error)
    res.status(500).json({
      error: "Failed to fetch vulnerability trends due to a server error.",
    })
  }
})

router.get("/scan-status", (req, res) => {
  console.log("inside scan sttaus")
  const { domain } = req.query
  const userId = req.userId
  const state = getScanState(userId, domain)
  if (state) {
    res.json(state)
  } else {
    res.status(404).json({ error: "No scan state found for domain" })
  }
})

router.post("/pause-scan/:domain", handlePauseScan)
router.post("/resume-scan/:domain", handleResumeScan)
router.post("/cancel-scan/:domain", (req, res) => {
  const { domain } = req.params
  const userId = req.userId
  const result = cancelScan(userId, domain)
  if (result) {
    res.json({ message: "Scan cancelled successfully" })
  } else {
    res.status(404).json({ error: "No active scan found" })
  }
})

router.get("/active-scan", activeScan)

router.put("/stop-scan", stopScan)
router.get("/check-domain", checkDomainStatus)

module.exports = router
