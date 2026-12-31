/* Luz que segue o cursor nos botões de categoria (.thumb-art). */
(function () {
  'use strict';
  document.addEventListener('pointermove', function (event) {
    var art = event.target.closest && event.target.closest('.thumb-art');
    if (!art) return;
    var box = art.getBoundingClientRect();
    art.style.setProperty('--mx', (event.clientX - box.left) + 'px');
    art.style.setProperty('--my', (event.clientY - box.top) + 'px');
  }, { passive: true });
})();
