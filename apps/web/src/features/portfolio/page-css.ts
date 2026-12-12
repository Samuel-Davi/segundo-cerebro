/**
 * The published page is one file with no access to the app's stylesheet, so it carries its own
 * copy of the notebook's colours. `page.test.tsx` checks them against globals.css.
 */
export const PAGE_COLORS = {
  light: {
    paper: '#f4ede1',
    'paper-raised': '#fbf7ef',
    ink: '#2b2118',
    'ink-muted': '#6b5a4a',
    rule: 'rgb(43 33 24 / 0.14)',
    'rule-strong': '#8c8175',
    stamp: '#a8442a',
    'stamp-deep': '#8f3820',
    'stamp-ink-on': '#fffaf2',
  },
  dark: {
    paper: '#1d1712',
    'paper-raised': '#2a221b',
    ink: '#efe5d4',
    'ink-muted': '#bcab95',
    rule: 'rgb(239 229 212 / 0.14)',
    'rule-strong': '#80776b',
    stamp: '#e58a66',
    'stamp-deep': '#f09d7b',
    'stamp-ink-on': '#1d1712',
  },
} as const;

const variables = (colors: Record<string, string>) =>
  Object.entries(colors)
    .map(([name, value]) => `--${name}:${value};`)
    .join('');

export const PAGE_CSS = `
:root{color-scheme:light dark;${variables(PAGE_COLORS.light)}}
@media (prefers-color-scheme:dark){:root{${variables(PAGE_COLORS.dark)}}}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{background:var(--paper);color:var(--ink);font:400 1.0625rem/1.65 Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-wrap:anywhere}
h1,h2,h3{font-family:Piazzolla,Georgia,serif;font-weight:600;text-wrap:balance}
a{color:inherit;text-underline-offset:.25em;text-decoration-thickness:1px}
a:hover{text-decoration-thickness:2px}
:focus-visible{outline:2px solid var(--stamp);outline-offset:3px;border-radius:4px}
::selection{background:color-mix(in srgb,var(--stamp) 24%,transparent)}
ul{list-style:none}
.page{max-width:68rem;margin:0 auto;padding:0 1.25rem}
.links{display:flex;flex-wrap:wrap;align-items:center;gap:0 1.5rem}
.links a{display:inline-flex;align-items:center;min-height:2.75rem}
.call{display:inline-flex;align-items:center;min-height:3.25rem;padding:0 1.5rem;border-radius:.375rem;background:var(--stamp);color:var(--stamp-ink-on);font-weight:600;text-decoration:none}
.call:hover{background:var(--stamp-deep)}
.top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 2rem;padding-block:1rem}
.top .name{font:600 1.5rem/2rem Piazzolla,Georgia,serif}
.hero{padding-block:clamp(2.5rem,8vw,6rem) clamp(3rem,8vw,6rem)}
.hero h1{max-width:20ch;font-size:clamp(2.25rem,1.4rem + 3.8vw,4.25rem);line-height:1.08;letter-spacing:-.02em}
.hero .actions{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1.75rem;margin-top:2.25rem}
.projects>h2,.about h2{font-size:1.375rem;line-height:1.75rem}
.projects>h2{padding-bottom:1rem}
.project{display:grid;gap:1.75rem;padding-block:2.5rem;border-top:1px solid var(--rule-strong)}
.project h3{font-size:clamp(1.75rem,1.4rem + 1.4vw,2.375rem);line-height:1.15;letter-spacing:-.015em}
.project .summary{margin-top:.75rem;color:var(--ink-muted);font-size:1rem}
.project .tech{margin-top:1rem;font-size:.9375rem}
.project .links{margin-top:.5rem}
.story{display:grid;gap:1.5rem;max-width:40rem}
.story dt{color:var(--ink-muted);font-size:.9375rem;font-weight:500}
.story dd{white-space:pre-line;text-wrap:pretty}
.story .result dd{font:500 1.375rem/1.45 Piazzolla,Georgia,serif}
.applied{max-width:40rem;margin-top:2rem}
.applied h4{font-size:1rem;font-weight:600}
.applied>p{color:var(--ink-muted);font-size:.9375rem}
.applied li{display:flex;flex-direction:column;align-items:flex-start;gap:1rem;padding-block:1.25rem;border-bottom:1px solid var(--rule)}
.applied li:last-child{border-bottom:0}
.applied li p{white-space:pre-line}
.stamp{flex-shrink:0;color:var(--stamp);rotate:-3deg;overflow:visible}
.stamp-label{font:600 12px Inter,system-ui,sans-serif;letter-spacing:.12em}
.stamp-date{font:700 13px Inter,system-ui,sans-serif;letter-spacing:.08em;font-variant-numeric:tabular-nums}
.about{display:grid;gap:1rem;padding-block:3rem;border-top:1px solid var(--rule-strong)}
.about p{max-width:40rem;white-space:pre-line;text-wrap:pretty}
.contact{background:var(--paper-raised);border-top:1px solid var(--rule)}
.contact .page{padding-block:clamp(3rem,7vw,5rem)}
.contact h2{font-size:clamp(1.75rem,1.4rem + 2vw,2.75rem);line-height:1.15;letter-spacing:-.015em}
.contact .actions{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1.75rem;margin-top:1.5rem}
@media (min-width:40rem){.page{padding-inline:2rem}.applied li{flex-direction:row;justify-content:space-between;align-items:center;gap:2rem}}
@media (min-width:60rem){.project,.about{grid-template-columns:minmax(0,19rem) minmax(0,1fr);gap:4rem}.project{padding-block:3.5rem}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media print{.contact,body{background:none}}
`;

/** The same two faces the app uses, inside the file: the page asks nothing of other sites. */
export const fontFace = (family: string, base64: string) =>
  `@font-face{font-family:${family};font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${base64}) format("woff2")}`;
