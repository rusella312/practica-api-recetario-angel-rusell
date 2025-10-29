const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// Importar configuración de Swagger
const { specs, swaggerUi, swaggerOptions } = require('./config/swagger');

// Importar configuración de base de datos
const { sequelize, testConnection } = require('./config/database');

// Importar modelos para sincronizar
require('./models');

// Importar rutas
const authRoutes = require('./routes/auth');
const recetasRoutes = require('./routes/recetas');
const comentariosRoutes = require('./routes/comentarios');
const suscripcionesRoutes = require('./routes/suscripciones');
const reembolsosRoutes = require('./routes/reembolsos');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware de seguridad
app.use(helmet());

// Configuración de CORS
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://tu-dominio.com'] 
    : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002'],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // límite de 100 requests por IP por ventana de tiempo
  message: {
    success: false,
    message: 'Demasiadas solicitudes desde esta IP, intenta de nuevo más tarde.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/', limiter);

// Middleware para parsing de JSON
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Middleware de logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Ruta de salud
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'API funcionando correctamente',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Configuración de Swagger
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs, swaggerOptions));

// Rutas de la API
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/recetas', recetasRoutes);
app.use('/api/v1/comentarios', comentariosRoutes);
app.use('/api/v1/suscripcion', suscripcionesRoutes);
app.use('/api/v1/reembolsos', reembolsosRoutes);

// Ruta raíz
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Bienvenido a la API de Recetario',
    version: '1.0.0',
    documentation: '/api-docs',
    endpoints: {
      auth: '/api/v1/auth',
      recetas: '/api/v1/recetas',
      comentarios: '/api/v1/comentarios',
      suscripciones: '/api/v1/suscripcion',
      reembolsos: '/api/v1/reembolsos'
    }
  });
});

// Middleware de manejo de errores 404
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint no encontrado',
    path: req.originalUrl
  });
});

// Middleware de manejo de errores global
app.use((error, req, res, next) => {
  console.error('Error global:', error);
  
  res.status(error.status || 500).json({
    success: false,
    message: error.message || 'Error interno del servidor',
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
  });
});

// Función para iniciar el servidor
const startServer = async () => {
  try {
    // Probar conexión a la base de datos
    await testConnection();
    
    // Los modelos están configurados para usar las tablas existentes
    console.log(' Usando tablas existentes de la base de datos');
    
    // Iniciar servidor
    app.listen(PORT, () => {
      console.log(` Servidor ejecutándose en puerto ${PORT}`);
      console.log(` Documentación disponible en: http://localhost:${PORT}/api-docs`);
      console.log(` API disponible en: http://localhost:${PORT}/api/v1`);
      console.log(` Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error(' Error al iniciar el servidor:', error);
    process.exit(1);
  }
};

// Manejo de señales de terminación
process.on('SIGTERM', async () => {
  console.log(' Recibida señal SIGTERM, cerrando servidor...');
  await sequelize.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log(' Recibida señal SIGINT, cerrando servidor...');
  await sequelize.close();
  process.exit(0);
});

// Iniciar servidor
startServer();

module.exports = app;
