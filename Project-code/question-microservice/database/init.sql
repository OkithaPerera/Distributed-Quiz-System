CREATE DATABASE IF NOT EXISTS quizdb;

USE quizdb;

CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    question_text TEXT NOT NULL,
    correct_answer VARCHAR(255) NOT NULL,
    wrong_answer1 VARCHAR(255) NOT NULL,
    wrong_answer2 VARCHAR(255) NOT NULL,
    wrong_answer3 VARCHAR(255) NOT NULL,
    FOREIGN KEY (category_id) REFERENCES categories(id)
);

INSERT INTO categories (name) VALUES ('General Knowledge'), ('Science'), ('Programming');

INSERT INTO questions (category_id, question_text, correct_answer, wrong_answer1, wrong_answer2, wrong_answer3)
VALUES 
    (1, 'What is the capital of France?', 'Paris', 'London', 'Berlin', 'Madrid'),
    (2, 'What is H2O?', 'Water', 'Oxygen', 'Hydrogen', 'Carbon Dioxide'),
    (3, 'What does HTML stand for?', 'HyperText Markup Language', 'Hyper Transfer Markup Language', 'HighText Machine Language', 'HyperTool Multi Language');
