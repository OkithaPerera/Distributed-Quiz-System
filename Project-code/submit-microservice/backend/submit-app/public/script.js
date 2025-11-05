document.addEventListener('DOMContentLoaded', loadCategories);

function loadCategories() {
    fetch('/categories')
        .then(response => response.json())
        .then(data => {
            const categorySelect = document.getElementById('category');
            data.forEach(category => {
                const option = document.createElement('option');
                option.value = category.name;
                option.textContent = category.name;
                categorySelect.appendChild(option);
            });
        })
        .catch(error => console.error('Error loading categories:', error));
}

function submitQuestion() {
    const category = document.getElementById('new-category').value || document.getElementById('category').value;
    const question = document.getElementById('question').value;
    const correct = document.getElementById('correct').value;
    const wrongAnswers = [
        document.getElementById('wrong1').value,
        document.getElementById('wrong2').value,
        document.getElementById('wrong3').value
    ];

    fetch('/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, correct_answer: correct, wrong_answers: wrongAnswers, category })
    })
    .then(response => response.json())
    .then(data => {
        alert(data.message || "Question submitted!");
        clearForm();
    })
    .catch(error => console.error('Error submitting question:', error));
}

function clearForm() {
    document.getElementById('question').value = '';
    document.getElementById('correct').value = '';
    document.getElementById('wrong1').value = '';
    document.getElementById('wrong2').value = '';
    document.getElementById('wrong3').value = '';
    document.getElementById('category').value = '';
    document.getElementById('new-category').value = '';
}
