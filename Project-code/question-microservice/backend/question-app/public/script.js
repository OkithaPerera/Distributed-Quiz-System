document.addEventListener('DOMContentLoaded', loadCategories);

function loadCategories() {
    fetch('/categories')
        .then(response => {
            if (!response.ok) throw new Error(`HTTP error ${response.status}`);
            return response.json();
        })
        .then(data => {
            if (!Array.isArray(data)) throw new Error('Expected array, got: ' + JSON.stringify(data));

            const categorySelect = document.getElementById('category');
            categorySelect.innerHTML = ''; // Clear old content
            data.forEach(category => {
                const option = document.createElement('option');
                option.value = category.name;
                option.textContent = category.name;
                categorySelect.appendChild(option);
            });
        })
        .catch(error => console.error('❌ Error loading categories:', error));
}

function getQuestion() {
    const category = document.getElementById('category').value;
    fetch(`/question/${category}`)
        .then(response => {
            if (!response.ok) throw new Error(`HTTP error ${response.status}`);
            return response.json();
        })
        .then(data => {
            const container = document.getElementById('question-container');
            container.innerHTML = '';

            data.forEach(q => {
                const div = document.createElement('div');
                div.innerHTML = `<h2>${q.question_text}</h2>`;

                q.answers.forEach(answer => {
                    const btn = document.createElement('button');
                    btn.textContent = answer;
                    btn.onclick = () => {
                        if (answer === q.correct_answer) {
                            alert("✅ Correct!");
                        } else {
                            alert("❌ Wrong!");
                        }
                    };
                    div.appendChild(btn);
                });

                container.appendChild(div);
            });
        })
        .catch(error => console.error('❌ Error loading question:', error));
}
