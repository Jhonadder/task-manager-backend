// server.js
require('dotenv').config(); // Carga las variables del archivo .env
const express = require('express');
const cors = require('cors'); // Necesario para permitir peticiones desde el Front-end
const { connectDB } = require('./db');
const { startTaskScheduler } = require('./services/scheduler.service'); // Importación del scheduler

// Importar las rutas que necesitan el pool de DB
const authRoutes = require('./routes/auth.routes');
const tasksRoutes = require('./routes/tasks.routes'); 
const usersRoutes = require('./routes/users.routes');

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware esencial
app.use(cors()); // Permite el acceso desde el Front-end React
app.use(express.json()); // Para procesar JSON en las peticiones

// ==========================================================
// RUTA DE PRUEBA
// ==========================================================
app.get('/api/test', (req, res) => {
    res.json({ message: "API funcionando correctamente!" });
});

// ==========================================================
// INICIO DEL SERVIDOR Y CONEXIÓN A LA BASE DE DATOS
// ==========================================================

async function startServer() {
    // 1. Intentar conectar a la base de datos SQL Server
    const dbPool = await connectDB();

    // 2. Integrar las rutas y pasar el pool de conexión
    app.use('/api/auth', authRoutes(dbPool)); 
    app.use('/api/tasks', tasksRoutes(dbPool)); 
    app.use('/api/users', usersRoutes(dbPool));
    // 3. Iniciar el servicio de programación de tareas (notificaciones de vencimiento)
    // Esto lo hace después de que la conexión a la DB está lista.
    startTaskScheduler(dbPool); 

    // 4. Iniciar el servidor Express
    app.listen(PORT, () => {
        console.log(`🚀 Servidor Express escuchando en http://localhost:${PORT}`);
    });
}

startServer();
