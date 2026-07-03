/* ============================================================
   Demo infrastructure: shell core services.
   ------------------------------------------------------------
   Dialog host, progress overlay, alert/confirm dialogs. The mock
   Xrm delegates here. Web-resource dialogs reproduce the platform
   chrome closely enough that rebuilt panel code runs unmodified -
   including the close button carrying data-id="dialogCloseIconButton",
   which the production validation panel clicks to close itself.
   ============================================================ */
(function () {
  'use strict';

  var registry = {};        // webresource name -> { mount(container, dataParam, dialog) }
  var currentForm = null;   // registered by the form screen

  // Markup helper: static template strings only; dynamic values are always
  // injected via textContent afterwards, never concatenated into markup.
  function setHTML(node, html) {
    node.textContent = '';
    node.insertAdjacentHTML('afterbegin', html);
  }
  function el(tag, cls, staticHtml) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (staticHtml != null) setHTML(e, staticHtml);
    return e;
  }

  /* ---------- progress indicator ---------- */

  var progressNode = null;
  function showProgress(message) {
    hideProgress();
    progressNode = el('div', 'demo-progress-overlay',
      '<div class="demo-progress-box"><div class="demo-spinner"></div><div class="demo-progress-text"></div></div>');
    progressNode.querySelector('.demo-progress-text').textContent = message || 'Working...';
    document.body.appendChild(progressNode);
  }
  function hideProgress() {
    if (progressNode && progressNode.parentNode) progressNode.parentNode.removeChild(progressNode);
    progressNode = null;
  }

  /* ---------- alert / confirm ---------- */

  function baseDialog(contentHtml, opts) {
    var overlay = el('div', 'demo-dialog-overlay');
    var box = el('div', 'demo-dialog-box');
    if (opts && opts.width) box.style.width = opts.width + 'px';
    if (opts && opts.height) box.style.height = opts.height + 'px';
    setHTML(box, contentHtml);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    return { overlay: overlay, box: box, close: function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); } };
  }

  function openAlertDialog(strings) {
    return new Promise(function (resolve) {
      var d = baseDialog(
        '<div class="demo-dialog-body"><div class="demo-dialog-title"></div><div class="demo-dialog-text"></div></div>' +
        '<div class="demo-dialog-footer"><button class="demo-btn demo-btn-primary" data-act="ok">OK</button></div>',
        { width: 420 });
      d.box.querySelector('.demo-dialog-title').textContent = (strings && strings.title) || '';
      d.box.querySelector('.demo-dialog-text').textContent = (strings && strings.text) || String(strings || '');
      d.box.querySelector('[data-act="ok"]').onclick = function () { d.close(); resolve(); };
    });
  }

  function openConfirmDialog(strings) {
    return new Promise(function (resolve) {
      var d = baseDialog(
        '<div class="demo-dialog-body"><div class="demo-dialog-title"></div><div class="demo-dialog-text"></div></div>' +
        '<div class="demo-dialog-footer">' +
        '<button class="demo-btn" data-act="cancel">Cancel</button>' +
        '<button class="demo-btn demo-btn-primary" data-act="ok">OK</button></div>',
        { width: 420 });
      d.box.querySelector('.demo-dialog-title').textContent = (strings && strings.title) || 'Confirm';
      d.box.querySelector('.demo-dialog-text').textContent = (strings && strings.text) || '';
      d.box.querySelector('[data-act="ok"]').onclick = function () { d.close(); resolve({ confirmed: true }); };
      d.box.querySelector('[data-act="cancel"]').onclick = function () { d.close(); resolve({ confirmed: false }); };
    });
  }

  /* ---------- web resource dialog host ----------
     Mirrors Xrm.Navigation.navigateTo({pageType:"webresource"}, {target:2}).
     The promise resolves when the dialog closes, with {returnValue} -
     same shape the production success callback handles.               */

  function openWebResourceDialog(pageInput, navigationOptions) {
    return new Promise(function (resolve) {
      var name = pageInput.webresourceName;
      var renderer = registry[name];
      var w = (navigationOptions && navigationOptions.width) || 700;
      var h = (navigationOptions && navigationOptions.height) || 700;
      var overlay = el('div', 'demo-dialog-overlay');
      var box = el('div', 'demo-dialog-box demo-wr-dialog');
      box.style.width = Math.min(w, window.innerWidth - 32) + 'px';
      box.style.height = Math.min(h, window.innerHeight - 32) + 'px';

      // Platform-style chrome: optional title + close X. A single-space
      // title (production trick) renders as an empty header, like the real thing.
      var chrome = el('div', 'demo-wr-chrome');
      var title = el('div', 'demo-wr-title');
      var titleText = navigationOptions && navigationOptions.title;
      title.textContent = titleText && titleText.trim() ? titleText : '';
      var closeBtn = el('button', 'demo-wr-close', '&#10005;');
      closeBtn.setAttribute('data-id', 'dialogCloseIconButton');
      closeBtn.setAttribute('aria-label', 'Close dialog');
      chrome.appendChild(title);
      chrome.appendChild(closeBtn);

      var body = el('div', 'demo-wr-body');
      box.appendChild(chrome);
      box.appendChild(body);
      overlay.appendChild(box);
      document.body.appendChild(overlay);

      var returnValue;
      var dialog = {
        setReturnValue: function (v) { returnValue = v; },
        close: function () { finish(); }
      };
      function finish() {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        resolve({ returnValue: returnValue });
      }
      closeBtn.onclick = finish;

      if (!renderer) {
        setHTML(body, '<div class="demo-wr-error">Unknown web resource: <b></b></div>');
        body.querySelector('b').textContent = name;
        return;
      }
      var dataParam = pageInput.data || '';
      try {
        renderer.mount(body, dataParam, dialog);
      } catch (e) {
        console.error('[shell] web resource mount failed', e);
        setHTML(body, '<div class="demo-wr-error"></div>');
        body.querySelector('.demo-wr-error').textContent = 'Failed to render: ' + (e && e.message ? e.message : e);
      }
    });
  }

  /* ---------- public API ---------- */

  window.DemoShell = {
    showProgress: showProgress,
    hideProgress: hideProgress,
    openAlertDialog: openAlertDialog,
    openConfirmDialog: openConfirmDialog,
    openWebResourceDialog: openWebResourceDialog,
    registerWebResource: function (name, renderer) { registry[name] = renderer; },
    registerFormContext: function (fc) { currentForm = fc; },
    unregisterFormContext: function () { currentForm = null; },
    currentRecordId: function () { return currentForm ? currentForm.recordId : ''; },
    getControl: function (name) { return currentForm && currentForm.getControl ? currentForm.getControl(name) : null; },
    currentFormContext: function () { return currentForm; }
  };
})();
