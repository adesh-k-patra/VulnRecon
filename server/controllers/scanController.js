const { v4: uuidv4 } = require("uuid")
const path = require("path")
const fs = require("fs")
const http = require("http")
const https = require("https")
const {
  sendStatus,
  runCommand,
  validateDomain,
  parseHttpxOutput,
  stopProcess,
  GLOBAL_TIMEOUT,
  isValidURL,
  chunkArray,
  filterLivePorts,
  runCommandWithTimeout,
} = require("../utils/utils")
const {
  getDomainByName,
  insertNewDomain,
  appendToDomainData,
  updateStatus,
  emptyDomainData,
  updateInitiated,
  updateCompleted,
  updateType,
} = require("../utils/domainService")
const { stderr, stdout, report } = require("process")
const { analyzeVulnerability } = require("./openAiController")
const { logger } = require("../utils/logger")
const { spawn } = require("child_process")
const util = require("util")
const { exec } = require("child_process")
const { error } = require("console")
const {
  getScanState,
  setScanState,
  pauseScan,
  cancelScan,
  SCAN_STATES,
  SCAN_TYPES,
} = require("../utils/scanStateManager")
const pool = require("../config/db")
const {
  updateScanDbStatus,
  completeScan,
  updateScanJsonbData,
  appendToScanData,
  createScan,
} = require("../utils/scanService")
const { subDays, isAfter, isBefore } = require("date-fns")

const execPromise = util.promisify(exec)

const schema = pool.options.schema

function formatDuration(startTime, endTime) {
  const diffMs = endTime.getTime() - startTime.getTime()
  const seconds = Math.floor(diffMs / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const remainingSeconds = seconds % 60
  const remainingMinutes = minutes % 60
  let durationString = ""
  if (hours > 0) durationString += `${hours}h `
  if (minutes > 0) durationString += `${remainingMinutes}m `
  if (remainingSeconds > 0 || (hours === 0 && minutes === 0))
    durationString += `${remainingSeconds}s`
  return durationString.trim() || "0s"
}

function calculateOverallRiskScore(vulnerabilitySummary) {
  const criticalWeight = 10
  const highWeight = 7
  const mediumWeight = 4
  const lowWeight = 1
  const infoWeight = 0

  let score = 0
  score += (vulnerabilitySummary.critical || 0) * criticalWeight
  score += (vulnerabilitySummary.high || 0) * highWeight
  score += (vulnerabilitySummary.medium || 0) * mediumWeight
  score += (vulnerabilitySummary.low || 0) * lowWeight
  score += (vulnerabilitySummary.info || 0) * infoWeight

  return parseFloat(score.toFixed(2))
}

const sseConnections = new Map()

const checkDomainStatus = async (req, res) => {
  let domain = req.query.domain
  if (!domain) return res.status(400).json({ error: "Domain is required" })

  if (domain.startsWith("http://") || domain.startsWith("https://")) {
    return res.json([{ url: domain, alive: true }])
  }

  const checkStatus = (protocol) => {
    return new Promise((resolve) => {
      const request = (protocol === "https" ? https : http).get(
        `${protocol}://${domain}`,
        { method: "HEAD", timeout: 5000 },
        (response) => {
          resolve({
            url: `${protocol}://${domain}`,
            alive: response.statusCode < 400,
          })
        }
      )
      request.on("error", () =>
        resolve({ url: `${protocol}://${domain}`, alive: false })
      )
      request.on("timeout", () => {
        request.destroy()
        resolve({ url: `${protocol}://${domain}`, alive: false })
      })
      request.end()
    })
  }
  const results = await Promise.all(["http", "https"].map(checkStatus))
  return res.json(results)
}

const stopScan = async (req, res) => {
  try {
    let domain = req.query.domain
    const userId = req.userId
    if (!domain) {
      return res.status(400).json({ error: "Missing domain parameter" })
    }
    domain = validateDomain(domain)
    const result = cancelScan(userId, domain)
    if (result) {
      res.json({ message: "Scan cancelled successfully" })
    } else {
      res.status(404).json({ error: "No active scan found" })
    }
  } catch (error) {
    logger.error("Error in stopScan:", error)
    res.status(500).json({ error: "Internal server error" })
  }
}

const activeScan = async (req, res) => {
  const userId = req.userId
  const isResume = req.query.resume === "true"
  logger.info("activeScan: Function entered.", {
    meta: { isResume, queryDomain: req.query.domain },
  })

  const domainQueryParam = req.query.domain
  const selectedScanType = req.query.scanType || SCAN_TYPES.STANDARD

  logger.info(
    `Active Scan for Domain: ${domainQueryParam}, Type: ${selectedScanType}`,
    { meta: { isResume } }
  )

  let domain = validateDomain(domainQueryParam)

  if (!domain) {
    return res.status(400).send("Invalid domain format. Use 'example.com'.")
  }

  logger.info(`Domain validated: ${domainQueryParam}`)

  const currentState = getScanState(userId, domain)
  if (
    currentState &&
    currentState.status !== SCAN_STATES.PAUSED.toLowerCase() &&
    currentState.status !== SCAN_STATES.COMPLETED.toLowerCase() &&
    !isResume
  ) {
    return res
      .status(400)
      .json({ error: "Scan already in progress for this domain." })
  }

  res.status(202).json({
    message: "Scan initiation accepted. Check /scan-status for updates.",
  })

  const scanStartTime = new Date()

  const currentScanData = {
    scanId: null,
    domainId: null,
    domainName: domain,
    startTime: scanStartTime.toISOString(),
    endTime: "",
    duration: "",
    status: "pending",
    scanType: selectedScanType,
    overallRiskScore: 0,
    vulnerabilitySummary: { critical: 0, high: 0, medium: 0, low: 0, info: 0 },
    subdomainCount: 0,
    detailedSubdomains: [],
    detailedVulnerabilities: [],
    rawFindomain: [],
    rawSubfinder: [],
    rawHttpx: [],
    rawNuclei: [],
    rawWaybackurls: [],
  }

  const updateScanStatus = (status, message, progress, data = {}) => {
    setScanState(
      userId,
      domain,
      status,
      { ...data, currentScanData: currentScanData },
      progress,
      message
    )
  }

  let rowId = null
  let domainUuid = null
  let scanRecord = null

  try {
    //Ensuring domain exists
    let domainData = await getDomainByName(domain, userId)
    console.log("Domain data : ", domainData)
    if (domainData.length > 0) {
      rowId = domainData[0].id
      domainUuid = domainData[0].domainid

      logger.info(
        `activeScan: Existing domain ${domain} found for user ${userId}. SERIAL ID: ${rowId}, UUID: ${domainUuid}`
      )
    } else {
      domainUuid = uuidv4()
      const insertResult = await insertNewDomain(
        domain,
        domainUuid,
        selectedScanType,
        userId
      )
      rowId = insertResult.id
      domainUuid = insertResult.domainid

      logger.info(
        `activeScan: New domain ${domain} inserted for user ${userId}. DB SERIAL ID: ${rowId}, UUID: ${domainUuid}`
      )
    }

    if (isResume) {
      const resumePoint = getScanState(userId, domain)
      if (resumePoint && resumePoint.results && resumePoint.currentScanData) {
        Object.assign(currentScanData, resumePoint.currentScanData)
        if (resumePoint.currentScanData.startTime) {
          currentScanData.startTime = resumePoint.currentScanData.startTime
        }
        updateScanStatus(
          resumePoint.status,
          `Resuming scan from ${resumePoint.status}...`,
          resumePoint.progress
        )
      } else {
        logger.warn(
          `Resume requested for ${domain} but no previous scan state found. Starting new scan.`
        )
        // Create a new scan record for this scan
        scanRecord = await createScan(rowId, domain, userId, selectedScanType)
        currentScanData.scanId = scanRecord.scan_id
        currentScanData.domainId = domainUuid
        logger.info(
          `activeScan: New scan created with scan_id: ${scanRecord.scan_id} for domain ${domain}`
        )
        await updateScanDbStatus(scanRecord.scan_id, "EASM SCAN", 1)

        updateScanStatus(
          SCAN_STATES.FINDOMAIN,
          `Starting new ${selectedScanType} scan...`,
          0
        )
      }
    } else {
      // Create a new scan record for this scan
      scanRecord = await createScan(rowId, domain, userId, selectedScanType)
      currentScanData.scanId = scanRecord.scan_id
      currentScanData.domainId = domainUuid
      logger.info(
        `activeScan: New scan created with scan_id: ${scanRecord.scan_id} for domain ${domain}`
      )
      await updateScanDbStatus(scanRecord.scan_id, "EASM SCAN", 1)
      updateScanStatus(
        SCAN_STATES.FINDOMAIN,
        `Starting new ${selectedScanType} scan...`,
        0
      )
    }
    await startRecon(
      userId,
      scanRecord.scan_id,
      domain,
      updateScanStatus,
      currentScanData
    )
  } catch (err) {
    logger.error("Error during active scan top-level catch block:", err)
    currentScanData.endTime = new Date().toISOString()
    currentScanData.status = SCAN_STATES.ERROR
    currentScanData.message = `Scan failed: ${err.message || "Unknown error"}`
    currentScanData.duration = formatDuration(
      new Date(currentScanData.startTime),
      new Date(currentScanData.endTime)
    )
    setScanState(
      userId,
      domain,
      SCAN_STATES.ERROR,
      { results: currentScanData, currentScanData: currentScanData },
      100,
      currentScanData.message
    )
    if (scanRecord && scanRecord.scan_id) {
      await updateScanDbStatus(scanRecord.scan_id, "Failed", 100)
      await completeScan(scanRecord.scan_id, "Failed")
    } else {
      logger.warn(
        `Scan failed for domain ${domain}, but scanId was not available to update database status. Error: ${err.message}`
      )
    }
  }
}

const startRecon = async (
  userId,
  scanId,
  domain,
  updateScanStatus,
  currentScanData
) => {
  try {
    await runFindomain(
      userId,
      scanId,
      domain,
      updateScanStatus,
      currentScanData
    )
  } catch (err) {
    updateScanStatus(
      SCAN_STATES.ERROR,
      "Error running reconnaissance tools.",
      0
    )
    throw err
  }
}

const runFindomain = async (
  userId,
  scanId,
  domain,
  updateScanStatus,
  currentScanData
) => {
  console.log("findomain --- 1")
  try {
    await execPromise("findomain -h")
  } catch (err) {
    updateScanStatus(
      SCAN_STATES.ERROR,
      "Findomain is not installed on this system. Please install it first.",
      10
    )
    return
  }
  updateScanStatus(
    SCAN_STATES.FINDOMAIN,
    "Running Findomain for subdomains...",
    10
  )
  await updateScanDbStatus(scanId, "EASM SCAN- FD", 2)

  const state = getScanState(userId, domain)
  if (
    state &&
    (state.status === SCAN_STATES.CANCELLED.toLowerCase() ||
      state.status === SCAN_STATES.PAUSED.toLowerCase())
  ) {
    logger.info(`Findomain for ${domain} was ${state.status}. Aborting.`)
    return
  }

  try {
    const command = `findomain -t ${domain} -q`
    const execResult = await util
      .promisify(exec)(command, { timeout: GLOBAL_TIMEOUT })
      .catch((err) => {
        logger.error(
          `Error executing findomain command for ${domain}: ${err.message}`,
          { command, stderr: err.stderr, stdout: err.stdout }
        )
        throw new Error(
          `Findomain command failed: ${err.stderr || err.message}`
        )
      })

    logger.debug(`Raw Findomain stdout for ${domain}:\n${execResult.stdout}`)
    logger.debug(`Findomain stdout type: ${typeof execResult.stdout}`)
    logger.debug(`Raw Findomain stderr for ${domain}:\n${execResult.stderr}`)
    logger.debug(`Findomain stderr type: ${typeof execResult.stderr}`)

    let findomainResults = []
    if (
      typeof execResult.stdout === "string" &&
      execResult.stdout.trim().length > 0
    ) {
      findomainResults = execResult.stdout.split("\n").filter(Boolean)
    } else {
      logger.warn(
        `Findomain returned no useful string output for ${domain}. It might be empty or not a string.`
      )
    }
    currentScanData.rawFindomain = findomainResults

    await updateScanJsonbData(
      scanId,
      { timestamp: new Date().toISOString(), data: findomainResults },
      "findomain"
    )

    updateScanStatus(SCAN_STATES.FINDOMAIN, "Findomain completed.", 20)
    await proceedWithSubfinder(
      userId,
      domain,
      findomainResults,
      scanId,
      updateScanStatus,
      currentScanData
    )
  } catch (err) {
    logger.error("Error in runFindomain:", err)
    updateScanStatus(
      SCAN_STATES.ERROR,
      `Findomain Failed: ${err.message}`,
      10,
      { results: currentScanData, currentScanData: currentScanData }
    )
    throw err
  }
}

const proceedWithSubfinder = async (
  userId,
  domain,
  findomainResults,
  scanId,
  updateScanStatus,
  currentScanData
) => {
  console.log("subfinder --- 2")
  try {
    await execPromise("subfinder -h")
  } catch (err) {
    updateScanStatus(
      SCAN_STATES.ERROR,
      "Subfinder is not installed on this system. Please install it first.",
      30
    )
    return
  }
  updateScanStatus(
    SCAN_STATES.SUBFINDER,
    "Running Subfinder for subdomains...",
    30
  )
  await updateScanDbStatus(scanId, "EASM SCAN- SF", 3)

  const state = getScanState(userId, domain)
  if (
    state &&
    (state.status === SCAN_STATES.CANCELLED.toLowerCase() ||
      state.status === SCAN_STATES.PAUSED.toLowerCase())
  ) {
    logger.info(`Subfinder for ${domain} was ${state.status}. Aborting.`)
    return
  }

  try {
    let subfinderResults = []
    const command = `subfinder -d ${domain} -silent`

    const execResult = await util
      .promisify(exec)(command, { timeout: GLOBAL_TIMEOUT })
      .catch((err) => {
        logger.error(
          `Error executing subfinder command for ${domain}: ${err.message}`,
          { command, stderr: err.stderr, stdout: err.stdout }
        )
        throw new Error(
          `Subfinder command failed: ${err.stderr || err.message}`
        )
      })

    logger.debug(`Raw Subfinder stdout for ${domain}:\n${execResult.stdout}`)
    logger.debug(`Subfinder stdout type: ${typeof execResult.stdout}`)
    logger.debug(`Raw Subfinder stderr for ${domain}:\n${execResult.stderr}`)
    logger.debug(`Subfinder stderr type: ${typeof execResult.stderr}`)

    if (
      typeof execResult.stdout === "string" &&
      execResult.stdout.trim().length > 0
    ) {
      subfinderResults = execResult.stdout.split("\n").filter(Boolean)
    } else {
      logger.warn(
        `Subfinder returned no useful string output for ${domain}. It might be empty or not a string.`
      )
    }

    const combinedResults = [
      ...new Set([...findomainResults, ...subfinderResults]),
    ]
    currentScanData.rawSubfinder = subfinderResults
    currentScanData.detailedSubdomains = combinedResults

    await updateScanJsonbData(
      scanId,
      { timestamp: new Date().toISOString(), data: subfinderResults },
      "subfinder"
    )

    updateScanStatus(SCAN_STATES.SUBFINDER, "Subfinder completed.", 40)
    await runHttpx(
      userId,
      combinedResults,
      scanId,
      updateScanStatus,
      currentScanData
    )
  } catch (err) {
    logger.error("Error in proceedWithSubfinder:", err)
    updateScanStatus(
      SCAN_STATES.ERROR,
      `Subfinder Failed: ${err.message}`,
      30,
      { results: currentScanData, currentScanData: currentScanData }
    )
    throw err
  }
}

const runHttpx = async (
  userId,
  subdomains,
  scanId,
  updateScanStatus,
  currentScanData
) => {
  console.log("httpx --- 3")
  try {
    await execPromise("httpx -h")
  } catch (err) {
    updateScanStatus(
      SCAN_STATES.ERROR,
      "Httpx is not installed on this system. Please install it first.",
      50
    )
    return
  }
  logger.info(`Running Httpx for ${subdomains.length} subdomains`)
  if (!Array.isArray(subdomains) || subdomains.length === 0) {
    logger.warn(
      `runHttpx: No valid subdomains found for ${currentScanData.domainName}. Skipping to Nuclei.`
    )
    updateScanStatus(
      SCAN_STATES.HTTPX,
      "No subdomains for HTTPX. Skipping.",
      50
    )
    currentScanData.detailedSubdomains = []
    currentScanData.rawHttpx = []
    await runNuclei(
      userId,
      currentScanData.domainName,
      [],
      scanId,
      updateScanStatus,
      currentScanData
    )
    return
  }

  const state = getScanState(userId, currentScanData.domainName)
  if (
    state &&
    (state.status === SCAN_STATES.CANCELLED.toLowerCase() ||
      state.status === SCAN_STATES.PAUSED.toLowerCase())
  ) {
    logger.info(
      `Httpx for ${currentScanData.domainName} was ${state.status}. Aborting.`
    )
    if (state.status === SCAN_STATES.PAUSED.toLowerCase()) {
      setScanState(
        userId,
        currentScanData.domainName,
        SCAN_STATES.PAUSED,
        { results: currentScanData, currentScanData: currentScanData },
        state.progress,
        state.message,
        undefined,
        undefined
      )
    }
    return
  }

  updateScanStatus(SCAN_STATES.HTTPX, "Running HTTPX for live hosts...", 50)
  try {
    await updateScanDbStatus(scanId, "EASM SCAN-HX", 5)
  } catch (dbError) {
    const errorMessage =
      dbError instanceof Error ? dbError.message : String(dbError)
    logger.error(
      `runHttpx: Database error updating status to 'EASM SCAN-HX' for ${currentScanData.domainName}: ${errorMessage}`,
      { meta: dbError }
    )
    updateScanStatus(
      SCAN_STATES.ERROR,
      `HTTPX failed (DB status update): ${errorMessage}`,
      50,
      { results: currentScanData, currentScanData: currentScanData }
    )
    throw new Error(
      `HTTPX process failed (DB status update) for ${currentScanData.domainName}: ${errorMessage}`
    )
  }

  let filteredSubdomains = []
  try {
    filteredSubdomains = await filterLivePorts(subdomains)
  } catch (filterError) {
    const errorMessage =
      filterError instanceof Error ? filterError.message : String(filterError)
    logger.error(
      `runHttpx: Error filtering live ports for ${currentScanData.domainName}: ${errorMessage}`,
      { meta: filterError }
    )
    updateScanStatus(
      SCAN_STATES.ERROR,
      `HTTPX failed (port filtering): ${errorMessage}`,
      50,
      { results: currentScanData, currentScanData: currentScanData }
    )
    throw new Error(
      `HTTPX process failed (port filtering) for ${currentScanData.domainName}: ${errorMessage}`
    )
  }

  if (filteredSubdomains.length === 0) {
    logger.warn(
      `runHttpx: No live ports detected by HTTPX for ${currentScanData.domainName}. Skipping to Nuclei.`
    )
    updateScanStatus(
      SCAN_STATES.HTTPX,
      "No live hosts found by HTTPX. Skipping.",
      60
    )
    currentScanData.detailedSubdomains = []
    currentScanData.rawHttpx = []
    await runNuclei(
      userId,
      currentScanData.domainName,
      [],
      scanId,
      updateScanStatus,
      currentScanData
    )
    return
  }
  try {
    await processHttpxBatch(
      userId,
      filteredSubdomains,
      scanId,
      updateScanStatus,
      currentScanData
    )
  } catch (httpxBatchError) {
    const errorMessage =
      httpxBatchError instanceof Error
        ? httpxBatchError.message
        : String(httpxBatchError)
    logger.error(
      `runHttpx: Error from processHttpxBatch for ${currentScanData.domainName}: ${errorMessage}`,
      { meta: httpxBatchError }
    )
    updateScanStatus(
      SCAN_STATES.ERROR,
      `HTTPX processing failed: ${errorMessage}`,
      60,
      { results: currentScanData, currentScanData: currentScanData }
    )
    throw new Error(
      `HTTPX processing failed for ${currentScanData.domainName}: ${errorMessage}`
    )
  }
}

const processHttpxBatch = async (
  userId,
  subdomains,
  scanId,
  updateScanStatus,
  currentScanData
) => {
  logger.info(`Processing HTTPX for ${subdomains.length} subdomains`)

  const inputData = subdomains.join("\n")
  const command = `httpx -status-code -title -cl -tech-detect -silent -json -ports 80,443,8080,8081`

  return new Promise((resolve, reject) => {
    const isWindows = process.platform === "win32"
    const shellCmd = isWindows ? "cmd.exe" : "sh"
    const shellArgs = isWindows ? ["/c", command] : ["-c", command]

    const httpxProcess = spawn(shellCmd, shellArgs)

    httpxProcess.stdin.write(inputData + "\n")
    httpxProcess.stdin.end()

    let httpxData = ""
    let errorData = ""

    httpxProcess.stdout.on("data", (data) => {
      httpxData += data.toString()
    })

    httpxProcess.stderr.on("data", (data) => {
      const stderrString = data.toString()
      errorData += stderrString
      logger.error(`processHttpxBatch: HTTPX stderr: ${stderrString.trim()}`, {
        meta: { domain: currentScanData.domainName, stderr: stderrString },
      })
    })

    httpxProcess.on("error", (err) => {
      const errorMessage = err instanceof Error ? err.message : String(err)
      logger.error(
        `processHttpxBatch: Failed to start HTTPX process: ${errorMessage}`,
        {
          meta: {
            originalError: err,
            domain: currentScanData.domainName,
            command,
            shellCmd,
            shellArgs,
          },
        }
      )
      updateScanStatus(
        SCAN_STATES.ERROR,
        `HTTPX process failed to start: ${errorMessage}`,
        60,
        { results: currentScanData, currentScanData: currentScanData }
      )
      return reject(
        new Error(
          `Failed to start HTTPX process for ${currentScanData.domainName}: ${errorMessage}`
        )
      )
    })

    httpxProcess.on("exit", async (code, signal) => {
      const state = getScanState(userId, currentScanData.domainName)
      if (
        state &&
        (state.status === SCAN_STATES.CANCELLED.toLowerCase() ||
          state.status === SCAN_STATES.PAUSED.toLowerCase())
      ) {
        logger.info(
          `Httpx for ${currentScanData.domainName} was ${state.status}. Aborting.`
        )
        if (state.status === SCAN_STATES.PAUSED.toLowerCase()) {
          setScanState(
            userId,
            currentScanData.domainName,
            SCAN_STATES.PAUSED,
            { results: currentScanData, currentScanData: currentScanData },
            state.progress,
            state.message,
            undefined,
            undefined
          )
        }
        return resolve()
      }

      logger.debug(
        `processHttpxBatch: Raw HTTPX stdout for ${
          currentScanData.domainName
        }:\n${httpxData.trim()}`
      )
      if (errorData.trim()) {
        logger.error(
          `processHttpxBatch: Raw HTTPX stderr for ${
            currentScanData.domainName
          }:\n${errorData.trim()}`
        )
      }

      if (signal === "SIGTERM" && code === null) {
        logger.warn(
          `processHttpxBatch: HTTPX process for ${currentScanData.domainName} was terminated by timeout or signal.`
        )
        updateScanStatus(
          SCAN_STATES.ERROR,
          `HTTPX timed out or was terminated.`,
          60,
          { results: currentScanData, currentScanData: currentScanData }
        )
        return reject(
          new Error(
            `HTTPX process for ${currentScanData.domainName} timed out or was terminated.`
          )
        )
      }

      if (code !== 0) {
        const exitMessage = `HTTPX failed with exit code ${code}. Stderr: ${
          errorData.trim() || "No stderr output."
        }`
        logger.error(exitMessage, {
          meta: {
            domain: currentScanData.domainName,
            exitCode: code,
            stderr: errorData,
          },
        })
        updateScanStatus(
          SCAN_STATES.ERROR,
          `HTTPX failed: ${exitMessage}`,
          60,
          { results: currentScanData, currentScanData: currentScanData }
        )
        return reject(
          new Error(
            `HTTPX failed for ${currentScanData.domainName} with code ${code}`
          )
        )
      }

      if (!httpxData.trim()) {
        logger.warn(
          `processHttpxBatch: No data from HTTPX stdout for ${currentScanData.domainName}. Skipping to Nuclei.`
        )
        updateScanStatus(SCAN_STATES.HTTPX, "HTTPX found no live data.", 60)
        currentScanData.detailedSubdomains = []
        currentScanData.rawHttpx = []
        await runNuclei(
          userId,
          currentScanData.domainName,
          [],
          scanId,
          updateScanStatus,
          currentScanData
        )
        return resolve()
      }

      try {
        const parsedResults = parseHttpxOutput(httpxData)
        currentScanData.rawHttpx = parsedResults

        if (parsedResults.length === 0) {
          logger.warn(
            `processHttpxBatch: No valid HTTPX results after parsing for ${currentScanData.domainName}. Skipping to Nuclei.`
          )
          updateScanStatus(
            SCAN_STATES.HTTPX,
            "No valid HTTPX results after parsing.",
            60
          )
          currentScanData.detailedSubdomains = []
          await runNuclei(
            userId,
            currentScanData.domainName,
            [],
            scanId,
            updateScanStatus,
            currentScanData
          )
          return resolve()
        }

        logger.info(
          `processHttpxBatch: Successfully processed ${parsedResults.length} valid HTTPX results for ${currentScanData.domainName}.`,
          {
            meta: {
              parsedResultsCount: parsedResults.length,
              sampleResult: parsedResults[0],
            },
          }
        )
        logger.debug("Parsed HTTPX Results for current batch:", {
          meta: JSON.stringify(parsedResults, null, 2),
        })

        try {
          await updateScanJsonbData(
            scanId,
            {
              timestamp: new Date().toISOString(),
              data: parsedResults,
            },
            "httpx"
          )
        } catch (dbError) {
          const dbErrorMessage =
            dbError instanceof Error ? dbError.message : String(dbError)
          logger.error(
            `processHttpxBatch: Database error appending HTTPX data for ${currentScanData.domainName}: ${dbErrorMessage}`,
            { meta: dbError, scanId: scanId }
          )
          return reject(
            new Error(
              `Database error appending HTTPX data for ${currentScanData.domainName}: ${dbErrorMessage}`
            )
          )
        }

        currentScanData.detailedSubdomains = parsedResults.map(
          (result, index) => ({
            id: index + 1,
            name: result.url,
            status: result.statusCode
              ? result.statusCode >= 200 && result.statusCode < 400
                ? "Active"
                : "Inactive"
              : "Unknown",
            reachable: result.alive,
            ipAddress: result.ip || "",
            ports: result.port ? [result.port] : [],
            technologies:
              result.technologies && typeof result.technologies === "string"
                ? result.technologies
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean)
                : [],
            vulnerabilities: 0,
            riskScore: 0,
          })
        )

        const liveDomains = parsedResults
          .filter((result) => result.alive)
          .map((data) => data.url)
          .filter(isValidURL)

        logger.debug(
          `processHttpxBatch: liveDomains array prepared for Nuclei: ${JSON.stringify(
            liveDomains
          )}`
        )

        updateScanStatus(
          SCAN_STATES.HTTPX,
          "HTTPX completed. Proceeding to Nuclei.",
          60
        )
        await runNuclei(
          userId,
          currentScanData.domainName,
          liveDomains,
          scanId,
          updateScanStatus,
          currentScanData
        )
        resolve()
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error)
        logger.error(
          `processHttpxBatch: Error parsing HTTPX output or processing data for ${currentScanData.domainName}: ${errorMessage}`,
          {
            meta: {
              originalError: error,
              httpxDataSample: httpxData.substring(
                0,
                Math.min(httpxData.length, 500)
              ),
            },
          }
        )
        updateScanStatus(
          SCAN_STATES.ERROR,
          `Error processing HTTPX data: ${errorMessage}`,
          60,
          { results: currentScanData, currentScanData: currentScanData }
        )
        reject(
          new Error(
            `Error processing HTTPX output for ${currentScanData.domainName}: ${errorMessage}`
          )
        )
      }
    })
  })
}

const runNuclei = async (
  userId,
  domain,
  liveDomains,
  scanId,
  updateScanStatus,
  currentScanData
) => {
  console.log("nuclei --- 6")

  try {
    await execPromise("subfinder -h")
    await execPromise("nuclei -update-templates")
  } catch (err) {
    updateScanStatus(
      SCAN_STATES.ERROR,
      "Subfinder is not installed on this system. Please install it first.",
      70
    )
    return
  }

  if (!liveDomains || liveDomains.length === 0) {
    logger.warn(
      `No live domains available for Nuclei scan for ${domain}. Skipping to Waybackurls.`
    )
    updateScanStatus(
      SCAN_STATES.NUCLEI,
      "No live domains for Nuclei. Skipping.",
      80
    )
    currentScanData.rawNuclei = currentScanData.rawNuclei || []
    currentScanData.vulnerabilitySummary =
      currentScanData.vulnerabilitySummary || {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        info: 0,
      }
    await runWaybackurls(
      userId,
      domain,
      [],
      scanId,
      updateScanStatus,
      currentScanData
    )
    return // Exit function early
  }

  const uniqueDomains = [...new Set(liveDomains)]
  logger.info(
    `Nuclei scan for ${domain} - Live Domains: ${uniqueDomains.length}`,
    { meta: { liveDomains: uniqueDomains } }
  )

  updateScanStatus(SCAN_STATES.NUCLEI, "Running Nuclei scans...", 70)
  try {
    await updateScanDbStatus(scanId, "EASM SCAN-N", 7)
  } catch (dbError) {
    const errorMessage =
      dbError instanceof Error ? dbError.message : String(dbError)
    logger.error(
      `runNuclei: Database error updating status to 'EASM SCAN-N' for ${domain}: ${errorMessage}`,
      { meta: dbError }
    )
    updateScanStatus(
      SCAN_STATES.ERROR,
      `Nuclei failed (DB status update): ${errorMessage}`,
      70,
      { results: currentScanData, currentScanData: currentScanData }
    )
    throw new Error(
      `Nuclei process failed (DB status update) for ${domain}: ${errorMessage}`
    )
  }

  const BATCH_SIZE = 2
  const BATCH_DELAY = 3000
  const AI_TIMEOUT = 30000
  const NUCLEI_TIMEOUT = 60000 // 60s per target

  // Split domains into batches
  const batches = []
  for (let i = 0; i < uniqueDomains.length; i += BATCH_SIZE) {
    batches.push(uniqueDomains.slice(i, i + BATCH_SIZE))
  }

  for (const [batchIndex, batch] of batches.entries()) {
    const batchStartProgress =
      70 + Math.floor((batchIndex / batches.length) * 20)
    updateScanStatus(
      SCAN_STATES.NUCLEI,
      `Processing batch ${batchIndex + 1}/${batches.length}...`,
      batchStartProgress
    )

    for (const target of batch) {
      try {
        const command = `echo "${target}" | nuclei -tags exposures,misconfig,files -silent`
        const { err, stdout } = await runCommandWithTimeout(
          command,
          domain,
          NUCLEI_TIMEOUT
        )

        if (err) {
          logger.error(`Error running nuclei for ${target}: ${err.message}`)
          continue
        }

        const nucleiResults = stdout
          .split("\n")
          .filter(Boolean)
          .map((line) => line.replace(/\u001b\[[0-9;]*m/g, ""))
        const uniqueResults = [...new Set(nucleiResults)]

        if (uniqueResults.length === 0) {
          logger.info(`No results for ${target}`)
          continue
        }

        const timestamp = new Date().toISOString()

        const formatted = uniqueResults.map((result) => {
          const cleaned = result.replace(/\u001b\[[0-9;]*m/g, "")
          const match = cleaned.match(/\[([^\]]+)\].*?(https?:\/\/[^\s]+)/)
          return {
            title: match?.[1] || "Unknown Vulnerability",
            endpoint: match?.[2] || "Unknown Endpoint",
          }
        })

        const detailedReports = []
        for (const vuln of formatted) {
          try {
            const aiReport = await Promise.race([
              analyzeVulnerability(vuln.title, vuln.endpoint),
              new Promise((_, reject) =>
                setTimeout(
                  () => reject(new Error("AI Analysis timeout")),
                  AI_TIMEOUT
                )
              ),
            ])
            detailedReports.push({ ...vuln, aiReport })
          } catch (error) {
            logger.error(`AI Analysis failed for ${vuln.title}`, { error })
            detailedReports.push({
              ...vuln,
              aiReport: "AI Analysis timed out or failed",
            })
          }
        }

        const combinedNucleiReport = {
          timestamp,
          target,
          raw: uniqueResults,
          reports: detailedReports,
        }

        try {
          await appendToScanData(scanId, combinedNucleiReport, "nuclei")
          logger.info(`Scan completed for ${target}`)
        } catch (dbError) {
          logger.error("Error storing nuclei results", {
            meta: dbError.message,
          })
        }
      } catch (error) {
        logger.error(`Unexpected error processing ${target}`, { error })
      }
    }

    // Wait between batches
    if (batchIndex < batches.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, BATCH_DELAY))
    }
  }

  updateScanStatus(SCAN_STATES.NUCLEI, "Nuclei scans completed.", 90)
  await runWaybackurls(
    userId,
    domain,
    uniqueDomains,
    scanId,
    updateScanStatus,
    currentScanData
  )
}

const runWaybackurls = async (
  userId,
  domain,
  domains,
  scanId,
  updateScanStatus,
  currentScanData
) => {
  console.log("waybackurls --- 7")
  try {
    await execPromise("waybackurls -h")
  } catch (err) {
    updateScanStatus(
      SCAN_STATES.ERROR,
      "Waybackurls is not installed on this system. Please install it first.",
      90
    )
    return
  }
  updateScanStatus(SCAN_STATES.WAYBACKURLS, "Running Waybackurls...", 95)
  await updateScanDbStatus(scanId, "EASM SCAN-WU", 8)

  const state = getScanState(userId, currentScanData.domainName)
  if (
    state &&
    (state.status === SCAN_STATES.CANCELLED.toLowerCase() ||
      state.status === SCAN_STATES.PAUSED.toLowerCase())
  ) {
    logger.info(
      `Waybackurls for ${currentScanData.domainName} was ${state.status}. Aborting.`
    )
    if (state.status === SCAN_STATES.PAUSED.toLowerCase()) {
      setScanState(
        userId,
        currentScanData.domainName,
        SCAN_STATES.PAUSED,
        { results: currentScanData, currentScanData: currentScanData },
        state.progress,
        state.message
      )
    }
    return
  }

  const CHUNK_SIZE = 3
  const domainChunks = chunkArray(domains, CHUNK_SIZE)
  let allWaybackResults = []

  for (const chunk of domainChunks) {
    try {
      const execOptions = {
        maxBuffer: 1024 * 1024 * 10,
        timeout: GLOBAL_TIMEOUT,
      }

      const execResult = await util
        .promisify(exec)(
          `echo "${chunk.join("\n")}" | waybackurls`,
          execOptions
        )
        .catch((err) => {
          logger.error(
            "runWaybackurls: Waybackurls chunk processing failed:",
            err.message
          )
          return { stdout: "", stderr: err.message }
        })

      const stdoutString =
        execResult && typeof execResult.stdout === "string"
          ? execResult.stdout
          : ""

      const results = stdoutString.split("\n").filter(Boolean)
      allWaybackResults = [...allWaybackResults, ...results]
    } catch (error) {
      logger.error("runWaybackurls: Error processing waybackurls chunk:", error)
      updateScanStatus(
        SCAN_STATES.ERROR,
        `Waybackurls failed: ${error.message}`,
        95,
        { results: currentScanData, currentScanData: currentScanData }
      )
    }
  }

  currentScanData.rawWaybackurls = allWaybackResults

  const waybackData = {
    timestamp: new Date().toISOString(),
    data: allWaybackResults,
  }

  try {
    currentScanData.endTime = new Date().toISOString()
    currentScanData.duration = formatDuration(
      new Date(currentScanData.startTime),
      new Date(currentScanData.endTime)
    )
    currentScanData.overallRiskScore = calculateOverallRiskScore(
      currentScanData.vulnerabilitySummary
    )
    currentScanData.status = "completed"
    currentScanData.subdomainCount = currentScanData.detailedSubdomains.length

    await updateScanJsonbData(scanId, waybackData, "waybackurls")
    await updateScanDbStatus(scanId, "Completed", 8)
    await completeScan(scanId, "Completed")

    setScanState(
      userId,
      domain,
      SCAN_STATES.COMPLETED,
      {
        results: {
          domain: currentScanData.domainName,
          scanType: currentScanData.scanType,
          subdomains: currentScanData.detailedSubdomains,
          vulnerabilities: currentScanData.detailedVulnerabilities,
          scanTime: currentScanData.duration,
          vulnerabilitySummary: currentScanData.vulnerabilitySummary,
          overallRiskScore: currentScanData.overallRiskScore,
        },
        currentScanData: currentScanData,
      },
      100,
      "Scan completed successfully."
    )

    logger.info(`Scan for ${domain} completed and results finalized.`)
  } catch (dbError) {
    logger.error("Database error during scan finalization:", dbError)
    currentScanData.endTime = new Date().toISOString()
    currentScanData.status = SCAN_STATES.ERROR
    currentScanData.message = `Scan completed with DB error: ${dbError.message}`
    currentScanData.duration = formatDuration(
      new Date(currentScanData.startTime),
      new Date(currentScanData.endTime)
    )
    setScanState(
      userId,
      domain,
      SCAN_STATES.ERROR,
      { currentScanData: currentScanData },
      100,
      currentScanData.message
    )
    await updateScanDbStatus(scanId, "Failed", 8)
    await completeScan(scanId, "Failed")
  }
}

const handlePauseScan = async (req, res) => {
  try {
    const { domain } = req.params
    const userId = req.userId
    if (!domain) {
      return res.status(400).json({ error: "Domain is required" })
    }

    const validDomain = validateDomain(domain)
    if (!validDomain) {
      return res.status(400).json({ error: "Invalid domain format" })
    }

    const currentState = getScanState(userId, validDomain)

    if (currentState) {
      const result = pauseScan(userId, validDomain, {
        results: currentState.results,
        currentScanData: currentState.currentScanData,
      })
      if (result) {
        const domainData = await getDomainByName(validDomain, userId)
        if (domainData.length > 0) {
          await updateStatus(domainData[0].id, "PAUSED", domainData[0].step)
        }
        res.json({ message: "Scan paused successfully" })
      } else {
        res.status(404).json({
          error:
            "No active scan found to pause or scan is already paused/completed.",
        })
      }
    } else {
      res.status(404).json({ error: "No active scan found for this domain." })
    }
  } catch (error) {
    logger.error("Error pausing scan:", error)
    res.status(500).json({ error: "Internal server error" })
  }
}

const handleResumeScan = async (req, res) => {
  try {
    const { domain } = req.params
    const userId = req.userId
    if (!domain) {
      return res.status(400).json({ error: "Domain is required" })
    }

    const validDomain = validateDomain(domain)
    if (!validDomain) {
      return res.status(400).json({ error: "Invalid domain format" })
    }

    const currentState = getScanState(userId, validDomain)

    if (
      currentState &&
      currentState.status === SCAN_STATES.PAUSED.toLowerCase()
    ) {
      req.query.resume = "true"
      await activeScan(req, res)
    } else if (
      currentState &&
      currentState.status === SCAN_STATES.COMPLETED.toLowerCase()
    ) {
      return res.status(400).json({ error: "Scan is already completed." })
    } else if (currentState) {
      return res.status(400).json({
        error: `Scan is currently ${currentState.status}. Cannot resume.`,
      })
    } else {
      return res
        .status(404)
        .json({ error: "No paused scan found for this domain." })
    }
  } catch (error) {
    logger.error("Error resuming scan:", error)
    if (!res.headersSent) {
      res
        .status(500)
        .json({ error: "Internal server error during resume process." })
    }
  }
}

const getScanHistory = async (req, res) => {
  try {
    const userId = req.userId
    const query = `
            SELECT
                id,          -- Get the SERIAL PK
                domainid AS id_from_db_alias, -- This is the VARCHAR 'domainid' column aliased to 'id' for the frontend
                domain AS domainName,
                datetime AS initiatedAt,
                status,
                type AS scanType,
                httpx,
                subfinder,
                nuclei  
            FROM
                ${schema}.domains
            WHERE
                user_id = $1
            ORDER BY
                datetime DESC;
        `

    logger.info("Fetching scan history from database for user: ${userId}`")
    const result = await pool.query(query, [userId])

    if (result.rows.length > 0) {
      logger.info(`ScanHistory: Raw query result rows (first entry details):`)
      logger.info(
        `  id (SERIAL PK): ${result.rows[0].id}, Type: ${typeof result.rows[0]
          .id}`
      )
      logger.info(
        `  id_from_db_alias (VARCHAR domainid): ${
          result.rows[0].id_from_db_alias
        }, Type: ${typeof result.rows[0].id_from_db_alias}`
      )
      logger.info(`  domainName: ${result.rows[0].domainName}`)
    } else {
      logger.info("ScanHistory: No rows returned from database query.")
    }

    const formattedHistory = result.rows.map((row) => {
      const formattedHttpx =
        row.httpx && Array.isArray(row.httpx)
          ? row.httpx.flatMap((entry) => entry.data || [])
          : []

      const rawSubfinder = Array.isArray(row.subfinder)
        ? row.subfinder.flatMap((entry) =>
            Array.isArray(entry.data) ? entry.data : []
          )
        : []

      const uniqueSubdomains = [...new Set(rawSubfinder)]
      const subdomainCount = uniqueSubdomains.length

      // const subdomainCount = formattedHttpx.filter(h => h.alive === 'true').length;

      const vulnerabilitySummary = {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        info: 0,
        unknown: 0,
      }
      let totalVulnerabilities = 0

      if (row.nuclei && Array.isArray(row.nuclei)) {
        row.nuclei.forEach((nucleiEntry) => {
          const reportsToProcess =
            nucleiEntry.reports && Array.isArray(nucleiEntry.reports)
              ? nucleiEntry.reports
              : nucleiEntry.data && Array.isArray(nucleiEntry.data)
              ? nucleiEntry.data
              : []

          reportsToProcess.forEach((report) => {
            let aiReport = report.aiReport
            if (typeof aiReport === "string") {
              try {
                aiReport = JSON.parse(aiReport)
              } catch (e) {
                logger.warn(
                  `Failed to parse aiReport JSON for nuclei entry in getScanHistory: ${
                    e.message
                  }. Raw: ${String(report.aiReport).substring(0, 50)}...`
                )
                aiReport = {}
              }
            }

            const severity = (
              aiReport?.Severity ||
              report.severity ||
              "Unknown"
            ).toLowerCase()
            if (vulnerabilitySummary[severity] !== undefined) {
              vulnerabilitySummary[severity]++
            } else {
              vulnerabilitySummary.unknown++
            }
            totalVulnerabilities++
          })
        })
      }

      const overallRiskScore = calculateOverallRiskScore(vulnerabilitySummary)

      return {
        id: row.id_from_db_alias,
        original_serial_id: row.id,
        domainName: row.domainname,
        initiatedAt: row.initiatedat
          ? new Date(row.initiatedat).toISOString()
          : null,
        status: row.status,
        scanType: row.scantype,
        subdomainCount: subdomainCount,
        vulnerabilityCount: totalVulnerabilities,
        vulnerabilitySummary: vulnerabilitySummary,
        overallRiskScore: overallRiskScore,
      }
    })

    logger.info(
      `Successfully fetched ${formattedHistory.length} scan history entries.`
    )
    res.status(200).json(formattedHistory)
  } catch (error) {
    logger.error("Error fetching scan history:", error)
    res
      .status(500)
      .json({ error: "Failed to fetch scan history due to a server error." })
  }
}

const getScanDetailsById = async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.userId

    logger.info(
      `getScanDetailsById: Received ID from frontend (req.params.id): "${id}", Type: ${typeof id}`
    )

    if (!id) {
      logger.warn(
        "getScanDetailsById: No scan ID provided in request parameters."
      )
      return res.status(400).json({ error: "Scan ID is required." })
    }

    const query = `
            SELECT
                domain,
                domainid,
                datetime AS initiated_at,
                status,
                step,
                type AS scan_type,
                nuclei,
                httpx,
                findomain,
                subfinder,
                waybackurls
            FROM
                ${schema}.domains
            WHERE
                domainid = $1 AND user_id = $2;
        `

    logger.info(
      `getScanDetailsById: Executing query "SELECT ... WHERE domainid = $1" with value: "${id}"`
    )
    const result = await pool.query(query, [id, userId])

    if (result.rows.length === 0) {
      logger.info(
        `getScanDetailsById: No scan details found for domainid: "${id}". Query returned 0 rows.`
      )
      return res.status(404).json({ error: "Scan details not found." })
    }

    logger.info(
      `getScanDetailsById: Found scan details for domainid: "${id}". Returning data.`
    )
    const scanDetails = result.rows[0]

    const formattedVulnerabilities = []
    const vulnerabilitySummary = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      info: 0,
      unknown: 0,
    }

    if (scanDetails.nuclei && Array.isArray(scanDetails.nuclei)) {
      scanDetails.nuclei.forEach((nucleiEntry) => {
        const reportsToProcess =
          nucleiEntry.reports && Array.isArray(nucleiEntry.reports)
            ? nucleiEntry.reports
            : nucleiEntry.data && Array.isArray(nucleiEntry.data)
            ? nucleiEntry.data
            : []

        reportsToProcess.forEach((report) => {
          let aiReport = report.aiReport
          if (typeof aiReport === "string") {
            try {
              aiReport = JSON.parse(aiReport)
            } catch (e) {
              logger.warn(
                `Failed to parse aiReport JSON for nuclei entry in getScanDetailsById: ${
                  e.message
                }. Raw: ${String(report.aiReport).substring(0, 50)}...`
              )
              aiReport = {}
            }
          }

          const severity = (
            aiReport?.Severity ||
            report.severity ||
            "Unknown"
          ).toLowerCase()
          if (vulnerabilitySummary[severity] !== undefined) {
            vulnerabilitySummary[severity]++
          } else {
            vulnerabilitySummary.unknown++
          }

          formattedVulnerabilities.push({
            title: aiReport?.Title || report.title || "Unknown Title",
            severity: aiReport?.Severity || report.severity || "Unknown",
            risk_description: aiReport?.["Risk Description"] || "N/A",
            description: aiReport?.Description || "N/A",
            recommendation: aiReport?.Recommendation || "N/A",
            affected_endpoint:
              aiReport?.["Affected Endpoint"] ||
              report.endpoint ||
              report.host ||
              "N/A",
            full_ai_report: aiReport,
            original_nuclei_output: nucleiEntry.raw || report,
          })
        })
      })
    }

    const formattedHttpx =
      scanDetails.httpx && Array.isArray(scanDetails.httpx)
        ? scanDetails.httpx.flatMap((entry) => entry.data || [])
        : []

    const overallRiskScore = calculateOverallRiskScore(vulnerabilitySummary)

    const responseData = {
      scanId: scanDetails.domainid,
      domainName: scanDetails.domain,
      initiatedAt: scanDetails.initiated_at,
      // completedAt: scanDetails.completed_at,
      status: scanDetails.status,
      currentStep: scanDetails.step,
      scanType: scanDetails.scan_type,
      subdomainCount: formattedHttpx.length,
      overallRiskScore: overallRiskScore,
      vulnerabilitySummary: vulnerabilitySummary,
      detailedSubdomains:
        formattedHttpx.map((sub) => ({
          name: sub.url,
          status: sub.statusCode
            ? sub.statusCode >= 200 && sub.statusCode < 400
              ? "Active"
              : "Inactive"
            : "Unknown",
          reachable: sub.alive,
          ipAddress: sub.ip || "",
          ports: sub.port ? [sub.port] : [],
          technologies:
            sub.technologies && typeof sub.technologies === "string"
              ? sub.technologies
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean)
              : [],
        })) || [],
      detailedVulnerabilities: formattedVulnerabilities,
      rawFindomain:
        scanDetails.findomain && Array.isArray(scanDetails.findomain)
          ? scanDetails.findomain.flatMap((entry) => entry.data || [])
          : [],
      rawSubfinder:
        scanDetails.subfinder && Array.isArray(scanDetails.subfinder)
          ? scanDetails.subfinder.flatMap((entry) => entry.data || [])
          : [],
      rawHttpx: formattedHttpx,
      rawNuclei: scanDetails.nuclei,
      rawWaybackurls:
        scanDetails.waybackurls && Array.isArray(scanDetails.waybackurls)
          ? scanDetails.waybackurls.flatMap((entry) => entry.data || [])
          : [],
    }

    logger.info(
      `Successfully fetched and formatted scan details for scanId: "${id}"`
    )
    res.status(200).json(responseData)
  } catch (error) {
    logger.error(
      `Error fetching scan details for ID "${req.params.id}":`,
      error
    )
    res
      .status(500)
      .json({ error: "Internal server error while fetching scan details." })
  }
}

const deleteScan = async (req, res) => {
  const { scanId } = req.params
  const userId = req.userId

  if (!scanId) {
    return res.status(400).json({ error: "Scan ID is required." })
  }

  try {
    const deleteQuery = `
            DELETE FROM ${schema}.scans
            WHERE scan_id = $1 AND user_id = $2
        `
    const result = await pool.query(deleteQuery, [scanId, userId])

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: "Scan not found  or you don't have permission to delete it..",
      })
    }

    logger.info(`Deleted scan with domainid: ${scanId}`)
    res.status(200).json({ message: "Scan deleted successfully." })
  } catch (error) {
    logger.error(
      `Error deleting scan with ID ${scanId} for user ${userId}:`,
      error
    )
    res
      .status(500)
      .json({ error: "Failed to delete scan due to server error." })
  }
}

// New UUID-based scan API endpoints
const getAllScanResults = async (req, res) => {
  try {
    const userId = req.userId

    const query = `
      SELECT *
      FROM ${schema}.scans 
      WHERE user_id = $1
      ORDER BY created_at DESC
    `

    const result = await pool.query(query, [userId])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No scans found for this user" })
    }

    const allScans = result.rows

    res.status(200).json(
      allScans.map((scan) => {
        return {
          scanId: scan.scan_id,
          domainName: scan.domain_name,
          status: scan.status,
          scanType: scan.scan_type,
          lastUpdatedAt: scan.updated_at,
          findings: scan.nuclei.reduce((sum, item) => {
            return sum + (Array.isArray(item.raw) ? item.raw.length : 0)
          }, 0),
        }
      })
    )
  } catch (err) {
    logger.error("Error fetching scan results:", err)
    res.status(500).json({ error: "Failed to fetch scan results" })
  }
}
const getScanById = async (req, res) => {
  try {
    const { scanId } = req.params
    const userId = req.userId

    if (!scanId) {
      return res.status(400).json({ error: "Scan ID is required" })
    }

    const query = `
      SELECT *
      FROM ${schema}.scans 
      WHERE scan_id = $1 AND user_id = $2
    `

    const result = await pool.query(query, [scanId, userId])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Scan not found" })
    }

    const scanDetails = result.rows[0]
    const formattedVulnerabilities = []
    const vulnerabilitySummary = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      info: 0,
      unknown: 0,
    }

    if (scanDetails.nuclei && Array.isArray(scanDetails.nuclei)) {
      scanDetails.nuclei.forEach((nucleiEntry) => {
        const reportsToProcess =
          nucleiEntry.reports && Array.isArray(nucleiEntry.reports)
            ? nucleiEntry.reports
            : nucleiEntry.data && Array.isArray(nucleiEntry.data)
            ? nucleiEntry.data
            : []

        reportsToProcess.forEach((report) => {
          let aiReport = report.aiReport
          if (typeof aiReport === "string") {
            try {
              aiReport = JSON.parse(aiReport)
            } catch (e) {
              logger.warn(
                `Failed to parse aiReport JSON for nuclei entry in getScanDetailsById: ${
                  e.message
                }. Raw: ${String(report.aiReport).substring(0, 50)}...`
              )
              aiReport = {}
            }
          }

          const severity = (
            aiReport?.Severity ||
            report.severity ||
            "Unknown"
          ).toLowerCase()
          if (vulnerabilitySummary[severity] !== undefined) {
            vulnerabilitySummary[severity]++
          } else {
            vulnerabilitySummary.unknown++
          }

          formattedVulnerabilities.push({
            title: aiReport?.Title || report.title || "Unknown Title",
            severity: aiReport?.Severity || report.severity || "Unknown",
            risk_description: aiReport?.["Risk Description"] || "N/A",
            description: aiReport?.Description || "N/A",
            recommendation: aiReport?.Recommendation || "N/A",
            affected_endpoint:
              aiReport?.["Affected Endpoint"] ||
              report.endpoint ||
              report.host ||
              "N/A",
            full_ai_report: aiReport,
            original_nuclei_output: nucleiEntry.raw || report,
          })
        })
      })
    }

    const overallRiskScore = calculateOverallRiskScore(vulnerabilitySummary)
    let duration = ""
    if (scanDetails.started_at && scanDetails.completed_at) {
      duration = formatDuration(
        scanDetails.started_at,
        scanDetails.completed_at
      )
    }

    const responseData = {
      scanId: scanDetails.scan_id,
      domainName: scanDetails.domain_name,
      startedAt: scanDetails.started_at,
      completedAt: scanDetails.completed_at,
      duration,
      status: scanDetails.status,
      currentStep: scanDetails.step,
      scanType: scanDetails.scan_type,
      subdomainCount: scanDetails.httpx.data?.length || 0,
      overallRiskScore,
      vulnerabilitySummary: vulnerabilitySummary,
      detailedSubdomains:
        scanDetails.httpx.data?.map((sub) => ({
          name: sub.url,
          status: sub.statusCode
            ? sub.statusCode >= 200 && sub.statusCode < 400
              ? "Active"
              : "Inactive"
            : "Unknown",
          reachable: sub.alive,
          ipAddress: sub.ip || "",
          ports: sub.port ? [sub.port] : [],
          technologies:
            sub.technologies && typeof sub.technologies === "string"
              ? sub.technologies
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean)
              : [],
        })) || [],
      detailedVulnerabilities: formattedVulnerabilities,
      rawSubdomains: [
        ...new Set([
          ...scanDetails.findomain.data,
          ...scanDetails.subfinder.data,
        ]),
      ],
      rawFindomain: scanDetails.findomain,
      rawSubfinder: scanDetails.subfinder,
      rawHttpx: scanDetails.httpx,
      rawNuclei: scanDetails.nuclei,
      rawWaybackurls: scanDetails.waybackurls,
    }

    res.status(200).json(responseData)
  } catch (err) {
    logger.error("Error fetching scan by ID:", err)
    res.status(500).json({ error: "Failed to fetch scan" })
  }
}
const getScanDataByType = async (req, res) => {
  try {
    const { scanId, dataType } = req.params
    const userId = req.userId

    if (!scanId || !dataType) {
      return res
        .status(400)
        .json({ error: "Scan ID and data type are required" })
    }

    const validDataTypes = [
      "findomain",
      "subfinder",
      "httpx",
      "nuclei",
      "waybackurls",
    ]
    if (!validDataTypes.includes(dataType)) {
      return res.status(400).json({
        error: `Invalid data type. Must be one of: ${validDataTypes.join(
          ", "
        )}`,
      })
    }

    const columnName = `${dataType}`
    const query = `
      SELECT 
        scan_id,
        domain_name,
        ${columnName} as data,
        created_at
      FROM ${schema}.scans 
      WHERE scan_id = $1 AND user_id = $2
    `

    const result = await pool.query(query, [scanId, userId])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Scan not found" })
    }

    res.status(200).json({
      message: `${dataType} data retrieved successfully`,
      scanId: scanId,
      dataType: dataType,
      data: result.rows[0].data,
      domainName: result.rows[0].domain_name,
      createdAt: result.rows[0].created_at,
    })
  } catch (err) {
    logger.error("Error fetching scan data by type:", err)
    res.status(500).json({ error: "Failed to fetch scan data" })
  }
}

const getAllScanOverview = async (req, res) => {
  try {
    const userId = req.userId

    const result = await pool.query(
      `SELECT findomain, subfinder, httpx, nuclei, waybackurls FROM scans WHERE user_id = $1`,
      [userId]
    )

    const scans = result.rows
    const totalScans = scans.length

    const discoverySet = new Set()
    const assessmentSet = new Set()
    let totalVulnerabilities = 0

    const discoverySetWeek = new Set()
    const assessmentSetWeek = new Set()
    let totalVulnerabilitiesWeek = 0
    let lastWeekScans = 0

    const now = new Date()
    const sevenDaysAgo = subDays(now, 7)

    const webApps = new Set()
    const apiEndpoints = new Set()
    const sslCertificates = new Set()
    const openPorts = new Set()
    const dnsRecords = new Set()

    const detailedVulnerabilities = []
    const assetsMap = {}

    for (const scan of scans) {
      //scans
      if (scan.created_at && isAfter(new Date(scan.created_at), sevenDaysAgo)) {
        lastWeekScans++
      }

      const handleDiscovery = (data, timestamp) => {
        if (data && Array.isArray(data)) {
          data.forEach((sub) => discoverySet.add(sub))
        }
        if (timestamp) {
          const ts = new Date(timestamp)
          if (isAfter(ts, sevenDaysAgo)) {
            data?.forEach((sub) => discoverySetWeek.add(sub))
          }
        }
      }

      //discovery
      handleDiscovery(scan.findomain?.data, scan.findomain?.timestamp)
      handleDiscovery(scan.subfinder?.data, scan.subfinder?.timestamp)

      //vulnerabilities
      if (Array.isArray(scan.nuclei)) {
        for (const n of scan.nuclei) {
          if (n.raw && Array.isArray(n.raw)) {
            totalVulnerabilities += n.raw.length
          }
          if (n.timestamp) {
            const ts = new Date(n.timestamp)
            if (isAfter(ts, sevenDaysAgo)) {
              totalVulnerabilitiesWeek += n.raw.length
            }
          }
        }

        const sortedNuclei = scan.nuclei.slice().sort((a, b) => {
          const tsA = a.timestamp ? new Date(a.timestamp).getTime() : 0
          const tsB = b.timestamp ? new Date(b.timestamp).getTime() : 0
          return tsA - tsB
        })

        sortedNuclei.forEach((nucleiEntry) => {
          const reportsToProcess =
            nucleiEntry.reports && Array.isArray(nucleiEntry.reports)
              ? nucleiEntry.reports
              : nucleiEntry.data && Array.isArray(nucleiEntry.data)
              ? nucleiEntry.data
              : []

          reportsToProcess.forEach((report) => {
            let aiReport = report.aiReport
            if (typeof aiReport === "string") {
              try {
                aiReport = JSON.parse(aiReport)
              } catch {
                aiReport = {}
              }
            }

            detailedVulnerabilities.push({
              title: aiReport?.Title || report.title || "Unknown Title",
              severity: aiReport?.Severity || report.severity || "Unknown",
              risk_description: aiReport?.["Risk Description"] || "N/A",
              description: aiReport?.Description || "N/A",
              recommendation: aiReport?.Recommendation || "N/A",
              affected_endpoint:
                aiReport?.["Affected Endpoint"] ||
                report.endpoint ||
                report.host ||
                "N/A",
              timestamp: nucleiEntry.timestamp || null,
              full_ai_report: aiReport,
              original_nuclei_output: nucleiEntry.raw || report,
            })
          })
        })
      }

      //assesment
      if (scan.httpx?.data && Array.isArray(scan.httpx.data)) {
        for (const entry of scan.httpx.data) {
          if (entry.url) {
            try {
              const url = new URL(entry.url)
              const hostname = url.hostname
              assessmentSet.add(hostname)
              if (entry.alive) {
                webApps.add(hostname)
                openPorts.add(url.host)
                if (entry.port === "443") {
                  sslCertificates.add(hostname)
                }
              }
              if (entry.ip) {
                dnsRecords.add(`${hostname} -> ${entry.ip}`)
              } else {
                dnsRecords.add(hostname)
              }

              //consider /api/ or /v1/ paths as API endpoints
              if (
                url.pathname.startsWith("/api") ||
                url.pathname.startsWith("/v1")
              ) {
                apiEndpoints.add(pathname)
              }

              //assetsMap
              if (!assetsMap[hostname]) {
                assetsMap[hostname] = {
                  assessmentName: hostname,
                  ports: new Set(),
                  technologies: new Set(),
                  endpoints: new Set(),
                  waybackUrls: new Set(),
                }
              }

              if (entry.port) assetsMap[hostname].ports.add(entry.port)

              if (entry.technologies && entry.technologies !== "N/A") {
                entry.technologies
                  .split(",")
                  .map((t) => t.trim())
                  .forEach((tech) => assetsMap[hostname].technologies.add(tech))
              }
            } catch (e) {
              console.error("Invalid URL in httpx:", entry.url)
            }
          }
        }
        if (scan.httpx.timestamp) {
          const ts = new Date(scan.httpx.timestamp)
          if (isAfter(ts, sevenDaysAgo)) {
            for (const entry of scan.httpx.data) {
              if (entry.url) {
                try {
                  const hostname = new URL(entry.url).hostname
                  assessmentSetWeek.add(hostname)
                } catch (e) {
                  console.error("Invalid URL in httpx:", entry.url)
                }
              }
            }
          }
        }
      }

      if (scan.waybackurls?.data && Array.isArray(scan.waybackurls.data)) {
        scan.waybackurls.data.forEach((urlStr) => {
          try {
            const urlObj = new URL(urlStr)
            const hostname = urlObj.hostname
            const pathname = urlObj.pathname

            if (!assetsMap[hostname]) {
              assetsMap[hostname] = {
                assessmentName: hostname,
                ports: new Set(),
                technologies: new Set(),
                endpoints: new Set(),
                waybackUrls: new Set(),
              }
            }

            if (pathname && pathname !== "/")
              assetsMap[hostname].endpoints.add(pathname)

            assetsMap[hostname].waybackUrls.add(urlStr)
          } catch (err) {
            console.error("Invalid Wayback URL:", urlStr)
          }
        })
      }
    }

    //final sort by timestamp across all scans
    detailedVulnerabilities.sort((a, b) => {
      const tsA = a.timestamp ? new Date(a.timestamp).getTime() : 0
      const tsB = b.timestamp ? new Date(b.timestamp).getTime() : 0
      return -tsA + tsB
    })

    // Convert map to array
    const detailedAssets = Object.values(assetsMap).map((asset) => ({
      assessmentName: asset.assessmentName,
      ports: Array.from(asset.ports),
      technology: Array.from(asset.technologies),
      endpoints: Array.from(asset.endpoints),
      waybackUrls: Array.from(asset.waybackUrls),
    }))

    const totalDiscovery = discoverySet.size
    const totalAssessments = assessmentSet.size
    const totalWebApps = webApps.size
    const totalApiEndpoints = apiEndpoints.size
    const totalSslCertificates = sslCertificates.size
    const totalOpenPorts = openPorts.size
    const totalDnsRecords = dnsRecords.size

    const calcPercentChange = (current, total) => {
      const previous = total - current
      return previous === 0
        ? current > 0
          ? 100
          : 0
        : ((current - previous) / previous) * 100
    }

    const formatPercent = (num) => `${num > 0 ? "+" : ""}${num.toFixed(1)}%`

    return res.status(200).json({
      totalScans,
      totalDiscovery,
      totalAssessments,
      totalVulnerabilities,
      change: {
        scans: formatPercent(calcPercentChange(lastWeekScans, totalScans)),
        discovery: formatPercent(
          calcPercentChange(discoverySetWeek.size, totalDiscovery)
        ),
        assessments: formatPercent(
          calcPercentChange(assessmentSetWeek.size, totalAssessments)
        ),
        vulnerabilities: formatPercent(
          calcPercentChange(totalVulnerabilitiesWeek, totalVulnerabilities)
        ),
      },
      totalWebApps,
      totalApiEndpoints,
      totalSslCertificates,
      totalOpenPorts,
      totalDnsRecords,
      detailedVulnerabilities,
      detailedAssets,
    })
  } catch (err) {
    console.error("Error fetching scan overview:", err)
    res.status(500).json({ error: "Failed to fetch scan overview" })
  }
}

module.exports = {
  activeScan,
  stopScan,
  checkDomainStatus,
  handlePauseScan,
  handleResumeScan,
  getScanHistory,
  getScanDetailsById,
  deleteScan,
  getAllScanResults,
  getScanById,
  getScanDataByType,
  getAllScanOverview,
}
