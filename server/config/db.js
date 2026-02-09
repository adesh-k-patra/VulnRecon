const { Pool } = require("pg")
const { logger } = require("../utils/logger")

const dbConfig = {
  host: process.env.DATABASE_HOST || "54.174.78.55",
  port: process.env.DATABASE_PORT || 80,
  user: "easm_user",
  password: "easm_pass",
  database: process.env.DATABASE_NAME || "recon_db",
  ssl: process.env.SSL || false,
  schema: process.env.SCHEMA || "easm_schema",
  options: `-c search_path=${process.env.SCHEMA || "easm_schema"}`,
}

const pool = new Pool(dbConfig)

pool.on("connect", () => {
  logger.info("Connected to DB with config:", {
    meta: {
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      database: dbConfig.database,
      ssl: dbConfig.ssl,
      schema: dbConfig.schema,
    },
  })

  console.log("✅ Connected to the database")
})

pool.on("error", (err) => {
  logger.error("DB connection error details:", {
    meta: {
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      database: dbConfig.database,
      ssl: dbConfig.ssl,
      schema: dbConfig.schema,
    },
  })
  console.error("❌ Database error", err)
  process.exit(-1)
})

// Migration function to add user_id column
const addUserIdColumn = async () => {
  try {
    // Check if user_id column exists
    const checkColumnQuery = `
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_schema = '${dbConfig.schema}'
            AND table_name = 'domains' 
            AND column_name = 'user_id';
        `

    const result = await pool.query(checkColumnQuery)

    if (result.rows.length === 0) {
      // Add user_id column
      const addColumnQuery = `
                ALTER TABLE ${dbConfig.schema}.domains  
                ADD COLUMN user_id VARCHAR(255);
            `
      await pool.query(addColumnQuery)

      // Index user_id
      const createIndexQuery = `
                CREATE INDEX IF NOT EXISTS idx_domains_user_id 
                ON easm_schema.domains(user_id);
            `
      await pool.query(createIndexQuery)

      logger.info("Added user_id column and index to domains table")
    } else {
      logger.info("user_id column already exists in domains table")
    }
  } catch (error) {
    logger.error("Error adding user_id column:", error)
  }
}

// Run migration on startup
addUserIdColumn()

module.exports = pool
