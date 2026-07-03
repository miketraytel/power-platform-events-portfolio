/* ============================================================
   Demo infrastructure: mock Xrm client API over in-memory data.
   ------------------------------------------------------------
   This file is demo plumbing, NOT a work sample. It implements the
   subset of the Dataverse client API the rebuilt web resources use,
   so the panel code can run the same call shapes it runs in
   production: Xrm.WebApi OData queries ($select/$filter/$expand,
   aggregate FetchXML counts), FormattedValue annotations, dialogs,
   and progress indicators.
   Data source: window.DemoData (see data.js).
   ============================================================ */
(function () {
  'use strict';

  var warned = {};
  function warnOnce(key, msg) {
    if (!warned[key]) { warned[key] = true; console.warn('[xrm-mock] ' + msg); }
  }
  function stripBraces(id) { return String(id || '').replace(/[{}]/g, '').toLowerCase(); }
  function clone(obj) { return obj == null ? obj : JSON.parse(JSON.stringify(obj)); }

  function meta(entity) {
    var m = window.DemoData.meta.entities[entity];
    if (!m) throw new Error('[xrm-mock] Unknown entity: ' + entity);
    return m;
  }
  function rows(entity) {
    return window.DemoData.records[entity] || [];
  }
  function primaryIdField(entity) { return meta(entity).primaryId; }
  function primaryNameField(entity) { return meta(entity).primaryName; }

  function findById(entity, id) {
    var idf = primaryIdField(entity);
    var target = stripBraces(id);
    var list = rows(entity);
    for (var i = 0; i < list.length; i++) {
      if (stripBraces(list[i][idf]) === target) return list[i];
    }
    return null;
  }

  /* ---------- option parsing ---------- */

  function parseOptions(options) {
    var out = { select: null, filter: null, expand: null, fetchXml: null };
    if (!options) return out;
    var q = String(options).replace(/^\?/, '');
    // split on & only at top level (no & inside our supported values)
    var parts = q.split('&');
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var eq = p.indexOf('=');
      if (eq === -1) continue;
      var key = p.slice(0, eq);
      var val = p.slice(eq + 1);
      if (key === '$select') out.select = val.split(',').map(function (s) { return s.trim(); });
      else if (key === '$filter') out.filter = val;
      else if (key === '$expand') out.expand = parseExpand(val);
      else if (key === 'fetchXml') out.fetchXml = decodeURIComponent(val);
      else warnOnce('opt:' + key, 'Ignoring unsupported query option: ' + key);
    }
    return out;
  }

  // "nav1($select=a,b),nav2($select=c)" -> [{nav, select:[..]}, ...]
  function parseExpand(val) {
    var items = [];
    var depth = 0, start = 0;
    for (var i = 0; i <= val.length; i++) {
      var ch = val[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if ((ch === ',' && depth === 0) || i === val.length) {
        var item = val.slice(start, i).trim();
        start = i + 1;
        if (!item) continue;
        var m = item.match(/^([\w]+)(?:\(\$select=([^)]*)\))?$/);
        if (m) items.push({ nav: m[1], select: m[2] ? m[2].split(',').map(function (s) { return s.trim(); }) : null });
        else warnOnce('expand:' + item, 'Unsupported $expand syntax: ' + item);
      }
    }
    return items;
  }

  /* ---------- filter evaluation ----------
     Supports: `field eq literal`, `_field_value eq guid|'guid'`,
     top-level `and` chains, one level of parenthesized `or` groups.  */

  function evalFilter(filter, record) {
    if (!filter) return true;
    var clauses = splitTopLevel(filter, ' and ');
    for (var i = 0; i < clauses.length; i++) {
      if (!evalClause(clauses[i].trim(), record)) return false;
    }
    return true;
  }

  function splitTopLevel(str, sep) {
    var out = [], depth = 0, start = 0, i = 0;
    while (i < str.length) {
      var ch = str[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      if (depth === 0 && str.slice(i, i + sep.length) === sep) {
        out.push(str.slice(start, i)); start = i + sep.length; i += sep.length; continue;
      }
      i++;
    }
    out.push(str.slice(start));
    return out;
  }

  function evalClause(clause, record) {
    if (clause[0] === '(' && clause[clause.length - 1] === ')') {
      var inner = clause.slice(1, -1);
      var ors = splitTopLevel(inner, ' or ');
      for (var i = 0; i < ors.length; i++) {
        if (evalClause(ors[i].trim(), record)) return true;
      }
      return false;
    }
    var m = clause.match(/^([\w]+)\s+eq\s+(.+)$/);
    if (!m) { warnOnce('clause:' + clause, 'Unsupported filter clause: ' + clause); return true; }
    var field = m[1];
    var lit = m[2].trim();
    var value;
    if (lit === 'true') value = true;
    else if (lit === 'false') value = false;
    else if (/^'.*'$/.test(lit)) value = lit.slice(1, -1);
    else if (/^-?[\d.]+$/.test(lit)) value = Number(lit);
    else value = lit; // bare guid
    var actual = record[field];
    if (typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(stripBraces(value))) {
      return stripBraces(actual) === stripBraces(value);
    }
    return actual === value;
  }

  /* ---------- projection + annotations ---------- */

  function formatMoney(v) {
    return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function formatDateStr(iso) {
    var d = new Date(iso);
    return (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear();
  }

  function project(entity, record, select, expand) {
    var m = meta(entity);
    var out = {};
    var idf = primaryIdField(entity);
    out[idf] = record[idf];
    var fields = select && select.length ? select : Object.keys(record);
    fields.forEach(function (f) {
      if (!(f in record)) { out[f] = null; return; }
      out[f] = clone(record[f]);
      // annotations
      var lookupMatch = f.match(/^_([\w]+)_value$/);
      if (lookupMatch && record[f]) {
        var lookupField = lookupMatch[1];
        var target = (m.lookups || {})[lookupField];
        if (target) {
          var rel = findById(target, record[f]);
          if (rel) {
            out[f + '@OData.Community.Display.V1.FormattedValue'] = rel[primaryNameField(target)];
            out[f + '@Microsoft.Dynamics.CRM.lookuplogicalname'] = target;
          }
        }
      } else if ((m.optionSets || {})[f] != null && record[f] != null) {
        var label = m.optionSets[f][record[f]];
        if (label != null) out[f + '@OData.Community.Display.V1.FormattedValue'] = label;
      } else if ((m.money || []).indexOf(f) !== -1 && record[f] != null) {
        out[f + '@OData.Community.Display.V1.FormattedValue'] = formatMoney(record[f]);
      } else if ((m.dates || []).indexOf(f) !== -1 && record[f] != null) {
        out[f + '@OData.Community.Display.V1.FormattedValue'] = formatDateStr(record[f]);
      } else if ((m.booleans || []).indexOf(f) !== -1 && record[f] != null) {
        out[f + '@OData.Community.Display.V1.FormattedValue'] = record[f] ? 'Yes' : 'No';
      }
    });
    // expands
    (expand || []).forEach(function (ex) {
      var target = (m.lookups || {})[ex.nav];
      if (!target) { warnOnce('nav:' + entity + '.' + ex.nav, 'Unknown nav property: ' + ex.nav); out[ex.nav] = null; return; }
      var fk = record['_' + ex.nav + '_value'];
      if (!fk) { out[ex.nav] = null; return; }
      var rel = findById(target, fk);
      out[ex.nav] = rel ? project(target, rel, ex.select, null) : null;
    });
    return out;
  }

  /* ---------- aggregate FetchXML (count only) ---------- */

  function runFetchXml(entity, xml) {
    var entMatch = xml.match(/<entity\s+name=['"]([\w]+)['"]/);
    var ent = entMatch ? entMatch[1] : entity;
    var condMatch = xml.match(/<condition\s+attribute=['"]([\w]+)['"]\s+operator=['"]eq['"]\s+value=['"]([^'"]+)['"]/);
    var aliasMatch = xml.match(/alias=['"]([\w]+)['"]/);
    var alias = aliasMatch ? aliasMatch[1] : 'count';
    var list = rows(ent);
    var count = 0;
    for (var i = 0; i < list.length; i++) {
      if (!condMatch) { count++; continue; }
      var field = condMatch[1], val = condMatch[2];
      var actual = list[i][field] != null ? list[i][field] : list[i]['_' + field.replace(/id$/, 'id') + '_value'];
      // condition attribute in fetchXml is the schema field (lookup), stored as _field_value
      if (actual == null) actual = list[i]['_' + field + '_value'];
      if (stripBraces(actual) === stripBraces(val)) count++;
    }
    var row = {};
    row[alias] = count;
    return { entities: [row] };
  }

  /* ---------- public WebApi ---------- */

  var WebApi = {
    retrieveRecord: function (entity, id, options) {
      return new Promise(function (resolve, reject) {
        try {
          var rec = findById(entity, id);
          if (!rec) return reject(new Error('Record not found: ' + entity + ' ' + id));
          var o = parseOptions(options);
          resolve(project(entity, rec, o.select, o.expand));
        } catch (e) { reject(e); }
      });
    },
    retrieveMultipleRecords: function (entity, options) {
      return new Promise(function (resolve, reject) {
        try {
          var o = parseOptions(options);
          if (o.fetchXml) return resolve(runFetchXml(entity, o.fetchXml));
          var list = rows(entity).filter(function (r) { return evalFilter(o.filter, r); });
          resolve({ entities: list.map(function (r) { return project(entity, r, o.select, o.expand); }) });
        } catch (e) { reject(e); }
      });
    },
    updateRecord: function (entity, id, patch) {
      return new Promise(function (resolve, reject) {
        try {
          patch = normalizeBinds(patch);
          var rec = findById(entity, id);
          if (!rec) return reject(new Error('Record not found: ' + entity + ' ' + id));
          Object.keys(patch).forEach(function (k) { rec[k] = patch[k]; });
          document.dispatchEvent(new CustomEvent('demo:record-updated', { detail: { entity: entity, id: stripBraces(id), patch: patch } }));
          resolve({ entityType: entity, id: stripBraces(id) });
        } catch (e) { reject(e); }
      });
    },
    createRecord: function (entity, data) {
      return new Promise(function (resolve, reject) {
        try {
          data = normalizeBinds(data);
          var m = meta(entity);
          createCounter++;
          var id = 'f9000000-0000-4000-8000-' + String(createCounter).padStart(12, '0');
          var rec = {};
          rec[m.primaryId] = id;
          Object.keys(data).forEach(function (k) { rec[k] = data[k]; });
          if (!window.DemoData.records[entity]) window.DemoData.records[entity] = [];
          window.DemoData.records[entity].push(rec);
          document.dispatchEvent(new CustomEvent('demo:record-created', { detail: { entity: entity, id: id } }));
          resolve({ entityType: entity, id: id });
        } catch (e) { reject(e); }
      });
    }
  };
  var createCounter = 0;

  // Production Web API sets lookups as 'navprop@odata.bind': '/entityset(guid)'.
  // The demo dataset stores lookups as _navprop_value, so translate on write -
  // this keeps panel code on the exact call shape it uses against Dataverse.
  function normalizeBinds(data) {
    var out = {};
    Object.keys(data).forEach(function (k) {
      var bind = k.match(/^(.+)@odata\.bind$/);
      if (bind) {
        var ref = String(data[k]).match(/\(([^)]+)\)\s*$/);
        out['_' + bind[1].toLowerCase() + '_value'] = ref ? stripBraces(ref[1]) : data[k];
      } else {
        out[k] = data[k];
      }
    });
    return out;
  }

  /* ---------- Utility / Navigation (delegate to shell) ---------- */

  var Utility = {
    getGlobalContext: function () {
      return {
        getClientUrl: function () { return ''; },
        userSettings: { userName: 'Demo User' }
      };
    },
    showProgressIndicator: function (message) {
      if (window.DemoShell && window.DemoShell.showProgress) window.DemoShell.showProgress(message);
    },
    closeProgressIndicator: function () {
      if (window.DemoShell && window.DemoShell.hideProgress) window.DemoShell.hideProgress();
    }
  };

  var Navigation = {
    navigateTo: function (pageInput, navigationOptions) {
      if (pageInput && pageInput.pageType === 'webresource' && window.DemoShell && window.DemoShell.openWebResourceDialog) {
        return window.DemoShell.openWebResourceDialog(pageInput, navigationOptions);
      }
      warnOnce('navigateTo', 'navigateTo fallback (no shell handler): ' + JSON.stringify(pageInput));
      return Promise.resolve({});
    },
    openAlertDialog: function (strings) {
      if (window.DemoShell && window.DemoShell.openAlertDialog) return window.DemoShell.openAlertDialog(strings);
      window.alert((strings && (strings.title ? strings.title + '\n\n' : '') + (strings.text || '')) || '');
      return Promise.resolve();
    },
    openConfirmDialog: function (strings) {
      if (window.DemoShell && window.DemoShell.openConfirmDialog) return window.DemoShell.openConfirmDialog(strings);
      var ok = window.confirm((strings && strings.text) || 'Confirm?');
      return Promise.resolve({ confirmed: ok });
    }
  };

  window.Xrm = {
    WebApi: WebApi,
    Utility: Utility,
    Navigation: Navigation,
    // Xrm.Page facade: the shell registers the "current form" here so panels
    // using the legacy pattern (budget/leadership do) keep working.
    Page: {
      data: {
        entity: {
          getId: function () {
            return window.DemoShell && window.DemoShell.currentRecordId ? '{' + window.DemoShell.currentRecordId() + '}' : '';
          }
        }
      },
      getControl: function (name) {
        return window.DemoShell && window.DemoShell.getControl ? window.DemoShell.getControl(name) : null;
      }
    }
  };
})();
