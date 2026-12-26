(function () {
  function listTable() {
    return (window.VueAdminTables || {})['result_list'];
  }

  document.addEventListener('click', function (event) {
    var selectAll = event.target.closest('.vue-admin-select-across');
    var clear = event.target.closest('.vue-admin-clear-selection');
    var table = listTable();
    if (!table) return;
    if (selectAll) {
      event.preventDefault();
      table.enableSelectAcross();
    } else if (clear) {
      event.preventDefault();
      table.clearSelection();
    }
  });
})();
