// notification.service.js

const nodemailer = require('nodemailer');

// Configuración del transportador de correo
const transporter = nodemailer.createTransport({
    //service: process.env.EMAIL_SERVICE,
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

// Verificar la configuración al iniciar
transporter.verify(function (error, success) {
    if (error) {
        console.error('❌ Error en la configuración del email:', error);
    } else {
        console.log('✅ Servidor de email listo para enviar mensajes');
    }
});
/**
 * Genera un template HTML profesional para la notificación de tareas.
 * @param {string} title - Título de la notificación.
 * @param {object} task - Objeto de la tarea con detalles.
 * @param {string} purposeMessage - Mensaje específico (creación o vencimiento).
 */
function createEmailTemplate(title, task, purposeMessage) {
    return `
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${title}</title>
            <style>
                body { font-family: 'Inter', sans-serif; background-color: #f4f4f9; margin: 0; padding: 0; }
                .container { max-width: 600px; margin: 20px auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1); overflow: hidden; }
                .header { background-color: #4f46e5; color: white; padding: 20px; text-align: center; }
                .header h1 { margin: 0; font-size: 24px; }
                .content { padding: 30px; line-height: 1.6; color: #333333; }
                .content p { margin-bottom: 15px; }
                .task-details { border-left: 4px solid #4f46e5; background-color: #eef2ff; padding: 15px; margin: 20px 0; border-radius: 4px; }
                .task-details strong { display: block; margin-bottom: 5px; color: #1e3a8a; }
                .footer { background-color: #e5e5e5; color: #666666; padding: 15px; text-align: center; font-size: 12px; }
                .cta-button { display: block; width: 80%; margin: 20px auto; padding: 10px; background-color: #10b981; color: white !important; text-align: center; text-decoration: none; border-radius: 6px; font-weight: bold; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Sistema de Gestión de Tareas</h1>
                </div>
                <div class="content">
                    <p>Hola ${task.assignedUserName || task.assignedUserEmail},</p>
                    <p>${purposeMessage}</p>
                    
                    <div class="task-details">
                        <strong>Título:</strong> ${task.Titulo}<br>
                        <strong>Asignada por:</strong> ${task.creatorName}<br>
                        <strong>Fecha de Vencimiento:</strong> ${task.FechaVencimiento ? new Date(task.FechaVencimiento).toLocaleDateString('es-ES') : 'N/A'}<br>
                        <strong>Estado:</strong> ${task.EstadoNombre || 'Pendiente'}
                    </div>

                    <p><strong>Descripción:</strong></p>
                    <p>${task.Descripcion}</p>
                    
                    <a href="URL_A_TU_APLICACION/tasks/${task.TareaID}" class="cta-button">Ver Tarea en la Aplicación</a>
                </div>
                <div class="footer">
                    Este es un mensaje automático. Por favor, no responder a este correo.
                </div>
            </div>
        </body>
        </html>
    `;
}

/**
 * Envía una notificación por correo electrónico.
 * @param {string} toEmail - Correo del destinatario.
 * @param {string} subject - Asunto del correo.
 * @param {string} htmlContent - Contenido HTML del correo.
 */
async function sendNotification(toEmail, subject, htmlContent) {
    const mailOptions = {
        from: `Task Manager <${process.env.EMAIL_USER}>`,
        to: toEmail,
        subject: subject,
        html: htmlContent,
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent successfully to ${toEmail}`);
        return true;
    } catch (error) {
        console.error(`❌ Error sending email to ${toEmail}:`, error.message);
        return false;
    }
}

/**
 * Envía la notificación cuando una tarea es creada.
 */
async function notifyTaskCreation(taskDetails) {
    const subject = `[NUEVA TAREA ASIGNADA] ${taskDetails.Titulo}`;
    const message = `Se te ha asignado una nueva tarea. Por favor, revísala y comienza a trabajar en ella.`;
    const html = createEmailTemplate(subject, taskDetails, message);

    await sendNotification(taskDetails.assignedUserEmail, subject, html);
}


module.exports = {
    notifyTaskCreation,
    sendNotification,
    createEmailTemplate, // Exportar por si se necesita para otras notificaciones
};
