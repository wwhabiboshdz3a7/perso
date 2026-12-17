(function () {
  'use strict';
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var ouvert = nav.classList.toggle('ouvert');
      btn.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
    });
  }
  document.querySelectorAll('[data-reinit]').forEach(function (b) {
    b.addEventListener('click', function () {
      INESA.reinitialiser();
      location.reload();
    });
  });
})();
