(function () {
  var forms = {};

  function parseJson(value, fallback) {
    if (value == null || value === '') return fallback;
    if (typeof value !== 'string') return value;
    try {
      return JSON.parse(value);
    } catch (err) {
      return fallback;
    }
  }

  var jsonCache = {};

  function cacheJsonScripts() {
    document.querySelectorAll('script[type="application/json"][id]').forEach(function (node) {
      if (jsonCache[node.id]) return;
      jsonCache[node.id] = parseJson(node.textContent, null);
    });
  }

  function readJson(id, fallback) {
    if (!id) return fallback;
    if (Object.prototype.hasOwnProperty.call(jsonCache, id) && jsonCache[id] != null) return jsonCache[id];
    var node = document.getElementById(id);
    if (!node) return fallback;
    jsonCache[id] = parseJson(node.textContent, fallback);
    return jsonCache[id];
  }

  cacheJsonScripts();

  function currentUrl() {
    return window.location.href.split('#')[0];
  }

  function followResponse(response) {
    return response.text().then(function (html) {
      var finalUrl = (response.url || '').split('#')[0];
      if (finalUrl && finalUrl !== currentUrl()) {
        window.history.replaceState(null, '', response.url);
      }
      document.open();
      document.write(html);
      document.close();
    });
  }

  function appendValue(body, name, value) {
    if (value == null) return;
    if (Array.isArray(value)) {
      value.forEach(function (item) {
        appendValue(body, name, item);
      });
      return;
    }
    if (typeof File !== 'undefined' && value instanceof File) {
      body.append(name, value);
      return;
    }
    body.append(name, String(value));
  }

  window.VueAdminForms = forms;

  window.VueAdminSubmit = {
    post: function (action, fields, multipart) {
      var body = multipart ? new FormData() : new URLSearchParams();
      Object.keys(fields || {}).forEach(function (name) {
        appendValue(body, name, fields[name]);
      });
      var headers = {};
      if (!multipart) headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
      return fetch(action, {
        method: 'POST',
        body: body,
        credentials: 'same-origin',
        redirect: 'follow',
        headers: headers
      }).then(followResponse);
    },
    get: function (url) {
      window.location.assign(url);
    }
  };

  window.VueAdmin.component('vue-admin-form', {
    template: '#vue-admin-form',
    props: {
      formId: { type: String, default: '' },
      action: { type: String, default: '' },
      method: { type: String, default: 'post' },
      multipart: { default: false },
      csrfToken: { type: String, default: '' },
      hiddenId: { type: String, default: '' },
      extraClass: { type: String, default: '' }
    },
    data: function () {
      return {
        hiddenFields: readJson(this.hiddenId, []),
        getters: [],
        submitting: false
      };
    },
    computed: {
      isMultipart: function () {
        return this.multipart === true || this.multipart === 'true' || this.multipart === 'yes';
      }
    },
    methods: {
      register: function (entry) {
        this.getters.push(entry);
      },
      unregister: function (entry) {
        this.getters = this.getters.filter(function (item) { return item !== entry; });
      },
      setHidden: function (name, value) {
        var found = false;
        this.hiddenFields = this.hiddenFields.map(function (field) {
          if (field.name !== name) return field;
          found = true;
          return { name: field.name, value: value, id: field.id || '' };
        });
        if (!found) this.hiddenFields = this.hiddenFields.concat([{ name: name, value: value }]);
      },
      hiddenValue: function (name) {
        var match = this.hiddenFields.filter(function (field) { return field.name === name; })[0];
        return match ? match.value : '';
      },
      nativeFields: function (submitted) {
        var fields = [];
        if (!this.$el || !this.$el.querySelectorAll) return fields;
        var nodes = this.$el.querySelectorAll('input[name], select[name], textarea[name]');
        Array.prototype.forEach.call(nodes, function (node) {
          if (!node.name || node.disabled || submitted[node.name]) return;
          var type = (node.type || '').toLowerCase();
          if (type === 'submit' || type === 'button' || type === 'reset' || type === 'image' || type === 'file') {
            if (type === 'file' && node.files) {
              Array.prototype.forEach.call(node.files, function (file) {
                fields.push([node.name, file]);
              });
            }
            return;
          }
          if ((type === 'checkbox' || type === 'radio') && !node.checked) return;
          if (node.tagName === 'SELECT' && node.multiple) {
            Array.prototype.forEach.call(node.selectedOptions || [], function (option) {
              fields.push([node.name, option.value]);
            });
            return;
          }
          fields.push([node.name, node.value]);
        });
        return fields;
      },
      collect: function (buttonName, buttonValue) {
        var fields = [];
        if (this.csrfToken) fields.push(['csrfmiddlewaretoken', this.csrfToken]);
        this.hiddenFields.forEach(function (field) {
          if (!field || !field.name) return;
          fields.push([field.name, field.value == null ? '' : field.value]);
        });
        var submitted = {};
        this.getters.forEach(function (entry) {
          var value = entry.getValue();
          if (value === undefined) return;
          submitted[entry.name] = true;
          if (Array.isArray(value)) {
            value.forEach(function (item) { fields.push([entry.name, item]); });
          } else {
            fields.push([entry.name, value]);
          }
        });
        this.nativeFields(submitted).forEach(function (pair) {
          fields.push(pair);
        });
        if (buttonName) fields.push([buttonName, buttonValue == null ? '' : buttonValue]);
        return fields;
      },
      submit: function (buttonName, buttonValue) {
        if (this.submitting) return;
        this.submitting = true;
        var body = this.isMultipart ? new FormData() : new URLSearchParams();
        this.collect(buttonName, buttonValue).forEach(function (pair) {
          appendValue(body, pair[0], pair[1]);
        });
        var headers = {};
        if (!this.isMultipart) headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
        var self = this;
        fetch(this.action || window.location.href, {
          method: 'POST',
          body: body,
          credentials: 'same-origin',
          redirect: 'follow',
          headers: headers
        }).then(followResponse).catch(function () {
          self.submitting = false;
        });
      },
      onClick: function (event) {
        var button = event.target.closest && event.target.closest('[data-vue-submit]');
        if (!button || !this.$el.contains(button)) return;
        event.preventDefault();
        this.submit(button.getAttribute('data-submit-name') || '', button.getAttribute('data-submit-value') || '');
      }
    },
    beforeMount: function () {
      var id = this.formId || this.hiddenId || String(Object.keys(forms).length);
      this.formKey = id;
      forms[id] = this;
    },
    mounted: function () {
      this.$el.addEventListener('click', this.onClick);
    },
    beforeUnmount: function () {
      this.$el.removeEventListener('click', this.onClick);
      if (this.formKey) delete forms[this.formKey];
    }
  });

  window.VueAdmin.component('vue-admin-search', {
    template: '#vue-admin-search',
    props: {
      searchVar: { type: String, default: 'q' },
      searchValue: { type: String, default: '' },
      paramsId: { type: String, default: '' },
      placeholder: { type: String, default: '' },
      size: { type: String, default: 'middle' },
      buttonSize: { type: String, default: 'middle' },
      inputStyle: { type: String, default: '' }
    },
    data: function () {
      return {
        current: this.searchValue || '',
        params: readJson(this.paramsId, {})
      };
    },
    methods: {
      search: function () {
        var params = new URLSearchParams();
        var source = this.params || {};
        Object.keys(source).forEach(function (key) {
          if (key !== this.searchVar) params.set(key, source[key]);
        }, this);
        if (this.current) params.set(this.searchVar, this.current);
        var query = params.toString();
        window.VueAdminSubmit.get(window.location.pathname + (query ? '?' + query : ''));
      }
    }
  });

  window.VueAdminFindForm = function (node) {
    var host = node && node.closest ? node.closest('[data-vue-admin-form]') : null;
    if (!host) return null;
    return forms[host.getAttribute('data-vue-admin-form')] || null;
  };
})();
