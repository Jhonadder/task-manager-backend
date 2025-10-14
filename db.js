// db.js
const sql = require('mssql');

// La configuración de conexión se obtiene de las variables de entorno
const config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER, // Puede ser 'localhost' o una IP
    database: process.env.DB_DATABASE,
    options: {
        encrypt: false, // Opcional, dependiendo de la configuración de tu SQL Server
        trustServerCertificate: true // Importante si usas una conexión local sin certificado
    }
};

/**
 * Función para establecer la conexión a la base de datos.
 * @returns {Promise<sql.ConnectionPool>} Objeto de pool de conexión.
 */
async function connectDB() {
    try {
        const pool = new sql.ConnectionPool(config);
        await pool.connect();
        console.log("✅ Conexión a SQL Server exitosa.");
        return pool;
    } catch (err) {
        console.error("❌ Error al conectar a SQL Server:", err.message);
        // Si la conexión falla, se detiene la aplicación
        process.exit(1);
    }
}

// Exportar la conexión para que pueda ser utilizada en otros módulos
module.exports = {
    sql,
    connectDB
};
