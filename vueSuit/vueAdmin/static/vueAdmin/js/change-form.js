(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var first = document.querySelector('#content-main input:not([type="hidden"]), #content-main textarea, #content-main .ant-select');
    if (first && first.focus) first.focus();
  });
})();
