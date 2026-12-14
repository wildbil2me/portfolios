/* Collects every Content Security Policy refusal on this page, from the first one (WO-1.5).

   A classic script loaded in <head>, so it is listening before the inline probe at the end of <body>
   is refused; csp.js is a module, runs after parsing, and would miss that event. csp.js reads the list
   and listens for later ones itself. */
(function () {
  'use strict';
  window.__cspViolations = [];
  document.addEventListener('securitypolicyviolation', function (e) {
    window.__cspViolations.push({
      directive: e.effectiveDirective || e.violatedDirective,
      blocked: e.blockedURI,
      source: e.sourceFile,
      line: e.lineNumber
    });
  });
})();
