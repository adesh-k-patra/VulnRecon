const pool = require("../config/db")
const { queryDatabase } = require("./utils")

const schema = pool.options.schema

const getDomainByName = async (domain, userId) => {
  const query = `
            SELECT id, domainid, domain, datetime, status, type, step
            FROM ${schema}.domains
            WHERE domain = $1 AND user_id = $2
            ORDER BY datetime DESC;
        `
  return queryDatabase(query, [domain, userId])
}

const insertNewDomain = async (domainName, domainUuid, scanType, userId) => {
  const query = `
            INSERT INTO ${schema}.domains (domain, domainid, type, datetime, status, step, user_id)
            VALUES ($1, $2, $3, NOW(), 'EASM SCAN', 1, $4)
            RETURNING id, domainid;
        `

  const result = await queryDatabase(query, [
    domainName,
    domainUuid,
    scanType,
    userId,
  ])
  return result[0]
}

const appendToDomainData = async (rowId, jsonbData, columnName) => {
  const query = `
        UPDATE ${schema}.domains
        SET
          ${columnName} = COALESCE(${columnName}, '[]'::jsonb) || $1::jsonb,
          datetime = CURRENT_TIMESTAMP
        WHERE id = $2
    `
  await queryDatabase(query, [JSON.stringify([jsonbData]), rowId])
}

const updateDomainData = async (rowId, jsonbData, columnName) => {
  const query = `
        UPDATE ${schema}.domains
        SET
          ${columnName} = $1::jsonb
        WHERE id = $2
    `
  await queryDatabase(query, [JSON.stringify(jsonbData), rowId])
}

const updateInitiated = async (rowId) => {
  const query = `
        UPDATE ${schema}.domains
        SET
          initiated = CURRENT_TIMESTAMP
        WHERE id = $1
    `
  await queryDatabase(query, [rowId])
}

const updateCompleted = async (rowId) => {
  const query = `
        UPDATE ${schema}.domains
        SET
          status = 'Completed', -- Common to mark as completed here
          -- last_completed = CURRENT_TIMESTAMP
          initiated = CURRENT_TIMESTAMP -- If you want 'initiated' to also reflect completion time
        WHERE id = $1
    `
  await queryDatabase(query, [rowId])
}

const updateType = async (rowId, type) => {
  const query = `
        UPDATE ${schema}.domains
        SET
          type = $2
        WHERE id = $1
    `
  await queryDatabase(query, [rowId, type])
}

const emptyDomainData = async (rowId, columnName) => {
  const query = `
        UPDATE ${schema}.domains
        SET
          ${columnName} = '[]'::jsonb
        WHERE id = $1
    `
  await queryDatabase(query, [rowId])
}

const updateStatus = async (rowId, status, step) => {
  const query = `UPDATE ${schema}.domains SET status = $1, step = $2, datetime = CURRENT_TIMESTAMP WHERE id = $3`
  await queryDatabase(query, [status, step, rowId])
}

module.exports = {
  getDomainByName,
  insertNewDomain,
  appendToDomainData,
  updateDomainData,
  updateInitiated,
  updateCompleted,
  updateType,
  updateStatus,
  emptyDomainData,
}
