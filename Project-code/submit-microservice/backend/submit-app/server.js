require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const amqp = require('amqplib'); // RabbitMQ client
const fs = require('fs-extra'); // For caching categories
const fetch = require('node-fetch').default; // For making API requests
const swaggerJsDoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const app = express();
const PORT = process.env.PORT || 3200;
const CACHE_FILE = '/cache/categories.json'; // Location of cached categories

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Swagger Setup
const swaggerOptions = {
    definition: {
        openapi: "3.0.0",
        info: {
            title: "Submit App API",
            version: "1.0.0",
            description: "API for submitting new questions and categories"
        }
    },
    apis: ["./server.js"]
};
const swaggerDocs = swaggerJsDoc(swaggerOptions);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocs));

const RABBITMQ_URL = 'amqp://10.1.0.5:5672'; // Use VM2 private IP for RabbitMQ
const QUEUE_NAME = 'SUBMITTED_QUESTIONS';

// Function to send a message to RabbitMQ queue
async function sendToQueue(message) {
    try {
        const connection = await amqp.connect(RABBITMQ_URL);
        const channel = await connection.createChannel();
        await channel.assertQueue(QUEUE_NAME, { durable: true });

        channel.sendToQueue(QUEUE_NAME, Buffer.from(JSON.stringify(message)), { persistent: true });

        console.log("Submitted question sent to RabbitMQ queue.");
        await channel.close();
        await connection.close();
    } catch (error) {
        console.error("Error sending message to RabbitMQ:", error);
    }
}

/**
 * @swagger
 * /submit:
 *   post:
 *     summary: Submit a new question
 *     description: Submits a question, answer choices, and category to RabbitMQ.
 *     responses:
 *       200:
 *         description: Question successfully submitted.
 */
app.post('/submit', async (req, res) => {
    const { question, correct_answer, wrong_answers, category } = req.body;

    if (!question || !correct_answer || !wrong_answers || !category) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const message = { question, correct_answer, wrong_answers, category };
    await sendToQueue(message);

    res.json({ message: 'Question submitted successfully!' });
});

/**
 * @swagger
 * /categories:
 *   get:
 *     summary: Get all categories
 *     description: Fetches categories from Question App and caches them. If Question App is down, returns cached categories.
 *     responses:
 *       200:
 *         description: List of categories.
 */
app.get('/categories', async (req, res) => {
    try {
        // Fetch categories from Question App
        const response = await fetch('http://4.186.62.127:4000/categories');
        if (!response.ok) throw new Error('Failed to fetch categories');

        const categories = await response.json();
        await fs.writeJson(CACHE_FILE, categories); // Cache categories

        res.json(categories);
    } catch (error) {
        console.error('Fetching categories failed, using cache:', error);

        // If Question App fails, return cached categories
        if (await fs.pathExists(CACHE_FILE)) {
            const cachedCategories = await fs.readJson(CACHE_FILE);
            return res.json(cachedCategories);
        }

        res.status(500).json({ error: 'No categories available' });
    }
});

// Serve index.html for root URL
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start the server
app.listen(PORT, () => {
    console.log(`Submit App running on http://localhost:${PORT}`);
});
