const { Pool, types } = require('pg');
const config = require('./config');

// NUMERIC -> nombre JS, BIGINT -> nombre JS (les identifiants restent bien en dessous de 2^53).
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10)));

const pool = new Pool({ connectionString: config.databaseUrl });

function query(text, params) {
  return pool.query(text, params);
}

module.exports = { pool, query };
