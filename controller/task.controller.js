// task.controller.js

const { sql } = require('../db');
const notificationService = require('../services/notification.service'); // Nuevo servicio

/**
 * Factoría para crear el controlador e inyectar dependencias.
 */
module.exports = function(dbPool) {

    // ==========================================================
    // LECTURA DE TAREAS (Usuarios Comunes y Administradores)
    // ==========================================================

    /** Obtiene tareas asignadas al usuario logueado. */
    const getAssignedTasks = async (req, res) => {
        try {
            const userId = req.user.id;
            const request = dbPool.request();
            const result = await request
                .input('UsuarioID', sql.Int, userId)
                .query(`
                    SELECT T.*, E.NombreEstado, C.Nombre as CreadorNombre, A.Nombre as AsignadoNombre
                    FROM Tareas T
                    JOIN EstadosTarea E ON T.EstadoID = E.EstadoID
                    JOIN Usuarios C ON T.CreadorID = C.UsuarioID
                    JOIN Usuarios A ON T.AsignadoID = A.UsuarioID
                    WHERE T.AsignadoID = @UsuarioID and T.EstadoID !=3
                    ORDER BY T.FechaVencimiento DESC;
                `);
            res.json(result.recordset);
        } catch (err) {
            console.error('SQL Error fetching assigned tasks:', err.message);
            res.status(500).json({ message: 'Error fetching assigned tasks.' });
        }
    };

    /** Obtiene tareas creadas por el usuario logueado. */
    const getCreatedTasks = async (req, res) => {
        try {
            const userId = req.user.id;
            const request = dbPool.request();
            const result = await request
                .input('UsuarioID', sql.Int, userId)
                .query(`
                    SELECT T.*, E.NombreEstado, C.Nombre as CreadorNombre, A.Nombre as AsignadoNombre
                    FROM Tareas T
                    JOIN EstadosTarea E ON T.EstadoID = E.EstadoID
                    JOIN Usuarios C ON T.CreadorID = C.UsuarioID
                    JOIN Usuarios A ON T.AsignadoID = A.UsuarioID
                    WHERE T.CreadorID = @UsuarioID  and T.EstadoID !=3
                    ORDER BY T.FechaCreacion DESC;
                `);
            res.json(result.recordset);
        } catch (err) {
            console.error('SQL Error fetching created tasks:', err.message);
            res.status(500).json({ message: 'Error fetching created tasks.' });
        }
    };

    /** Obtiene tareas asignadas al usuario logueado. */
    const getFinishedTasks = async (req, res) => {
        try {
            const userId = req.user.id;
            const request = dbPool.request();
            const result = await request
                .input('UsuarioID', sql.Int, userId)
                .query(`
                    SELECT T.*, E.NombreEstado, C.Nombre as CreadorNombre, A.Nombre as AsignadoNombre
                    FROM Tareas T
                    JOIN EstadosTarea E ON T.EstadoID = E.EstadoID
                    JOIN Usuarios C ON T.CreadorID = C.UsuarioID
                    JOIN Usuarios A ON T.AsignadoID = A.UsuarioID
                    WHERE (T.AsignadoID = @UsuarioID or T.CreadorID = @UsuarioID) and T.EstadoID = 3 
                    ORDER BY T.FechaVencimiento DESC;
                `);
            res.json(result.recordset);
        } catch (err) {
            console.error('SQL Error fetching assigned tasks:', err.message);
            res.status(500).json({ message: 'Error fetching assigned tasks.' });
        }
    };

    /** Obtiene todas las tareas (Solo Administrador). */
    const getAllTasks = async (req, res) => {
        try {
            const result = await dbPool.request().query(`
                SELECT T.*, E.NombreEstado, C.Nombre as CreadorNombre, A.Nombre as AsignadoNombre
                FROM Tareas T
                JOIN EstadosTarea E ON T.EstadoID = E.EstadoID
                JOIN Usuarios C ON T.CreadorID = C.UsuarioID
                JOIN Usuarios A ON T.AsignadoID = A.UsuarioID
                ORDER BY T.FechaVencimiento DESC;
            `);
            res.json(result.recordset);
        } catch (err) {
            console.error('SQL Error fetching all tasks:', err.message);
            res.status(500).json({ message: 'Error fetching all tasks.' });
        }
    };


    // ==========================================================
    // CREACIÓN Y MODIFICACIÓN (CRUD)
    // ==========================================================

    /** Crea una nueva tarea y notifica al usuario asignado. */
    const createTask = async (req, res) => {
        const { Titulo, Descripcion, AsignadoID, FechaVencimiento, EstadoID = 1 } = req.body;
        const CreadorID = req.user.id; // Obtenido del JWT

        if (!Titulo || !AsignadoID || !FechaVencimiento) {
            return res.status(400).json({ message: 'Missing required fields: Title, Assigned User, Due Date.' });
        }

        try {
            const request = dbPool.request();
            
        //console.log('🔍 BACKEND - Fecha recibida:', FechaVencimiento);
        
        // FORMATO ESPECÍFICO para SQL Server que fuerza hora local
        const [datePart, timePart] = FechaVencimiento.split('T');
        const sqlDateTimeString = `${datePart} ${timePart}:00`;
        
        //console.log('🔍 BACKEND - Fecha para SQL:', sqlDateTimeString);

        // SOLUCIÓN: Usar un stored procedure o formato específico
        const insertResult = await request
            .input('Titulo', sql.NVarChar(150), Titulo)
            .input('Descripcion', sql.NVarChar(sql.MAX), Descripcion)
            .input('CreadorID', sql.Int, CreadorID)
            .input('AsignadoID', sql.Int, AsignadoID)
            .input('FechaVencimiento', sql.NVarChar(50), sqlDateTimeString) // Enviar como string
            .input('EstadoID', sql.Int, EstadoID)
            .query(`
                INSERT INTO Tareas (CreadorID, AsignadoID, EstadoID, Titulo, Descripcion, FechaVencimiento, FechaCreacion)
                OUTPUT INSERTED.TareaID 
                VALUES (@CreadorID, @AsignadoID, @EstadoID, @Titulo, @Descripcion, 
                        CONVERT(DATETIME, @FechaVencimiento, 120),  -- Formato 120 = 'yyyy-mm-dd hh:mi:ss'
                        GETDATE());
            `);
        
        const TareaID = insertResult.recordset[0].TareaID;

        // Verificar qué se guardó
        const verifyResult = await dbPool.request()
            .input('TareaID', sql.Int, TareaID)
            .query('SELECT FechaVencimiento FROM Tareas WHERE TareaID = @TareaID');
        
        //console.log('🔍 BACKEND - Fecha guardada en BD:', verifyResult.recordset[0].FechaVencimiento);
        
            // ------------------------------------------------------------------------------------------------
            // NOTIFICACIÓN POR EMAIL
            // ------------------------------------------------------------------------------------------------
            // Buscar datos del usuario asignado para enviar el email
            const userResult = await dbPool.request()
                .input('UsuarioID', sql.Int, AsignadoID)
                .query("SELECT Email, Nombre FROM Usuarios WHERE UsuarioID = @UsuarioID");
            
            const assignedUser = userResult.recordset[0];

            if (assignedUser) {
                 // Notificar al usuario asignado
                 //console.log('log de req:',req.user);
                 
                await notificationService.notifyTaskCreation({
                    TareaID,
                    Titulo,
                    Descripcion,
                    FechaVencimiento,
                    assignedUserEmail: assignedUser.Email,
                    assignedUserName: assignedUser.Nombre,
                    // Se asume que el nombre del creador puede ser buscado o incluido en el token para ser más eficiente
                    creatorName: req.user.nombre || 'System User' 
                });
            }

            res.status(201).json({ message: 'Task created successfully and assigned user notified.', TareaID });

        } catch (err) {
            console.error('SQL Error creating task:', err.message);
            res.status(500).json({ message: 'Server error creating task.' });
        }
    };

    /** Actualiza una tarea, verificando permisos (creador O asignado). */
const updateTask = async (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    const userId = req.user.id;
    const userRole = req.user.rol;

    try {
        // 1. Verificar permisos
        const checkPermission = await dbPool.request()
            .input('TareaID', sql.Int, id)
            .query(`
                SELECT CreadorID, AsignadoID 
                FROM Tareas 
                WHERE TareaID = @TareaID
            `);
        
        const task = checkPermission.recordset[0];

        if (!task) {
            return res.status(404).json({ message: 'Task not found.' });
        }

        const canEdit = (
            userRole === 'Administrador' ||
            task.CreadorID === userId ||
            task.AsignadoID === userId
        );

        if (!canEdit) {
            return res.status(403).json({ message: 'Access denied. You are neither the creator, the assignee, nor an administrator.' });
        }

        // 2. Construir consulta de actualización
        let updateQuery = 'UPDATE Tareas SET ';
        const fields = [];
        const request = dbPool.request();
        
        request.input('TareaID', sql.Int, id);
        
        if (updates.Titulo) {
            fields.push(`Titulo = @Titulo`);
            request.input('Titulo', sql.NVarChar(150), updates.Titulo);
        }
        if (updates.Descripcion) {
            fields.push(`Descripcion = @Descripcion`);
            request.input('Descripcion', sql.NVarChar(sql.MAX), updates.Descripcion);
        }
        if (updates.EstadoID) {
            fields.push(`EstadoID = @EstadoID`);
            request.input('EstadoID', sql.Int, updates.EstadoID);
        }
        if (updates.FechaVencimiento) {
            // Formato consistente con createTask
            const [datePart, timePart] = updates.FechaVencimiento.split('T');
            const sqlDateTimeString = `${datePart} ${timePart}:00`;
            
            fields.push(`FechaVencimiento = CONVERT(DATETIME, @FechaVencimiento, 120)`);
            request.input('FechaVencimiento', sql.NVarChar(50), sqlDateTimeString);
        }
        if (updates.AsignadoID) {
            fields.push(`AsignadoID = @AsignadoID`);
            request.input('AsignadoID', sql.Int, updates.AsignadoID);
        }

        if (fields.length === 0) {
             return res.status(400).json({ message: 'No valid fields provided for update.' });
        }
        
        updateQuery += fields.join(', ') + ' WHERE TareaID = @TareaID';

        // 3. Ejecutar actualización
        const updateResult = await request.query(updateQuery);

        if (updateResult.rowsAffected[0] === 0) {
             return res.status(404).json({ message: 'Task not found or no changes were made.' });
        }
        
        res.json({ message: 'Task updated successfully.' });

    } catch (err) {
        console.error('SQL Error updating task:', err.message);
        res.status(500).json({ message: 'Server error updating task.' });
    }
};

    /** Elimina una tarea (Solo Administrador). */
    const deleteTask = async (req, res) => {
        const { id } = req.params;

        try {
            const request = dbPool.request()
                .input('TareaID', sql.Int, id);

            const result = await request.query(`DELETE FROM Tareas WHERE TareaID = @TareaID`);

            if (result.rowsAffected[0] > 0) {
                res.json({ message: 'Task deleted successfully.' });
            } else {
                res.status(404).json({ message: 'Task not found.' });
            }
        } catch (err) {
            console.error('SQL Error deleting task:', err.message);
            res.status(500).json({ message: 'Server error deleting task.' });
        }
    };


    // Exportar todas las funciones del controlador
    return {
        getAssignedTasks, 
        getCreatedTasks,
        getFinishedTasks, 
        getAllTasks, 
        createTask, 
        updateTask, 
        deleteTask        
    };
};