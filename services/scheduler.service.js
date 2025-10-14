// scheduler.service.js

const cron = require('node-cron');
const { sql } = require('../db');
const notificationService = require('./notification.service');

/**
 * Busca tareas que vencen hoy y notifica a los usuarios asignados.
 * @param {sql.ConnectionPool} dbPool - Pool de conexión a la DB.
 */
async function checkDueTasks(dbPool) {
    console.log('--- ⏰ Checking for tasks due today...');
    try {
        const today = new Date();
        // Formato para SQL Server para comparar solo la fecha (YYYY-MM-DD)
        const todaySQL = today.toISOString().slice(0, 10); 
        
        const request = dbPool.request();
        const result = await request
            .input('FechaVencimiento', sql.Date, todaySQL)
            .query(`
                SELECT T.TareaID, T.Titulo, T.Descripcion, T.FechaVencimiento, 
                       U.Email as assignedUserEmail, U.Nombre as assignedUserName, 
                       C.Nombre as creatorName
                FROM Tareas T
                JOIN Usuarios U ON T.UsuarioAsignadoID = U.UsuarioID
                JOIN Usuarios C ON T.CreadorID = C.UsuarioID
                WHERE CONVERT(DATE, T.FechaVencimiento) = @FechaVencimiento
                AND T.EstadoID IN (1, 2) -- Asumiendo 1=Pendiente, 2=En Progreso
            `);
        
        const dueTasks = result.recordset;

        for (const task of dueTasks) {
            const subject = `🚨 [VENCE HOY] Tarea: ${task.Titulo}`;
            const message = `¡Atención! Esta tarea vence hoy. Por favor, asegúrate de completarla a tiempo.`;
            const html = notificationService.createEmailTemplate(subject, task, message);

            await notificationService.sendNotification(task.assignedUserEmail, subject, html);
        }
        
        console.log(`--- ✅ Found and notified ${dueTasks.length} tasks due today.`);

    } catch (err) {
        console.error('--- ❌ Error running scheduled task check:', err.message);
    }
}


/**
 * Inicializa y programa el cron job para verificar tareas diariamente a una hora específica.
 * @param {sql.ConnectionPool} dbPool - Pool de conexión a la DB.
 */
function startTaskScheduler(dbPool) {
    // Cron job programado para ejecutarse todos los días a las 8:00 AM.
    // Formato: segundo minuto hora día_del_mes mes día_de_la_semana
    cron.schedule('0 8 * * *', () => { 
        checkDueTasks(dbPool);
    }, {
        scheduled: true,
        timezone: "America/Argentina/Buenos_Aires" // O la zona horaria de tu servidor/aplicación
    });
    console.log('--- ⏱️ Scheduler iniciado. Verificando vencimientos a las 8:00 AM (local time).');
}

module.exports = { startTaskScheduler, checkDueTasks };
