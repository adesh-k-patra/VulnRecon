const pool = require("../config/db")
const { v4: uuidv4 } = require("uuid")
const { queryDatabase } = require("./utils")
const { SCAN_STATES } = require("./scanStateManager")

const schema = pool.options.schema

const createScan = async (domainId, domainName, userId, scanType = "EASM") => {
  const scanId = uuidv4()
  const query = `
    INSERT INTO ${schema}.scans (scan_id, domain_id, domain_name, scan_type, status, step, created_at, started_at, user_id)
    VALUES ($1, $2, $3, $4, 'Running', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, $5)
    RETURNING *
  `
  const result = await queryDatabase(query, [
    scanId,
    domainId,
    domainName,
    scanType,
    userId,
  ])
  return result[0]
}

const getScanById = async (scanId, userId = null) => {
  let query = `SELECT * FROM ${schema}.scans WHERE scan_id = $1`
  let params = [scanId]

  if (userId) {
    query += ` AND user_id = $2`
    params.push(userId)
  }

  const result = await queryDatabase(query, params)
  return result[0]
}

const getScansByDomain = async (domainId, userId = null) => {
  let query = `SELECT * FROM ${schema}.scans WHERE domain_id = $1`
  let params = [domainId]

  if (userId) {
    query += ` AND user_id = $2`
    params.push(userId)
  }

  query += ` ORDER BY created_at DESC`

  const result = await queryDatabase(query, params)
  return result
}

const getScansByUser = async (userId) => {
  const query = `SELECT * FROM ${schema}.scans WHERE user_id = $1 ORDER BY created_at DESC`
  const result = await queryDatabase(query, [userId])
  return result
}

const appendToScanData = async (scanId, jsonbData, columnName) => {
  const query = `
    UPDATE ${schema}.scans
    SET
      ${columnName} = COALESCE(${columnName}, '[]'::jsonb) || $1::jsonb,
      updated_at = CURRENT_TIMESTAMP
    WHERE scan_id = $2
  `
  await queryDatabase(query, [JSON.stringify([jsonbData]), scanId])
}

const updateScanJsonbData = async (scanId, jsonbData, columnName) => {
  const query = `
    UPDATE ${schema}.scans
    SET
      ${columnName} = $1::jsonb,
      updated_at = CURRENT_TIMESTAMP
    WHERE scan_id = $2
  `
  await queryDatabase(query, [JSON.stringify(jsonbData), scanId])
}

const updateScanDbStatus = async (scanId, status, step = null) => {
  let query, params

  if (step !== null) {
    query = `
      UPDATE ${schema}.scans
      SET status = $1, step = $2, updated_at = CURRENT_TIMESTAMP
      WHERE scan_id = $3
    `
    params = [status, step, scanId]
  } else {
    query = `
      UPDATE ${schema}.scans
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE scan_id = $2
    `
    params = [status, scanId]
  }

  await queryDatabase(query, params)
}

const completeScan = async (scanId, status = SCAN_STATES.COMPLETED) => {
  const query = `
    UPDATE ${schema}.scans
    SET status = $1, completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE scan_id = $2
  `
  await queryDatabase(query, [status, scanId])
}

const emptyScanData = async (scanId, columnName) => {
  const query = `
    UPDATE ${schema}.scans
    SET ${columnName} = '[]'::jsonb, updated_at = CURRENT_TIMESTAMP
    WHERE scan_id = $1
  `
  await queryDatabase(query, [scanId])
}

const getScanStats = async (scanId) => {
  const query = `
    SELECT 
      scan_id,
      domain_name,
      status,
      step,
      created_at,
      started_at,
      completed_at,
      updated_at,
      (
        COALESCE(jsonb_array_length(findomain), 0) +
        COALESCE(jsonb_array_length(subfinder), 0) +
        COALESCE(jsonb_array_length(naabu), 0) +
        COALESCE(jsonb_array_length(nuclei), 0) +
        COALESCE(jsonb_array_length(httpx), 0) +
        COALESCE(jsonb_array_length(waybackurls), 0)
      ) as total_results,
      COALESCE(jsonb_array_length(findomain), 0) as findomain_count,
      COALESCE(jsonb_array_length(subfinder), 0) as subfinder_count,
      COALESCE(jsonb_array_length(naabu), 0) as naabu_count,
      COALESCE(jsonb_array_length(nuclei), 0) as nuclei_count,
      COALESCE(jsonb_array_length(httpx), 0) as httpx_count,
      COALESCE(jsonb_array_length(waybackurls), 0) as waybackurls_count
    FROM ${schema}.scans 
    WHERE scan_id = $1
  `
  const result = await queryDatabase(query, [scanId])
  return result[0]
}

const deleteScan = async (scanId, userId = null) => {
  let query = `DELETE FROM ${schema}.scans WHERE scan_id = $1`
  let params = [scanId]

  if (userId) {
    query += ` AND user_id = $2`
    params.push(userId)
  }

  await queryDatabase(query, params)
}

module.exports = {
  createScan,
  getScanById,
  getScansByDomain,
  getScansByUser,
  appendToScanData,
  updateScanJsonbData,
  updateScanDbStatus,
  completeScan,
  emptyScanData,
  getScanStats,
  deleteScan,
}
