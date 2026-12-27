(function () {
  var payloadCache = {};

  function readPayload(id) {
    if (payloadCache[id]) return payloadCache[id];
    var node = document.getElementById(id);
    if (!node) return { columns: [], rows: [], emptyRow: null, hiddenFields: [], management: [] };
    try {
      payloadCache[id] = JSON.parse(node.textContent);
      return payloadCache[id];
    } catch (err) {
      return { columns: [], rows: [], emptyRow: null, hiddenFields: [], management: [] };
    }
  }

  document.querySelectorAll('script[type="application/json"][id]').forEach(function (node) {
    readPayload(node.id);
  });

  function replacePrefix(value, index) {
    if (typeof value === 'string') {
      return value.replace(/__prefix__/g, String(index)).replace(/-empty/g, '-' + index);
    }
    if (Array.isArray(value)) {
      return value.map(function (item) { return replacePrefix(item, index); });
    }
    if (value && typeof value === 'object') {
      var next = {};
      Object.keys(value).forEach(function (key) {
        next[key] = replacePrefix(value[key], index);
      });
      return next;
    }
    return value;
  }

  function cloneRow(row, index) {
    var next = replacePrefix(row, index);
    if (!next.key) next.key = String(index);
    return next;
  }

  function hostForm(vm) {
    return window.VueAdminFindForm ? window.VueAdminFindForm(vm.$el) : null;
  }

  window.VueAdmin.component('vue-admin-table-cell', {
    template: '#vue-admin-table-cell',
    props: {
      cell: { default: null },
      errors: { default: null },
      cellClass: { type: String, default: '' }
    },
    computed: {
      numericClass: function () {
        var cell = this.cell;
        if (!cell) return '';
        if (cell.numeric) return 'vue-admin-cell-numeric';
        if (cell.label && cell.label.numeric) return 'vue-admin-cell-numeric';
        return '';
      }
    }
  });

  window.VueAdminTables = window.VueAdminTables || {};

  window.VueAdmin.component('vue-admin-table', {
    template: '#vue-admin-table',
    props: {
      payloadId: { type: String, required: true },
      extraClass: { type: String, default: '' },
      extraStyle: { type: String, default: '' },
      selectable: { default: false },
      tableId: { type: String, default: '' },
      inlinePrefix: { type: String, default: '' }
    },
    data: function () {
      var payload = readPayload(this.payloadId);
      return {
        columns: payload.columns || [],
        rows: payload.rows || [],
        emptyRow: payload.emptyRow || null,
        management: payload.management || [],
        selectedKeys: [],
        selectAcross: false
      };
    },
    computed: {
      wrapperClass: function () {
        return this.extraClass
          ? ('vue-admin-table ant-table-wrapper ' + this.extraClass)
          : 'vue-admin-table ant-table-wrapper';
      },
      wrapperStyle: function () {
        return this.extraStyle || null;
      },
      isSelectable: function () {
        return this.selectable === true || this.selectable === 'true' || this.selectable === 'yes';
      },
      selection: function () {
        var self = this;
        if (!this.isSelectable) return null;
        return {
          selectedRowKeys: this.selectedKeys,
          onChange: function (keys) {
            self.selectedKeys = keys.map(String);
            self.selectAcross = false;
            self.syncSelectAcross();
          }
        };
      }
    },
    methods: {
      recordKey: function (record) {
        return record.key;
      },
      addRow: function () {
        if (!this.emptyRow) return;
        var form = hostForm(this);
        var prefix = this.inlinePrefix;
        var totalName = prefix ? prefix + '-TOTAL_FORMS' : '';
        var index = this.rows.length;
        if (form && totalName) {
          index = parseInt(form.hiddenValue(totalName), 10) || 0;
        }
        this.rows = this.rows.concat([cloneRow(this.emptyRow, index)]);
        if (form && totalName) form.setHidden(totalName, String(index + 1));
      },
      selectAllVisible: function () {
        this.selectedKeys = this.rows.map(function (row) { return String(row.key); });
      },
      clearSelection: function () {
        this.selectedKeys = [];
        this.selectAcross = false;
        this.syncSelectAcross();
      },
      enableSelectAcross: function () {
        this.selectAllVisible();
        this.selectAcross = true;
        this.syncSelectAcross();
      },
      syncSelectAcross: function () {
        var value = this.selectAcross ? '1' : '0';
        var form = hostForm(this);
        if (form) form.setHidden('select_across', value);
        if (window.VueAdminSetFieldValue) {
          window.VueAdminSetFieldValue('id_select_across', value);
        }
      },
      registerSelection: function () {
        var self = this;
        var form = hostForm(this);
        if (!form || !this.isSelectable) return;
        this._selectionEntry = {
          name: '_selected_action',
          getValue: function () { return self.selectedKeys.slice(); },
          setValue: function () {}
        };
        form.register(this._selectionEntry);
      }
    },
    mounted: function () {
      var id = this.tableId || this.payloadId;
      window.VueAdminTables[id] = this;
      if (this.inlinePrefix) window.VueAdminTables[this.inlinePrefix] = this;
      var form = hostForm(this);
      var self = this;
      (this.management || []).forEach(function (field) {
        if (form) form.setHidden(field.name, field.value);
      });
      this.registerSelection();
      this._form = form;
    },
    beforeUnmount: function () {
      if (this._form && this._selectionEntry) this._form.unregister(this._selectionEntry);
    }
  });

  window.VueAdmin.component('vue-admin-stacked-inline', {
    template: '#vue-admin-stacked-inline',
    props: {
      payloadId: { type: String, required: true },
      buttonType: { type: String, default: 'default' },
      buttonSize: { type: String, default: 'middle' }
    },
    data: function () {
      var payload = readPayload(this.payloadId);
      return {
        prefix: payload.prefix || '',
        title: payload.title || '',
        verboseName: payload.verboseName || '',
        canAdd: !!payload.canAdd,
        rows: payload.rows || [],
        emptyRow: payload.emptyRow || null,
        management: payload.management || [],
        nonFormErrors: payload.nonFormErrors || [],
        formsetData: payload.formsetData || ''
      };
    },
    methods: {
      addRow: function () {
        if (!this.emptyRow) return;
        var form = window.VueAdminFindForm ? window.VueAdminFindForm(this.$el) : null;
        var totalName = this.prefix + '-TOTAL_FORMS';
        var index = form ? (parseInt(form.hiddenValue(totalName), 10) || 0) : this.rows.length;
        var next = cloneRow(this.emptyRow, index);
        next.number = index + 1;
        this.rows = this.rows.concat([next]);
        if (form) form.setHidden(totalName, String(index + 1));
      }
    },
    mounted: function () {
      var form = window.VueAdminFindForm ? window.VueAdminFindForm(this.$el) : null;
      var self = this;
      (this.management || []).forEach(function (field) {
        if (form) form.setHidden(field.name, field.value);
      });
      window.VueAdminStacked = window.VueAdminStacked || {};
      window.VueAdminStacked[this.prefix] = this;
    }
  });
})();
