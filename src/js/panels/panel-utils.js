/* ============================================================
   Shared panel utilities (rebuilt pattern).
   ------------------------------------------------------------
   In production each web resource runs in its own iframe and
   acquires the client API via window.parent.Xrm. This helper
   centralizes that acquisition (cross-cutting rebuild note) with a friendly fallback, plus the tiny helpers the
   suite shares: HTML escaping, safe markup injection, toasts.
   ============================================================ */
(function () {
  'use strict';

  // Production pattern: web resource iframe reaches the host form via
  // window.parent.Xrm. In the single-file demo parent === window, so the
  // same expression resolves to the mock - the panel code keeps its shape.
  function getXrm() {
    var xrm = (window.parent && window.parent.Xrm) || window.Xrm;
    if (!xrm) console.error('[panels] Xrm not available - this panel must run inside a model-driven form (or the demo shell).');
    return xrm;
  }

  function esc(value) {
    var div = document.createElement('div');
    div.textContent = value == null ? '' : String(value);
    // textContent -> innerHTML round trip escapes &, <, >
    return div.innerHTML;
  }

  // Markup injection discipline: templates are static or pre-escaped via esc().
  function setHTML(node, html) {
    node.textContent = '';
    node.insertAdjacentHTML('afterbegin', html);
  }

  // Panel-local toast: caller provides the absolutely-positioned element.
  function showToast(toastEl, message, ms) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    setTimeout(function () { toastEl.classList.remove('show'); }, ms || 3000);
  }

  function stripBraces(id) { return String(id || '').replace(/[{}]/g, ''); }

  window.PanelUtils = {
    getXrm: getXrm,
    esc: esc,
    setHTML: setHTML,
    showToast: showToast,
    stripBraces: stripBraces
  };
  window.DemoPanels = window.DemoPanels || {};
})();
