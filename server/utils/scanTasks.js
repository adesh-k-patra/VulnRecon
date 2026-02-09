const { exec } = require("child_process")
const redis = require("../config/redis")
const {
  updateStatus,
  emptyDomainData,
  appendToDomainData,
} = require("./domainService")
const logger = require("./logger")
const { runCommand, sendStatus } = require("../utils/utils")
const { proceedWithSubfinder } = require("./utils")
const {
  updateScanStatus,
  appendToScanData,
  updateScanJsonbData,
} = require("./scanService")
const { SCAN_STATES } = require("./scanStateManager")

// Utility to split command output into array
const cleanOutput = (stdout) => stdout.split("\n").filter(Boolean)

// Redis cache helpers
const checkCache = async (key) => {
  const cached = await redis.get(key)
  return cached ? JSON.parse(cached) : null
}

const setCache = async (key, data, ttl = 3600) => {
  await redis.set(key, JSON.stringify(data), "EX", ttl)
}

// Main scan runners

const runFindomain = async (scanId, domain, sendScanStatus) => {
  logger.info("Running Findomain for:", domain)
  await updateScanStatus(scanId, SCAN_STATES.FINDOMAIN, 2)

  try {
    const stdout = await runCommand(`findomain -t ${domain} -q`)
    const findomainResults = cleanOutput(stdout)

    await updateScanJsonbData(
      scanId,
      {
        timestamp: new Date().toISOString(),
        data: findomainResults,
      },
      "findomain"
    )

    //Review
    await proceedWithSubfinder(domain, findomainResults, scanId)
    sendScanStatus(SCAN_STATES.FINDOMAIN, SCAN_STATES.CANCELLED)
    return findomainResults
  } catch (err) {
    logger.error("Error in runFindomain:", err)
    sendScanStatus(SCAN_STATES.FINDOMAIN, SCAN_STATES.ERROR)
    return []
  }
}

const runSubfinder = async (scanId, domain, sendScanStatus) => {
  logger.info("Running Subfinder for:", domain)
  try {
    const stdout = await runCommand(`subfinder -d ${domain} -silent`)
    const subfinderResults = cleanOutput(stdout)

    await updateScanJsonbData(
      scanId,
      {
        timestamp: new Date().toISOString(),
        data: subfinderResults,
      },
      "subfinder"
    )

    sendScanStatus(SCAN_STATES.SUBFINDER, SCAN_STATES.COMPLETED)
    return subfinderResults
  } catch (err) {
    logger.error("Error in runSubfinder:", err)
    sendScanStatus(SCAN_STATES.SUBFINDER, SCAN_STATES.ERROR)
    return []
  }
}

const runNaabu = async (scanId, subdomains, sendScanStatus) => {
  logger.info("Running Naabu for port scanning")
  if (!subdomains.length) {
    sendScanStatus("Naabu", "No subdomains to scan")
    return []
  }
  try {
    const stdout = await runCommand(
      `echo "${subdomains.join("\n")}" | naabu -p 80,443 -silent`
    )
    const naabuResults = cleanOutput(stdout)

    await updateScanJsonbData(
      scanId,
      {
        timestamp: new Date().toISOString(),
        data: naabuResults,
      },
      "naabu"
    )

    sendScanStatus("Naabu", "Completed")
    return naabuResults
  } catch (err) {
    logger.error("Error in runNaabu:", err)
    sendScanStatus("Naabu", "Failed")
    return []
  }
}

const runHttpx = async (scanId, results, sendScanStatus) => {
  logger.info("Running Httpx for live domain detection")
  if (!results.length) {
    sendScanStatus("Httpx", "No domains to probe")
    return []
  }
  try {
    const stdout = await runCommand(
      `echo "${results.join("\n")}" | httpx -status-code -silent`
    )
    const httpxResults = cleanOutput(stdout)

    await updateScanJsonbData(
      scanId,
      {
        timestamp: new Date().toISOString(),
        data: httpxResults,
      },
      "httpx"
    )

    sendScanStatus("Httpx", "Completed")
    return httpxResults
  } catch (err) {
    logger.error("Error in runHttpx:", err)
    sendScanStatus("Httpx", "Failed")
    return []
  }
}

const runNuclei = async (scanId, results, sendScanStatus) => {
  logger.info("Running Nuclei for vulnerability scanning")
  if (!results.length) {
    sendScanStatus("Nuclei", "No Live Domains to Scan")
    return []
  }

  try {
    const stdout = await runCommand(
      `echo "${results.join("\n")}" | nuclei -silent`
    )
    const nucleiResults = cleanOutput(stdout)

    await updateScanJsonbData(
      scanId,
      {
        timestamp: new Date().toISOString(),
        data: nucleiResults,
      },
      "nuclei"
    )

    sendScanStatus("Nuclei", "Completed")
    return nucleiResults
  } catch (err) {
    logger.error("Error in runNuclei:", err)
    sendScanStatus("Nuclei", "Failed")
    return []
  }
}

const runWaybackurls = async (scanId, results, sendScanStatus) => {
  logger.info("Running Waybackurls for URL discovery")
  if (!results.length) {
    sendScanStatus("Waybackurls", "No domains to search")
    return []
  }
  try {
    const stdout = await runCommand(
      `echo "${results.join("\n")}" | waybackurls`
    )
    const waybackResults = cleanOutput(stdout)

    await appendToScanData(
      scanId,
      {
        timestamp: new Date().toISOString(),
        data: waybackResults,
      },
      "waybackurls"
    )

    sendScanStatus("Waybackurls", "Completed")
    return waybackResults
  } catch (err) {
    logger.error("Error in runWaybackurls:", err)
    sendScanStatus("Waybackurls", "Failed")
    return []
  }
}

const startRecon = async (scanId, domain, sendScanStatus) => {
  try {
    sendScanStatus("Recon", `Starting recon for ${domain}`)
    const findomainResults = await runFindomain(scanId, domain, sendScanStatus)
    sendScanStatus("Recon", `Found ${findomainResults.length} subdomains`)
  } catch (err) {
    logger.error("Error during reconnaissance:", err)
    sendScanStatus(
      "Error",
      "Error running reconnaissance tools: " + err.message
    )
  }
}

module.exports = {
  runFindomain,
  runSubfinder,
  runNaabu,
  runHttpx,
  runNuclei,
  runWaybackurls,
  startRecon,
}
