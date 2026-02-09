jest.mock('http');
jest.mock('https');

jest.mock('../utils/domainService', () => ({
  getDomainByName: jest.fn(),
  insertNewDomain: jest.fn(),
  updateInitiated: jest.fn(),
  updateType: jest.fn(),
  updateStatus: jest.fn(),
  emptyDomainData: jest.fn(),
  appendToDomainData: jest.fn(),
}));

jest.mock('../utils/processTracker', () => ({
  stopProcess: jest.fn(),
}));

jest.mock('../utils/scanTasks', () => {
  const actualScanTasks = jest.requireActual('../utils/scanTasks');
  return {
    ...actualScanTasks,
    startRecon: jest.fn(),
    proceedWithSubfinder: jest.fn(),
  };
});

jest.mock('../utils/utils', () => {
  const actual = jest.requireActual('../utils/utils');
  return {
    ...actual,
    runCommand: jest.fn(),
    sendStatus: jest.fn(),
    validateDomain: jest.fn(),
    filterLivePorts: jest.fn(),
  };
});

jest.mock('../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const { activeScan, stopScan, checkDomainStatus } = require('../controllers/scanController');
const { getDomainByName, insertNewDomain, updateStatus } = require('../utils/domainService');
const { sendStatus, validateDomain, filterLivePorts, runCommand } = require('../utils/utils');
const { startRecon, runFindomain, runHttpx, runNuclei } = require('../utils/scanTasks');
const { logger } = require('../utils/logger');
const http = require('http');
const https = require('https');

beforeEach(() => {
  jest.clearAllMocks();
});

describe('checkDomainStatus', () => {
  it('should return error if no domain is provided', async () => {
    const req = { query: {} };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await checkDomainStatus(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Domain is required' });
  });

  it('should check status for both http and https protocols', async () => {
    const req = { query: { domain: 'example.com' } };
    const res = { json: jest.fn() };
    const mockResponse = { statusCode: 200, on: jest.fn() };

    http.get.mockImplementation((url, options, callback) => {
      callback(mockResponse);
      return { on: jest.fn() };
    });

    https.get.mockImplementation((url, options, callback) => {
      callback(mockResponse);
      return { on: jest.fn() };
    });

    await checkDomainStatus(req, res);

    expect(http.get).toHaveBeenCalledTimes(1);
    expect(https.get).toHaveBeenCalledTimes(1);
    expect(res.json).toHaveBeenCalledWith([
      { url: 'http://example.com', alive: true },
      { url: 'https://example.com', alive: true },
    ]);
  });
});

describe('stopScan', () => {
    const utils = require('../utils/utils');
    const processTracker = require('../utils/processTracker'); 
    const domainService = require('../utils/domainService');
  
    beforeEach(() => {
        utils.validateDomain.mockReturnValue('example.com');
      });
  
    it('should return an error if no domain is provided', async () => {
      const req = { query: {} };
      const res = {
        write: jest.fn(),
        end: jest.fn(), // FIXED
      };
  
      await stopScan(req, res);
  
      expect(utils.sendStatus).toHaveBeenCalledWith(res, 'stop', 'Missing domain parameter');
    });
  
    it('should handle stopping the scan and update status accordingly', async () => {
      const req = { query: { domain: 'example.com' } };
      const res = {
        write: jest.fn(),
        end: jest.fn(), // FIXED
      };

      utils.validateDomain.mockReturnValue('example.com');
      domainService.getDomainByName.mockResolvedValue([{ id: 1 }]);
      processTracker.stopProcess.mockReturnValue('Process Stopped'); 
      domainService.updateStatus.mockResolvedValue();  
  
      await stopScan(req, res);
  
      expect(domainService.getDomainByName).toHaveBeenCalledWith('example.com');
      expect(processTracker.stopProcess).toHaveBeenCalledWith('example.com');
      expect(domainService.updateStatus).toHaveBeenCalledWith(1, 'Stopped', 8);
      expect(utils.sendStatus).toHaveBeenCalledWith(res, 'stop', 'Process Stopped');
    });
  
    it('should handle errors gracefully', async () => {
      const req = { query: { domain: 'example.com' } };
      const res = {
        write: jest.fn(),
        end: jest.fn(), // FIXED
      };
  
      domainService.getDomainByName.mockRejectedValue(new Error('Database error'));
  
      await stopScan(req, res);
  
      expect(utils.sendStatus).toHaveBeenCalledWith(res, 'stop', 'An error occurred');
    });
  });  

describe('activeScan', () => {
  it('should return error for invalid domain format', async () => {
    const req = { query: { domain: 'invalid_domain_format' } };
    const res = { status: jest.fn().mockReturnThis(), send: jest.fn() };

    validateDomain.mockReturnValue(false);

    await activeScan(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.send).toHaveBeenCalledWith("Invalid domain format. Use 'example.com'.");
  });

  it('should fetch whois data and run reconnaissance tools', async () => {
    const req = { query: { domain: 'example.com', timeout: '5' } };
    const res = {
      setHeader: jest.fn(),
      flushHeaders: jest.fn(),
      sendStatus: jest.fn(),
      end: jest.fn(),
      write: jest.fn(),
    };

    getDomainByName.mockResolvedValue([]);
    insertNewDomain.mockResolvedValue(1);
    validateDomain.mockReturnValue(true);

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,  
      json: jest.fn().mockResolvedValue({
        domain_name: 'example.com',
        domain_registrar: {},
      }),
    });

    await activeScan(req, res);

    console.log("insertNewDomain Calls:", insertNewDomain.mock.calls);
    console.log("startRecon Calls:", startRecon.mock.calls);

    expect(getDomainByName).toHaveBeenCalledWith('example.com');
    expect(insertNewDomain).toHaveBeenCalledWith('example.com', expect.any(String)); 
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('whoxy.com'));
    expect(startRecon).toHaveBeenCalledWith(1, 'example.com', expect.any(Function), res);
  });

  it('should handle errors during active scan', async () => {
    const req = { query: { domain: 'example.com' } };
    const res = { 
      status: jest.fn().mockReturnThis(),
      send: jest.fn(),
      setHeader: jest.fn(), 
      flushHeaders: jest.fn(),
      end: jest.fn(),
    };

    getDomainByName.mockRejectedValue(new Error('Domain not found'));

    await activeScan(req, res);

    console.log("Status calls:", res.status.mock.calls);  
    console.log("Send calls:", res.send.mock.calls);        

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.send).toHaveBeenCalledWith('Error during active scan process.');
  });
});

afterAll(() => {
  global.fetch && delete global.fetch; // or restore if you backed it up
});

describe('runFindomain', () => {
  it('should execute findomain command and process results', async () => {
    const rowId = 1;
    const domain = 'example.com';
    const sendScanStatus = jest.fn();
    const res = { end: jest.fn() };

    runCommand.mockImplementation((cmd, dom, timeout, cb) => {
        cb(null, 'sub1.example.com\nsub2.example.com\n');
      });

    await runFindomain(rowId, domain, sendScanStatus, res);

    expect(runCommand).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });

  it('should handle errors in findomain execution', async () => {
    const rowId = 1;
    const domain = 'example.com';
    const sendScanStatus = jest.fn();
    const res = { end: jest.fn() }; 

    runCommand.mockImplementation((cmd, dom, timeout, cb) => {
        cb(new Error('Execution error'));
      });  

    await runFindomain(rowId, domain, sendScanStatus, res);

    expect(sendScanStatus).toHaveBeenCalledWith('Findomain', 'Failed');
    expect(res.end).toHaveBeenCalled();
  });
});

describe('runHttpx', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });
  
    it('should call runCommand with the correct httpx command', async () => {
      const subdomains = ['sub1.example.com', 'sub2.example.com'];
      const rowId = 1;
      const res = {}; 
  
      const mockOutput = 'http://sub1.example.com\nhttps://sub2.example.com';
      runCommand.mockResolvedValue(mockOutput);
  
      const result = await runHttpx(null, subdomains, rowId);
  
      expect(runCommand).toHaveBeenCalledWith(
        `echo "sub1.example.com\nsub2.example.com" | httpx -status-code -silent`
      );
      expect(result).toBe(mockOutput);
    });
  
    it('should return empty string when there are no subdomains', async () => {
      const subdomains = [];
      const rowId = 1;
  
      runCommand.mockResolvedValue('');
  
      const result = await runHttpx(null, subdomains, rowId);
  
      expect(runCommand).toHaveBeenCalledWith(
        `echo "" | httpx -status-code -silent`
      );
      expect(result).toBe('');
    });
  });  

describe('runNuclei', () => {
    beforeEach(() => {
        jest.clearAllMocks();
      });

  it('should run nuclei scan on live domains', async () => {
    const domain = 'example.com';
    const liveDomains = ['http://sub1.example.com', 'http://sub2.example.com'];
    const rowId = 1;
    const mockSendStatus = jest.fn();

    runCommand.mockResolvedValue('Some vulnerabilities');;

    await runNuclei(domain, liveDomains, rowId, mockSendStatus);

    expect(runCommand).toHaveBeenCalledWith(
        `echo "http://sub1.example.com\nhttp://sub2.example.com" | nuclei -silent`
      );
      expect(mockSendStatus).toHaveBeenCalledWith('Nuclei', 'Completed');
    });

  it('should handle no live domains gracefully', async () => {
    const domain = 'example.com';
    const liveDomains = [];
    const rowId = 1;
    const mockSendStatus = jest.fn();

    await runNuclei(domain, liveDomains, rowId, mockSendStatus);

    expect(mockSendStatus).toHaveBeenCalledWith('Nuclei', 'No Live Domains to Scan');
    expect(runCommand).not.toHaveBeenCalled();
  });
});

