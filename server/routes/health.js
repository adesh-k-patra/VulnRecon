const express = require('express');
const router = express.Router();
const os = require('os');

router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    cpu: {
      loadavg: os.loadavg(),
      cpus: os.cpus().length
    },
    nuclei: {
      templates_path: process.env.NUCLEI_TEMPLATES_PATH || '/app/nuclei-templates',
      version: process.env.NUCLEI_VERSION || 'v3.1.4'
    }
  });
});

module.exports = router; 