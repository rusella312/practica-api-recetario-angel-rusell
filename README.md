#  Recetario API

API REST completa para sistema de recetas con autenticación JWT, pagos y documentación Swagger.

##  Características

-  **Autenticación JWT** con hash seguro de contraseñas
-  **CRUD completo de recetas** con ingredientes y pasos
-  **Sistema de comentarios y calificaciones**
-  **Gestión de pagos y reembolsos**
-  **Documentación Swagger/OpenAPI**
-  **Validación de datos** con express-validator
-  **Seguridad** con helmet, cors y rate limiting
-  **Base de datos MySQL** con Sequelize ORM

##  Requisitos Previos

- Node.js (v14 o superior)
- MySQL (v8.0 o superior)
- npm o yarn

##  Instalación

1. **Clonar el repositorio:**
```bash
git clone <tu-repositorio>
cd recetario-api
```

2. **Instalar dependencias:**
```bash
npm install
```

3. **Configurar variables de entorno:**
```bash
# Copiar archivo de ejemplo
cp .env.example .env

# Editar .env con tus configuraciones
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=recetario2
JWT_SECRET=tu_clave_secreta_super_segura
```

4. **Crear base de datos MySQL:**
```sql
CREATE DATABASE recetario2;
```

5. **Iniciar el servidor:**
```bash
# Desarrollo
npm run dev

# Producción
npm start
```

##  Documentación API

Una vez iniciado el servidor, la documentación completa está disponible en:
- **Swagger UI:** http://localhost:3000/api-docs
- **Health Check:** http://localhost:3000/health

##  Endpoints Principales

### Autenticación
- `POST /api/v1/auth/register` - Registro de usuario
- `POST /api/v1/auth/login` - Inicio de sesión
- `GET /api/v1/auth/profile` - Perfil del usuario
- `PUT /api/v1/auth/profile` - Actualizar perfil

### Recetas
- `GET /api/v1/recetas` - Listar recetas (con filtros)
- `GET /api/v1/recetas/:id` - Obtener receta por ID
- `POST /api/v1/recetas` - Crear nueva receta
- `PUT /api/v1/recetas/:id` - Actualizar receta
- `DELETE /api/v1/recetas/:id` - Eliminar receta

### Interacción
- `POST /api/v1/recetas/:id/comentarios` - Agregar comentario
- `POST /api/v1/recetas/:id/calificar` - Calificar receta

### Pagos
- `POST /api/v1/pagos/checkout` - Iniciar pago
- `GET /api/v1/pagos/historial` - Historial de pagos
- `POST /api/v1/pagos/:id/reembolso` - Solicitar reembolso

##  Autenticación

La API utiliza JWT (JSON Web Tokens) para autenticación. Incluye el token en el header:

```
Authorization: Bearer <tu_token_jwt>
```

##  Modelos de Base de Datos

- **Usuarios:** Gestión de usuarios y suscripciones
- **Recetas:** Recetas con ingredientes y pasos
- **Comentarios:** Sistema de comentarios anidados
- **Calificaciones:** Sistema de calificaciones (1-5 estrellas)
- **Pagos:** Gestión de transacciones
- **Reembolsos:** Sistema de reembolsos

##  Seguridad

- Hash seguro de contraseñas con bcryptjs
- Rate limiting (100 requests/15min por IP)
- Validación de datos de entrada
- CORS configurado
- Helmet para headers de seguridad
- Manejo de errores centralizado

##  Testing

```bash
# Ejemplo de registro
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "nombre": "Juan Pérez",
    "email": "juan@ejemplo.com",
    "password": "123456"
  }'

# Ejemplo de login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "juan@ejemplo.com",
    "password": "123456"
  }'
```

##  Estructura del Proyecto

```
recetario-api/
 config/
    database.js      # Configuración de Sequelize
    swagger.js        # Configuración de Swagger
 models/
    Usuario.js       # Modelo de usuario
    Receta.js        # Modelo de receta
    Comentario.js    # Modelo de comentario
    Calificacion.js  # Modelo de calificación
    Pago.js          # Modelo de pago
    Reembolso.js     # Modelo de reembolso
    index.js          # Relaciones entre modelos
 routes/
    auth.js          # Rutas de autenticación
    recetas.js       # Rutas de recetas
    pagos.js         # Rutas de pagos
 middleware/
    auth.js          # Middleware de autenticación
 server.js            # Servidor principal
 package.json         # Dependencias
 .env                 # Variables de entorno
```

##  Despliegue

1. **Configurar variables de entorno de producción**
2. **Instalar dependencias:** `npm install --production`
3. **Iniciar servidor:** `npm start`

##  Contribución

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

##  Licencia

Este proyecto está bajo la Licencia MIT - ver el archivo [LICENSE](LICENSE) para detalles.

##  Equipo

- **Desarrollador:** Tu Nombre
- **Email:** tu@email.com

---

¡Disfruta cocinando con nuestra API! 
