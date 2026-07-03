/* ============================================================
   Quick Create panel (rebuilt platform pattern).
   ------------------------------------------------------------
   The model-driven-app quick create experience: a slide-in panel
   from the right with a small entity form, "Save and Close" and
   Cancel. Subgrid "+ New" buttons open it with the parent lookup
   pre-set; saving writes through Xrm.WebApi.createRecord (the
   same call shape production quick creates trigger server-side)
   and the host form refreshes, so validation counts, the budget
   rollup, and the leadership strip all react to the new record.
   Demo note: created records live in this browser session only.
   ============================================================ */
(function () {
  'use strict';

  var esc = PanelUtils.esc;
  var setHTML = PanelUtils.setHTML;

  /* ---------- per-entity quick create forms ---------- */
  var CONFIGS = {
    evt_budgetline: {
      display: 'Budget Line',
      fields: [
        { name: '_evt_budgetcategoryid_value', label: 'Budget Item Category', type: 'lookup', target: 'evt_budgetcategory', required: true },
        { name: '_evt_budgettypeid_value', label: 'Budget Type', type: 'lookup', target: 'evt_budgettype', required: true },
        { name: 'evt_totalestimatedamount', label: 'Total Estimated Amount', type: 'money' },
        { name: 'evt_totalactualamountpostevent', label: 'Total Actual Post Event Spend', type: 'money' }
      ]
    },
    evt_teammember: {
      display: 'Event Team Member',
      fields: [
        { name: '_evt_directoryuserid_value', label: 'Team Member', type: 'lookup', target: 'directoryuser', required: true },
        { name: 'evt_pointperson', label: 'Event Primary Point Person', type: 'boolean' },
        { name: 'evt_marketinglead', label: 'Event Lead', type: 'boolean' },
        { name: 'evt_demandowner', label: 'Business Contact / Demand Owner', type: 'boolean' },
        { name: 'evt_attendingevent', label: 'Attending Event', type: 'boolean' }
      ]
    },
    evt_kpi: {
      display: 'Event KPI',
      fields: [
        { name: '_evt_kpitypeid_value', label: 'KPI Type', type: 'lookup', target: 'evt_kpitype', required: true },
        { name: 'evt_kpi', label: 'KPI', type: 'text', required: true },
        { name: 'evt_targetvalue', label: 'Target Value', type: 'text' },
        { name: 'evt_actualvalue', label: 'Actual Value', type: 'text' }
      ]
    },
    evt_speaker: {
      display: 'Event Speaker',
      fields: [
        { name: 'evt_name', label: 'Speaker Name', type: 'text', required: true },
        { name: 'evt_topic', label: "Speaker's Topic", type: 'text' }
      ]
    },
    evt_eventclient: {
      display: 'Event Client',
      fields: [{ name: '_evt_clientcatalogid_value', label: 'Client', type: 'lookup', target: 'evt_clientcatalog', required: true }]
    },
    evt_partner: {
      display: 'Involved Partner',
      fields: [{ name: '_evt_partnercatalogid_value', label: 'Partner', type: 'lookup', target: 'evt_partnercatalog', required: true }]
    },
    evt_product: {
      display: 'Involved Product',
      fields: [{ name: '_evt_productcatalogid_value', label: 'Product', type: 'lookup', target: 'evt_productcatalog', required: true }]
    },
    evt_contract: {
      display: 'Event Contract',
      fields: [{ name: 'evt_name', label: 'Contract Name', type: 'text', required: true }]
    },
    evt_childevent: {
      display: 'Child Event',
      fields: [{ name: '_evt_childrecordid_value', label: 'Child Event', type: 'lookup', target: 'evt_event', required: true, excludeDefaultKey: '_evt_parenteventid_value' }]
    }
  };

  function lookupOptions(target, excludeId) {
    var m = window.DemoData.meta.entities[target];
    return (window.DemoData.records[target] || [])
      .filter(function (r) { return !excludeId || String(r[m.primaryId]).toLowerCase() !== String(excludeId).toLowerCase(); })
      .map(function (r) { return { id: r[m.primaryId], name: r[m.primaryName] }; });
  }

  function fieldHtml(f, defaults) {
    var req = f.required ? ' <span class="req-star">*</span>' : '';
    if (f.type === 'lookup') {
      var exclude = f.excludeDefaultKey ? defaults[f.excludeDefaultKey] : null;
      var opts = lookupOptions(f.target, exclude);
      return '<div class="qc-field"><label class="qc-label">' + esc(f.label) + req + '</label>' +
        '<select class="qc-input" data-field="' + esc(f.name) + '" data-type="lookup">' +
        '<option value="">---</option>' +
        opts.map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.name) + '</option>'; }).join('') +
        '</select></div>';
    }
    if (f.type === 'boolean') {
      return '<div class="qc-field qc-check"><label class="qc-checklabel">' +
        '<input type="checkbox" data-field="' + esc(f.name) + '" data-type="boolean"> ' + esc(f.label) + '</label></div>';
    }
    // Text and money fields share one layout (no prefix glyphs) so every
    // field in the panel - lookup, text, or money - renders at the same width.
    var inputType = f.type === 'money' ? 'number' : 'text';
    return '<div class="qc-field"><label class="qc-label">' + esc(f.label) + req + '</label>' +
      '<div class="qc-inputwrap">' +
      '<input class="qc-input" type="' + inputType + '"' + (f.type === 'money' ? ' step="0.01" min="0"' : '') +
      ' data-field="' + esc(f.name) + '" data-type="' + esc(f.type) + '"></div></div>';
  }

  /* ---------- Web API payload shape ---------- */
  // Production Web API payloads set lookups via 'navprop@odata.bind':
  // '/entityset(guid)' - never by writing the read-only _navprop_value
  // projection. The wire payload is built in that exact shape; the internal
  // `data` object keeps _value keys for the flow simulation in open().
  var DEFAULT_LOOKUP_TARGETS = { evt_eventid: 'evt_event', evt_parenteventid: 'evt_event' };

  function entitySet(logicalName) {
    if (/(s|x|z|ch|sh)$/.test(logicalName)) return logicalName + 'es';
    if (/[^aeiou]y$/.test(logicalName)) return logicalName.slice(0, -1) + 'ies';
    return logicalName + 's';
  }

  function toWebApiPayload(cfg, data) {
    var targets = {};
    cfg.fields.forEach(function (f) { if (f.type === 'lookup') targets[f.name] = f.target; });
    var payload = {};
    Object.keys(data).forEach(function (k) {
      if (data[k] == null) return;
      var m = k.match(/^_(.+)_value$/);
      var target = m && (targets[k] || DEFAULT_LOOKUP_TARGETS[m[1]]);
      if (m && target) payload[m[1] + '@odata.bind'] = '/' + entitySet(target) + '(' + data[k] + ')';
      else payload[k] = data[k];
    });
    return payload;
  }

  function open(entity, defaults, onCreated) {
    var cfg = CONFIGS[entity];
    if (!cfg) { console.error('[quickcreate] no config for ' + entity); return; }
    defaults = defaults || {};

    var overlay = document.createElement('div');
    overlay.className = 'qc-overlay';
    var panel = document.createElement('div');
    panel.className = 'qc-panel';
    setHTML(panel,
      '<div class="qc-head"><span class="qc-title">Quick Create: ' + esc(cfg.display) + '</span>' +
      '<button class="qc-close" aria-label="Close" data-act="cancel">&#10005;</button></div>' +
      '<div class="qc-body">' + cfg.fields.map(function (f) { return fieldHtml(f, defaults); }).join('') +
      '<p class="qc-note">Demo: the record is created in this browser session and feeds the panels and validation immediately.</p></div>' +
      '<div class="qc-foot">' +
      '<button class="demo-btn demo-btn-primary" data-act="save">Save and Close</button>' +
      '<button class="demo-btn" data-act="cancel">Cancel</button>' +
      '</div>');
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add('qc-open'); });

    function close() {
      overlay.classList.remove('qc-open');
      setTimeout(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 180);
    }
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    panel.querySelectorAll('[data-act="cancel"]').forEach(function (b) { b.addEventListener('click', close); });

    panel.querySelector('[data-act="save"]').addEventListener('click', function () {
      var data = {};
      Object.keys(defaults).forEach(function (k) {
        if (k.charAt(0) === '_' || k.indexOf('evt_') === 0) data[k] = defaults[k];
      });
      var valid = true;
      cfg.fields.forEach(function (f) {
        var input = panel.querySelector('[data-field="' + f.name + '"]');
        var value;
        if (f.type === 'boolean') value = input.checked;
        else if (f.type === 'money') value = input.value === '' ? null : Number(input.value);
        else value = input.value === '' ? null : input.value;
        if (f.required && (value == null || value === '')) {
          valid = false;
          (input.closest('.qc-inputwrap') || input).classList.add('qc-invalid');
        } else {
          (input.closest('.qc-inputwrap') || input).classList.remove('qc-invalid');
        }
        data[f.name] = value;
      });
      if (!valid) return;
      window.Xrm.WebApi.createRecord(entity, toWebApiPayload(cfg, data)).then(function () {
        // Simulate the production Power Automate flow that promotes team
        // member role flags onto the parent event's leadership lookups -
        // this is what makes the validation gate and Quick Overview react
        // to a newly added team member.
        if (entity === 'evt_teammember' && data._evt_eventid_value && data._evt_directoryuserid_value) {
          var patch = {};
          var userRef = '/directoryusers(' + data._evt_directoryuserid_value + ')';
          if (data.evt_pointperson) patch['evt_pointpersonid@odata.bind'] = userRef;
          if (data.evt_marketinglead) patch['evt_marketingownerid@odata.bind'] = userRef;
          if (data.evt_demandowner) patch['evt_demandownerid@odata.bind'] = userRef;
          if (Object.keys(patch).length) {
            return window.Xrm.WebApi.updateRecord('evt_event', data._evt_eventid_value, patch).then(function () {
              close();
              if (onCreated) onCreated();
            });
          }
        }
        close();
        if (onCreated) onCreated();
      }).catch(function (e) {
        console.error('[quickcreate] create failed', e);
      });
    });
  }

  window.QuickCreate = { open: open, configs: CONFIGS };
})();
