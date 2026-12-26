(function () {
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

  var styleProps = {
    size: String,
    buttonType: String,
    allowClear: { default: false },
    componentClass: String,
    componentStyle: { default: '' }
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

  window.VueAdminFormWidgets = function (app) {
    app.component('vue-admin-input', {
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
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input type="hidden" :name="name" :value="current">' +
          '<a-input v-model:value="current" :id="inputId" :type="inputType" :autocomplete="autocomplete" :size="size || undefined" :style="resolvedStyle" :allow-clear="clearable"></a-input>' +
        '</span>'
    });

    app.component('vue-admin-textarea', {
      props: Object.assign({
        name: String,
        value: { default: '' },
        inputId: String
      }, styleProps),
      data: function () {
        return { current: this.value == null ? '' : String(this.value) };
      },
      computed: styleComputed(),
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input type="hidden" :name="name" :value="current">' +
          '<a-textarea v-model:value="current" :id="inputId" :style="resolvedStyle"></a-textarea>' +
        '</span>'
    });

    app.component('vue-admin-number', {
      props: Object.assign({
        name: String,
        value: { default: '' },
        inputId: String
      }, styleProps),
      data: function () {
        var parsed = this.value === '' || this.value == null ? null : Number(this.value);
        return { current: parsed };
      },
      computed: Object.assign({
        posted: function () {
          return this.current == null || this.current === '' ? '' : String(this.current);
        }
      }, styleComputed()),
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input type="hidden" :name="name" :value="posted">' +
          '<a-input-number v-model:value="current" :id="inputId" :size="size || undefined" :style="resolvedStyle"></a-input-number>' +
        '</span>'
    });

    app.component('vue-admin-checkbox', {
      props: Object.assign({
        name: String,
        inputId: String,
        value: { default: 'on' },
        checked: { default: false }
      }, styleProps),
      data: function () {
        return { current: this.checked === true || this.checked === 'true' || this.checked === '' };
      },
      computed: Object.assign({
        posted: function () {
          return this.value == null || this.value === '' ? 'on' : String(this.value);
        }
      }, styleComputed()),
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input v-if="current" type="hidden" :name="name" :value="posted">' +
          '<a-checkbox v-model:checked="current" :id="inputId"></a-checkbox>' +
        '</span>'
    });

    app.component('vue-admin-date', {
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
        posted: function () {
          return this.current ? this.current.format(this.format) : '';
        }
      }, styleComputed()),
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input type="hidden" :name="name" :value="posted">' +
          '<a-date-picker v-model:value="current" :id="inputId" :format="format" :show-time="showTime" :size="size || undefined" :style="resolvedStyle" :allow-clear="clearable"></a-date-picker>' +
        '</span>'
    });

    app.component('vue-admin-time', {
      props: Object.assign({
        name: String,
        value: { default: '' },
        inputId: String
      }, styleProps),
      data: function () {
        var parsed = this.value ? dayjs(this.value, 'HH:mm:ss') : null;
        return { current: parsed && parsed.isValid() ? parsed : null };
      },
      computed: Object.assign({
        posted: function () {
          return this.current ? this.current.format('HH:mm:ss') : '';
        }
      }, styleComputed()),
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input type="hidden" :name="name" :value="posted">' +
          '<a-time-picker v-model:value="current" :id="inputId" format="HH:mm:ss" :size="size || undefined" :style="resolvedStyle" :allow-clear="clearable"></a-time-picker>' +
        '</span>'
    });

    app.component('vue-admin-select', {
      props: Object.assign({
        name: String,
        inputId: String,
        optionsId: String,
        selectedId: String,
        optionsJson: String,
        selectedJson: String,
        multiple: { default: false }
      }, styleProps),
      data: function () {
        var current = this.selectedJson ? parseJson(this.selectedJson, this.multiple ? [] : '') : readJson(this.selectedId, this.multiple ? [] : '');
        if (this.multiple && !Array.isArray(current)) current = current ? [current] : [];
        return {
          options: this.optionsJson ? parseJson(this.optionsJson, []) : readJson(this.optionsId, []),
          current: current
        };
      },
      mounted: function () {
        var self = this;
        window.VueAdminSelectRegistry = window.VueAdminSelectRegistry || {};
        if (this.inputId) {
          window.VueAdminSelectRegistry[this.inputId] = function (value, label) {
            var text = label || String(value);
            if (!self.options.some(function (option) { return String(option.value) === String(value); })) {
              self.options = self.options.concat([{ value: String(value), label: text }]);
            }
            if (self.multiple) {
              var next = Array.isArray(self.current) ? self.current.slice() : [];
              if (next.indexOf(String(value)) === -1) next.push(String(value));
              self.current = next;
            } else {
              self.current = String(value);
            }
          };
        }
      },
      computed: Object.assign({
        posted: function () {
          if (this.multiple) return '';
          return this.current == null ? '' : String(this.current);
        }
      }, styleComputed()),
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input v-if="!multiple" type="hidden" :name="name" :value="posted">' +
          '<template v-if="multiple"><input v-for="item in current" :key="item" type="hidden" :name="name" :value="item"></template>' +
          '<a-select v-model:value="current" :id="inputId" :options="options" :mode="multiple ? \'multiple\' : undefined" :size="size || undefined" :style="resolvedStyle || { minWidth: \'180px\' }" :allow-clear="clearable"></a-select>' +
        '</span>'
    });

    app.component('vue-admin-radio', {
      props: Object.assign({
        name: String,
        inputId: String,
        optionsId: String,
        selectedId: String
      }, styleProps),
      data: function () {
        return {
          options: readJson(this.optionsId, []),
          current: readJson(this.selectedId, '')
        };
      },
      computed: styleComputed(),
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input type="hidden" :name="name" :value="current">' +
          '<a-radio-group v-model:value="current" :id="inputId" :size="size || undefined">' +
            '<a-radio v-for="option in options" :key="option.value" :value="option.value">[[ option.label ]]</a-radio>' +
          '</a-radio-group>' +
        '</span>'
    });

    app.component('vue-admin-checkbox-group', {
      props: Object.assign({
        name: String,
        inputId: String,
        optionsId: String,
        selectedId: String
      }, styleProps),
      data: function () {
        return {
          options: readJson(this.optionsId, []),
          current: readJson(this.selectedId, [])
        };
      },
      computed: styleComputed(),
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input v-for="item in current" :key="item" type="hidden" :name="name" :value="item">' +
          '<a-checkbox-group v-model:value="current" :id="inputId" :options="options"></a-checkbox-group>' +
        '</span>'
    });

    app.component('vue-admin-file', {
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
        return { fileName: '', clear: false };
      },
      computed: styleComputed(),
      methods: {
        pick: function () {
          this.$refs.file.click();
        },
        onChange: function (event) {
          var file = event.target.files && event.target.files[0];
          this.fileName = file ? file.name : '';
        }
      },
      template:
        '<span class="vue-admin-field vue-admin-file" :class="componentClass">' +
          '<span v-if="currentUrl">[[ currentLabel ]]: <a :href="currentUrl">[[ currentLabel ]]</a></span>' +
          '<input ref="file" class="vue-admin-file-input" type="file" :name="name" :id="inputId" @change="onChange">' +
          '<a-button :size="size || undefined" :type="buttonType || \'default\'" @click="pick"><a-icon type="upload"></a-icon> 选择文件</a-button>' +
          '<span v-if="fileName">[[ fileName ]]</span>' +
          '<a-checkbox v-if="clearName" v-model:checked="clear" :id="clearId">[[ clearLabel ]]</a-checkbox>' +
          '<input v-if="clearName && clear" type="hidden" :name="clearName" value="on">' +
        '</span>'
    });

    app.component('vue-admin-autocomplete', {
      props: Object.assign({
        name: String,
        inputId: String,
        optionsId: String,
        selectedId: String,
        ajaxUrl: String,
        multiple: { default: false }
      }, styleProps),
      data: function () {
        return {
          options: readJson(this.optionsId, []),
          current: readJson(this.selectedId, this.multiple ? [] : ''),
          fetching: false
        };
      },
      computed: styleComputed(),
      methods: {
        search: function (term) {
          var self = this;
          if (!this.ajaxUrl) return;
          this.fetching = true;
          fetch(this.ajaxUrl + '?term=' + encodeURIComponent(term || ''), { credentials: 'same-origin' })
            .then(function (response) { return response.json(); })
            .then(function (payload) {
              var next = (payload.results || []).map(function (item) {
                return { value: String(item.id), label: item.text };
              });
              self.options = next;
            })
            .finally(function () { self.fetching = false; });
        }
      },
      template:
        '<span class="vue-admin-field" :class="componentClass">' +
          '<input v-if="!multiple" type="hidden" :name="name" :value="current == null ? \'\' : current">' +
          '<template v-if="multiple"><input v-for="item in current" :key="item" type="hidden" :name="name" :value="item"></template>' +
          '<a-select v-model:value="current" :id="inputId" show-search :filter-option="false" :allow-clear="clearable" :options="options" :mode="multiple ? \'multiple\' : undefined" :size="size || undefined" :style="resolvedStyle || { minWidth: \'220px\' }" @search="search" @focus="search(\'\')"></a-select>' +
        '</span>'
    });

    window.VueAdminSetFieldValue = function (fieldId, value, label) {
      var hidden = document.getElementById(fieldId);
      if (hidden && hidden.tagName === 'INPUT') {
        hidden.value = value;
        hidden.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (window.VueAdminSelectRegistry && window.VueAdminSelectRegistry[fieldId]) {
        window.VueAdminSelectRegistry[fieldId](value, label);
      }
    };
  };
})();
