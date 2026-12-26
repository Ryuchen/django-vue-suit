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

  function totalInput(prefix) {
    return document.getElementById('id_' + prefix + '-TOTAL_FORMS');
  }

  function addStackedRow(group) {
    var prefix = prefixOf(group);
    var total = totalInput(prefix);
    if (!prefix || !total) return;
    var index = parseInt(total.value, 10) || 0;
    var snapshot = (window.VueAdminInlineSnapshots || {})[group.id];
    if (!snapshot) return;
    var html = snapshot.replace(/__prefix__/g, String(index)).replace('-empty', '-' + index);
    var holder = document.createElement('div');
    holder.innerHTML = html;
    var row = holder.firstElementChild;
    if (!row) return;
    row.classList.remove('empty-form');
    row.id = prefix + '-' + index;
    var empty = group.querySelector('.empty-form');
    group.insertBefore(row, empty ? empty.nextSibling : group.querySelector('.vue-admin-inline-add'));
    total.value = String(index + 1);
    if (window.mountVueAdmin) window.mountVueAdmin(row);
  }

  function addTabularRow(group) {
    var prefix = prefixOf(group);
    var table = (window.VueAdminTables || {})[prefix];
    if (table && table.addRow) table.addRow();
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('.vue-admin-inline-add');
    if (!button) return;
    event.preventDefault();
    var group = button.closest('.js-inline-admin-formset');
    if (!group) return;
    if (group.getAttribute('data-inline-type') === 'stacked') {
      addStackedRow(group);
    } else {
      addTabularRow(group);
    }
  });
})();
