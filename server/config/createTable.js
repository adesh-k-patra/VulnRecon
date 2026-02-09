const pool = require("./db")
const { logger } = require("../utils/logger")

const createTable = async () => {
  const domainsQuery = `
     CREATE TABLE IF NOT EXISTS domains (
         id SERIAL PRIMARY KEY,
         domain VARCHAR(255) NOT NULL,
         domainId VARCHAR(100) UNIQUE,
         findomain JSONB DEFAULT '[]'::jsonb,
         subfinder JSONB DEFAULT '[]'::jsonb,
         naabu JSONB DEFAULT '[]'::jsonb,
         nuclei JSONB DEFAULT '[]'::jsonb,
         httpx JSONB DEFAULT '[]'::jsonb,
         combined JSONB DEFAULT '[]'::jsonb,
         all_results JSONB DEFAULT '[]'::jsonb,
         screenshots JSONB DEFAULT '[]'::jsonb,
         waybackurls JSONB DEFAULT '[]'::jsonb,
         whois JSONB DEFAULT '[]'::jsonb,
         analysis JSONB DEFAULT '[]'::jsonb,
         ai_report JSONB DEFAULT '{}'::jsonb,
         status VARCHAR(50) DEFAULT 'Scanning',
         step INTEGER DEFAULT 0,
         datetime TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
         initiated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
         start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
         end_time TIMESTAMP,
         type VARCHAR(255) NOT NULL
     );
`

  const scansQuery = `
     CREATE TABLE IF NOT EXISTS scans (
         id SERIAL PRIMARY KEY,
         scan_id UUID UNIQUE NOT NULL,
         domain_id INTEGER NOT NULL,
         domain_name VARCHAR(255) NOT NULL,
         scan_type VARCHAR(255) NOT NULL,
         status VARCHAR(50) DEFAULT 'Running',
         step INTEGER DEFAULT 0,
         findomain JSONB DEFAULT '{}'::jsonb,
         subfinder JSONB DEFAULT '{}'::jsonb,
         naabu JSONB DEFAULT '{}'::jsonb,
         nuclei JSONB DEFAULT '{}'::jsonb,
         httpx JSONB DEFAULT '{}'::jsonb,
         combined JSONB DEFAULT '{}'::jsonb,
         all_results JSONB DEFAULT '{}'::jsonb,
         screenshots JSONB DEFAULT '{}'::jsonb,
         waybackurls JSONB DEFAULT '{}'::jsonb,
         whois JSONB DEFAULT '{}'::jsonb,
         analysis JSONB DEFAULT '{}'::jsonb,
         ai_report JSONB DEFAULT '{}'::jsonb,
         created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
         updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
         started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
         completed_at TIMESTAMP,
         duration VARCHAR(255) DEFAULT '',
         user_id VARCHAR(255),
         FOREIGN KEY (domain_id) REFERENCES domains(id) ON DELETE CASCADE
     );
`
  const createIndexQuery = `
     CREATE INDEX IF NOT EXISTS idx_scans_scan_id ON scans(scan_id);
     CREATE INDEX IF NOT EXISTS idx_scans_domain_id ON scans(domain_id);
     CREATE INDEX IF NOT EXISTS idx_scans_user_id ON scans(user_id);
 `

  try {
    await pool.query(domainsQuery)
    logger.info("Domains table created...")

    await pool.query(scansQuery)
    logger.info("Scans table created...")

    await pool.query(createIndexQuery)
    logger.info("Scan table indexes created...")
  } catch (err) {
    logger.error("Error creating database table:", err)
    throw err
  }
}
module.exports = createTable
