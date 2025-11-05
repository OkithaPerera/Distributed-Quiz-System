async function loadCategories() {
  try {
    const res = await fetch('/categories');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const dropdown = document.getElementById('category-dropdown');
    dropdown.innerHTML = '<option value="">-- Choose a category --</option>';

    data.forEach(cat => {
      const option = document.createElement('option');
      option.value = cat.name;
      option.textContent = cat.name;
      dropdown.appendChild(option);
    });

    dropdown.addEventListener('change', () => {
      const selected = dropdown.value;
      if (selected) {
        document.getElementById('category').value = selected;
      }
    });
  } catch (err) {
    console.error("Failed to load categories:", err);
    const dropdown = document.getElementById('category-dropdown');
    dropdown.innerHTML = '<option>⚠️ Error loading categories</option>';
  }
}

async function loadQuestion() {
  try {
    const res = await fetch('/moderate');
    const data = await res.json();

    if (res.ok) {
      document.getElementById('question').value = data.question;
      document.getElementById('correct').value = data.correct_answer;
      document.getElementById('wrong1').value = data.wrong_answers[0];
      document.getElementById('wrong2').value = data.wrong_answers[1];
      document.getElementById('wrong3').value = data.wrong_answers[2];
      document.getElementById('category').value = data.category;
      document.getElementById('status').innerText = '';
    } else {
      clearForm();
      document.getElementById('status').innerText = data.message || "No question available";
      setTimeout(loadQuestion, 3000);
    }
  } catch (err) {
    console.error("Failed to fetch question:", err);
    document.getElementById('status').innerText = "Connection error";
  }
}

async function submitModerated() {
  const payload = {
    question: document.getElementById('question').value,
    correct_answer: document.getElementById('correct').value,
    wrong_answers: [
      document.getElementById('wrong1').value,
      document.getElementById('wrong2').value,
      document.getElementById('wrong3').value
    ],
    category: document.getElementById('category').value
  };

  const res = await fetch('/moderate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const result = await res.json();
  document.getElementById('status').innerText = result.message || "✅ Submitted";
  loadQuestion(); // Load next
}

function rejectQuestion() {
  document.getElementById('status').innerText = "🗑️ Question rejected.";
  loadQuestion();
}

function clearForm() {
  document.getElementById('question').value = '';
  document.getElementById('correct').value = '';
  document.getElementById('wrong1').value = '';
  document.getElementById('wrong2').value = '';
  document.getElementById('wrong3').value = '';
  document.getElementById('category').value = '';
  document.getElementById('category-dropdown').value = '';
}

// Init
loadCategories();
loadQuestion();
