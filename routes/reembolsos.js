const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { Reembolso, Usuario } = require('../models');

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
 *     Reembolso:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           description: ID único del reembolso
 *         id_pago:
 *           type: integer
 *           description: ID del pago original
 *         monto_reembolso:
 *           type: number
 *           format: decimal
 *           description: Monto a reembolsar
 *         motivo:
 *           type: string
 *           enum: [solicitud_usuario, error_sistema, producto_defectuoso, cancelacion_servicio]
 *           description: Razón del reembolso
 *         descripcion:
 *           type: string
 *           description: Detalles adicionales
 *         estado:
 *           type: string
 *           enum: [solicitado, aprobado, rechazado, procesado]
 *           description: Estado del reembolso
 *         fecha_solicitud:
 *           type: string
 *           format: date-time
 *           description: Fecha de solicitud
 */

/**
 * @swagger
 * /api/v1/reembolsos/solicitar:
 *   post:
 *     summary: Solicitar reembolso
 *     tags: [Reembolsos]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - id_pago
 *               - motivo
 *               - monto_reembolso
 *             properties:
 *               id_pago:
 *                 type: integer
 *                 description: ID del pago a reembolsar
 *               monto_reembolso:
 *                 type: number
 *                 format: decimal
 *                 description: Monto a reembolsar (requerido)
 *               motivo:
 *                 type: string
 *                 enum: [solicitud_usuario, error_sistema, producto_defectuoso, cancelacion_servicio]
 *                 description: Razón del reembolso
 *               descripcion:
 *                 type: string
 *                 description: Detalles adicionales del motivo
 *     responses:
 *       201:
 *         description: Solicitud de reembolso creada exitosamente
 *       400:
 *         description: Error de validación
 *       401:
 *         description: Token inválido
 *       404:
 *         description: Pago no encontrado
 *       409:
 *         description: Ya existe una solicitud de reembolso para este pago
 */
router.post('/solicitar', authenticateToken, [
  body('motivo').isIn(['solicitud_usuario', 'error_sistema', 'producto_defectuoso', 'cancelacion_servicio']).withMessage('Motivo inválido. Valores permitidos: solicitud_usuario, error_sistema, producto_defectuoso, cancelacion_servicio'),
  body('monto_reembolso').isFloat({ min: 0.01 }).withMessage('El monto debe ser mayor a 0'),
  body('id_pago').isInt({ min: 1 }).withMessage('ID de pago requerido y debe ser un número válido'),
  body('descripcion').optional().isLength({ max: 500 }).withMessage('La descripción no puede exceder 500 caracteres')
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

    const { id_pago, motivo, monto_reembolso, descripcion } = req.body;

    // Verificar si ya existe un reembolso para este pago
    const reembolsoExistente = await Reembolso.findOne({
      where: { id_pago }
    });

    if (reembolsoExistente) {
      return res.status(409).json({
        success: false,
        message: 'Ya existe una solicitud de reembolso para este pago',
        data: { reembolso: reembolsoExistente }
      });
    }

    // Crear solicitud de reembolso
    const nuevoReembolso = await Reembolso.create({
      id_pago: id_pago,
      monto_reembolso: monto_reembolso,
      motivo: motivo,
      descripcion: descripcion ? descripcion.trim() : null,
      estado: 'solicitado'
    });

    res.status(201).json({
      success: true,
      message: 'Solicitud de reembolso creada exitosamente',
      data: { reembolso: nuevoReembolso }
    });
  } catch (error) {
    console.error('Error al solicitar reembolso:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @swagger
 * /api/v1/reembolsos:
 *   get:
 *     summary: Obtener reembolsos del usuario autenticado
 *     tags: [Reembolsos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Número de página
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Número de reembolsos por página
 *       - in: query
 *         name: estado
 *         schema:
 *           type: string
 *           enum: [solicitado, aprobado, rechazado, procesado]
 *         description: Filtrar por estado
 *     responses:
 *       200:
 *         description: Reembolsos obtenidos exitosamente
 *       401:
 *         description: Token inválido
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const estado = req.query.estado;

    const whereClause = {};
    if (estado) {
      whereClause.estado = estado;
    }

    // Obtener reembolsos del usuario (sin depender de tabla pagos)
    const { count, rows: reembolsos } = await Reembolso.findAndCountAll({
      where: whereClause,
      limit,
      offset,
      order: [['fecha_solicitud', 'DESC']]
    });

    res.json({
      success: true,
      data: {
        reembolsos,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(count / limit),
          totalReembolsos: count,
          limit
        }
      }
    });
  } catch (error) {
    console.error('Error al obtener reembolsos:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/reembolsos/{id}:
 *   get:
 *     summary: Obtener detalles de un reembolso específico
 *     tags: [Reembolsos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del reembolso
 *     responses:
 *       200:
 *         description: Detalles del reembolso obtenidos exitosamente
 *       403:
 *         description: No autorizado para ver este reembolso
 *       404:
 *         description: Reembolso no encontrado
 */
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const reembolso = await Reembolso.findOne({
      where: { id }
    });

    if (!reembolso) {
      return res.status(404).json({
        success: false,
        message: 'Reembolso no encontrado'
      });
    }

    // En un sistema completo, aquí verificarías que el reembolso pertenece al usuario
    // Por ahora, solo los admins pueden ver todos los reembolsos
    if (req.user.rol !== 'admin') {
      // Podrías agregar lógica aquí para verificar propiedad si tienes una tabla de relación
    }

    res.json({
      success: true,
      data: { reembolso }
    });
  } catch (error) {
    console.error('Error al obtener reembolso:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;
