/* Pages intérieures : menu, sommaire, formulaire de devis, partage */
(function () {
  var $ = function (s) { return document.querySelector(s); }, tous = function (s, e) { return [].slice.call((e || document).querySelectorAll(s)); };
  var menu = $('#menu'), bouton = $('#bouton-menu');
  function regler(o) { menu.classList.toggle('ouvert', o); bouton.setAttribute('aria-expanded', o); document.documentElement.classList.toggle('menu-ouvert', o); }
  bouton.addEventListener('click', function () { regler(!menu.classList.contains('ouvert')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) regler(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') regler(false); });
  $('#annee').textContent = new Date().getFullYear();

  // Services : le sommaire indique la partie lue
  var liens = tous('.sommaire a');
  if (liens.length && 'IntersectionObserver' in window) {
    var barre = $('.sommaire ul'), vue = new IntersectionObserver(function (l) { l.forEach(function (x) { if (!x.isIntersecting) return; liens.forEach(function (a) { var ici = a.hash === '#' + x.target.id; a.classList.toggle('ici', ici); if (ici) barre.scrollTo({ left: a.offsetLeft - barre.offsetLeft - 20 }); }); }); }, { rootMargin: '-45% 0px -50%' });
    liens.forEach(function (a) { vue.observe($(a.hash)); });
  }

  // Contact : le service choisi sur la page Services est déjà rempli ; WhatsApp reprend les réponses
  var form = $('#form-devis');
  if (form) {
    var choix = new URLSearchParams(location.search).get('service'), option = choix && tous('#service option').filter(function (o) { return o.dataset.cle === choix; })[0];
    if (option) option.selected = true;
    $('#par-whatsapp').addEventListener('click', function () {
      var l = tous('input:not([type="checkbox"]), select, textarea', form).filter(function (e) { return e.value.trim(); }).map(function (e) { return form.querySelector('label[for="' + e.id + '"]').textContent.replace('*', '').trim() + ' : ' + e.value.trim(); });
      if ($('#urgent').checked) l.push('Demande urgente');
      open('https://wa.me/237674090272?text=' + encodeURIComponent('Bonjour THED SERVICE, je souhaite un devis.\n' + l.join('\n')), '_blank', 'noopener');
    });
  }

  // Article : partage
  var u = encodeURIComponent(location.href), t = encodeURIComponent(document.title);
  tous('[data-partage]').forEach(function (a) { a.href = a.dataset.partage === 'linkedin' ? 'https://www.linkedin.com/sharing/share-offsite/?url=' + u : 'https://wa.me/?text=' + t + '%20' + u; });
  var copier = $('#copier');
  if (copier) copier.addEventListener('click', function () { navigator.clipboard.writeText(location.href).then(function () { copier.textContent = 'Lien copié'; }, function () { copier.textContent = 'Copie impossible'; }); });
})();
