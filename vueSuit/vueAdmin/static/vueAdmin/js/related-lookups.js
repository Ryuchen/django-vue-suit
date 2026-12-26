(function () {
  var currentFieldId = null;

  function selectedValue(fieldId) {
    var node = document.getElementById(fieldId);
    if (!node) return '';
    if (node.value) return node.value;
    var hidden = document.querySelector('[name="' + fieldId.replace(/^id_/, '') + '"]');
    return hidden ? hidden.value : '';
  }

  function openPopup(url) {
    var name = 'vueAdminPopup' + Date.now();
    window.open(url, name, 'height=640,width=960,resizable=yes,scrollbars=yes');
  }

  function withPopup(url) {
    if (url.indexOf('_popup=') !== -1) return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + '_popup=1';
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest('.related-lookup, .related-widget-wrapper-link');
    if (!link) return;
    var href = link.getAttribute('href');
    var template = link.getAttribute('data-href-template');
    if (template) {
      var fieldId = link.id.replace(/^(change|delete|view)_id_/, 'id_');
      var value = selectedValue(fieldId);
      if (!value) {
        event.preventDefault();
        return;
      }
      href = template.replace('__fk__', value);
    }
    if (!href) return;
    if (link.getAttribute('data-popup') === 'yes' || link.classList.contains('related-lookup')) {
      event.preventDefault();
      currentFieldId = link.id.indexOf('lookup_id_') === 0
        ? 'id_' + link.id.slice('lookup_id_'.length)
        : link.id.replace(/^(add|change|delete)_id_/, 'id_');
      openPopup(withPopup(href));
    }
  });

  window.dismissAddRelatedObjectPopup = function (win, newId, newRepr) {
    if (currentFieldId && window.VueAdminSetFieldValue) {
      window.VueAdminSetFieldValue(currentFieldId, newId, newRepr);
    }
    win.close();
  };
  window.dismissChangeRelatedObjectPopup = function (win, oldId, newRepr, newId) {
    if (currentFieldId && window.VueAdminSetFieldValue) {
      window.VueAdminSetFieldValue(currentFieldId, newId || oldId, newRepr);
    }
    win.close();
  };
  window.dismissDeleteRelatedObjectPopup = function (win, deletedId) {
    if (currentFieldId && window.VueAdminSetFieldValue) {
      var current = selectedValue(currentFieldId);
      if (String(current) === String(deletedId)) {
        window.VueAdminSetFieldValue(currentFieldId, '', '');
      }
    }
    win.close();
  };
})();
