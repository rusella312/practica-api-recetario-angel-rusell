const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { Comentario, Usuario, Receta } = require('../models');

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
 * /api/v1/comentarios/{id}:
 *   delete:
 *     summary: Eliminar comentario propio
 *     tags: [Comentarios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del comentario
 *     responses:
 *       200:
 *         description: Comentario eliminado exitosamente
 *       403:
 *         description: No autorizado para eliminar este comentario
 *       404:
 *         description: Comentario no encontrado
 */
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const comentario = await Comentario.findOne({
      where: { id, activa: true },
      include: [{
        model: Usuario,
        as: 'usuario',
        attributes: ['id', 'nombre']
      }]
    });

    if (!comentario) {
      return res.status(404).json({
        success: false,
        message: 'Comentario no encontrado'
      });
    }

    // Verificar que el usuario sea el propietario o admin
    if (comentario.id_usuario !== req.user.id && req.user.rol !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'No autorizado para eliminar este comentario'
      });
    }

    // Marcar como inactivo en lugar de eliminar físicamente
    await comentario.update({ activa: false });

    res.json({
      success: true,
      message: 'Comentario eliminado exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar comentario:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/comentarios/{id}:
 *   put:
 *     summary: Actualizar comentario propio
 *     tags: [Comentarios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del comentario
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - comentario
 *             properties:
 *               comentario:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 1000
 *                 description: Nuevo texto del comentario
 *     responses:
 *       200:
 *         description: Comentario actualizado exitosamente
 *       400:
 *         description: Error de validación
 *       403:
 *         description: No autorizado para modificar este comentario
 *       404:
 *         description: Comentario no encontrado
 */
router.put('/:id', authenticateToken, [
  body('comentario').isLength({ min: 1, max: 1000 }).withMessage('El comentario debe tener entre 1 y 1000 caracteres')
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

    const { id } = req.params;
    const { comentario } = req.body;

    const comentarioExistente = await Comentario.findOne({
      where: { id, activa: true }
    });

    if (!comentarioExistente) {
      return res.status(404).json({
        success: false,
        message: 'Comentario no encontrado'
      });
    }

    // Verificar que el usuario sea el propietario o admin
    if (comentarioExistente.id_usuario !== req.user.id && req.user.rol !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'No autorizado para modificar este comentario'
      });
    }

    await comentarioExistente.update({ 
      comentario: comentario.trim() 
    });

    // Recargar con información del usuario
    await comentarioExistente.reload({
      include: [{
        model: Usuario,
        as: 'usuario',
        attributes: ['id', 'nombre']
      }]
    });

    res.json({
      success: true,
      message: 'Comentario actualizado exitosamente',
      data: { comentario: comentarioExistente }
    });
  } catch (error) {
    console.error('Error al actualizar comentario:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;
