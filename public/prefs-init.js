// نضبط اللغة والثيم قبل رسم الصفحة لتفادي الوميض
      try {
        var p = JSON.parse(localStorage.getItem('dhamin-prefs-v2') || '{}');
        var lang = p.lang === 'en' ? 'en' : 'ar';
        var d = document.documentElement;
        d.lang = lang; d.dir = lang === 'ar' ? 'rtl' : 'ltr';
        var dark = p.theme === 'dark' || (p.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
        if (dark) d.classList.add('dark');
        var steps = [0.75, 0.875, 1, 1.125, 1.25, 1.375, 1.5];
        var old = [1, 2, 3, 4, 5];
        var step = steps[p.fontStep] ? p.fontStep : (old[p.font] === undefined ? 2 : old[p.font]);
        d.style.fontSize = (16 * steps[step]) + 'px';
      } catch (e) {}
