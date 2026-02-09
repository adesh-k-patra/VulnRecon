const swaggerJsDoc = require('swagger-jsdoc')
const swaggerUi = require('swagger-ui-express')


//swagger options
const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: "EASMScan API",
            version: "1.0.0",
            description: 'API documentation for the EASMScan service that handles reconnaissance, scanning, and domain management..',
        },
        servers: [
            {
                url: `http://localhost:${process.env.port}`,
                description: 'EASMScan Microservice'
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT'  // Optional, can be "JWT" or any other token format
                }
            }
        },

        schemas: {
            ErrorResponse: {
                type: 'object',
                properties: {
                    error: {    
                        type: 'string',
                        description: 'Error message description'
                    }
                }
            }
        },
        security: [
            {
                bearerAuth: [] // Apply Bearer Authentication globally to all endpoints
            }
        ]
       
    },
    apis: ['./routes/*.js'], // PATH toh API Docs
}

const swaggerDocs = swaggerJsDoc(swaggerOptions)

function setupSwagger(app) {
    app.get('/swagger-json', (req, res) => {
      res.json(swaggerDocs);
    });
  
    app.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerDocs));
  }

module.exports = setupSwagger;