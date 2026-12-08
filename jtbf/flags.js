/* JTBF site feature flags. A static site has no server to flip a switch, so the flags live here.
   zhHant: the Traditional Chinese landing page (zh-hant/) and the EN / 繁中 switch. Off: the switch stays
   hidden and zh-hant/ sends visitors to the English page. To launch it, set it to true here, then follow
   "Chinese page flag" in the README (noindex and hreflang).
   To preview a flag in one browser without changing this file, open any JTBF page with ?flag=zh-hant
   (and ?flag=-zh-hant to switch it back off). */
(function () {
  var F = { zhHant: false };
  try {
    var q = new URLSearchParams(location.search).get('flag');
    if (q === 'zh-hant') localStorage.setItem('jtbf-flag-zhHant', '1');
    if (q === '-zh-hant') localStorage.removeItem('jtbf-flag-zhHant');
    if (localStorage.getItem('jtbf-flag-zhHant') === '1') F.zhHant = true;
  } catch (e) {}
  window.JTBF_FLAGS = F;
  document.addEventListener('DOMContentLoaded', function () {
    [].forEach.call(document.querySelectorAll('[data-flag]'), function (n) { if (F[n.getAttribute('data-flag')]) n.hidden = false; });
  });
})();
