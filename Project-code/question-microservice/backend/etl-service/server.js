require('dotenv').config();
const express = require('express');
const amqp = require('amqplib');
const mysql = require('mysql2');
const { MongoClient } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 3000;
const QUEUE_NAME = 'MODERATED_QUESTIONS';
const DB_TYPE = process.env.DB_TYPE || 'mysql';

// Connections
let mysqlDb;
let mongoClient;
let mongoDb;

if (DB_TYPE === 'mysql') {
    mysqlDb = mysql.createConnection({
        host: process.env.DB_HOST || 'mysql_db',
        user: process.env.DB_USER || 'quizuser',
        password: process.env.DB_PASSWORD || 'quizpassword',
        database: process.env.DB_NAME || 'quizdb',
        port: process.env.DB_PORT || 3306
    });

    mysqlDb.connect(err => {
        if (err) {
            console.error('MySQL connection failed:', err);
            process.exit(1);
        }
        console.log('ETL Service connected to MySQL Database.');
    });
} else if (DB_TYPE === 'mongodb') {
    const mongoUrl = process.env.MONGO_URL || 'mongodb://mongo_db:27017';
    MongoClient.connect(mongoUrl, { useUnifiedTopology: true })
        .then(client => {
            mongoClient = client;
            mongoDb = client.db(process.env.DB_NAME || 'quizdb');
            console.log('ETL Service connected to MongoDB Database.');
        })
        .catch(err => {
            console.error('MongoDB connection failed:', err);
            process.exit(1);
        });
}

// Insert question into DB
async function insertQuestion(questionData) {
    const { question, correct_answer, wrong_answers, category } = questionData;

    if (DB_TYPE === 'mysql') {
        return new Promise((resolve, reject) => {
            mysqlDb.query('SELECT id FROM categories WHERE name = ?', [category], (err, results) => {
                if (err) return reject(err);

                let categoryId = results.length > 0 ? results[0].id : null;

                if (!categoryId) {
                    mysqlDb.query('INSERT INTO categories (name) VALUES (?)', [category], (err, result) => {
                        if (err) return reject(err);
                        categoryId = result.insertId;
                        saveQuestion(categoryId);
                    });
                } else {
                    saveQuestion(categoryId);
                }

                function saveQuestion(categoryId) {
                    mysqlDb.query(
                        'INSERT INTO questions (category_id, question_text, correct_answer, wrong_answer1, wrong_answer2, wrong_answer3) VALUES (?, ?, ?, ?, ?, ?)',
                        [categoryId, question, correct_answer, wrong_answers[0], wrong_answers[1], wrong_answers[2]],
                        (err, result) => {
                            if (err) return reject(err);
                            resolve(result.insertId);
                        }
                    );
                }
            });
        });
    } else if (DB_TYPE === 'mongodb') {
        const categories = mongoDb.collection('categories');
        const questions = mongoDb.collection('questions');

        // Ensure category exists
        let existing = await categories.findOne({ name: category });
        if (!existing) {
            await categories.insertOne({ name: category });
        }

        // Insert question
        await questions.insertOne({
            question_text: question,
            correct_answer,
            wrong_answers,
            category
        });

        return true;
    }
}

// RabbitMQ Consumer
async function consumeModeratedQuestions() {
    try {
        const RABBITMQ_URL = 'amqp://10.1.0.5:5672'; // adjust IP if needed
        const connection = await amqp.connect(RABBITMQ_URL);
        const channel = await connection.createChannel();
        await channel.assertQueue(QUEUE_NAME, { durable: true });

        console.log("Waiting for moderated questions...");
        channel.consume(QUEUE_NAME, async (msg) => {
            if (msg !== null) {
                const questionData = JSON.parse(msg.content.toString());
                console.log('Received Moderated Question:', questionData);

                try {
                    await insertQuestion(questionData);
                    console.log('Moderated question added to DB');
                    channel.ack(msg);
                } catch (error) {
                    console.error('Failed to insert question:', error);
                    channel.nack(msg, false, true);
                }
            }
        });

    } catch (error) {
        console.error("Error consuming moderated questions:", error);
    }
}

consumeModeratedQuestions();

app.listen(PORT, () => {
    console.log(`ETL Service running on http://localhost:${PORT}`);
});
