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

  var language = (document.documentElement.lang || 'en-us').toLowerCase();
  var chinese = language === 'zh-hans' || language === 'zh-cn' || language.indexOf('zh-hans') === 0 || language.indexOf('zh-cn') === 0;
  var antdLocales = window.VueAdminAntdLocales || {};
  var antdLocale = chinese ? antdLocales.zh_CN : antdLocales.en_US;
  if (window.dayjs) {
    if (chinese && window.dayjs_locale_zh_cn) {
      window.dayjs.locale('zh-cn');
    } else {
      window.dayjs.locale('en');
    }
  }

  var fontFamily = window.getComputedStyle(document.documentElement).getPropertyValue('--va-font').trim();
  var antdTheme = fontFamily ? { token: { fontFamily: fontFamily } } : undefined;

  if (fontFamily && window.G2 && window.G2.Global) {
    var visited = new Set();
    var setChartFont = function (value) {
      if (!value || typeof value !== 'object' || visited.has(value)) return;
      visited.add(value);
      Object.keys(value).forEach(function (key) {
        if (key === 'fontFamily') {
          value[key] = fontFamily;
        } else {
          setChartFont(value[key]);
        }
      });
    };
    setChartFont(window.G2.Global);
  }

  if (window.G2 && window.G2.Global && window.G2.Global.tooltip && window.G2.Global.tooltip['g2-tooltip']) {
    window.G2.Global.tooltip['g2-tooltip'].padding = '8px 12px';
  }

  var app = Vue.createApp({
    mixins: window.mixins.mixins,
    data: function () {
      return {
        antdLocale: antdLocale || undefined,
        antdTheme: antdTheme
      };
    },
    created: function () {
      var store = this.$store;
      var syncCollapsed = function () {
        var collapsed = store.getters['app/collapsed'];
        if (window.innerWidth <= 800 && !collapsed) {
          store.commit('app/changeCollapsed');
        }
      };
      syncCollapsed();
      window.addEventListener('resize', syncCollapsed);
      window.setTimeout(syncCollapsed, 0);
    }
  });
  app.config.compilerOptions.delimiters = ['[[', ']]'];
  app.config.globalProperties.$http = axios;
  app.config.globalProperties.$i18n = window.VueAdminI18n || {};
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
  app.mount('#app');
})();
