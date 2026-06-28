const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

const dbDir = path.join(__dirname, 'data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, 'database.sqlite');

// Open connection to database
const dbPromise = open({
  filename: dbPath,
  driver: sqlite3.Database
}).then(async (db) => {
  // Create tables
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      file_content TEXT NOT NULL,
      plagiarism_percentage INTEGER NOT NULL,
      originality_percentage INTEGER NOT NULL,
      verdict TEXT NOT NULL,
      analysis_result TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  console.log('Database tables initialized successfully');
  return db;
}).catch(err => {
  console.error('Failed to initialize database:', err);
  throw err;
});

// Database Operations

/**
 * Creates a new user in the database
 */
async function createUser(name, email, hashedPassword) {
  const db = await dbPromise;
  const result = await db.run(
    'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
    [name, email, hashedPassword]
  );
  return { id: result.lastID, name, email };
}

/**
 * Gets a user by email
 */
async function getUserByEmail(email) {
  const db = await dbPromise;
  return await db.get('SELECT * FROM users WHERE email = ?', [email]);
}

/**
 * Gets a user by ID
 */
async function getUserById(id) {
  const db = await dbPromise;
  return await db.get('SELECT id, name, email, created_at FROM users WHERE id = ?', [id]);
}

/**
 * Saves a plagiarism check to the history
 */
async function saveHistory(userId, fileName, fileContent, plagiarismPercentage, originalityPercentage, verdict, analysisResult) {
  const db = await dbPromise;
  const result = await db.run(
    `INSERT INTO history (user_id, file_name, file_content, plagiarism_percentage, originality_percentage, verdict, analysis_result)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, fileName, fileContent, plagiarismPercentage, originalityPercentage, verdict, JSON.stringify(analysisResult)]
  );
  return {
    id: result.lastID,
    user_id: userId,
    file_name: fileName,
    file_content: fileContent,
    plagiarism_percentage: plagiarismPercentage,
    originality_percentage: originalityPercentage,
    verdict,
    analysis_result: analysisResult,
    created_at: new Date().toISOString()
  };
}

/**
 * Gets all scan history items for a user
 */
async function getHistoryByUserId(userId) {
  const db = await dbPromise;
  const rows = await db.all(
    'SELECT * FROM history WHERE user_id = ? ORDER BY created_at DESC',
    [userId]
  );
  return rows.map(row => ({
    ...row,
    analysis_result: JSON.parse(row.analysis_result)
  }));
}

/**
 * Deletes a scan history item
 */
async function deleteHistoryItem(userId, id) {
  const db = await dbPromise;
  const result = await db.run(
    'DELETE FROM history WHERE user_id = ? AND id = ?',
    [userId, id]
  );
  return result.changes > 0;
}

module.exports = {
  dbPromise,
  createUser,
  getUserByEmail,
  getUserById,
  saveHistory,
  getHistoryByUserId,
  deleteHistoryItem
};
