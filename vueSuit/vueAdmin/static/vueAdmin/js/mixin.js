(function () {
  var components = {};
  var listeners = {};

  window.VueAdmin = {
    components: components,
    component: function (name, definition) {
      components[name] = definition;
    }
  };

  // Keep the Vue 2 registration call working for templates that still use it.
  window.Vue.component = function (name, definition) {
    components[name] = definition;
    return definition;
  };

  window.Bus = {
    $on: function (event, handler) {
      (listeners[event] || (listeners[event] = [])).push(handler);
    },
    $emit: function (event, payload) {
      (listeners[event] || []).forEach(function (handler) {
        handler(payload);
      });
    }
  };

  window.mixins = {
    _mixins: [],
    set mixins(object) {
      this._mixins.push(object);
    },
    get mixins() {
      return this._mixins;
    }
  };
})();
