// createUsers.js
const bcrypt = require('bcryptjs');
const db = require('./db');

async function addUser(username, password, role) {
  const hash = await bcrypt.hash(password, 10);
  db.run(
    'INSERT OR IGNORE INTO users(username,password,role) VALUES(?,?,?)',
    [username, hash, role],
    err => { if (err) console.error(err); else console.log(`${role} '${username}' created`); }
  );
}

(async () => {
  await addUser('teacher1', 'teacher123', 'teacher');
  await addUser('student1', 'student123', 'student');
})();
