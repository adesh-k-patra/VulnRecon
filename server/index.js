const express = require("express")
const dotenv = require("dotenv")
const bodyParser = require("body-parser")
const path = require("path")
const fs = require("fs")
const createTable = require("./config/createTable")
const pool = require("./config/db")
const apiRoutes = require("./routes/scanRoutes")
const { logger } = require("./utils/logger")
const setupSwagger = require("./docs/swagger")
const swaggerUi = require("swagger-ui-express")
const swaggerSpec = require("./swagger.config")
const cors = require("cors")

dotenv.config({ path: path.join(__dirname, ".env") })

const app = express()
const PORT = process.env.PORT || 3000

// middleware
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cors())

app.use((req, res, next) => {
  logger.info(`RECEIVED REQUEST: ${req.method} ${req.originalUrl}`)
  next()
})

app.use((req, res, next) => {
  logger.info(`API Call - ${req.method} ${req.path}`)
  next()
})

setupSwagger(app)

// Swagger UI setup
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec))

app.use("/", apiRoutes)

// Serve Static files from the 'dist' folder (React build Files)

const distPath = path.join(__dirname, "dist")
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath))
} else {
  logger.warn("dist/ folder not found, skipping static file serving")
}

// Serve static files from the 'screenshots' folder

const screenshotsPath = path.join(__dirname, "../screenshots")
app.use("/screenshots", express.static(screenshotsPath))

// Catch-all route to serve React app
app.get("*", (req, res) => {
  const indexPath = path.join(distPath, "index.html")
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath)
  } else {
    res.status(404).json({ message: "Backend running, but no frontend found" })
  }
})

// Database Initialization
;(async () => {
  try {
    console.log("here")
    await createTable()
    logger.info("Database tables initialized successfully", {
      meta: {
        host: pool.options.host,
        port: pool.options.port,
        user: pool.options.user,
        database: pool.options.database,
        ssl: pool.options.ssl,
        schema: pool.options.schema,
      },
    })
  } catch (err) {
    logger.error("Error initializing database tables", {
      error: err,
      meta: {
        host: pool.options.host,
        port: pool.options.port,
        user: pool.options.user,
        database: pool.options.database,
        ssl: pool.options.ssl,
        schema: pool.options.schema,
      },
    })
  }
})()

// Additional path for go based cli tools like nuclie, waybackurls, etc
process.env.PATH += `:${process.env.HOME}/go/bin`

app.listen(PORT, "0.0.0.0", () => {
  logger.info(`EASM Server running on port ${PORT}`)
})
