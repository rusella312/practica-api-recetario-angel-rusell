const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');

// Modelo de Usuario
const Usuario = sequelize.define('Usuario', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: {
      notEmpty: true,
      len: [2, 100]
    }
  },
  email: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true
    }
  },
  password: {
    type: DataTypes.STRING(255),
    allowNull: false,
    validate: {
      len: [6, 255]
    }
  },
  rol: {
    type: DataTypes.STRING(50),
    allowNull: false,
    defaultValue: 'usuario'
  },
  activo: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'usuarios',
  timestamps: true,
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  hooks: {
    beforeCreate: async (usuario) => {
      if (usuario.password) {
        usuario.password = await bcrypt.hash(usuario.password, 10);
      }
    },
    beforeUpdate: async (usuario) => {
      if (usuario.changed('password')) {
        usuario.password = await bcrypt.hash(usuario.password, 10);
      }
    }
  }
});

// Modelo de Etiquetas
const Etiqueta = sequelize.define('Etiqueta', {
  id_etiqueta: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre_etiqueta: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: {
      notEmpty: true,
      len: [2, 100]
    }
  }
}, {
  tableName: 'etiquetas',
  timestamps: false
});

// Modelo de Ingredientes
const Ingrediente = sequelize.define('Ingrediente', {
  id_ingrediente: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre_ingrediente: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: {
      notEmpty: true,
      len: [2, 100]
    }
  }
}, {
  tableName: 'ingredientes',
  timestamps: false
});

// Modelo de Suscripciones
const Suscripcion = sequelize.define('Suscripcion', {
  id_suscripcion: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre_suscripcion: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: {
      notEmpty: true,
      len: [2, 100]
    }
  },
  costo: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0.00,
    validate: {
      min: 0
    }
  }
}, {
  tableName: 'suscripciones',
  timestamps: false
});

// Modelo de Receta (asumiendo que existe una tabla principal de recetas)
const Receta = sequelize.define('Receta', {
  id_receta: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  titulo: {
    type: DataTypes.STRING(200),
    allowNull: false,
    validate: {
      notEmpty: true,
      len: [3, 200]
    }
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  tiempo_preparacion: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'Tiempo en minutos'
  },
  porciones: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 1
  },
  dificultad: {
    type: DataTypes.ENUM('facil', 'medio', 'dificil'),
    defaultValue: 'facil'
  },
  imagen: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  activa: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  id_usuario: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'usuarios',
      key: 'id'
    }
  }
}, {
  tableName: 'recetas',
  timestamps: true,
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
});

// Modelo de RecetaIngredientes (tabla de relación)
const RecetaIngrediente = sequelize.define('RecetaIngrediente', {
  id_receta: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'recetas',
      key: 'id_receta'
    }
  },
  id_ingrediente: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'ingredientes',
      key: 'id_ingrediente'
    }
  },
  cantidad: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    validate: {
      min: 0
    }
  },
  unidad_medida: {
    type: DataTypes.STRING(50),
    allowNull: false,
    validate: {
      notEmpty: true
    }
  }
}, {
  tableName: 'receta_ingredientes',
  timestamps: false,
  indexes: [
    {
      unique: true,
      fields: ['id_receta', 'id_ingrediente']
    }
  ]
});

// Modelo de RecetaEtiquetas (tabla de relación)
const RecetaEtiqueta = sequelize.define('RecetaEtiqueta', {
  id_receta: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'recetas',
      key: 'id_receta'
    }
  },
  id_etiqueta: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'etiquetas',
      key: 'id_etiqueta'
    }
  }
}, {
  tableName: 'receta_etiquetas',
  timestamps: false,
  indexes: [
    {
      unique: true,
      fields: ['id_receta', 'id_etiqueta']
    }
  ]
});

// Modelo de RecetaPasos
const RecetaPaso = sequelize.define('RecetaPaso', {
  id_paso: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_receta: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'recetas',
      key: 'id_receta'
    }
  },
  numero_paso: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      min: 1
    }
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: false,
    validate: {
      notEmpty: true
    }
  }
}, {
  tableName: 'receta_pasos',
  timestamps: false
});

// Modelo de Comentarios
const Comentario = sequelize.define('Comentario', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_receta: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'recetas',
      key: 'id_receta'
    }
  },
  id_usuario: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'usuarios',
      key: 'id'
    }
  },
  comentario: {
    type: DataTypes.TEXT,
    allowNull: false,
    validate: {
      notEmpty: true,
      len: [1, 1000]
    }
  },
  fecha_comentario: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  activo: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'comentarios',
  timestamps: false
});

// Modelo de Calificaciones
const Calificacion = sequelize.define('Calificacion', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_receta: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'recetas',
      key: 'id_receta'
    }
  },
  id_usuario: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'usuarios',
      key: 'id'
    }
  },
  calificacion: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      min: 1,
      max: 5
    }
  },
  fecha_calificacion: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'calificaciones',
  timestamps: false,
  indexes: [
    {
      unique: true,
      fields: ['id_receta', 'id_usuario']
    }
  ]
});

// Modelo de Pagos (asumiendo que existe)
const Pago = sequelize.define('Pago', {
  id_pago: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  monto: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    validate: {
      min: 0
    }
  },
  moneda: {
    type: DataTypes.STRING(3),
    defaultValue: 'USD',
    validate: {
      len: [3, 3]
    }
  },
  estado: {
    type: DataTypes.ENUM('pendiente', 'completado', 'cancelado', 'reembolsado'),
    defaultValue: 'pendiente'
  },
  metodo_pago: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  referencia: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  id_usuario: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'usuarios',
      key: 'id'
    }
  }
}, {
  tableName: 'pagos',
  timestamps: true,
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
});

// Modelo de Reembolsos
const Reembolso = sequelize.define('Reembolso', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_pago: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  monto_reembolso: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    validate: {
      min: 0
    }
  },
  motivo: {
    type: DataTypes.ENUM('solicitud_usuario', 'error_sistema', 'producto_defectuoso', 'cancelacion_servicio'),
    allowNull: false
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  estado: {
    type: DataTypes.ENUM('solicitado', 'aprobado', 'rechazado', 'procesado'),
    defaultValue: 'solicitado'
  },
  fecha_solicitud: {
    type: DataTypes.DATE,
    allowNull: true
  },
  fecha_procesamiento: {
    type: DataTypes.DATE,
    allowNull: true
  },
  referencia_reembolso: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  notas_administrador: {
    type: DataTypes.TEXT,
    allowNull: true
  }
}, {
  tableName: 'reembolsos',
  timestamps: false
});

// Definir relaciones
// Usuario tiene muchas recetas
Usuario.hasMany(Receta, { foreignKey: 'id_usuario', as: 'recetas' });
Receta.belongsTo(Usuario, { foreignKey: 'id_usuario', as: 'usuario' });

// Usuario tiene muchos comentarios
Usuario.hasMany(Comentario, { foreignKey: 'id_usuario', as: 'comentarios' });
Comentario.belongsTo(Usuario, { foreignKey: 'id_usuario', as: 'usuario' });

// Usuario tiene muchas calificaciones
Usuario.hasMany(Calificacion, { foreignKey: 'id_usuario', as: 'calificaciones' });
Calificacion.belongsTo(Usuario, { foreignKey: 'id_usuario', as: 'usuario' });

// Usuario tiene muchos pagos (comentado porque la tabla pagos no existe)
// Usuario.hasMany(Pago, { foreignKey: 'id_usuario', as: 'pagos' });
// Pago.belongsTo(Usuario, { foreignKey: 'id_usuario', as: 'usuario' });

// Receta tiene muchos comentarios
Receta.hasMany(Comentario, { foreignKey: 'id_receta', as: 'comentarios' });
Comentario.belongsTo(Receta, { foreignKey: 'id_receta', as: 'receta' });

// Receta tiene muchas calificaciones
Receta.hasMany(Calificacion, { foreignKey: 'id_receta', as: 'calificaciones' });
Calificacion.belongsTo(Receta, { foreignKey: 'id_receta', as: 'receta' });

// Receta tiene muchos pasos
Receta.hasMany(RecetaPaso, { foreignKey: 'id_receta', as: 'pasos' });
RecetaPaso.belongsTo(Receta, { foreignKey: 'id_receta', as: 'receta' });

// Relaciones muchos a muchos: Receta <-> Ingrediente
Receta.belongsToMany(Ingrediente, { 
  through: RecetaIngrediente, 
  foreignKey: 'id_receta',
  otherKey: 'id_ingrediente',
  as: 'ingredientes' 
});
Ingrediente.belongsToMany(Receta, { 
  through: RecetaIngrediente, 
  foreignKey: 'id_ingrediente',
  otherKey: 'id_receta',
  as: 'recetas' 
});

// Relaciones muchos a muchos: Receta <-> Etiqueta
Receta.belongsToMany(Etiqueta, { 
  through: RecetaEtiqueta, 
  foreignKey: 'id_receta',
  otherKey: 'id_etiqueta',
  as: 'etiquetas' 
});
Etiqueta.belongsToMany(Receta, { 
  through: RecetaEtiqueta, 
  foreignKey: 'id_etiqueta',
  otherKey: 'id_receta',
  as: 'recetas' 
});

// Pago tiene muchos reembolsos (comentado porque la tabla pagos no existe)
// Pago.hasMany(Reembolso, { foreignKey: 'id_pago', as: 'reembolsos' });
// Reembolso.belongsTo(Pago, { foreignKey: 'id_pago', as: 'pago' });

module.exports = {
  Usuario,
  Etiqueta,
  Ingrediente,
  Suscripcion,
  Receta,
  RecetaIngrediente,
  RecetaEtiqueta,
  RecetaPaso,
  Comentario,
  Calificacion,
  Pago,
  Reembolso
};