(function () {
  function rowChecks() {
    return Array.prototype.slice.call(document.querySelectorAll('.action-select input[type="hidden"], input.action-select'));
  }

  function setChecked(boxHost, checked) {
    var input = boxHost.querySelector('.ant-checkbox-input');
    if (input && input.checked !== checked) input.click();
  }

  document.addEventListener('click', function (event) {
    var toggle = event.target.closest('#action-toggle, #action-toggle + .ant-checkbox, .ant-table-thead .ant-checkbox');
    if (!toggle && event.target.id !== 'action-toggle') return;
    var header = document.getElementById('action-toggle');
    if (!header) return;
    window.setTimeout(function () {
      var checked = header.checked || (header.closest('.ant-checkbox-wrapper') || header.parentElement).classList.contains('ant-checkbox-wrapper-checked');
      document.querySelectorAll('.action-checkbox .vue-admin-field, td.action-checkbox .ant-checkbox-wrapper').forEach(function (node) {
        var input = node.querySelector('.ant-checkbox-input');
        if (input && input.checked !== checked) input.click();
      });
    }, 0);
  });
})();
