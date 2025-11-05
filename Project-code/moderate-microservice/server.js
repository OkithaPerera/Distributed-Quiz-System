require('dotenv').config();
const express = require('express');
const path = require('path');
const amqp = require('amqplib');
const cors = require('cors');
const bodyParser = require('body-parser');
const session = require('express-session');
const passport = require('passport');
const OpenIDConnectStrategy = require('passport-openidconnect').Strategy;
const fs = require('fs');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3100;

const RABBITMQ_URL = `amqp://${process.env.RABBITMQ_HOST}:${process.env.RABBITMQ_PORT}`;
const QUEUE_NAME = process.env.QUEUE_NAME;
const MODERATED_QUEUE = process.env.MODERATED_QUEUE;

const CATEGORY_ENDPOINT = `http://${process.env.QUESTION_SERVICE_HOST}:${process.env.QUESTION_SERVICE_PORT}/categories`;
const CACHE_FILE = process.env.CATEGORIES_CACHE_FILE || './categories.json';

// ------------------- Middleware -------------------
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: 'supersecretmoderator',
  resave: false,
  saveUninitialized: true
}));
app.use(passport.initialize());
app.use(passport.session());

// ------------------- Auth -------------------
passport.use(new OpenIDConnectStrategy({
  issuer: `https://${process.env.OIDC_DOMAIN}/`,
  authorizationURL: `https://${process.env.OIDC_DOMAIN}/authorize`,
  tokenURL: `https://${process.env.OIDC_DOMAIN}/oauth/token`,
  userInfoURL: `https://${process.env.OIDC_DOMAIN}/userinfo`,
  clientID: process.env.OIDC_CLIENT_ID,
  clientSecret: process.env.OIDC_CLIENT_SECRET,
  callbackURL: process.env.OIDC_CALLBACK_URL,
  scope: 'openid profile email'
}, function(issuer, sub, profile, accessToken, refreshToken, params, verified) {
  return verified(null, profile);
}));

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));

app.get('/login', passport.authenticate('openidconnect'));

app.get('/callback',
  passport.authenticate('openidconnect', { failureRedirect: '/login' }),
  (req, res) => {
    console.log("✅ Auth Success - User:", req.user);
    res.redirect('/');
  }
);

app.get('/logout', (req, res) => {
  req.logout(() => {});
  res.redirect('/');
});

function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.redirect('/login');
}

// ------------------- Category Endpoint -------------------
app.get('/categories', ensureAuthenticated, async (req, res) => {
  try {
    const response = await axios.get(CATEGORY_ENDPOINT);
    const categories = response.data;
    fs.writeFileSync(CACHE_FILE, JSON.stringify(categories));
    res.json(categories);
  } catch (err) {
    console.error("⚠️ Could not fetch live categories, using cache:", err.message);
    try {
      const cached = fs.readFileSync(CACHE_FILE);
      res.json(JSON.parse(cached));
    } catch (e) {
      res.status(500).json({ error: "Failed to load categories from DB or cache" });
    }
  }
});

// ------------------- Moderate APIs -------------------
app.get('/moderate', ensureAuthenticated, async (req, res) => {
  try {
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();
    await channel.assertQueue(QUEUE_NAME, { durable: true });

    const message = await channel.get(QUEUE_NAME);
    if (message) {
      const question = JSON.parse(message.content.toString());
      channel.ack(message);
      res.json(question);
    } else {
      res.status(404).json({ message: "No questions available for moderation." });
    }
  } catch (error) {
    console.error("Error fetching submitted question:", error);
    res.status(500).json({ error: "Failed to get question" });
  }
});

app.post('/moderate', ensureAuthenticated, async (req, res) => {
  const { question, correct_answer, wrong_answers, category } = req.body;
  if (!question || !correct_answer || !wrong_answers || !category) {
    return res.status(400).json({ error: "All fields are required" });
  }

  try {
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();
    await channel.assertQueue(MODERATED_QUEUE, { durable: true });

    const message = JSON.stringify({ question, correct_answer, wrong_answers, category });
    channel.sendToQueue(MODERATED_QUEUE, Buffer.from(message), { persistent: true });

    res.json({ message: "Question moderated and sent to queue!" });
  } catch (error) {
    console.error("Error submitting moderated question:", error);
    res.status(500).json({ error: "Failed to send question to queue" });
  }
});

// ------------------- Serve UI -------------------
app.get('/', ensureAuthenticated, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Moderate Service running on http://localhost:${PORT}`);
});
