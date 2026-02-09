const jwt = require("jsonwebtoken")
const jwksClient = require("jwks-rsa")

const client = jwksClient({
  jwksUri: "https://auth.italos.io/realms/italos/protocol/openid-connect/certs",
  cache: true,
  rateLimit: true,
})

const validateToken = (req, res, next) => {
  // Trust the API Gateway's validation for regular requests
  if (req.user) {
    req.userId = req.user.email
    return next()
  }

  // For EventSource requests, check token from query parameter
  // const token = req.query.token
  // if (!token) {
  //   return res.status(401).json({ message: "No token provided" })
  // }

  // // Verify the token
  // const options = {
  //   audience: "account",
  //   issuer: "https://auth.italos.io/realms/italos",
  // }

  // jwt.verify(
  //   token,
  //   (header, callback) => {
  //     client.getSigningKey(header.kid, (err, key) => {
  //       if (err) return callback(err)
  //       const signingKey = key.getPublicKey()
  //       callback(null, signingKey)
  //     })
  //   },
  //   options,
  //   (err, decoded) => {
  //     if (err) {
  //       return res.status(401).json({ message: "Invalid token", err })
  //     }
  //     req.user = decoded
  //     req.userId = req.user.email
  //     next()
  //   }
  // )

  req.userId = "vishnuraj.k.v0@gmail.com"
  return next()
}

module.exports = {
  validateToken,
}
