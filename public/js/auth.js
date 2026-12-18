// Вход и регистрация
const next = qs().get('next') || '/account';
const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/account';

const loginForm = $('#login-form');
if (loginForm) loginForm.addEventListener('submit', async e => {
  e.preventDefault();
  $('#error').hidden = true;
  try {
    await API.post('/api/auth/login', { email: loginForm.email.value, password: loginForm.password.value });
    location.href = safeNext;
  } catch (err) { $('#error').textContent = err.message; $('#error').hidden = false; }
});

const regForm = $('#register-form');
if (regForm) regForm.addEventListener('submit', async e => {
  e.preventDefault();
  $('#error').hidden = true;
  const f = regForm.elements;
  try {
    await API.post('/api/auth/register', {
      name: f.name.value, email: f.email.value, phone: f.phone.value, password: f.password.value,
      consent: f.consent.checked, marketing: f.marketing.checked,
    });
    location.href = safeNext;
  } catch (err) {
    showFieldErrors(regForm, err.data?.errors);
    $('#error').textContent = err.message; $('#error').hidden = false;
  }
});
