/* THED SERVICE — envoi des formulaires vers send.php */
(function () {
  function labelFor(el) {
    var wrap = el.closest('div');
    var lab = wrap && wrap.querySelector('label');
    var t = (lab && lab.textContent) || el.getAttribute('placeholder') || el.name || el.type || 'champ';
    return t.replace(/\s+/g, ' ').replace(/\*/g, '').trim().slice(0, 60);
  }
  function toast(form, ok, msg) {
    var box = form.querySelector('.thed-msg');
    if (!box) {
      box = document.createElement('div');
      box.className = 'thed-msg mt-3 p-3 rounded-lg text-sm font-semibold';
      form.appendChild(box);
    }
    box.style.background = ok ? '#DCFCE7' : '#FFEDD5';
    box.style.color = ok ? '#15803D' : '#C2410C';
    box.textContent = msg;
    box.setAttribute('role', 'status');
  }
  document.addEventListener('submit', function (e) {
    var form = e.target;
    var kind = form.getAttribute('data-thed-form');
    if (!kind) return;
    e.preventDefault();
    var data = new FormData();
    data.append('type', kind);
    data.append('page', location.pathname.split('/').pop() || 'index.html');
    data.append('website', ''); // honeypot (doit rester vide)
    var fields = form.querySelectorAll('input, select, textarea');
    var i = 0;
    fields.forEach(function (el) {
      if (el.type === 'submit' || el.type === 'button') return;
      var val = el.type === 'checkbox' ? (el.checked ? 'Oui' : 'Non') : el.value;
      if (el.type === 'checkbox' && !el.checked) return;
      data.append('f[' + i + '][label]', labelFor(el));
      data.append('f[' + i + '][value]', val);
      if (el.type === 'email') data.append('reply_to', val);
      i++;
    });
    var btn = form.querySelector('button[type="submit"], button:not([type])');
    var old = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Envoi en cours…'; }
    fetch('send.php', { method: 'POST', body: data })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.ok) {
          toast(form, true, 'Merci ! Votre message a bien été envoyé. Nous revenons vers vous très rapidement.');
          var banner = document.getElementById('form-success-banner');
          if (banner) banner.classList.remove('hidden');
          form.reset();
        } else {
          toast(form, false, j.error || "L'envoi a échoué. Écrivez-nous à info@theddouane-transit.com");
        }
      })
      .catch(function () {
        toast(form, false, "Connexion impossible. Écrivez-nous à info@theddouane-transit.com");
      })
      .finally(function () { if (btn) { btn.disabled = false; btn.innerHTML = old; } });
  });
})();
