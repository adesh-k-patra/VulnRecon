const request = require('supertest');
const express = require('express');
const router = require('../routes/scanRoutes');
const domainController = require('../controllers/domainController');
const scanController = require('../controllers/scanController');

jest.mock('../controllers/domainController');
jest.mock('../controllers/scanController');

const app = express();
app.use(express.json());
app.use('/', router);

describe('scanRoutes.js - Full Integration Coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /health', () => {
    it('should respond with status ok and timestamp', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual(expect.objectContaining({ status: 'ok' }));
      expect(res.body).toHaveProperty('timestamp');
    });
  });

  describe('POST /active-scan', () => {
    it('should start active scan with valid params', async () => {
      scanController.activeScan.mockImplementation((req, res) => res.sendStatus(200));
      const res = await request(app).post('/active-scan?domain=example.com&timeout=5');
      expect(scanController.activeScan).toHaveBeenCalled();
      expect(res.status).toBe(200);
    });

    it('should handle missing domain param', async () => {
      scanController.activeScan.mockImplementation((req, res) => res.status(400).send('Invalid domain'));
      const res = await request(app).post('/active-scan');
      expect(scanController.activeScan).toHaveBeenCalled();
      expect(res.status).toBe(400);
    });

    it('should handle invalid timeout value', async () => {
      scanController.activeScan.mockImplementation((req, res) => res.status(400).json({ error: 'Invalid timeout' }));
      const res = await request(app).post('/active-scan?domain=example.com&timeout=abc');
      expect(scanController.activeScan).toHaveBeenCalled();
      expect(res.status).toBe(400);
    });
  });

  describe('PUT /stop-scan', () => {
    it('should call stopScan controller and respond with message', async () => {
      scanController.stopScan.mockImplementation((req, res) => res.status(200).json({ message: 'Scan stopped' }));
      const res = await request(app).put('/stop-scan');
      expect(scanController.stopScan).toHaveBeenCalled();
      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Scan stopped');
    });
  });

  describe('GET /check-domain', () => {
    it('should return domain status', async () => {
      scanController.checkDomainStatus.mockImplementation((req, res) => res.status(200).json({ status: 'done' }));
      const res = await request(app).get('/check-domain');
      expect(scanController.checkDomainStatus).toHaveBeenCalled();
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('done');
    });
  });

  describe('GET /domain/all', () => {
    it('should return list of all domains', async () => {
      domainController.all.mockImplementation((req, res) => res.status(200).json({ domains: ['a.com'] }));
      const res = await request(app).get('/domain/all');
      expect(domainController.all).toHaveBeenCalled();
      expect(res.status).toBe(200);
      expect(res.body.domains).toContain('a.com');
    });
  });

  describe('GET /domain/:domainId', () => {
    it('should return domain data by ID', async () => {
      domainController.get.mockImplementation((req, res) => res.status(200).json({ domain: 'example.com' }));
      const res = await request(app).get('/domain/123');
      expect(domainController.get).toHaveBeenCalled();
      expect(res.status).toBe(200);
      expect(res.body.domain).toBe('example.com');
    });

    it('should return 404 for invalid route', async () => {
      const res = await request(app).get('/domain/');
      expect(res.status).toBe(404); // Invalid route
    });
  });

  describe('PUT /domain/:domainId', () => {
    it('should update domain with valid body', async () => {
      domainController.update.mockImplementation((req, res) => res.status(200).json({ message: 'Updated' }));
      const res = await request(app)
        .put('/domain/123')
        .send({ columnName: 'nuclei', jsonbData: { vuln: 'xss' } });
      expect(domainController.update).toHaveBeenCalled();
      expect(res.status).toBe(200);
    });

    it('should return 400 if body is missing required fields', async () => {
      domainController.update.mockImplementation((req, res) => res.status(400).json({ error: 'Invalid input' }));
      const res = await request(app).put('/domain/123').send({});
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /domain/:domainId', () => {
    it('should delete domain and return updated list', async () => {
      domainController.delete.mockImplementation((req, res) => res.status(200).json([{ domainid: '789' }]));
      const res = await request(app).delete('/domain/123');
      expect(domainController.delete).toHaveBeenCalled();
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('should return 404 for missing domainId', async () => {
      const res = await request(app).delete('/domain/');
      expect(res.status).toBe(404);
    });
  });

  describe('GET /stopScan', () => {
    it('should stop a scan using query param', async () => {
      domainController.stopScan.mockImplementation((req, res) => res.status(200).json({ message: 'Scan stopped' }));
      const res = await request(app).get('/stopScan?domain=example.com');
      expect(domainController.stopScan).toHaveBeenCalled();
      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Scan stopped');
    });
  });

  describe('500 Error Simulation', () => {
    it('should handle unexpected errors gracefully', async () => {
      scanController.checkDomainStatus.mockImplementation((req, res) => {
        throw new Error('Unexpected server error');
      });

      const res = await request(app).get('/check-domain');
      expect(res.status).toBe(500); // Only works if you have express error middleware
    });
  });
});
