(function () {
  var store = Vuex.createStore({
    modules: {
      app: {
        namespaced: true,
        state: {
          collapsed: false,
          activeKey: '0',
          activePanes: []
        },
        getters: {
          collapsed: function (state) {
            var value = JSON.parse(window.localStorage.getItem('collapsed') || null);
            if (value) state.collapsed = value;
            return state.collapsed;
          },
          activeKey: function (state) {
            var value = JSON.parse(window.localStorage.getItem('activeKey') || null);
            if (value) state.activeKey = value;
            return state.activeKey;
          },
          activeKeys: function (state) {
            var value = JSON.parse(window.localStorage.getItem('activeKey') || null);
            if (value) state.activeKey = value;
            return [state.activeKey];
          },
          activePanes: function (state) {
            var value = JSON.parse(window.localStorage.getItem('activePanes') || null);
            if (value) state.activePanes = value;
            return state.activePanes;
          }
        },
        mutations: {
          changeCollapsed: function (state) {
            state.collapsed = !state.collapsed;
            window.localStorage.setItem('collapsed', JSON.stringify(state.collapsed));
          },
          changeActiveKey: function (state, payload) {
            state.activeKey = payload;
            window.localStorage.setItem('activeKey', JSON.stringify(state.activeKey));
          },
          addActivePanes: function (state, payload) {
            if (state.activePanes.findIndex(function (obj) { return obj.key === payload.key; }) === -1) {
              state.activePanes.push(payload);
            }
            window.localStorage.setItem('activePanes', JSON.stringify(state.activePanes));
          },
          delActivePanes: function (state, payload) {
            state.activePanes.splice(payload, 1);
            window.localStorage.setItem('activePanes', JSON.stringify(state.activePanes));
          }
        }
      }
    }
  });

  var app = Vue.createApp({
    mixins: window.mixins.mixins,
    created: function () {
      if (window.innerWidth <= 992) {
        this.$store.commit('app/changeCollapsed');
      }
    }
  });
  // Vue 3's HTML parser cannot treat <% %> as interpolation because < starts a tag.
  app.config.compilerOptions.delimiters = ['[[', ']]'];
  app.config.globalProperties.$http = axios;
  app.use(store);
  app.use(antd);
  app.component('a-icon', {
    props: ['type'],
    computed: {
      paths: function () {
        var icons = window.VueAdminIcons || {};
        return icons[this.type] || [];
      }
    },
    template: '<span class="vue-admin-icon anticon" :data-icon="type" aria-hidden="true"><svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor" focusable="false"><path v-for="(d, index) in paths" :key="index" :d="d"></path></svg></span>'
  });
  Object.keys(window.VueAdmin.components).forEach(function (name) {
    app.component(name, window.VueAdmin.components[name]);
  });
  if (window.VueAdminFormWidgets) {
    window.VueAdminFormWidgets(app);
  }
  window.VueAdminInlineSnapshots = {};
  document.querySelectorAll('.js-inline-admin-formset[data-inline-type="stacked"] .empty-form').forEach(function (node) {
    var group = node.closest('.js-inline-admin-formset');
    if (group) window.VueAdminInlineSnapshots[group.id] = node.outerHTML;
  });
  function registerAdmin(target) {
    target.component('a-icon', {
      props: ['type'],
      computed: {
        paths: function () {
          var icons = window.VueAdminIcons || {};
          return icons[this.type] || [];
        }
      },
      template: '<span class="vue-admin-icon anticon" :data-icon="type" aria-hidden="true"><svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor" focusable="false"><path v-for="(d, index) in paths" :key="index" :d="d"></path></svg></span>'
    });
    Object.keys(window.VueAdmin.components).forEach(function (name) {
      target.component(name, window.VueAdmin.components[name]);
    });
    if (window.VueAdminFormWidgets) {
      window.VueAdminFormWidgets(target);
    }
    target.use(antd);
  }
  window.mountVueAdmin = function (el) {
    var nested = Vue.createApp({});
    nested.config.compilerOptions.delimiters = ['[[', ']]'];
    registerAdmin(nested);
    nested.mount(el);
  };
  app.mount('#app');
})();

