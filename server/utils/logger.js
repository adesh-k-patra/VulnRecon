const winston = require('winston');
const util = require('util');
const fs = require('fs');
const path = require('path');

const { createLogger, format, transports } = winston;

// Define colors
const logColors = {
  error: 'red',
  warn: 'yellow',
  info: 'cyan',
  http: 'magenta',
  debug: 'blue'
};

// Apply colors
winston.addColors(logColors);

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), 'logs');
try {
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
} catch (error) {
  console.warn('Warning: Could not create logs directory. Using console transport only.');
  console.error('Error details:', error.message);
}

const consoleLogFormat = format.printf(({ level, message, timestamp, meta = {} }) => {
  const colorizer = winston.format.colorize();
  const metaString = Object.keys(meta).length ? `\nMETA: ${util.inspect(meta, { depth: null })}` : '';
  const logMessage = `${level.toUpperCase()} [${timestamp}] ${message} ${metaString}\n`;
  return colorizer.colorize(level, logMessage); // Apply color to the whole log
});

// Create transports array based on directory access
const logTransports = [
  // Console transport for development
  new transports.Console({
    format: format.combine(
      format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      consoleLogFormat
    ),
  })
];

// Only add file transports if we have write access to logs directory
try {
  if (fs.existsSync(logsDir) && fs.accessSync(logsDir, fs.constants.W_OK)) {
    logTransports.push(
      new transports.File({
        filename: path.join(logsDir, 'easm-scan-error.log'),
        level: 'error'
      }),
      new transports.File({
        filename: path.join(logsDir, 'easm-scan-combined.log'),
        level: 'info'
      })
    );
  }
} catch (error) {
  console.warn('Warning: Could not access logs directory. Using console transport only.');
  console.error('Error details:', error.message);
}

const logger = createLogger({
  level: 'info',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.json()
  ),
  defaultMeta: { service: 'easm-scan-service' },
  transports: logTransports
});

module.exports = {
  logger
};
