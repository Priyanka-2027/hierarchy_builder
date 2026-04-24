document.getElementById('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const dataInput = document.getElementById('data').value;
  const data = dataInput.split(',').map(s => s.trim().replace(/"/g, ''));
  const responseDiv = document.getElementById('response');
  responseDiv.textContent = 'Loading...';

  try {
    const res = await fetch('/api/bfhl', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ data })
    });
    const result = await res.json();
    responseDiv.textContent = JSON.stringify(result, null, 2);
  } catch (error) {
    responseDiv.textContent = 'Error: ' + error.message;
  }
});