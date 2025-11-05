require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const mysql = require('mysql2');
const { MongoClient } = require('mongodb');

const swaggerJsDoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_TYPE = process.env.DB_TYPE || 'mysql';

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Swagger setup
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Question App API",
      version: "1.0.0",
      description: "API for fetching questions and categories"
    }
  },
  apis: ["./server.js"]
};
const swaggerDocs = swaggerJsDoc(swaggerOptions);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocs));

// DB Connection
let mysqlDb;
let mongoDb;

if (DB_TYPE === 'mysql') {
  mysqlDb = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT || 3306
  });

  mysqlDb.connect(err => {
    if (err) {
      console.error('MySQL connection failed:', err);
      process.exit(1);
    }
    console.log('✅ Connected to MySQL');
  });
} else {
  MongoClient.connect(process.env.MONGO_URL, { useUnifiedTopology: true })
    .then(client => {
      mongoDb = client.db(process.env.DB_NAME || 'quizdb');
      console.log('✅ Connected to MongoDB');
    })
    .catch(err => {
      console.error('MongoDB connection failed:', err);
      process.exit(1);
    });
}

// Categories endpoint
app.get('/categories', async (req, res) => {
  try {
    if (DB_TYPE === 'mysql') {
      mysqlDb.query('SELECT * FROM categories;', (err, results) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        res.json(results);
      });
    } else {
      const results = await mongoDb.collection('categories').find({}).toArray();
      res.json(results);
    }
  } catch (error) {
    res.status(500).json({ error: 'Error fetching categories' });
  }
});

// Get question(s) by category
app.get('/question/:category', async (req, res) => {
  const { category } = req.params;
  const count = parseInt(req.query.count) || 1;

  try {
    if (DB_TYPE === 'mysql') {
      const query = `
        SELECT q.id, q.question_text, q.correct_answer, q.wrong_answer1, q.wrong_answer2, q.wrong_answer3
        FROM questions q
        JOIN categories c ON q.category_id = c.id
        WHERE c.name = ?
        ORDER BY RAND()
        LIMIT ?;
      `;
      mysqlDb.query(query, [category, count], (err, results) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        results.forEach(q => {
          q.answers = [
            q.correct_answer,
            q.wrong_answer1,
            q.wrong_answer2,
            q.wrong_answer3
          ].sort(() => Math.random() - 0.5);
        });
        res.json(results);
      });
    } else {
      const questions = await mongoDb.collection('questions')
        .find({ category })
        .limit(count)
        .toArray();

      questions.forEach(q => {
        q.answers = [q.correct_answer, ...q.wrong_answers].sort(() => Math.random() - 0.5);
      });

      res.json(questions);
    }
  } catch (error) {
    res.status(500).json({ error: 'Error fetching questions' });
  }
});

// Home route
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 Question App running at http://localhost:${PORT}`);
});
