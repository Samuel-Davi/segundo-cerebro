// Applies the saved theme before first paint, so the page never flashes the wrong one.
// The choice ('system' | 'light' | 'dark') lives in localStorage; see src/lib/theme.ts.
(function () {
  var dark = false;
  try {
    var choice = localStorage.getItem('segundo-cerebro:theme') || 'system';
    dark =
      choice === 'dark' ||
      (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch {
    // Private mode: light.
  }
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  // The bar above the installed app: the notebook's paper (--paper) in that theme.
  var bar = document.createElement('meta');
  bar.name = 'theme-color';
  bar.content = dark ? '#1d1712' : '#f4ede1';
  document.head.appendChild(bar);
})();
