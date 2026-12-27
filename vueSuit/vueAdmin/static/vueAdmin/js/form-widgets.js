(function () {
  var registry = {};

  function readJson(id, fallback) {
    var node = document.getElementById(id);
    if (!node) return fallback;
    try {
      return JSON.parse(node.textContent);
    } catch (err) {
      return fallback;
    }
  }

  function parseJson(value, fallback) {
    if (value == null || value === '') return fallback;
    if (typeof value !== 'string') return value;
    try {
      return JSON.parse(value);
    } catch (err) {
      return fallback;
    }
  }

  function parseStyle(value) {
    if (!value) return undefined;
    if (typeof value === 'object') return value;
    try {
      return JSON.parse(value);
    } catch (err) {
      return undefined;
    }
  }

  function asBool(value) {
    return value === true || value === 'true' || value === '';
  }

  var styleProps = {
    size: String,
    buttonType: String,
    allowClear: { default: false },
    componentClass: String,
    componentStyle: { default: '' },
    rows: { default: null }
  };

  function styleComputed() {
    return {
      resolvedStyle: function () {
        return parseStyle(this.componentStyle);
      },
      clearable: function () {
        return this.allowClear === true || this.allowClear === 'true' ? true : undefined;
      }
    };
  }

  function hostForm(vm) {
    var node = vm.$el;
    if (node && node.nodeType !== 1) node = node.parentElement;
    return window.VueAdminFindForm ? window.VueAdminFindForm(node) : null;
  }

  function bindField(vm, getter) {
    var entry = {
      name: vm.name,
      id: vm.inputId || '',
      getValue: getter,
      setValue: function (value, label) {
        if (typeof vm.applyValue === 'function') vm.applyValue(value, label);
      }
    };
    vm._vueAdminEntry = entry;
    var form = hostForm(vm);
    vm._vueAdminForm = form;
    if (form) form.register(entry);
    if (entry.id) registry[entry.id] = entry;
    if (vm.name) registry[vm.name] = entry;
  }

  function unbindField(vm) {
    var entry = vm._vueAdminEntry;
    if (!entry) return;
    if (vm._vueAdminForm) vm._vueAdminForm.unregister(entry);
    if (entry.id && registry[entry.id] === entry) delete registry[entry.id];
    if (entry.name && registry[entry.name] === entry) delete registry[entry.name];
  }

  var fieldMixin = {
    mounted: function () {
      var self = this;
      bindField(this, function () { return self.submitValue(); });
    },
    beforeUnmount: function () {
      unbindField(this);
    }
  };

  window.VueAdminFieldRegistry = registry;

  window.VueAdminFormWidgets = function (app) {
    app.component('vue-admin-hidden', {
      mixins: [fieldMixin],
      props: {
        name: String,
        value: { default: '' },
        inputId: String
      },
      data: function () {
        return { current: this.value };
      },
      methods: {
        submitValue: function () {
          return this.current;
        },
        applyValue: function (value) {
          this.current = value;
        }
      },
      template: '<span class="vue-admin-hidden" :id="inputId || undefined" hidden></span>'
    });

    app.component('vue-admin-input', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        value: { default: '' },
        inputId: String,
        inputType: { default: 'text' },
        autocomplete: String
      }, styleProps),
      data: function () {
        return { current: this.value == null ? '' : String(this.value) };
      },
      computed: styleComputed(),
      methods: {
        submitValue: function () {
          return this.current;
        },
        applyValue: function (value) {
          this.current = value == null ? '' : String(value);
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-input v-model:value="current" :id="inputId" :type="inputType" :autocomplete="autocomplete" :size="size || undefined" :style="resolvedStyle" :allow-clear="clearable"></a-input>' +
        '</span>'
    });

    app.component('vue-admin-textarea', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        value: { default: '' },
        inputId: String
      }, styleProps),
      data: function () {
        return { current: this.value == null ? '' : String(this.value) };
      },
      computed: Object.assign({
        rowCount: function () {
          var rows = parseInt(this.rows, 10);
          return rows > 0 ? rows : undefined;
        }
      }, styleComputed()),
      methods: {
        submitValue: function () {
          return this.current;
        },
        applyValue: function (value) {
          this.current = value == null ? '' : String(value);
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-textarea v-model:value="current" :id="inputId" :size="size || undefined" :rows="rowCount" :style="resolvedStyle"></a-textarea>' +
        '</span>'
    });

    app.component('vue-admin-number', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        value: { default: '' },
        inputId: String
      }, styleProps),
      data: function () {
        var parsed = this.value === '' || this.value == null ? null : Number(this.value);
        return { current: parsed };
      },
      computed: styleComputed(),
      methods: {
        submitValue: function () {
          return this.current == null || this.current === '' ? '' : String(this.current);
        },
        applyValue: function (value) {
          this.current = value === '' || value == null ? null : Number(value);
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-input-number v-model:value="current" :id="inputId" :size="size || undefined" :style="resolvedStyle"></a-input-number>' +
        '</span>'
    });

    app.component('vue-admin-checkbox', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        inputId: String,
        value: { default: 'on' },
        checked: { default: false }
      }, styleProps),
      data: function () {
        return { current: asBool(this.checked) };
      },
      computed: styleComputed(),
      methods: {
        submitValue: function () {
          if (!this.current) return undefined;
          return this.value == null || this.value === '' ? 'on' : String(this.value);
        },
        applyValue: function (value) {
          this.current = !!value && value !== 'false' && value !== '0';
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-checkbox v-model:checked="current" :id="inputId" :style="resolvedStyle"></a-checkbox>' +
        '</span>'
    });

    app.component('vue-admin-date', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        value: { default: '' },
        inputId: String,
        format: { default: 'YYYY-MM-DD' },
        showTime: { default: false }
      }, styleProps),
      data: function () {
        var parsed = this.value ? dayjs(this.value) : null;
        return { current: parsed && parsed.isValid() ? parsed : null };
      },
      computed: Object.assign({
        timed: function () {
          return this.showTime === true || this.showTime === 'true';
        }
      }, styleComputed()),
      methods: {
        submitValue: function () {
          return this.current ? this.current.format(this.format) : '';
        },
        applyValue: function (value) {
          var parsed = value ? dayjs(value) : null;
          this.current = parsed && parsed.isValid() ? parsed : null;
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-date-picker v-model:value="current" :id="inputId" :format="format" :show-time="timed" :size="size || undefined" :style="resolvedStyle" :allow-clear="clearable"></a-date-picker>' +
        '</span>'
    });

    app.component('vue-admin-time', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        value: { default: '' },
        inputId: String
      }, styleProps),
      data: function () {
        var parsed = this.value ? dayjs(this.value, 'HH:mm:ss') : null;
        return { current: parsed && parsed.isValid() ? parsed : null };
      },
      computed: styleComputed(),
      methods: {
        submitValue: function () {
          return this.current ? this.current.format('HH:mm:ss') : '';
        },
        applyValue: function (value) {
          var parsed = value ? dayjs(value, 'HH:mm:ss') : null;
          this.current = parsed && parsed.isValid() ? parsed : null;
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-time-picker v-model:value="current" :id="inputId" format="HH:mm:ss" :size="size || undefined" :style="resolvedStyle" :allow-clear="clearable"></a-time-picker>' +
        '</span>'
    });

    app.component('vue-admin-select', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        inputId: String,
        optionsId: String,
        selectedId: String,
        optionsJson: [String, Array],
        selectedJson: [String, Array],
        options: { default: null },
        selected: { default: null },
        multiple: { default: false }
      }, styleProps),
      data: function () {
        var multiple = this.multiple === true || this.multiple === 'true';
        var current = this.selected != null ? this.selected : (this.selectedJson ? parseJson(this.selectedJson, multiple ? [] : '') : readJson(this.selectedId, multiple ? [] : ''));
        if (multiple && !Array.isArray(current)) current = current ? [current] : [];
        var options = this.options != null ? this.options : (this.optionsJson ? parseJson(this.optionsJson, []) : readJson(this.optionsId, []));
        if (typeof options === 'string') options = parseJson(options, []);
        return { optionList: options || [], current: current };
      },
      mounted: function () {
        var self = this;
        window.VueAdminSelectRegistry = window.VueAdminSelectRegistry || {};
        if (this.inputId) {
          window.VueAdminSelectRegistry[this.inputId] = function (value, label) {
            self.applyValue(value, label);
          };
        }
      },
      computed: Object.assign({
        isMultiple: function () {
          return this.multiple === true || this.multiple === 'true';
        }
      }, styleComputed()),
      methods: {
        submitValue: function () {
          if (this.isMultiple) return Array.isArray(this.current) ? this.current : [];
          return this.current == null ? '' : String(this.current);
        },
        applyValue: function (value, label) {
          var text = label || String(value);
          if (value !== '' && value != null && !this.optionList.some(function (option) { return String(option.value) === String(value); })) {
            this.optionList = this.optionList.concat([{ value: String(value), label: text }]);
          }
          if (this.isMultiple) {
            var next = Array.isArray(this.current) ? this.current.slice() : [];
            if (value !== '' && value != null && next.indexOf(String(value)) === -1) next.push(String(value));
            if (value === '' || value == null) next = [];
            this.current = next;
          } else {
            this.current = value == null ? '' : String(value);
          }
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-select v-model:value="current" :id="inputId" :options="optionList" :mode="isMultiple ? \'multiple\' : undefined" :size="size || undefined" :style="resolvedStyle || { minWidth: \'180px\' }" :allow-clear="clearable"></a-select>' +
        '</span>'
    });

    app.component('vue-admin-radio', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        inputId: String,
        optionsId: String,
        selectedId: String,
        optionsJson: [String, Array],
        selectedJson: [String, Array],
        options: { default: null },
        selected: { default: null }
      }, styleProps),
      data: function () {
        return {
          optionList: this.options != null ? this.options : (this.optionsJson ? parseJson(this.optionsJson, []) : readJson(this.optionsId, [])),
          current: this.selected != null ? this.selected : (this.selectedJson ? parseJson(this.selectedJson, '') : readJson(this.selectedId, ''))
        };
      },
      computed: styleComputed(),
      methods: {
        submitValue: function () {
          return this.current == null ? '' : String(this.current);
        },
        applyValue: function (value) {
          this.current = value == null ? '' : String(value);
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-radio-group v-model:value="current" :id="inputId" :size="size || undefined" :style="resolvedStyle">' +
            '<a-radio v-for="option in optionList" :key="option.value" :value="option.value">[[ option.label ]]</a-radio>' +
          '</a-radio-group>' +
        '</span>'
    });

    app.component('vue-admin-checkbox-group', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        inputId: String,
        optionsId: String,
        selectedId: String,
        optionsJson: [String, Array],
        selectedJson: [String, Array],
        options: { default: null },
        selected: { default: null }
      }, styleProps),
      data: function () {
        var current = this.selected != null ? this.selected : (this.selectedJson ? parseJson(this.selectedJson, []) : readJson(this.selectedId, []));
        if (!Array.isArray(current)) current = current ? [current] : [];
        return {
          optionList: this.options != null ? this.options : (this.optionsJson ? parseJson(this.optionsJson, []) : readJson(this.optionsId, [])),
          current: current
        };
      },
      computed: styleComputed(),
      methods: {
        submitValue: function () {
          return Array.isArray(this.current) ? this.current : [];
        },
        applyValue: function (value) {
          this.current = Array.isArray(value) ? value : (value ? [String(value)] : []);
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-checkbox-group v-model:value="current" :id="inputId" :options="optionList" :style="resolvedStyle"></a-checkbox-group>' +
        '</span>'
    });

    app.component('vue-admin-file', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        inputId: String,
        currentUrl: String,
        currentLabel: String,
        clearName: String,
        clearId: String,
        clearLabel: { default: 'Clear' }
      }, styleProps),
      data: function () {
        return { fileName: '', clear: false, file: null };
      },
      computed: Object.assign({
        chooseFileLabel: function () {
          var pack = window.VueAdminI18n || {};
          return pack.chooseFile || 'Choose file';
        }
      }, styleComputed()),
      methods: {
        pick: function () {
          this.$refs.file.click();
        },
        onChange: function (event) {
          var file = event.target.files && event.target.files[0];
          this.file = file || null;
          this.fileName = file ? file.name : '';
        },
        submitValue: function () {
          return this.file || undefined;
        },
        applyValue: function () {}
      },
      template:
        '<span class="vue-admin-field vue-admin-file" :class="componentClass" :style="resolvedStyle">' +
          '<a-button v-if="currentUrl" type="link" :href="currentUrl">[[ currentLabel ]]</a-button>' +
          '<input ref="file" class="vue-admin-file-input" type="file" :id="inputId" @change="onChange">' +
          '<a-button :size="size || undefined" :type="buttonType || \'default\'" @click="pick"><a-icon type="upload"></a-icon> [[ chooseFileLabel ]]</a-button>' +
          '<span v-if="fileName">[[ fileName ]]</span>' +
          '<a-checkbox v-if="clearName" v-model:checked="clear" :id="clearId">[[ clearLabel ]]</a-checkbox>' +
          '<vue-admin-hidden v-if="clearName && clear" :name="clearName" value="on" :input-id="clearId"></vue-admin-hidden>' +
        '</span>'
    });

    app.component('vue-admin-autocomplete', {
      mixins: [fieldMixin],
      props: Object.assign({
        name: String,
        inputId: String,
        optionsId: String,
        selectedId: String,
        optionsJson: [String, Array],
        selectedJson: [String, Array],
        options: { default: null },
        selected: { default: null },
        ajaxUrl: String,
        multiple: { default: false }
      }, styleProps),
      data: function () {
        var multiple = this.multiple === true || this.multiple === 'true';
        var current = this.selected != null ? this.selected : (this.selectedJson ? parseJson(this.selectedJson, multiple ? [] : '') : readJson(this.selectedId, multiple ? [] : ''));
        return {
          optionList: this.options != null ? this.options : (this.optionsJson ? parseJson(this.optionsJson, []) : readJson(this.optionsId, [])),
          current: current,
          fetching: false
        };
      },
      computed: Object.assign({
        isMultiple: function () {
          return this.multiple === true || this.multiple === 'true';
        }
      }, styleComputed()),
      methods: {
        search: function (term) {
          var self = this;
          if (!this.ajaxUrl) return;
          this.fetching = true;
          fetch(this.ajaxUrl + '?term=' + encodeURIComponent(term || ''), { credentials: 'same-origin' })
            .then(function (response) { return response.json(); })
            .then(function (payload) {
              self.optionList = (payload.results || []).map(function (item) {
                return { value: String(item.id), label: item.text };
              });
            })
            .finally(function () { self.fetching = false; });
        },
        submitValue: function () {
          if (this.isMultiple) return Array.isArray(this.current) ? this.current : [];
          return this.current == null ? '' : String(this.current);
        },
        applyValue: function (value, label) {
          if (label && value != null && value !== '') {
            var exists = this.optionList.some(function (option) { return String(option.value) === String(value); });
            if (!exists) this.optionList = this.optionList.concat([{ value: String(value), label: label }]);
          }
          this.current = this.isMultiple ? (Array.isArray(value) ? value : (value ? [String(value)] : [])) : (value == null ? '' : String(value));
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<a-select v-model:value="current" :id="inputId" show-search :filter-option="false" :allow-clear="clearable" :options="optionList" :mode="isMultiple ? \'multiple\' : undefined" :size="size || undefined" :style="resolvedStyle || { minWidth: \'220px\' }" @search="search" @focus="search(\'\')"></a-select>' +
        '</span>'
    });

    app.component('vue-admin-field', {
      props: {
        field: { type: Object, required: true }
      },
      computed: {
        styleProps: function () {
          return (this.field && this.field.style) || {};
        }
      },
      template: '#vue-admin-field'
    });

    window.VueAdminSetFieldValue = function (fieldId, value, label) {
      var entry = registry[fieldId];
      if (!entry && fieldId && fieldId.indexOf('id_') === 0) entry = registry[fieldId.slice(3)];
      if (entry && entry.setValue) entry.setValue(value, label);
      if (window.VueAdminSelectRegistry && window.VueAdminSelectRegistry[fieldId]) {
        window.VueAdminSelectRegistry[fieldId](value, label);
      }
    };

    window.VueAdminGetFieldValue = function (fieldId) {
      var entry = registry[fieldId];
      if (!entry && fieldId && fieldId.indexOf('id_') === 0) entry = registry[fieldId.slice(3)];
      if (!entry) return '';
      var value = entry.getValue();
      if (Array.isArray(value)) return value.join(',');
      return value == null ? '' : String(value);
    };
  };
})();
