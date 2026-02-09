const pool = require("../config/db")
// const runningProcesses = require("../utils/processTracker");
const { updateDomainData } = require("../utils/domainService")
const { v4: uuidv4 } = require("uuid")

exports.create = async (req, res) => {
  const { domain } = req.body
  const userId = req.userId

  if (!domain) {
    return res.status(400).json({ error: "Domain is required." })
  }

  try {
    const existingDomain = await pool.query(
      `SELECT id, domainid FROM domains WHERE domain = $1  AND user_id = $2`,
      [domain, userId]
    )

    if (existingDomain.rows.length > 0) {
      return res.status(409).json({
        error: `Domain '${domain}' already exists for this user..`,
        existingDomainId: existingDomain.rows[0].domainid,
      })
    }

    const domainId = uuidv4()

    const query = `
            INSERT INTO domains (domain, domainId, status, step, initiated, user_id)
            VALUES ($1, $2, 'Queued', 0, CURRENT_TIMESTAMP, $3)
            RETURNING *;
        `
    const result = await pool.query(query, [domain, domainId, userId])

    res.status(201).json({
      message: "Domain added successfully. Scan will be queued.",
      domain: result.rows[0],
    })
  } catch (err) {
    console.error("Error creating domain:", err)
    res.status(500).json({ error: "Failed to create domain." })
  }
}

exports.all = async (req, res) => {
  try {
    const userId = req.userId
    const query = `
        SELECT 
            *
        FROM domains 
        WHERE user_id = $1`
    const result = await pool.query(query, [userId])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: `No domain exist for this user` })
    }

    res.status(200).json(result.rows)
  } catch (err) {
    console.error("Failed to fetch domain details:", err)
    res.status(500).json({ error: "Failed to fetch domain details." })
  }
}

exports.get = async (req, res) => {
  const { domainId } = req.params
  const userId = req.userId

  if (!domainId) {
    return res.status(400).json({ error: "Domain ID is required." })
  }

  try {
    const query = `
        SELECT 
            *
        FROM domains
        WHERE domainid = $1 AND user_id = $2
        `
    const result = await pool.query(query, [domainId, userId])

    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ error: `No details found for domain: ${domainId}` })
    }

    res.status(200).json(result.rows[0])
  } catch (err) {
    console.error("Failed to fetch domain details:", err)
    res.status(500).json({ error: "Failed to fetch domain details." })
  }
}

exports.update = async (req, res) => {
  const { domainId } = req.params
  const userId = req.userId
  const { jsonbData, columnName } = req.body

  console.log("Updating domain data:", { domainId, jsonbData, columnName })

  if (!domainId) {
    return res.status(400).json({ error: "Domain ID is required." })
  }

  if (!jsonbData) {
    return res.status(400).json({ error: "jsonbData is required." })
  }

  try {
    await updateDomainData(domainId, jsonbData, columnName)

    const query = `
            SELECT 
                *
            FROM domains
            WHERE id = $1 AND user_id = $2
        `
    const result = await pool.query(query, [domainId, userId])

    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ error: `Domain with ID: ${domainId} not found after update.` })
    }

    res.status(200).json({
      message: "Domain data updated successfully.",
      domain: result.rows[0],
    })
  } catch (error) {
    console.error("Error updating domain data:", error)
    res.status(500).json({
      error: "Failed to update domain data. An internal server error occurred.",
    })
  }
}

exports.delete = async (req, res) => {
  const { domainId } = req.params
  const userId = req.userId

  if (!domainId) {
    return res.status(400).json({ error: "Domain ID is required." })
  }

  try {
    // Delete the domain with the given domainId
    const deleteQuery = `DELETE FROM domains WHERE domainid = $1 AND user_id = $2`
    const deleteResult = await pool.query(deleteQuery, [domainId, userId])

    // Check if the domain was deleted
    if (deleteResult.rowCount === 0) {
      return res
        .status(404)
        .json({ error: `No domain found with ID: ${domainId}` })
    } // else deletion successful

    // Now fetch remaining domains and return them

    // Fetch all remaining domains
    const selectQuery = `SELECT * FROM domains WHERE user_id = $1`
    const selectResult = await pool.query(selectQuery, [userId])

    // Check if there are no domains left
    if (selectResult.rows.length === 0) {
      return res.status(404).json({ error: `No domains exist.` })
    }

    // Respond with the remaining domains
    return res.status(200).json(selectResult.rows)
  } catch (err) {
    console.error("Failed to delete domain or fetch remaining domains:", err)
    res
      .status(500)
      .json({ error: "An error occurred while processing your request." })
  }
}
