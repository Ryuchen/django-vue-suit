(function () {
  if (window.__vueAdminPrepopulateBound) return;
  window.__vueAdminPrepopulateBound = true;

  function slugify(value, allowUnicode) {
    var text = String(value || '').toLowerCase();
    if (!allowUnicode) {
      text = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    }
    return text.replace(/[^\w\s-]/g, '').trim().replace(/[-\s]+/g, '-');
  }

  function fieldValue(selector) {
    var fieldId = String(selector || '').replace(/^#/, '');
    if (window.VueAdminGetFieldValue) return window.VueAdminGetFieldValue(fieldId);
    return '';
  }

  function bind() {
    var node = document.getElementById('vue-admin-prepopulated-fields-constants');
    if (!node) return;
    var fields = [];
    try {
      fields = JSON.parse(node.getAttribute('data-prepopulated-fields') || '[]');
    } catch (err) {
      return;
    }
    fields.forEach(function (field) {
      var target = document.querySelector(field.id);
      if (!target || target.dataset.prepopulatedBound) return;
      target.dataset.prepopulatedBound = '1';
      var update = function () {
        if (target.dataset.manual === '1') return;
        var parts = field.dependency_ids.map(fieldValue);
        var next = slugify(parts.join(' '), field.allowUnicode).slice(0, field.maxLength || 50);
        if (window.VueAdminSetFieldValue) {
          window.VueAdminSetFieldValue(field.id.replace(/^#/, ''), next);
        }
      };
      field.dependency_ids.forEach(function (selector) {
        document.addEventListener('input', function (event) {
          var source = document.querySelector(selector);
          if (!source) return;
          if (event.target === source || (source.contains && source.contains(event.target))) {
            update();
          }
        });
      });
      target.addEventListener('input', function () {
        target.dataset.manual = '1';
      });
    });
  }

  document.addEventListener('DOMContentLoaded', bind);
  bind();
})();
