(function () {
  var node = document.getElementById('vue-admin-popup-response-constants');
  if (!node || !window.opener) return;
  var data = JSON.parse(node.getAttribute('data-popup-response') || '{}');
  if (data.action === 'change') {
    window.opener.dismissChangeRelatedObjectPopup(window, data.value, data.obj, data.new_value);
  } else if (data.action === 'delete') {
    window.opener.dismissDeleteRelatedObjectPopup(window, data.value);
  } else {
    window.opener.dismissAddRelatedObjectPopup(window, data.value, data.obj);
  }
})();
