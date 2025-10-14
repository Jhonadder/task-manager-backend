// tasks.routes.js

const express = require('express');
const { protect, adminGuard } = require('../middleware/auth.middleware');
const taskController = require('../controller/task.controller');

/**
 * Función que crea y devuelve el router de tareas.
 * @param {sql.ConnectionPool} dbPool - Pool de conexión a la DB.
 * @returns {express.Router} El router de Express configurado.
 */
module.exports = function(dbPool) {
    const router = express.Router();

    // Inyectar el pool a los controladores (función factory)
    const { 
        getAssignedTasks, 
        getCreatedTasks, 
        getFinishedTasks,
        getAllTasks, 
        createTask, 
        updateTask, 
        deleteTask 
    } = taskController(dbPool);


    // ==========================================================
    // RUTAS PARA USUARIOS COMUNES (AUTENTICADOS)
    // ==========================================================

    // POST /api/tasks: Crear una nueva tarea (Notifica al asignado por email)
    router.post('/', protect, createTask);

    // GET /api/tasks/assigned: Tareas donde el usuario está ASIGNADO
    router.get('/assigned', protect, getAssignedTasks);

    // GET /api/tasks/created: Tareas que el usuario ha CREADO
    router.get('/created', protect, getCreatedTasks);

     // GET /api/tasks/created: Tareas que el usuario ha CREADO
    router.get('/finished', protect, getFinishedTasks);

    // PUT /api/tasks/:id: Modificar tarea (Creador y/o Asignado)
    router.put('/:id', protect, updateTask); 

     // PUT /api/tasks/:id: Modificar tarea (Creador y/o Asignado)
    //router.put('/state/:id', protect, stateTask); 

    // ==========================================================
    // RUTAS PARA ADMINISTRADORES (ADMIN GUARD)
    // ==========================================================

    // GET /api/tasks/all: Lista todas las tareas del sistema
    router.get('/all', protect, adminGuard, getAllTasks); 
    
    // DELETE /api/tasks/:id: Elimina una tarea
    router.delete('/:id', protect, adminGuard, deleteTask);

    // Aquí irían las rutas de ABM de ESTADOS de Tarea, que también usarán adminGuard
    // Ej: router.post('/states', protect, adminGuard, stateController.createState);


    return router;
};