const axios = require('axios');
const jwt = require('jsonwebtoken');
const jwksClient = require('jwks-rsa');

const KEYCLOAK_CONFIG = {
  realm: 'italos',
  authServerUrl: 'https://auth.italos.io',
  clientId: 'italos-local',
  clientSecret: 'GkYwfHCf0Gwu5H7HCEozFVc1inLu84ns',
};

// JWKS client to verify tokens
const client = jwksClient({
  jwksUri: `${KEYCLOAK_CONFIG.authServerUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/certs`,
  cache: true,
  rateLimit: true,
});

// Get the signing key
const getKey = (header, callback) => {
  client.getSigningKey(header.kid, (err, key) => {
    if (err) return callback(err);
    const signingKey = key.getPublicKey();
    callback(null, signingKey);
  });
};

// Verify access token
const verifyToken = async (token) => {
  return new Promise((resolve, reject) => {
    jwt.verify(token, getKey, {
      algorithms: ['RS256'],
      issuer: `${KEYCLOAK_CONFIG.authServerUrl}/realms/${KEYCLOAK_CONFIG.realm}`,
    }, (err, decoded) => {
      if (err) return reject(err);
      resolve(decoded);
    });
  });
};

// Middleware to protect routes
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ 
        error: 'No token provided',
        authUrl: `${KEYCLOAK_CONFIG.authServerUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/auth?client_id=${KEYCLOAK_CONFIG.clientId}&redirect_uri=${encodeURIComponent(req.headers.origin || 'https://console.italos.io/')}&response_type=code`
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = await verifyToken(token);

    // Add user info to request
    req.user = decoded;
    next();
  } catch (error) {
    console.error('Auth error:', error);
    res.status(401).json({ 
      error: 'Invalid token',
      authUrl: `${KEYCLOAK_CONFIG.authServerUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/auth?client_id=${KEYCLOAK_CONFIG.clientId}&redirect_uri=${encodeURIComponent(req.headers.origin || 'https://console.italos.io/')}&response_type=code`
    });
  }
};

// Role-based middleware creator
const requireRoles = (roles) => {
  return async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
      }

      const token = authHeader.split(' ')[1];
      const decoded = await verifyToken(token);

      // Check required roles
      const userRoles = decoded.realm_access?.roles || [];
      const hasRequiredRole = roles.some(role => userRoles.includes(role));

      if (!hasRequiredRole) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      req.user = decoded;
      next();
    } catch (error) {
      console.error('Auth error:', error);
      res.status(401).json({ error: 'Invalid token' });
    }
  };
};

// Introspect token
const introspectToken = async (token) => {
  try {
    const params = new URLSearchParams();
    params.append('token', token);
    params.append('client_id', KEYCLOAK_CONFIG.clientId);
    params.append('client_secret', KEYCLOAK_CONFIG.clientSecret);

    const response = await axios.post(
      `${KEYCLOAK_CONFIG.authServerUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/token/introspect`,
      params,
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );

    return response.data;
  } catch (error) {
    console.error('Token introspection failed:', error);
    throw error;
  }
};

module.exports = {
  protect,
  requireRoles,
  introspectToken,
  KEYCLOAK_CONFIG,
}; 