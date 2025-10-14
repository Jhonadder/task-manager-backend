require('dotenv').config();
const { connectDB, sql } = require('./db');
const bcrypt = require('bcrypt');

async function run() {
  const pool = await connectDB();
  const adminEmail = 'nafpursa@gmail.com';
  const newPass = '1234';
  const hash = await bcrypt.hash(newPass, 10);
  const res = await pool.request()
    .input('email', sql.NVarChar(255), adminEmail)
    .input('hash', sql.NVarChar(500), hash)
    .query('UPDATE dbo.usuarios SET PasswordHash=@hash WHERE Email=@email; SELECT @@ROWCOUNT as updated;');
  console.log('updated:', res.recordset[0]);
  process.exit(0);
}
run().catch(e=>{ console.error(e); process.exit(1); });