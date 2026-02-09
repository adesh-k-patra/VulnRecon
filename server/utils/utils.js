const pool = require("../config/db")
const { exec, spawn } = require("child_process")
const { logger } = require("./logger")

const GLOBAL_TIMEOUT = 60000 * 60 // 1 hour

// Helper function for sending SSE events
const sendStatus = (res, step, message) => {
  res.write(`data: ${JSON.stringify({ step, message })}\n\n`)
}

const runningProcesses = new Map()

const runCommand = (command, domain, timeout, callback) => {
  const shellCommand = command.replace(/""/g, '"')
  logger.info("Executing command via spawn", { meta: { shellCommand } })

  let child
  if (process.platform === "win32") {
    child = spawn("powershell.exe", ["-NoProfile", "-Command", shellCommand], {
      timeout,
    })
  } else {
    child = spawn(shellCommand, { timeout, shell: true })
  }

  let stdoutData = ""
  let stderrData = ""

  child.stdout.on("data", (data) => {
    stdoutData += data.toString()
  })

  child.stderr.on("data", (data) => {
    stderrData += data.toString()
  })

  child.on("close", (code) => {
    if (runningProcesses.get(domain) === child) {
      runningProcesses.delete(domain)
    }

    if (code !== 0) {
      let errorMessage = `Command exited with code ${code}: ${shellCommand}`
      if (stderrData) errorMessage += `\nStderr: ${stderrData.trim()}`
      if (stdoutData) errorMessage += `\nStdout: ${stdoutData.trim()}`

      if (code === null && child.killed) {
        errorMessage = `Command timed out or was killed: ${shellCommand}`
      }

      logger.error("runCommand: Error executing command", {
        meta: {
          command: shellCommand,
          code,
          stdout: stdoutData.trim(),
          stderr: stderrData.trim(),
          error: errorMessage,
        },
      })

      const error = new Error(errorMessage)
      error.code = code
      error.stdout = stdoutData
      error.stderr = stderrData
      return callback(error, stdoutData)
    }

    if (stderrData) {
      logger.warn(`runCommand: Warning for ${domain}`, {
        meta: { command: shellCommand, stderr: stderrData.trim() },
      })
    }

    callback(null, stdoutData)
  })

  child.on("error", (err) => {
    logger.error("runCommand: Failed to start command process", {
      meta: { command: shellCommand, error: err.message },
    })
    runningProcesses.delete(domain)
    callback(err, "")
  })

  runningProcesses.set(domain, child)
}

// Promise wrapper for runCommand
const runCommandAsync = (command, domain, timeout = GLOBAL_TIMEOUT) => {
  return new Promise((resolve, reject) => {
    runCommand(command, domain, timeout, (err, stdout) => {
      if (err) return reject(err)
      resolve(stdout)
    })
  })
}

const runCommandWithTimeout = (cmd, domain, timeout) => {
  return new Promise((resolve) => {
    let finished = false
    const timer = setTimeout(() => {
      if (!finished) {
        finished = true
        logger.error(`runCommand timeout for ${cmd}`)
        resolve()
      }
    }, timeout)

    runCommand(cmd, domain, GLOBAL_TIMEOUT, (err, stdout) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      resolve({ err, stdout })
    })
  })
}

const stopProcess = (domain) => {
  const process = runningProcesses.get(domain)

  if (process) {
    logger.info(`Stopping process for domain: ${domain}`)
    process.kill("SIGTERM")
    runningProcesses.delete(domain)
    return { status: "stopped", domain }
  } else {
    logger.info(`No active process found for domain: ${domain}`)
    return { status: "not_found", domain }
  }
}

// Safer domain validation using URL API
const validateDomain = (url) => {
  try {
    const normalizedUrl = url.startsWith("http") ? url : `http://${url}`
    const hostname = new URL(normalizedUrl).hostname
    return hostname
  } catch (e) {
    logger.warn("Invalid domain format in validateDomain", {
      meta: { url, error: e.message },
    })
    return null
  }
}

const queryDatabase = async (query, params) => {
  try {
    const result = await pool.query(query, params)
    return result.rows
  } catch (error) {
    logger.error("Database error:", error)
    throw error
  }
}

const chunkArray = (array, size) => {
  return Array.from({ length: Math.ceil(array.length / size) }, (_, i) =>
    array.slice(i * size, i * size + size)
  )
}

const parseHttpxOutput = (output) => {
  const lines = output.split("\n").filter(Boolean)

  return lines
    .map((line) => {
      try {
        const jsonData = JSON.parse(line)
        return {
          url: jsonData.url || "N/A",
          title: jsonData.title || "N/A",
          statusCode: jsonData.status_code || "N/A",
          contentLength: jsonData.content_length || "N/A",
          technologies: jsonData.tech ? jsonData.tech.join(", ") : "N/A",
          alive: jsonData.status_code >= 200 && jsonData.status_code < 400,
          port: jsonData.port || null,
          ip: jsonData.ip || "",
        }
      } catch (err) {
        logger.warn("Failed to parse line as JSON", {
          error: err.message,
          rawData: line,
        })
        return null
      }
    })
    .filter(Boolean)
}

// httpx needs http:// or https:// prefix to properly work
const normalizeForHttpx = (subs) => {
  return subs
    .map((s) => {
      s = s.trim()
      if (!s.startsWith("http://") && !s.startsWith("https://")) {
        return "http://" + s
      }
      return s
    })
    .filter(Boolean) // Remove any empty strings
}

// const filterLivePorts = async (subdomains) => {
//   console.log("Filter subdomaines : ", subdomains)
//   logger.info(`Filtering live ports for ${subdomains.length} subdomains`)

//   const command = `httpx -silent -p 80,443,8080,8081 -json`

//   const isWindows = process.platform === "win32"
//   const shellCmd = isWindows ? "cmd.exe" : "sh"
//   const shellArgs = isWindows ? ["/c", command] : ["-c", command]

//   return new Promise((resolve, reject) => {
//     const httpxProcess = spawn(shellCmd, shellArgs)
//     httpxProcess.stdin.write(normalizeForHttpx(subdomains).join("\n") + "\n")

//     httpxProcess.stdin.end()

//     let output = ""

//     httpxProcess.stdout.on("data", (data) => {
//       output += data.toString()
//     })

//     httpxProcess.stderr.on("data", (data) => {
//       logger.error(`httpx stderr in filterLivePorts: ${data.toString()}`)
//     })

//     httpxProcess.on("close", (code) => {
//       if (code !== 0) {
//         logger.error(`httpx exited with code ${code} in filterLivePorts`)
//       }

//       if (!output.trim()) {
//         logger.warn("No live ports detected by HTTPX.")
//         return resolve([])
//       }

//       logger.info(`Raw HTTPX Output Length: ${output.length}`, {
//         meta: { rawHttpxOutput: output },
//       })

//       const liveSubdomains = output
//         .split("\n")
//         .filter(Boolean)
//         .map((line) => {
//           try {
//             const parsed = JSON.parse(line.trim())
//             return parsed?.url
//           } catch (error) {
//             logger.error("Failed to parse HTTPX output", {
//               meta: { error: error.message, line },
//             })
//             return null
//           }
//         })
//         .filter(Boolean)

//       logger.info(`Live subdomains detected: ${liveSubdomains.length}`, {
//         meta: { liveSubdomains },
//       })

//       resolve(liveSubdomains)
//     })

//     httpxProcess.on("error", (err) => {
//       logger.error(
//         `Failed to start httpx process in filterLivePorts: ${err.message}`
//       )
//       reject(err)
//     })
//   })
// }
const filterLivePorts = async (subdomains) => {
  console.log("Filter subdomains count:", subdomains.length)
  logger.info(`Filtering live ports for ${subdomains.length} subdomains`)

  const MAX_SUBDOMAINS = 1000 //hard limit for performance
  const BATCH_SIZE = 200 //process in batches
  const BATCH_TIMEOUT = 120000 //2 minutes per batch
  const HTTPX_THREADS = 50 //concurrent threads

  let subdomainsToProcess = subdomains
  if (subdomains.length > MAX_SUBDOMAINS) {
    logger.warn(
      `Subdomain count (${subdomains.length}) exceeds limit (${MAX_SUBDOMAINS}). ` +
        `Limiting to first ${MAX_SUBDOMAINS} subdomains.`
    )
    subdomainsToProcess = subdomains.slice(0, MAX_SUBDOMAINS)
  }

  const batches = []
  for (let i = 0; i < subdomainsToProcess.length; i += BATCH_SIZE) {
    batches.push(subdomainsToProcess.slice(i, i + BATCH_SIZE))
  }

  logger.info(
    `Processing ${subdomainsToProcess.length} subdomains in ${batches.length} batches`
  )

  const allLiveSubdomains = []

  for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
    const batch = batches[batchIndex]
    logger.info(
      `Processing batch ${batchIndex + 1}/${batches.length} (${
        batch.length
      } subdomains)`
    )

    try {
      const liveInBatch = await processBatch(
        batch,
        batchIndex,
        batches.length,
        BATCH_TIMEOUT,
        HTTPX_THREADS
      )
      allLiveSubdomains.push(...liveInBatch)
      logger.info(
        `Batch ${batchIndex + 1} completed: ${
          liveInBatch.length
        } live hosts found`
      )
    } catch (batchError) {
      logger.error(`Batch ${batchIndex + 1} failed: ${batchError.message}`, {
        meta: { error: batchError, batchIndex, batchSize: batch.length },
      })
    }

    if (batchIndex < batches.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000))
    }
  }

  logger.info(`Total live subdomains detected: ${allLiveSubdomains.length}`)
  return allLiveSubdomains
}

const processBatch = (batch, batchIndex, totalBatches, timeout, threads) => {
  return new Promise((resolve, reject) => {
    const command = `httpx -silent -p 80,443,8080,8081 -json -threads ${threads} -timeout 10`

    const isWindows = process.platform === "win32"
    const shellCmd = isWindows ? "cmd.exe" : "sh"
    const shellArgs = isWindows ? ["/c", command] : ["-c", command]

    const httpxProcess = spawn(shellCmd, shellArgs)

    const timer = setTimeout(() => {
      httpxProcess.kill("SIGTERM")
      logger.warn(`Batch ${batchIndex + 1} timed out after ${timeout}ms`)
      resolve([])
    }, timeout)

    try {
      const normalizedBatch = normalizeForHttpx(batch)
      httpxProcess.stdin.write(normalizedBatch.join("\n") + "\n")
      httpxProcess.stdin.end()
    } catch (writeError) {
      clearTimeout(timer)
      logger.error(
        `Failed to write batch to httpx stdin: ${writeError.message}`
      )
      return reject(writeError)
    }

    let output = ""
    let errorOutput = ""

    httpxProcess.stdout.on("data", (data) => {
      output += data.toString()
    })

    httpxProcess.stderr.on("data", (data) => {
      errorOutput += data.toString()
      logger.debug(`httpx stderr (batch ${batchIndex + 1}): ${data.toString()}`)
    })

    httpxProcess.on("close", (code) => {
      clearTimeout(timer)

      if (code !== 0 && code !== null) {
        logger.warn(
          `httpx exited with code ${code} for batch ${batchIndex + 1}`
        )
      }

      if (errorOutput.trim()) {
        logger.debug(
          `httpx stderr summary for batch ${
            batchIndex + 1
          }: ${errorOutput.trim()}`
        )
      }

      if (!output.trim()) {
        logger.warn(`No live ports detected in batch ${batchIndex + 1}`)
        return resolve([])
      }

      logger.debug(
        `Batch ${batchIndex + 1} raw output length: ${output.length} chars`
      )

      const liveSubdomains = output
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          try {
            const parsed = JSON.parse(line.trim())
            return parsed?.url
          } catch (error) {
            logger.debug(
              `Failed to parse line in batch ${batchIndex + 1}: ${
                error.message
              }`
            )
            return null
          }
        })
        .filter(Boolean)

      logger.info(
        `Batch ${batchIndex + 1}/${totalBatches}: ${
          liveSubdomains.length
        } live hosts`
      )

      resolve(liveSubdomains)
    })

    httpxProcess.on("error", (err) => {
      clearTimeout(timer)
      logger.error(
        `Failed to start httpx process for batch ${batchIndex + 1}: ${
          err.message
        }`
      )
      reject(err)
    })
  })
}

// Export for use
module.exports = {
  filterLivePorts,
  processBatch,
  normalizeForHttpx,
}

const isValidURL = (url) => {
  try {
    new URL(url)
    return true
  } catch (error) {
    return false
  }
}

module.exports = {
  sendStatus,
  runCommand,
  runCommandAsync,
  runCommandWithTimeout,
  stopProcess,
  validateDomain,
  queryDatabase,
  isValidURL,
  parseHttpxOutput,
  chunkArray,
  filterLivePorts,
  GLOBAL_TIMEOUT,
}
