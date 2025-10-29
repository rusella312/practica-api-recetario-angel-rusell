const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { Receta, Usuario, Ingrediente, Etiqueta, RecetaIngrediente, RecetaEtiqueta, RecetaPaso, Comentario, Calificacion } = require('../models');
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
 *     Receta:
 *       type: object
 *       required:
 *         - titulo
 *         - ingredientes
 *         - instrucciones
 *       properties:
 *         id:
 *           type: integer
 *           description: ID único de la receta
 *         titulo:
 *           type: string
 *           description: Título de la receta
 *         descripcion:
 *           type: string
 *           description: Descripción de la receta
 *         ingredientes:
 *           type: string
 *           description: Lista de ingredientes
 *         instrucciones:
 *           type: string
 *           description: Instrucciones de preparación
 *         tiempoPreparacion:
 *           type: integer
 *           description: Tiempo de preparación en minutos
 *         porciones:
 *           type: integer
 *           description: Número de porciones
 *         dificultad:
 *           type: string
 *           enum: [facil, medio, dificil]
 *           description: Nivel de dificultad
 *         categoria:
 *           type: string
 *           description: Categoría de la receta
 *         imagen:
 *           type: string
 *           description: URL de la imagen
 */

/**
 * @swagger
 * /api/v1/recetas:
 *   get:
 *     summary: Obtener todas las recetas
 *     tags: [Recetas]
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
 *         description: Número de recetas por página
 *       - in: query
 *         name: categoria
 *         schema:
 *           type: string
 *         description: Filtrar por categoría
 *     responses:
 *       200:
 *         description: Lista de recetas obtenida exitosamente
 */
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const categoria = req.query.categoria;

    const whereClause = { activa: true };
    if (categoria) {
      whereClause.categoria = categoria;
    }

    const { count, rows: recetas } = await Receta.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: Usuario,
          as: 'usuario',
          attributes: ['id', 'nombre']
        },
        {
          model: Ingrediente,
          as: 'ingredientes',
          through: { attributes: ['cantidad', 'unidad_medida'] },
          required: false
        },
        {
          model: RecetaPaso,
          as: 'pasos',
          required: false,
          separate: true,
          order: [['numero_paso', 'ASC']]
        }
      ],
      limit,
      offset,
      order: [['createdAt', 'DESC']]
    });

    res.json({
      success: true,
      data: {
        recetas,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(count / limit),
          totalRecetas: count,
          limit
        }
      }
    });
  } catch (error) {
    console.error('Error al obtener recetas:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/recetas/{id}:
 *   get:
 *     summary: Obtener receta por ID
 *     tags: [Recetas]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la receta
 *     responses:
 *       200:
 *         description: Receta obtenida exitosamente
 *       404:
 *         description: Receta no encontrada
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const receta = await Receta.findOne({
      where: { id_receta: id, activa: true },
      include: [
        {
          model: Usuario,
          as: 'usuario',
          attributes: ['id', 'nombre']
        },
        {
          model: Ingrediente,
          as: 'ingredientes',
          through: { attributes: ['cantidad', 'unidad_medida'] },
          required: false
        },
        {
          model: RecetaPaso,
          as: 'pasos',
          required: false,
          separate: true,
          order: [['numero_paso', 'ASC']]
        }
      ]
    });

    if (!receta) {
      return res.status(404).json({
        success: false,
        message: 'Receta no encontrada'
      });
    }

    res.json({
      success: true,
      data: { receta }
    });
  } catch (error) {
    console.error('Error al obtener receta:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/recetas:
 *   post:
 *     summary: Crear nueva receta
 *     tags: [Recetas]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Receta'
 *     responses:
 *       201:
 *         description: Receta creada exitosamente
 *       400:
 *         description: Error de validación
 *       401:
 *         description: Token inválido
 */
router.post('/', authenticateToken, [
  body('titulo').trim().isLength({ min: 3 }).withMessage('El título debe tener al menos 3 caracteres'),
  body('ingredientes').notEmpty().withMessage('Los ingredientes son requeridos'),
  body('instrucciones').notEmpty().withMessage('Las instrucciones son requeridas'),
  body('tiempoPreparacion').optional().isInt({ min: 1 }).withMessage('El tiempo debe ser un número positivo'),
  body('porciones').optional().isInt({ min: 1 }).withMessage('Las porciones deben ser un número positivo'),
  body('dificultad').optional().isIn(['facil', 'medio', 'dificil']).withMessage('Dificultad inválida')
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

    const recetaData = {
      titulo: req.body.titulo,
      descripcion: req.body.descripcion || null,
      tiempo_preparacion: req.body.tiempoPreparacion || req.body.tiempo_preparacion || null,
      porciones: req.body.porciones || null,
      dificultad: req.body.dificultad || 'facil',
      categoria: req.body.categoria || null,
      imagen: req.body.imagen || null,
      id_usuario: req.user.id
    };

    // Crear la receta
    const receta = await Receta.create(recetaData);

    // Procesar ingredientes si vienen como array
    if (req.body.ingredientes_array && Array.isArray(req.body.ingredientes_array)) {
      for (const ingredienteData of req.body.ingredientes_array) {
        // Buscar o crear el ingrediente
        let [ingrediente] = await Ingrediente.findOrCreate({
          where: { nombre_ingrediente: ingredienteData.nombre.trim() },
          defaults: { nombre_ingrediente: ingredienteData.nombre.trim() }
        });

        // Crear la relación en receta_ingredientes
        await RecetaIngrediente.create({
          id_receta: receta.id_receta,
          id_ingrediente: ingrediente.id_ingrediente,
          cantidad: ingredienteData.cantidad || 0,
          unidad_medida: ingredienteData.unidad_medida || 'unidades'
        });
      }
    }

    // Procesar pasos si vienen como array
    if (req.body.pasos && Array.isArray(req.body.pasos)) {
      for (let i = 0; i < req.body.pasos.length; i++) {
        const pasoData = req.body.pasos[i];
        await RecetaPaso.create({
          id_receta: receta.id_receta,
          numero_paso: pasoData.numero_paso || (i + 1),
          descripcion: pasoData.descripcion || pasoData
        });
      }
    } else if (req.body.instrucciones) {
      // Si viene como texto, dividirlo en pasos automáticamente
      const instruccionesTexto = req.body.instrucciones;
      const pasosArray = instruccionesTexto.split(/\n|\.\s+/).filter(p => p.trim().length > 0);
      
      for (let i = 0; i < pasosArray.length; i++) {
        await RecetaPaso.create({
          id_receta: receta.id_receta,
          numero_paso: i + 1,
          descripcion: pasosArray[i].trim()
        });
      }
    }

    // Recargar receta con relaciones
    await receta.reload({
      include: [
        { model: Usuario, as: 'usuario', attributes: ['id', 'nombre'] },
        { model: Ingrediente, as: 'ingredientes', through: { attributes: ['cantidad', 'unidad_medida'] } },
        { model: RecetaPaso, as: 'pasos', order: [['numero_paso', 'ASC']] }
      ]
    });

    res.status(201).json({
      success: true,
      message: 'Receta creada exitosamente',
      data: { receta }
    });
  } catch (error) {
    console.error('Error al crear receta:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/recetas/{id}:
 *   put:
 *     summary: Actualizar receta
 *     tags: [Recetas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la receta
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Receta'
 *     responses:
 *       200:
 *         description: Receta actualizada exitosamente
 *       403:
 *         description: No autorizado para modificar esta receta
 *       404:
 *         description: Receta no encontrada
 */
router.put('/:id', authenticateToken, [
  body('titulo').optional().trim().isLength({ min: 3 }).withMessage('El título debe tener al menos 3 caracteres'),
  body('tiempoPreparacion').optional().isInt({ min: 1 }).withMessage('El tiempo debe ser un número positivo'),
  body('porciones').optional().isInt({ min: 1 }).withMessage('Las porciones deben ser un número positivo'),
  body('dificultad').optional().isIn(['facil', 'medio', 'dificil']).withMessage('Dificultad inválida')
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

    const receta = await Receta.findOne({
      where: { id_receta: id, activa: true }
    });

    if (!receta) {
      return res.status(404).json({
        success: false,
        message: 'Receta no encontrada'
      });
    }

    // Verificar que el usuario sea el propietario o admin
    if (receta.id_usuario !== req.user.id && req.user.rol !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'No autorizado para modificar esta receta'
      });
    }

    // Actualizar campos básicos de la receta
    const updateData = {
      titulo: req.body.titulo,
      descripcion: req.body.descripcion,
      tiempo_preparacion: req.body.tiempoPreparacion || req.body.tiempo_preparacion,
      porciones: req.body.porciones,
      dificultad: req.body.dificultad,
      categoria: req.body.categoria,
      imagen: req.body.imagen
    };

    // Eliminar campos undefined
    Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);

    await receta.update(updateData);

    // Actualizar ingredientes si se proporcionan
    if (req.body.ingredientes_array && Array.isArray(req.body.ingredientes_array)) {
      // Eliminar ingredientes existentes
      await RecetaIngrediente.destroy({ where: { id_receta: receta.id_receta } });

      // Crear nuevos ingredientes
      for (const ingredienteData of req.body.ingredientes_array) {
        let [ingrediente] = await Ingrediente.findOrCreate({
          where: { nombre_ingrediente: ingredienteData.nombre.trim() },
          defaults: { nombre_ingrediente: ingredienteData.nombre.trim() }
        });

        await RecetaIngrediente.create({
          id_receta: receta.id_receta,
          id_ingrediente: ingrediente.id_ingrediente,
          cantidad: ingredienteData.cantidad || 0,
          unidad_medida: ingredienteData.unidad_medida || 'unidades'
        });
      }
    }

    // Actualizar pasos si se proporcionan
    if (req.body.pasos && Array.isArray(req.body.pasos)) {
      // Eliminar pasos existentes
      await RecetaPaso.destroy({ where: { id_receta: receta.id_receta } });

      // Crear nuevos pasos
      for (let i = 0; i < req.body.pasos.length; i++) {
        const pasoData = req.body.pasos[i];
        await RecetaPaso.create({
          id_receta: receta.id_receta,
          numero_paso: pasoData.numero_paso || (i + 1),
          descripcion: pasoData.descripcion || pasoData
        });
      }
    } else if (req.body.instrucciones) {
      // Si viene como texto, eliminar pasos existentes y crear nuevos
      await RecetaPaso.destroy({ where: { id_receta: receta.id_receta } });
      
      const instruccionesTexto = req.body.instrucciones;
      const pasosArray = instruccionesTexto.split(/\n|\.\s+/).filter(p => p.trim().length > 0);
      
      for (let i = 0; i < pasosArray.length; i++) {
        await RecetaPaso.create({
          id_receta: receta.id_receta,
          numero_paso: i + 1,
          descripcion: pasosArray[i].trim()
        });
      }
    }

    // Recargar receta con relaciones
    await receta.reload({
      include: [
        { model: Usuario, as: 'usuario', attributes: ['id', 'nombre'] },
        { model: Ingrediente, as: 'ingredientes', through: { attributes: ['cantidad', 'unidad_medida'] } },
        { model: RecetaPaso, as: 'pasos', order: [['numero_paso', 'ASC']] }
      ]
    });

    res.json({
      success: true,
      message: 'Receta actualizada exitosamente',
      data: { receta }
    });
  } catch (error) {
    console.error('Error al actualizar receta:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/recetas/{id}:
 *   delete:
 *     summary: Eliminar receta
 *     tags: [Recetas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la receta
 *     responses:
 *       200:
 *         description: Receta eliminada exitosamente
 *       403:
 *         description: No autorizado para eliminar esta receta
 *       404:
 *         description: Receta no encontrada
 */
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const receta = await Receta.findOne({
      where: { id_receta: id, activa: true }
    });

    if (!receta) {
      return res.status(404).json({
        success: false,
        message: 'Receta no encontrada'
      });
    }

    // Verificar que el usuario sea el propietario o admin
    if (receta.id_usuario !== req.user.id && req.user.rol !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'No autorizado para eliminar esta receta'
      });
    }

    await receta.update({ activa: false });

    res.json({
      success: true,
      message: 'Receta eliminada exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar receta:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/recetas/search:
 *   get:
 *     summary: Buscar recetas por nombre o ingrediente
 *     tags: [Recetas]
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *         description: Término de búsqueda (nombre o ingrediente)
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
 *         description: Número de recetas por página
 *     responses:
 *       200:
 *         description: Resultados de búsqueda obtenidos exitosamente
 *       400:
 *         description: Parámetro de búsqueda requerido
 */
router.get('/search', async (req, res) => {
  try {
    const { q, page = 1, limit = 10 } = req.query;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'El término de búsqueda debe tener al menos 2 caracteres'
      });
    }

    const offset = (page - 1) * limit;
    const searchTerm = `%${q.trim()}%`;

    const { count, rows: recetas } = await Receta.findAndCountAll({
      where: {
        activa: true,
        [sequelize.Op.or]: [
          { titulo: { [sequelize.Op.like]: searchTerm } },
          { descripcion: { [sequelize.Op.like]: searchTerm } },
          { ingredientes: { [sequelize.Op.like]: searchTerm } }
        ]
      },
      include: [
        {
          model: Usuario,
          as: 'usuario',
          attributes: ['id', 'nombre']
        },
        {
          model: Ingrediente,
          as: 'ingredientes',
          through: { attributes: ['cantidad', 'unidad_medida'] },
          required: false
        },
        {
          model: RecetaPaso,
          as: 'pasos',
          required: false,
          separate: true,
          order: [['numero_paso', 'ASC']]
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['createdAt', 'DESC']]
    });

    res.json({
      success: true,
      data: {
        recetas,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(count / limit),
          totalRecetas: count,
          limit: parseInt(limit),
          searchTerm: q
        }
      }
    });
  } catch (error) {
    console.error('Error en búsqueda:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/recetas/filter:
 *   get:
 *     summary: Filtrar recetas por etiqueta o categoría
 *     tags: [Recetas]
 *     parameters:
 *       - in: query
 *         name: etiqueta
 *         schema:
 *           type: string
 *         description: Filtrar por nombre de etiqueta
 *       - in: query
 *         name: categoria
 *         schema:
 *           type: string
 *         description: Filtrar por categoría
 *       - in: query
 *         name: dificultad
 *         schema:
 *           type: string
 *           enum: [facil, medio, dificil]
 *         description: Filtrar por dificultad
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
 *         description: Número de recetas por página
 *     responses:
 *       200:
 *         description: Recetas filtradas obtenidas exitosamente
 */
router.get('/filter', async (req, res) => {
  try {
    const { etiqueta, categoria, dificultad, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = { activa: true };
    let includeClause = [
      {
        model: Usuario,
        as: 'usuario',
        attributes: ['id', 'nombre']
      },
      {
        model: Ingrediente,
        as: 'ingredientes',
        through: { attributes: ['cantidad', 'unidad_medida'] },
        required: false
      },
      {
        model: RecetaPaso,
        as: 'pasos',
        required: false,
        separate: true,
        order: [['numero_paso', 'ASC']]
      }
    ];

    // Filtrar por categoría
    if (categoria) {
      whereClause.categoria = categoria;
    }

    // Filtrar por dificultad
    if (dificultad) {
      whereClause.dificultad = dificultad;
    }

    // Filtrar por etiqueta
    if (etiqueta) {
      includeClause.push({
        model: Etiqueta,
        as: 'etiquetas',
        where: { nombre_etiqueta: etiqueta },
        through: { attributes: [] }
      });
    }

    const { count, rows: recetas } = await Receta.findAndCountAll({
      where: whereClause,
      include: includeClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['createdAt', 'DESC']],
      distinct: true // Importante para contar correctamente con JOINs
    });

    res.json({
      success: true,
      data: {
        recetas,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(count / limit),
          totalRecetas: count,
          limit: parseInt(limit),
          filters: { etiqueta, categoria, dificultad }
        }
      }
    });
  } catch (error) {
    console.error('Error en filtros:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/recetas/{id}/calificar:
 *   post:
 *     summary: Calificar una receta
 *     tags: [Recetas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la receta
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - calificacion
 *             properties:
 *               calificacion:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *                 description: Calificación de 1 a 5 estrellas
 *     responses:
 *       201:
 *         description: Calificación creada exitosamente
 *       400:
 *         description: Error de validación
 *       401:
 *         description: Token inválido
 *       404:
 *         description: Receta no encontrada
 */
router.post('/:id/calificar', authenticateToken, [
  body('calificacion').isInt({ min: 1, max: 5 }).withMessage('La calificación debe ser entre 1 y 5')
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
    const { calificacion } = req.body;

    // Verificar que la receta existe
    const receta = await Receta.findOne({
      where: { id_receta: id, activa: true }
    });

    if (!receta) {
      return res.status(404).json({
        success: false,
        message: 'Receta no encontrada'
      });
    }

    // Verificar si el usuario ya calificó esta receta
    const calificacionExistente = await Calificacion.findOne({
      where: { id_receta: id, id_usuario: req.user.id }
    });

    if (calificacionExistente) {
      // Actualizar calificación existente
      await calificacionExistente.update({ calificacion });
      
      res.json({
        success: true,
        message: 'Calificación actualizada exitosamente',
        data: { calificacion: calificacionExistente }
      });
    } else {
      // Crear nueva calificación
      const nuevaCalificacion = await Calificacion.create({
        id_receta: id,
        id_usuario: req.user.id,
        calificacion
      });

      res.status(201).json({
        success: true,
        message: 'Calificación creada exitosamente',
        data: { calificacion: nuevaCalificacion }
      });
    }
  } catch (error) {
    console.error('Error al calificar:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/recetas/{id}/comentar:
 *   post:
 *     summary: Comentar una receta
 *     tags: [Recetas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la receta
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
 *                 description: Texto del comentario
 *     responses:
 *       201:
 *         description: Comentario creado exitosamente
 *       400:
 *         description: Error de validación
 *       401:
 *         description: Token inválido
 *       404:
 *         description: Receta no encontrada
 */
router.post('/:id/comentar', authenticateToken, [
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

    // Verificar que la receta existe
    const receta = await Receta.findOne({
      where: { id_receta: id, activa: true }
    });

    if (!receta) {
      return res.status(404).json({
        success: false,
        message: 'Receta no encontrada'
      });
    }

    // Crear comentario
    const nuevoComentario = await Comentario.create({
      id_receta: id,
      id_usuario: req.user.id,
      comentario: comentario.trim()
    });

    // Incluir información del usuario en la respuesta
    await nuevoComentario.reload({
      include: [{
        model: Usuario,
        as: 'usuario',
        attributes: ['id', 'nombre']
      }]
    });

    res.status(201).json({
      success: true,
      message: 'Comentario creado exitosamente',
      data: { comentario: nuevoComentario }
    });
  } catch (error) {
    console.error('Error al comentar:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

/**
 * @swagger
 * /api/v1/recetas/{id}/comentarios:
 *   get:
 *     summary: Obtener comentarios de una receta
 *     tags: [Recetas]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la receta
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
 *         description: Número de comentarios por página
 *     responses:
 *       200:
 *         description: Comentarios obtenidos exitosamente
 *       404:
 *         description: Receta no encontrada
 */
router.get('/:id/comentarios', async (req, res) => {
  try {
    const { id } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    // Verificar que la receta existe
    const receta = await Receta.findOne({
      where: { id_receta: id, activa: true }
    });

    if (!receta) {
      return res.status(404).json({
        success: false,
        message: 'Receta no encontrada'
      });
    }

    const { count, rows: comentarios } = await Comentario.findAndCountAll({
      where: { id_receta: id, activa: true },
      include: [{
        model: Usuario,
        as: 'usuario',
        attributes: ['id', 'nombre']
      }],
      limit,
      offset,
      order: [['fecha_comentario', 'DESC']]
    });

    res.json({
      success: true,
      data: {
        comentarios,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(count / limit),
          totalComentarios: count,
          limit
        }
      }
    });
  } catch (error) {
    console.error('Error al obtener comentarios:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;
