import app from './app';
import dotenv from 'dotenv';
import pool from './config/db';

dotenv.config();

const PORT = parseInt(process.env.PORT || '5000', 10);

async function main() {
  try {
    // Test DB connection
    await pool.query('SELECT 1');
    console.log('Database connected successfully.');

    app.listen(PORT as number, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to connect to the database', error);
    process.exit(1);
  }
}

main();
