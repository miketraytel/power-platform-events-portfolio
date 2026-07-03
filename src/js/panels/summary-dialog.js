/* ============================================================
   Event Summary generator - dialog web resource (rebuilt work sample).
   ------------------------------------------------------------
   Fills a .docx template with docxtemplater + PizZip entirely in
   the browser and hands the user a real Word file via FileSaver.
   Includes a hand-rolled docxtemplater module (LinkModule) that
   produces REAL clickable OOXML hyperlinks - docxtemplater's OSS
   core has no hyperlink support; the paid module does. This one
   manipulates the package's relationship parts directly.
   Template source: production fetches the .docx from a Dataverse
   file column resolved by natural-key app setting; the demo swaps
   that one step for an embedded base64 template (same bytes path:
   ArrayBuffer in, PizZip next).
   ============================================================ */
(function () {
  'use strict';

  /* ============================================================
     LinkModule - docxtemplater module for {link:field} tags.
     Data value: URL string or {text, url}.
     Why the "link:" prefix: single-char sigils are taken - ^ is
     inverted sections, @ is rawXML, # is loops. Two earlier
     attempts ({^deepLink}, {@deepLink}) failed for exactly that
     reason; a multi-char matcher prefix is the reliable slot.
     ============================================================ */
  function LinkManager(zip, xmlDocuments) {
    this.zip = zip;
    this.xmlDocuments = xmlDocuments;
    this.counter = 0;
  }
  LinkManager.prototype.addLink = function (url) {
    this.counter++;
    var relId = 'rId_link_' + this.counter;
    var relsPath = 'word/_rels/document.xml.rels';
    var relsDoc = this.xmlDocuments[relsPath];
    if (!relsDoc) throw new Error('document.xml.rels not parsed');
    var rel = relsDoc.createElement('Relationship');
    rel.setAttribute('Id', relId);
    rel.setAttribute('Type', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink');
    rel.setAttribute('Target', url); // setAttribute handles XML escaping
    rel.setAttribute('TargetMode', 'External');
    relsDoc.documentElement.appendChild(rel);
    return relId;
  };

  function xmlEscape(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function createLinkModule() {
    var mod = {
      name: 'LinkModule',
      manager: null,
      zip: null,
      xmlDocuments: null,
      // Ask docxtemplater to parse every .rels part into live XML documents
      // we can append relationship nodes to.
      optionsTransformer: function (options, docxtemplater) {
        var relsFiles = docxtemplater.zip.file(/\.rels$/).map(function (f) { return f.name; });
        options.xmlFileNames = (options.xmlFileNames || []).concat(relsFiles);
        return options;
      },
      set: function (obj) {
        if (obj.zip) this.zip = obj.zip;
        if (obj.xmlDocuments) this.xmlDocuments = obj.xmlDocuments;
      },
      matchers: function () {
        return [['link:', 'linkmodule']];
      },
      parse: function (placeHolderContent) {
        if (placeHolderContent.indexOf('link:') === 0) {
          return { type: 'placeholder', module: 'linkmodule', value: placeHolderContent.slice(5) };
        }
        return null;
      },
      render: function (part, options) {
        if (part.module !== 'linkmodule') return null;
        var raw = options.scopeManager.getValue(part.value, { part: part });
        if (raw == null || raw === '') return { value: '' };
        var url = typeof raw === 'string' ? raw : raw.url;
        var text = typeof raw === 'string' ? raw : (raw.text || raw.url);
        // Protocol whitelist: anything that is not http(s) degrades to text.
        if (!/^https?:\/\//i.test(String(url || ''))) return { value: xmlEscape(text || '') };
        if (!this.manager) this.manager = new LinkManager(this.zip, this.xmlDocuments);
        var relId = this.manager.addLink(url);
        // Close the current run, inject the hyperlink, reopen a run - the
        // placeholder lives inside a <w:t>, so the XML must splice around it.
        var xml =
          '</w:t></w:r>' +
          '<w:hyperlink r:id="' + relId + '" w:history="1">' +
          '<w:r><w:rPr><w:rStyle w:val="Hyperlink"/><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr>' +
          '<w:t xml:space="preserve">' + xmlEscape(text) + '</w:t></w:r>' +
          '</w:hyperlink>' +
          '<w:r><w:t xml:space="preserve">';
        return { value: xml };
      }
    };
    // Wrap with the official module wrapper when the build exposes it.
    if (window.docxtemplater && window.docxtemplater.modules && window.docxtemplater.modules.wrapper) {
      return window.docxtemplater.modules.wrapper(mod);
    }
    return mod;
  }

  /* ---------- custom parser: dot-paths + null -> '' ----------
     This is the conditional-display engine: {#field}...{/field}
     sections collapse when data is blank, and a stray tag can
     never print "undefined" into a client-facing document.      */
  function createParser(tag) {
    return {
      get: function (scope, context) {
        if (tag === '.') return scope;
        function resolve(from) {
          var v = from;
          var parts = tag.split('.');
          for (var i = 0; i < parts.length; i++) {
            if (v == null) return undefined;
            v = v[parts[i]];
          }
          return v;
        }
        var value = resolve(scope);
        if (value == null && context && context.scopeList) {
          for (var i = context.scopeList.length - 1; i >= 0 && value == null; i--) {
            value = resolve(context.scopeList[i]);
          }
        }
        return value == null ? '' : value;
      }
    };
  }

  /* ---------- library poller (production fidelity) ---------- */
  function waitForLibraries() {
    return new Promise(function (resolve, reject) {
      var tries = 0;
      (function poll() {
        var missing = [];
        if (typeof window.PizZip === 'undefined') missing.push('PizZip');
        if (typeof window.docxtemplater === 'undefined') missing.push('docxtemplater');
        if (typeof window.saveAs === 'undefined') missing.push('FileSaver');
        if (!missing.length) return resolve();
        if (++tries > 50) return reject(new Error('Libraries failed to load: ' + missing.join(', ') + '. Please refresh the page and try again.'));
        setTimeout(poll, 100);
      })();
    });
  }

  function base64ToArrayBuffer(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  /* ---------- dialog UI ---------- */

  function ui(container) {
    PanelUtils.setHTML(container,
      '<div class="sum-container">' +
      '<div class="sum-header">Event Summary Document</div>' +
      '<div class="sum-status sum-loading" data-card="loading"><div>Generating document...</div><div class="sum-progress" data-el="progress">Initializing...</div></div>' +
      '<div class="sum-status sum-success sum-hidden" data-card="success">MS Word document generated successfully! Download should start automatically.</div>' +
      '<div class="sum-status sum-error sum-hidden" data-card="error"><div>Error generating document:</div><div class="sum-progress" data-el="errmsg"></div></div>' +
      '</div>');
    return {
      progress: function (msg) { container.querySelector('[data-el="progress"]').textContent = msg; },
      success: function () {
        container.querySelector('[data-card="loading"]').classList.add('sum-hidden');
        container.querySelector('[data-card="success"]').classList.remove('sum-hidden');
      },
      error: function (msg) {
        container.querySelector('[data-card="loading"]').classList.add('sum-hidden');
        var card = container.querySelector('[data-card="error"]');
        card.classList.remove('sum-hidden');
        card.querySelector('[data-el="errmsg"]').textContent = msg;
      }
    };
  }

  /* ---------- pipeline ---------- */

  function generate(container, dataParam, dialog) {
    var view = ui(container);
    view.progress('Loading libraries...');
    waitForLibraries()
      .then(function () {
        view.progress('Starting document generation...');
        var data;
        try { data = JSON.parse(decodeURIComponent(dataParam)); }
        catch (e) { throw new Error('Failed to parse URL data: ' + e.message); }
        view.progress('Data received for: ' + (data.eventName || 'event'));

        // PRODUCTION: resolve the template record by natural key
        // (app setting TPL-DOCX-001), then raw-fetch the file column:
        //   GET {clientUrl}/api/data/v9.2/{set}({id})/{fileColumn}/$value
        // DEMO: the template ships embedded as base64 - same ArrayBuffer
        // from here on.
        view.progress('Fetching template...');
        if (!window.DocxTemplateB64) throw new Error('Template not found: TPL-DOCX-001');
        view.progress('Template loaded, generating document...');
        var buffer = base64ToArrayBuffer(window.DocxTemplateB64);

        view.progress('Processing template...');
        var zip = new window.PizZip(buffer);
        var linkModule = createLinkModule();
        var doc = new window.docxtemplater(zip, {
          paragraphLoop: true,
          linebreaks: true,
          modules: [linkModule],
          parser: createParser
        });

        view.progress('Filling template with data...');
        try {
          doc.render(data);
        } catch (err) {
          // Flatten docxtemplater multi-errors into something readable.
          if (err.properties && err.properties.errors && err.properties.errors.length) {
            throw new Error('Template processing failed: ' + err.properties.errors
              .map(function (e) { return (e.properties && e.properties.explanation) || e.message; })
              .join(' | '));
          }
          throw err;
        }

        view.progress('Generating output file...');
        var blob = doc.getZip().generate({
          type: 'blob',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        });

        view.progress('Starting download...');
        var safe = String(data.eventName || 'Event').replace(/[^a-zA-Z0-9\s-]/g, '').slice(0, 50).trim();
        var d = new Date();
        var stamp = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '-' + d.getFullYear();
        window.saveAs(blob, 'Event Summary - ' + safe + ' - ' + stamp + '.docx');
        view.success();
        setTimeout(function () { try { dialog.close(); } catch (e) { /* dialogs are not always closable */ } }, 2000);
      })
      .catch(function (e) {
        console.error('[summary] generation failed', e);
        view.error(e && e.message ? e.message : String(e));
      });
  }

  window.DemoShell.registerWebResource('evt_EventSummaryHTML', {
    mount: function (container, dataParam, dialog) {
      container.classList.add('evtsum');
      generate(container, dataParam, dialog);
    }
  });
})();
