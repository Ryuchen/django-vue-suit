(function () {
  var key = 'vueAdminTheme';

  function preference() {
    var value = 'system';
    try {
      value = window.localStorage.getItem(key) || 'system';
    } catch (error) {
      value = 'system';
    }
    if (value !== 'light' && value !== 'dark' && value !== 'system') {
      value = 'system';
    }
    return value;
  }

  function resolved(pref) {
    if (pref === 'light' || pref === 'dark') {
      return pref;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function apply() {
    var pref = preference();
    var theme = resolved(pref);
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-theme-preference', pref);
    window.dispatchEvent(new CustomEvent('vue-admin-theme', { detail: { preference: pref, theme: theme } }));
  }

  window.VueAdminTheme = {
    key: key,
    get: preference,
    resolved: function () {
      return resolved(preference());
    },
    set: function (value) {
      if (value !== 'light' && value !== 'dark' && value !== 'system') {
        value = 'system';
      }
      try {
        window.localStorage.setItem(key, value);
      } catch (error) {
        /* ignore quota errors; the current page still applies the choice */
      }
      apply();
    },
    apply: apply
  };

  apply();

  var media = window.matchMedia('(prefers-color-scheme: dark)');
  var onMedia = function () {
    if (preference() === 'system') {
      apply();
    }
  };
  if (media.addEventListener) {
    media.addEventListener('change', onMedia);
  } else if (media.addListener) {
    media.addListener(onMedia);
  }

  window.addEventListener('storage', function (event) {
    if (event.key === key) {
      apply();
    }
  });
})();
