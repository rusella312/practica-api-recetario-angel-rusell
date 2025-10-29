const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { Suscripcion, Usuario } = require('../models');
const { sequelize } = require('../config/database');

const router = express.Router();

// Middleware de autenticación
const authenticateToken = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Token de acceso requerido'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'tu_jwt_secret_muy_seguro_aqui_cambiar_en_produccion');
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Token inválido o expirado'
    });
  }
};

/**
 * @swagger
 * components:
 *   schemas:
 *     Suscripcion:
 *       type: object
 *       properties:
 *         id_suscripcion:
 *           type: integer
 *           description: ID único de la suscripción
 *         nombre_suscripcion:
 *           type: string
 *           description: Nombre del plan de suscripción
 *         costo:
 *           type: number
 *           format: decimal
 *           description: Costo del plan
 */

/**
 * @swagger
 * /api/v1/suscripcion:
 *   get:
 *     summary: Obtener estado de suscripción del usuario
 *     tags: [Suscripciones]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Estado de suscripción obtenido exitosamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     usuario:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: integer
 *                         nombre:
 *                           type: string
 *                         email:
 *                           type: string
 *                         rol:
 *                           type: string
 *                     suscripcionActual:
 *                       type: object
 *                       properties:
 *                         id_suscripcion:
 *                           type: integer
 *                           description: ID de la suscripción activa
 *                         tipo:
 *                           type: string
 *                         nombre:
 *                           type: string
 *                         costo:
 *                           type: number
 *                         activa:
 *                           type: boolean
 *                         fechaInicio:
 *                           type: string
 *                           nullable: true
 *                         fechaFin:
 *                           type: string
 *                           nullable: true
 *                     suscripcionesDisponibles:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id_suscripcion:
 *                             type: integer
 *                           nombre_suscripcion:
 *                             type: string
 *                           costo:
 *                             type: string
 *       401:
 *         description: Token inválido
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    // Obtener información del usuario
    const usuario = await Usuario.findByPk(req.user.id, {
      attributes: ['id', 'nombre', 'email', 'rol']
    });

    if (!usuario) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    // Obtener todas las suscripciones disponibles
    const suscripcionesDisponibles = await Suscripcion.findAll({
      order: [['costo', 'ASC']]
    });

    // Determinar el tipo de suscripción actual basado en el rol del usuario
    let suscripcionActual = {
      id_suscripcion: null,
      tipo: 'basica',
      nombre: 'Básica',
      costo: 0,
      activa: true,
      fechaInicio: null,
      fechaFin: null
    };

    // Si el usuario tiene rol premium, actualizar suscripción
    // También manejar el caso cuando rol está vacío o es null
    const rolUsuario = usuario.rol && usuario.rol.trim() !== '' ? usuario.rol.trim() : 'usuario';
    
    console.log(`Rol del usuario leído de BD: "${usuario.rol}" -> Procesado: "${rolUsuario}"`);
    
    if (rolUsuario === 'premium' || rolUsuario === 'admin') {
      const planPremium = suscripcionesDisponibles.find(s => s.nombre_suscripcion === 'Premium');
      if (planPremium) {
        suscripcionActual = {
          id_suscripcion: planPremium.id_suscripcion,
          tipo: 'premium',
          nombre: 'Premium',
          costo: parseFloat(planPremium.costo),
          activa: true,
          fechaInicio: null, // Se puede agregar fecha si tienes tabla de suscripciones_usuarios
          fechaFin: null
        };
      }
    } else {
      // Si es básico, asignar el ID de la suscripción básica
      const planBasico = suscripcionesDisponibles.find(s => s.nombre_suscripcion === 'Básica');
      if (planBasico) {
        suscripcionActual.id_suscripcion = planBasico.id_suscripcion;
      }
    }

    res.json({
      success: true,
      data: {
        usuario: {
          id: usuario.id,
          nombre: usuario.nombre,
          email: usuario.email,
          rol: rolUsuario // Mostrar el rol procesado
        },
        suscripcionActual,
        suscripcionesDisponibles
      }
    });
  } catch (error) {
    console.error('Error al obtener suscripción:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/suscripcion/iniciar:
 *   post:
 *     summary: Activar suscripción para el usuario
 *     tags: [Suscripciones]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - tipo_suscripcion
 *             properties:
 *               tipo_suscripcion:
 *                 type: string
 *                 enum: [basica, premium]
 *                 description: Tipo de suscripción a activar
 *               duracion_dias:
 *                 type: integer
 *                 default: 30
 *                 description: Duración de la suscripción en días
 *     responses:
 *       201:
 *         description: Suscripción iniciada exitosamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     suscripcion:
 *                       type: object
 *                       properties:
 *                         id_suscripcion:
 *                           type: integer
 *                           description: ID de la suscripción activada
 *                         tipo:
 *                           type: string
 *                         nombre:
 *                           type: string
 *                         costo:
 *                           type: number
 *                         fechaInicio:
 *                           type: string
 *                         fechaFin:
 *                           type: string
 *                         duracionDias:
 *                           type: integer
 *                         usuarioId:
 *                           type: integer
 *                     usuario:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: integer
 *                         nombre:
 *                           type: string
 *                         email:
 *                           type: string
 *                         rol:
 *                           type: string
 *       400:
 *         description: Error de validación
 *       401:
 *         description: Token inválido
 */
router.post('/iniciar', authenticateToken, [
  body('tipo_suscripcion').isIn(['basica', 'premium']).withMessage('Tipo de suscripción inválido'),
  body('duracion_dias').optional().isInt({ min: 1, max: 365 }).withMessage('Duración debe ser entre 1 y 365 días')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Errores de validación',
        errors: errors.array()
      });
    }

    const { tipo_suscripcion, duracion_dias = 30 } = req.body;

    // Obtener el usuario actual para ver su rol antes de actualizar
    const usuarioActual = await Usuario.findByPk(req.user.id, {
      attributes: ['id', 'rol']
    });

    // Obtener información de la suscripción
    const suscripcion = await Suscripcion.findOne({
      where: { nombre_suscripcion: tipo_suscripcion === 'premium' ? 'Premium' : 'Básica' }
    });

    if (!suscripcion) {
      return res.status(404).json({
        success: false,
        message: 'Tipo de suscripción no encontrado'
      });
    }

    // Calcular fechas
    const fechaInicio = new Date();
    const fechaFin = new Date(fechaInicio.getTime() + (duracion_dias * 24 * 60 * 60 * 1000));

    // Actualizar el rol del usuario usando SQL directo (más confiable)
    const nuevoRol = tipo_suscripcion === 'premium' ? 'premium' : 'usuario';
    
    console.log(`Actualizando usuario ${req.user.id} de "${usuarioActual.rol}" a "${nuevoRol}"`);
    
    // Usar SQL directo para asegurar que se actualice
    const [result] = await sequelize.query(
      `UPDATE usuarios SET rol = ? WHERE id = ?`,
      {
        replacements: [nuevoRol, req.user.id]
      }
    );
    
    console.log(`Resultado del UPDATE:`, result);

    // Recargar el usuario para verificar que se actualizó correctamente
    const usuarioActualizado = await Usuario.findByPk(req.user.id, {
      attributes: ['id', 'nombre', 'email', 'rol']
    });

    res.status(201).json({
      success: true,
      message: 'Suscripción iniciada exitosamente',
      data: {
        suscripcion: {
          id_suscripcion: suscripcion.id_suscripcion,
          tipo: tipo_suscripcion,
          nombre: suscripcion.nombre_suscripcion,
          costo: suscripcion.costo,
          fechaInicio,
          fechaFin,
          duracionDias: duracion_dias,
          usuarioId: req.user.id
        },
        usuario: {
          id: usuarioActualizado.id,
          nombre: usuarioActualizado.nombre,
          email: usuarioActualizado.email,
          rol: usuarioActualizado.rol
        }
      }
    });
  } catch (error) {
    console.error('Error al iniciar suscripción:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @swagger
 * /api/v1/suscripcion/planes:
 *   get:
 *     summary: Obtener todos los planes de suscripción disponibles
 *     tags: [Suscripciones]
 *     responses:
 *       200:
 *         description: Planes de suscripción obtenidos exitosamente
 */
router.get('/planes', async (req, res) => {
  try {
    const planes = await Suscripcion.findAll({
      order: [['costo', 'ASC']]
    });

    res.json({
      success: true,
      data: { planes }
    });
  } catch (error) {
    console.error('Error al obtener planes:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;
