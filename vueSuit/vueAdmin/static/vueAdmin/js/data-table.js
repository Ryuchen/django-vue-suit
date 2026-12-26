(function () {
  var cellCache = {};

  var payloadCache = {};

  function readPayload(id) {
    if (payloadCache[id]) return payloadCache[id];
    var node = document.getElementById(id);
    if (!node) return { columns: [], rows: [], emptyRow: null };
    try {
      payloadCache[id] = JSON.parse(node.textContent);
      return payloadCache[id];
    } catch (err) {
      return { columns: [], rows: [], emptyRow: null };
    }
  }

  document.querySelectorAll('script[type="application/json"][id]').forEach(function (node) {
    readPayload(node.id);
  });

  function cacheKey(tableId, rowKey, columnKey) {
    return tableId + '::' + rowKey + '::' + columnKey;
  }

  function needsMount(node) {
    return /<(vue-admin-|a-)/.test(node.innerHTML || '');
  }

  function mountCell(node) {
    if (!node || node.getAttribute('data-vue-mounted') === '1') return;
    if (needsMount(node) && window.mountVueAdmin) {
      window.mountVueAdmin(node);
    }
    node.setAttribute('data-vue-mounted', '1');
  }

  function hydrateTable(root, tableId, rows) {
    if (!root) return;
    var byKey = {};
    (rows || []).forEach(function (row) {
      byKey[String(row.key)] = row;
    });
    root.querySelectorAll('.vue-admin-table-cell').forEach(function (placeholder) {
      var rowKey = placeholder.getAttribute('data-row-key');
      var columnKey = placeholder.getAttribute('data-column-key');
      var key = cacheKey(tableId, rowKey, columnKey);
      var cached = cellCache[key];
      if (cached) {
        if (cached.parentNode !== placeholder) {
          placeholder.appendChild(cached);
        }
        return;
      }
      var record = byKey[String(rowKey)] || {};
      var html = record[columnKey];
      var holder = document.createElement('div');
      holder.className = 'vue-admin-table-cell-body';
      holder.innerHTML = html == null ? '' : String(html);
      placeholder.appendChild(holder);
      mountCell(holder);
      cellCache[key] = holder;
    });
  }

  function cloneRow(row, index) {
    var next = {};
    Object.keys(row || {}).forEach(function (key) {
      var value = row[key];
      next[key] = typeof value === 'string'
        ? value.replace(/__prefix__/g, String(index)).replace(/-empty/g, '-' + index)
        : value;
    });
    next.key = String(row.key || '').replace(/__prefix__/g, String(index)).replace(/-empty/g, '-' + index);
    if (!next.key) next.key = String(index);
    return next;
  }

  window.VueAdminTables = window.VueAdminTables || {};

  window.VueAdminHydrateTables = function () {
    Object.keys(window.VueAdminTables).forEach(function (id) {
      var table = window.VueAdminTables[id];
      if (table && table.hydrate) table.hydrate();
    });
  };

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
      hydrate: function () {
        var root = this.$el;
        hydrateTable(root, this.tableId || this.payloadId, this.rows);
      },
      addRow: function () {
        if (!this.emptyRow) return;
        var prefix = this.inlinePrefix;
        var total = prefix ? document.getElementById('id_' + prefix + '-TOTAL_FORMS') : null;
        var index = total ? (parseInt(total.value, 10) || 0) : this.rows.length;
        this.rows = this.rows.concat([cloneRow(this.emptyRow, index)]);
        if (total) total.value = String(index + 1);
        var self = this;
        this.$nextTick(function () {
          self.hydrate();
        });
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
        var input = document.querySelector('#changelist-form input[name="select_across"]');
        if (input) input.value = this.selectAcross ? '1' : '0';
      }
    },
    mounted: function () {
      var id = this.tableId || this.payloadId;
      window.VueAdminTables[id] = this;
      if (this.inlinePrefix) window.VueAdminTables[this.inlinePrefix] = this;
      var self = this;
      this.$nextTick(function () {
        self.hydrate();
      });
    },
    updated: function () {
      var self = this;
      this.$nextTick(function () {
        self.hydrate();
      });
    }
  });
})();
