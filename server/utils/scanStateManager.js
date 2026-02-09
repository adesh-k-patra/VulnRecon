const { logger } = require("./logger")

const scanStates = new Map()

// Scan states
const SCAN_STATES = {
  FINDOMAIN: "FINDOMAIN",
  SUBFINDER: "SUBFINDER",
  HTTPX: "HTTPX",
  NUCLEI: "NUCLEI",
  WAYBACKURLS: "WAYBACKURLS",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  PAUSED: "PAUSED",
  ERROR: "ERROR",
}

const SCAN_TYPES = {
  QUICK: "Quick Scan",
  STANDARD: "Standard Scan",
  COMPREHENSIVE: "Comprehensive Scan",
  CUSTOM: "Custom Scan",
}

const createScanKey = (userId, domain) => {
  return `${userId}:${domain}`
}

// In-memory state storage
const setScanState = (
  userId,
  domain,
  status,
  data = {},
  progress = 0,
  message = "",
  batchIndex = undefined,
  totalBatches = undefined
) => {
  const scanKey = createScanKey(userId, domain)
  const existingState = scanStates.get(scanKey) || {}

  const newResults =
    status === SCAN_STATES.COMPLETED || status === SCAN_STATES.ERROR
      ? data.results
      : existingState.results

  const updatedCurrentScanData =
    data.currentScanData || existingState.currentScanData || {}

  if (batchIndex !== undefined) {
    updatedCurrentScanData.resumeBatchIndex = batchIndex
  }
  if (totalBatches !== undefined) {
    updatedCurrentScanData.totalBatches = totalBatches
  }

  const newState = {
    ...existingState,
    userId: userId,
    status: status,
    progress: progress,
    timestamp: new Date().toISOString(),
    message: message,
    results: newResults,
    startTime: existingState.startTime || new Date().toISOString(),
    endTime:
      status === SCAN_STATES.COMPLETED ||
      status === SCAN_STATES.ERROR ||
      status === SCAN_STATES.CANCELLED
        ? new Date().toISOString()
        : existingState.endTime,
    currentScanData: updatedCurrentScanData,
  }

  scanStates.set(scanKey, newState)
  logger.info(
    `Scan state updated for user ${userId}, domain ${domain}: ${status} - ${message}`,
    {
      meta: { status, progress, batchIndex, totalBatches, data },
    }
  )
}

const getScanState = (userId, domain) => {
  const scanKey = createScanKey(userId, domain)
  const state = scanStates.get(scanKey)
  if (!state) {
    return undefined
  }
  const returnState = {
    domain: domain,
    userId: userId,
    status: state.status.toLowerCase(),
    progress: state.progress,
    message: state.message,
    startTime: state.startTime,
    endTime: state.endTime,
    results:
      state.status === SCAN_STATES.COMPLETED ||
      state.status === SCAN_STATES.ERROR
        ? state.results
        : undefined,
  }
  logger.debug(
    `Fetching scan state for user ${userId}, domain ${domain}: ${returnState.status}, Progress: ${returnState.progress}`
  )
  return returnState
}

const updateProgress = (userId, domain, progress) => {
  const scanKey = createScanKey(userId, domain)
  const state = scanStates.get(scanKey)
  if (state) {
    state.progress = progress
    scanStates.set(scanKey, state)
    logger.debug(
      `Scan progress updated for user ${userId}, domain ${domain}: ${progress}%`
    )
  }
}

const cancelScan = (userId, domain) => {
  const scanKey = createScanKey(userId, domain)
  const state = scanStates.get(scanKey)
  if (state) {
    state.status = SCAN_STATES.CANCELLED
    state.endTime = new Date().toISOString()
    state.progress = 100
    state.message = "Scan cancelled by user."
    scanStates.set(scanKey, state)
    logger.info(`Scan cancelled for user ${userId}, domain ${domain}`)
    return true
  }
  return false
}

const pauseScan = (userId, domain) => {
  const scanKey = createScanKey(userId, domain)
  const state = scanStates.get(scanKey)
  if (
    state &&
    ![
      SCAN_STATES.COMPLETED,
      SCAN_STATES.ERROR,
      SCAN_STATES.CANCELLED,
      SCAN_STATES.PAUSED,
    ].includes(state.status)
  ) {
    state.status = SCAN_STATES.PAUSED
    state.message = "Scan paused."
    scanStates.set(scanKey, state)
    logger.info(`Scan paused for user ${userId}, domain ${domain}`)
    return true
  }
  return false
}

const canResume = (userId, domain) => {
  const scanKey = createScanKey(userId, domain)
  const state = scanStates.get(scanKey)
  return state && state.status === SCAN_STATES.PAUSED
}

const getResumePoint = (userId, domain) => {
  const scanKey = createScanKey(userId, domain)
  const state = scanStates.get(scanKey)
  if (!state) return null

  return {
    status: state.status,
    data: state.currentScanData,
    progress: state.progress,
  }
}

const clearScanState = (userId, domain) => {
  const scanKey = createScanKey(userId, domain)
  scanStates.delete(scanKey)
  logger.info(`Scan state cleared for user ${userId}, domain ${domain}`)
}

module.exports = {
  SCAN_STATES,
  SCAN_TYPES,
  setScanState,
  getScanState,
  updateProgress,
  cancelScan,
  pauseScan,
  canResume,
  getResumePoint,
  clearScanState,
  createScanKey,
}
