(function () {
  function prefixOf(group) {
    var data = group.getAttribute('data-inline-formset');
    if (!data) return '';
    try {
      return JSON.parse(data).options.prefix;
    } catch (err) {
      return '';
    }
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('.vue-admin-inline-add');
    if (!button) return;
    if (button.closest('[data-inline-type="stacked"]')) return;
    event.preventDefault();
    var group = button.closest('.js-inline-admin-formset');
    if (!group) return;
    var prefix = prefixOf(group);
    var table = (window.VueAdminTables || {})[prefix];
    if (table && table.addRow) table.addRow();
  });
})();
