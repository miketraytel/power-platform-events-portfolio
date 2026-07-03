/* ============================================================
   Demo infrastructure: event form screen.
   ------------------------------------------------------------
   Renders the model-driven-app main form experience, matched
   against the production-style layout: command bar (Save, Save &
   Close, Delete, Refresh, Event Summary, Approval Process flyout,
   Share), header card with the autonumber title and name | status
   values, blue intro-note cards, white section cards with plain
   bold headings, and label-above filled-input fields with required
   stars / submission warning triangles / lock glyphs.
   Implements the formContext facade the rebuilt form modules
   (EvtValidation / EvtSummary) call, so their production call
   shapes run unchanged.
   ============================================================ */
(function () {
  'use strict';

  var esc = PanelUtils.esc;
  var setHTML = PanelUtils.setHTML;

  var TABS = [
    { id: 'tab_EventBasics', label: 'Event Basics' },
    { id: 'tab_EventInvestment', label: 'Event Investment' },
    { id: 'tab_EventTeam', label: 'Event Team / Attendees' },
    { id: 'tab_Goals', label: 'Goals / Measurement / Promotion' },
    { id: 'tab_QuickOverview', label: 'Quick Overview' }
  ];

  /* ---------- formContext facade ---------- */

  function makeFormContext(root, record, rerender) {
    var meta = window.DemoData.meta.entities.evt_event;

    function attributeValue(name) {
      if (meta.lookups[name]) {
        var id = record['_' + name + '_value'];
        if (!id) return null;
        var target = meta.lookups[name];
        var rel = (window.DemoData.records[target] || []).find(function (r) {
          return String(r[window.DemoData.meta.entities[target].primaryId]).toLowerCase() === String(id).toLowerCase();
        });
        return [{
          id: '{' + id + '}',
          name: rel ? rel[window.DemoData.meta.entities[target].primaryName] : '',
          entityType: target
        }];
      }
      if ((meta.dates || []).indexOf(name) !== -1) {
        return record[name] ? new Date(record[name]) : null;
      }
      return name in record ? record[name] : null;
    }

    return {
      recordId: record.evt_eventid,
      getAttribute: function (name) {
        return { getValue: function () { return attributeValue(name); } };
      },
      data: {
        entity: {
          getId: function () { return '{' + record.evt_eventid + '}'; },
          getIsDirty: function () { return false; } // demo forms are read-only
        },
        save: function () { return Promise.resolve(); },
        refresh: function () { rerender(); return Promise.resolve(); }
      },
      ui: {
        tabs: {
          get: function (tabId) {
            var btn = root.querySelector('.tab-btn[data-tab="' + tabId + '"]');
            if (!btn) return null;
            return {
              setDisplayState: function () { activateTab(root, tabId); },
              setFocus: function () { activateTab(root, tabId); }
            };
          }
        }
      },
      getControl: function (controlId) {
        var node = root.querySelector('[data-control="' + controlId + '"]');
        if (!node) return null;
        return {
          setFocus: function () {
            node.scrollIntoView({ behavior: 'smooth', block: 'center' });
            node.classList.remove('flash');
            void node.offsetWidth;
            node.classList.add('flash');
          },
          setVisible: function (v) { node.hidden = !v; },
          getVisible: function () { return !node.hidden; }
        };
      }
    };
  }

  function activateTab(root, tabId) {
    root.querySelectorAll('.tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tabId);
    });
    root.querySelectorAll('.form-tab').forEach(function (t) {
      t.hidden = t.getAttribute('data-tabpanel') !== tabId;
    });
  }

  /* ---------- glyphs ---------- */

  var GLYPH = {
    date: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    chevron: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>',
    lock: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    warn: '<svg width="13" height="13" viewBox="0 0 24 24" fill="#ffb900" stroke="#8a6d00" stroke-width="1"><path d="M10.3 3.6L1.8 18.4c-.8 1.3.2 3 1.7 3h17c1.5 0 2.5-1.7 1.7-3L13.7 3.6c-.7-1.3-2.6-1.3-3.4 0z"/><path d="M12 9v5M12 17h.01" stroke="#5c4a00" fill="none"/></svg>',
    info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="#0078d4"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>'
  };

  /* ---------- rendering helpers ---------- */

  // label-above filled-value field, like the live form
  function fieldRow(label, valueHtml, opts) {
    opts = opts || {};
    var empty = valueHtml == null || valueHtml === '';
    var marker = opts.req === 'star' ? ' <span class="req-star">*</span>'
      : opts.req === 'warn' ? ' <span class="warn-tri">' + GLYPH.warn + '</span>' : '';
    var lock = opts.lock ? ' <span class="lock">' + GLYPH.lock + '</span>' : '';
    var suffix = opts.suffix === 'date' ? '<span class="f-suffix">' + GLYPH.date + '</span>'
      : opts.suffix === 'choice' || opts.suffix === 'lookup' ? '<span class="f-suffix">' + GLYPH.chevron + '</span>' : '';
    return '<div class="field-row' + (opts.wide ? ' f-wide' : '') + '"' +
      (opts.control ? ' data-control="' + esc(opts.control) + '"' : '') + '>' +
      '<div class="f-label">' + esc(label) + marker + lock + '</div>' +
      '<div class="f-value' + (empty ? ' f-empty' : '') + (opts.multiline ? ' f-multiline' : '') + '">' +
      '<span>' + (empty ? '---' : valueHtml) + '</span>' + suffix + '</div></div>';
  }

  function section(title, inner, opts) {
    opts = opts || {};
    var head = title
      ? '<h3>' + esc(title) +
        (opts.iBadge ? ' <button class="info-badge" data-act="' + opts.iBadge + '" title="Toggle additional information">i</button>' : '') +
        (opts.rightText ? '<span class="sec-right">' + esc(opts.rightText) + '</span>' : '') +
        '</h3>'
      : '';
    var strip = opts.infoStrip
      ? '<div class="sec-info-strip">' + GLYPH.info + '<span>' + esc(opts.infoStrip) + '</span></div>'
      : '';
    return '<div class="form-section"' + (opts.control ? ' data-control="' + esc(opts.control) + '"' : '') + '>' +
      head + strip + inner + '</div>';
  }

  function introNote(bulletsHtml, boldFirst) {
    return '<div class="intro-note"><div class="in-inner">' +
      (boldFirst ? '<p><b>' + esc(boldFirst) + '</b></p>' : '') +
      bulletsHtml + '</div></div>';
  }

  function fmt(record, field) {
    var f = record[field + '@OData.Community.Display.V1.FormattedValue'];
    if (f != null) return esc(f);
    var v = record[field];
    return v == null || v === '' ? '' : esc(v);
  }
  function fmtLookup(record, field) { return fmt(record, '_' + field + '_value'); }
  function yn(v) { return v == null ? '' : (v === true || v === 1 ? 'Yes' : 'No'); }
  function money(v) {
    return v == null ? '' : '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function subgrid(title, columns, rows, opts) {
    opts = opts || {};
    var newBtn = opts.qc
      ? '<button class="subgrid-new subgrid-new-live" data-qc="' + encodeURIComponent(JSON.stringify(opts.qc)) + '" title="Open quick create"><span class="sn-plus">+</span> ' + esc(opts.newLabel || 'New') + '</button>'
      : '<button class="subgrid-new" disabled title="Demo dataset is read-only"><span class="sn-plus">+</span> ' + esc(opts.newLabel || 'New') + '</button>';
    var head = '<div class="subgrid"' + (opts.control ? ' data-control="' + esc(opts.control) + '"' : '') + '>' +
      '<div class="subgrid-head"><span class="subgrid-title">' + esc(title) + '</span>' + newBtn + '</div>';
    if (!rows.length) return head + '<div class="subgrid-empty">No records found.</div></div>';
    var table = '<div class="grid-wrap"><table class="data-grid"><thead><tr>' +
      columns.map(function (c) { return '<th>' + esc(c.label) + '<span class="th-caret">&#8964;</span></th>'; }).join('') +
      '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + columns.map(function (c) { return '<td>' + (c.render(r) || '---') + '</td>'; }).join('') + '</tr>';
      }).join('') +
      '</tbody></table></div>';
    return head + table + '</div>';
  }

  /* ---------- data fetch ---------- */

  function loadFormData(id) {
    var W = window.Xrm.WebApi;
    return Promise.all([
      W.retrieveRecord('evt_event', id),
      W.retrieveMultipleRecords('evt_eventclient', "?$expand=evt_clientcatalogid($select=evt_name)&$filter=_evt_eventid_value eq '" + id + "'"),
      W.retrieveMultipleRecords('evt_partner', "?$expand=evt_partnercatalogid($select=evt_name)&$filter=_evt_eventid_value eq '" + id + "'"),
      W.retrieveMultipleRecords('evt_product', "?$expand=evt_productcatalogid($select=evt_name)&$filter=_evt_eventid_value eq '" + id + "'"),
      W.retrieveMultipleRecords('evt_contract', "?$select=evt_name&$filter=_evt_eventid_value eq '" + id + "'"),
      W.retrieveMultipleRecords('evt_childevent', "?$expand=evt_childrecordid($select=evt_eventname,evt_startdate,evt_status)&$filter=_evt_parenteventid_value eq '" + id + "'"),
      W.retrieveMultipleRecords('evt_budgetline', "?$select=evt_totalestimatedamount,evt_totalactualamountpostevent&$expand=evt_budgettypeid($select=evt_name),evt_budgetcategoryid($select=evt_name)&$filter=_evt_eventid_value eq '" + id + "'"),
      W.retrieveMultipleRecords('evt_teammember', "?$expand=evt_directoryuserid($select=displayname)&$filter=_evt_eventid_value eq '" + id + "'"),
      W.retrieveMultipleRecords('evt_kpi', "?$select=evt_kpi,evt_targetvalue,evt_actualvalue&$expand=evt_kpitypeid($select=evt_code,evt_name)&$filter=_evt_eventid_value eq '" + id + "'"),
      W.retrieveMultipleRecords('evt_speaker', "?$select=evt_name,evt_topic&$filter=_evt_eventid_value eq '" + id + "'")
    ]);
  }

  /* ---------- tab builders ---------- */

  function buildBasics(ev, d) {
    var intro = introNote(
      '<p>&#8226; Click "Save" at any time to save a draft of your event. Saving a draft allows you to return and add more details later.</p>' +
      '<p>&#8226; Fields marked with <span class="warn-tri">' + GLYPH.warn + '</span> are required for final submission.</p>' +
      '<p>&#8226; Click "Pre-Submit Check" to verify that required fields are ready for final submission.</p>' +
      '<p>&#8226; Note that other Marketing users can view your draft, but only you can edit it and submit it for approval.</p>' +
      '<p>&#8226; Once approved, events will be published on the company-wide calendar, with budgetary information remaining confidential.</p>');

    return intro +
      section('General Information',
        '<div class="field-grid">' +
        fieldRow('Event Name', fmt(ev, 'evt_eventname'), { wide: true, control: 'evt_eventname', req: 'star' }) +
        fieldRow('Start Date', fmt(ev, 'evt_startdate'), { control: 'evt_startdate', req: 'star', suffix: 'date' }) +
        fieldRow('End Date', fmt(ev, 'evt_enddate'), { control: 'evt_enddate', req: 'star', suffix: 'date' }) +
        fieldRow('Who is hosting event?', fmtLookup(ev, 'evt_hosttypeid'), { control: 'evt_hosttypeid', req: 'star', suffix: 'choice' }) +
        fieldRow('Main Brand', fmtLookup(ev, 'evt_brandid'), { control: 'evt_brandid', req: 'star', suffix: 'choice' }) +
        fieldRow('Event Data Coordinator', fmtLookup(ev, 'evt_datacoordinatorid'), { wide: true, lock: true }) +
        '</div>') +

      section('Scope of Participation', '<div class="field-grid cols-3">' +
        fieldRow('Speaker Opportunity', yn(ev.evt_scope_speaker), { req: 'warn' }) +
        fieldRow('Sponsor', yn(ev.evt_scope_sponsor)) +
        fieldRow('Attendee', yn(ev.evt_scope_attendee)) +
        fieldRow('Booth Exhibitor', yn(ev.evt_scope_exhibitor)) +
        fieldRow('Co-Sponsor', yn(ev.evt_scope_cosponsor)) +
        fieldRow('Ancillary Event', yn(ev.evt_scope_ancillary)) +
        '</div><div class="field-grid">' +
        fieldRow('What does the sponsorship package entail?', ev.evt_sponsorshippackage ? esc(String(ev.evt_sponsorshippackage).replace(/<[^>]+>/g, ' ').trim()) : '', { wide: true, multiline: true }) +
        '</div>',
        { control: 'section_scope', infoStrip: 'How Contoso participates in this event. Required when the event is hosted by a third party.' }) +

      section('Event Location', '<div class="field-grid">' +
        fieldRow('Event Format', fmtLookup(ev, 'evt_eventformatid'), { control: 'evt_eventformatid', req: 'warn', suffix: 'choice' }) +
        fieldRow('Region', fmtLookup(ev, 'evt_regionid'), { control: 'evt_regionid', req: 'warn', suffix: 'choice' }) +
        fieldRow('Country', fmtLookup(ev, 'evt_countryid'), { suffix: 'lookup' }) +
        fieldRow('City', fmtLookup(ev, 'evt_cityid'), { suffix: 'lookup' }) +
        fieldRow('Anticipated Attendee Size of Event', fmtLookup(ev, 'evt_attendeesizeid'), { control: 'evt_attendeesizeid', req: 'warn', suffix: 'choice' }) +
        fieldRow('Internal Event?', yn(ev.evt_isinternalevent), { suffix: 'choice' }) +
        fieldRow('Event Website URL', ev.evt_websiteurl ? '<a href="' + esc(ev.evt_websiteurl) + '" target="_blank" rel="noopener">' + esc(ev.evt_websiteurl) + '</a>' : '', { wide: true }) +
        '</div>') +

      section('Target Audience', '<div class="field-grid">' +
        fieldRow('Event Overview: Briefly describe event and target audience', fmt(ev, 'evt_targetaudiencedescription'), { wide: true, multiline: true, control: 'evt_targetaudiencedescription', req: 'warn' }) +
        fieldRow('Event Primarily serves this Industry / Segment', fmtLookup(ev, 'evt_eventservesid'), { control: 'evt_eventservesid', req: 'warn', suffix: 'lookup' }) +
        '</div>' +
        subgrid('Event Clients', [
          { label: 'Client', render: function (r) { return r.evt_clientcatalogid ? esc(r.evt_clientcatalogid.evt_name) : ''; } }
        ], d.clients.entities, { control: 'subgrid_clients', newLabel: 'New Event Client', qc: { entity: 'evt_eventclient', defaults: { _evt_eventid_value: ev.evt_eventid } } })) +

      section('Partners', '<div class="field-grid">' +
        fieldRow('Is a Partner involved?', yn(ev.evt_partnerinvolved), { control: 'evt_partnerinvolved', req: 'warn', suffix: 'choice' }) +
        '</div>' +
        subgrid('Involved Partners', [
          { label: 'Partner', render: function (r) { return r.evt_partnercatalogid ? esc(r.evt_partnercatalogid.evt_name) : ''; } }
        ], d.partners.entities, { control: 'subgrid_partners', newLabel: 'New Involved Partner', qc: { entity: 'evt_partner', defaults: { _evt_eventid_value: ev.evt_eventid } } })) +

      section('Products', '<div class="field-grid">' +
        fieldRow('Is a Product involved in event promotion?', yn(ev.evt_productpromotioninvolved), { control: 'evt_productpromotioninvolved', req: 'warn', suffix: 'choice' }) +
        '</div>' +
        subgrid('Involved Products', [
          { label: 'Product', render: function (r) { return r.evt_productcatalogid ? esc(r.evt_productcatalogid.evt_name) : ''; } }
        ], d.products.entities, { control: 'subgrid_products', newLabel: 'New Involved Product', qc: { entity: 'evt_product', defaults: { _evt_eventid_value: ev.evt_eventid } } })) +

      section('Event Contract Info', '<div class="field-grid">' +
        fieldRow('Is a contract(s) required for this event?', yn(ev.evt_contractrequired), { control: 'evt_contractrequired', req: 'warn', suffix: 'choice' }) +
        '</div>' +
        subgrid('Event Contracts', [
          { label: 'Contract', render: function (r) { return esc(r.evt_name || ''); } }
        ], d.contracts.entities, { control: 'subgrid_contracts', newLabel: 'New Event Contract', qc: { entity: 'evt_contract', defaults: { _evt_eventid_value: ev.evt_eventid } } })) +

      section('Child Events', '<div class="field-grid">' +
        fieldRow('Is this event a parent event with associated ancillary child event(s)?', yn(ev.evt_isparentevent), { suffix: 'choice' }) +
        '</div>' +
        subgrid('Child Events', [
          { label: 'Event Name', render: function (r) { return r.evt_childrecordid ? '<a href="#/event/' + esc(PanelUtils.stripBraces(r._evt_childrecordid_value)) + '">' + esc(r.evt_childrecordid.evt_eventname) + '</a>' : ''; } },
          { label: 'Start Date', render: function (r) { return r.evt_childrecordid && r.evt_childrecordid.evt_startdate ? esc(new Date(r.evt_childrecordid.evt_startdate).toLocaleDateString('en-US')) : ''; } },
          { label: 'Event Status', render: function (r) { return r.evt_childrecordid ? window.DemoStatus.badge(r.evt_childrecordid.evt_status) : ''; } }
        ], d.childEvents.entities, { control: 'subgrid_childevents', newLabel: 'New Child Event', qc: { entity: 'evt_childevent', defaults: { _evt_parenteventid_value: ev.evt_eventid } } }));
  }

  function buildInvestment(ev, d) {
    return (
      '<div class="form-section" data-control="panel_budget"><div data-panel="budget"></div></div>' +
      section('Budget Details',
        subgrid('Marketing Budget Details', [
          { label: 'Budget Item Category', render: function (r) { return r.evt_budgetcategoryid ? esc(r.evt_budgetcategoryid.evt_name) : ''; } },
          { label: 'Budget Type', render: function (r) { return r.evt_budgettypeid ? esc(r.evt_budgettypeid.evt_name) : ''; } },
          { label: 'Total Estimated Amount', render: function (r) { return esc(money(r.evt_totalestimatedamount)); } },
          { label: 'Total Actual Post Event', render: function (r) { return esc(money(r.evt_totalactualamountpostevent)); } }
        ], d.budgets.entities, { control: 'subgrid_budgets', newLabel: 'New Budget Item', qc: { entity: 'evt_budgetline', defaults: { _evt_eventid_value: ev.evt_eventid } } }))
    );
  }

  function buildTeam(ev, d) {
    var total = d.team.entities.length;
    var attending = d.team.entities.filter(function (t) { return t.evt_attendingevent; }).length;
    return (
      '<div class="form-section"><div data-panel="leadership"></div>' +
      '<div data-control="WebResource_tab_EventTeam_LeadershipHelpNote" hidden><div class="panel-leaderhelp">' +
      '<h4>Event Team Leadership Definitions</h4><dl>' +
      '<dt>Event Primary Point Person</dt><dd>Owns day-to-day planning, logistics, and vendor coordination; the single point of contact. Can be a Marketer or Non-Marketer.</dd>' +
      '<dt>Business Contact / Event Demand Owner</dt><dd>The business-side sponsor accountable for the commercial outcome and post-event follow-up. A Non-Marketer, such as someone from Sales.</dd>' +
      '<dt>Event Lead</dt><dd>The assigned marketer for events with dedicated marketing leadership. This role is fulfilled only by a Marketer.</dd>' +
      '</dl></div></div>' +
      '</div>' +
      section('Event Team Members',
        '<div class="counter-row">' +
        '<div class="counter-card"><span class="cc-num">' + total + '</span><span class="cc-label">Total team members</span></div>' +
        '<div class="counter-card"><span class="cc-num">' + attending + '</span><span class="cc-label">Total team members attending event</span></div>' +
        '</div>' +
        subgrid('Team Members', [
          { label: 'Team Member', render: function (r) { return r.evt_directoryuserid ? esc(r.evt_directoryuserid.displayname) : ''; } },
          { label: 'Event Primary Point Person', render: function (r) { return yn(r.evt_pointperson); } },
          { label: 'Event Lead', render: function (r) { return yn(r.evt_marketinglead); } },
          { label: 'Demand Owner', render: function (r) { return yn(r.evt_demandowner); } },
          { label: 'Attending Event', render: function (r) { return yn(r.evt_attendingevent); } }
        ], d.team.entities, { control: 'subgrid_team', newLabel: 'New Event Team Member', qc: { entity: 'evt_teammember', defaults: { _evt_eventid_value: ev.evt_eventid } } }),
        { rightText: '' })
    );
  }

  function buildGoals(ev, d) {
    var mkt = d.kpis.entities.filter(function (k) { return k.evt_kpitypeid && k.evt_kpitypeid.evt_code === 'KPI-MKT'; });
    var biz = d.kpis.entities.filter(function (k) { return k.evt_kpitypeid && k.evt_kpitypeid.evt_code === 'KPI-BIZ'; });
    var kpiCols = [
      { label: 'KPI', render: function (r) { return esc(r.evt_kpi || ''); } },
      { label: 'Target Value', render: function (r) { return esc(r.evt_targetvalue || ''); } },
      { label: 'Actual Value', render: function (r) { return esc(r.evt_actualvalue || ''); } }
    ];
    var intro = introNote(
      '<p>&#8226; Clear goals guide planning, measurement evaluates success and ROI, and promotion drives attendance and engagement by attracting the right audience. The more specific you are, the better we can support and align resources.</p>' +
      '<p>&#8226; Fields marked with <span class="warn-tri">' + GLYPH.warn + '</span> are required for final submission.</p>',
      'Please share your event goals, lead tracking & promotion strategy');

    return intro +
      section('Goals & Strategic Overview', '<div class="field-grid">' +
        fieldRow('Business Goals', fmt(ev, 'evt_businessjustification'), { wide: true, multiline: true, control: 'evt_businessjustification', req: 'warn' }) +
        '</div>',
        { infoStrip: "Event goals define the main outcomes you want to achieve, clearly stating the event's purpose and what success looks like in just a few sentences." }) +

      section('KPIs (Key Performance Indicators)',
        '<div data-control="subgrid_kpis">' +
        subgrid('Marketing KPIs', kpiCols, mkt, { newLabel: 'New Event KPI', qc: { entity: 'evt_kpi', defaults: { _evt_eventid_value: ev.evt_eventid, _evt_kpitypeid_value: window.DemoData.ids.ref.kpiMkt } } }) +
        subgrid('Business / Sales KPIs', kpiCols, biz, { newLabel: 'New Event KPI', qc: { entity: 'evt_kpi', defaults: { _evt_eventid_value: ev.evt_eventid, _evt_kpitypeid_value: window.DemoData.ids.ref.kpiBiz } } }) +
        '</div>',
        { infoStrip: 'KPIs measure what the event must achieve. At least one KPI is required for final submission.' }) +

      section('Speaker Overview', '<div class="field-grid">' +
        fieldRow('Speaking Opportunity', yn(ev.evt_scope_speaker), { suffix: 'choice' }) +
        '</div>' +
        subgrid('Event Speakers', [
          { label: 'Speaker Name', render: function (r) { return esc(r.evt_name || ''); } },
          { label: "Speaker's Topic", render: function (r) { return esc(r.evt_topic || ''); } }
        ], d.speakers.entities, { control: 'subgrid_speakers', newLabel: 'New Event Speaker', qc: { entity: 'evt_speaker', defaults: { _evt_eventid_value: ev.evt_eventid } } })) +

      section('Leads Management', '<div class="field-grid">' +
        fieldRow('Have you established a plan to capture leads with a campaign code?', fmt(ev, 'evt_leadcaptureplan'), { control: 'evt_leadcaptureplan', req: 'warn', suffix: 'choice' }) +
        '</div>') +

      section('Promotion Plan Overview', '<div class="field-grid">' +
        '<div class="field-row" data-control="evt_resourcelevel">' +
        '<div class="f-label">Anticipated Marketing Resource Level <span class="warn-tri">' + GLYPH.warn + '</span>' +
        ' <button class="info-badge" data-act="toggle-rl" title="What do the levels mean?">i</button></div>' +
        '<div class="f-value' + (fmt(ev, 'evt_resourcelevel') ? '' : ' f-empty') + '"><span>' + (fmt(ev, 'evt_resourcelevel') || '---') + '</span><span class="f-suffix">' + GLYPH.chevron + '</span></div>' +
        '</div></div>' +
        '<div data-control="WebResource_ResourceLevelHelpNote" hidden><div data-panel="helpnote"></div></div>')
    ;
  }

  function buildOverview(ev) {
    return (
      section('Workflow Roles', '<div class="field-grid">' +
        fieldRow('Event Primary Point Person', fmtLookup(ev, 'evt_pointpersonid'), { lock: true }) +
        fieldRow('Event Lead', fmtLookup(ev, 'evt_marketingownerid'), { lock: true }) +
        fieldRow('Business Contact / Event Demand Owner', fmtLookup(ev, 'evt_demandownerid'), { lock: true }) +
        fieldRow('Event Data Coordinator', fmtLookup(ev, 'evt_datacoordinatorid'), { lock: true }) +
        '</div>',
        { infoStrip: 'Who does what in the approval flow. These fields are populated automatically and are read-only.' }) +
      section('Approval History', '<div class="field-grid">' +
        fieldRow('Event Record ID', fmt(ev, 'evt_autonumber'), { lock: true }) +
        fieldRow('Event Status', fmt(ev, 'evt_status'), { lock: true }) +
        fieldRow('Event Status Last Updated Date', fmt(ev, 'evt_statuslastupdateddate'), { lock: true }) +
        '</div>' +
        '<p style="font-size:12.5px;color:#666;margin:10px 0 0">In production this section carries the full audit-trail subgrid (who triggered which status change, when, with which comment) plus justification fields for disapproval and cancellation.</p>')
    );
  }

  /* ---------- command bar (live order) ---------- */

  function commandBar(fc) {
    var submitEnabled = window.EvtValidation.enableSubmitButton(fc);
    var ic = {
      back: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
      popout: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/></svg>',
      formsel: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>',
      save: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>',
      saveclose: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M9 13l2 2 4-4"/></svg>',
      trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>',
      refresh: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/></svg>',
      doc: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/></svg>',
      flow: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h4M4 12h4M4 18h4M12 6h8M12 12h8M12 18h8"/></svg>',
      check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
      send: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
      approve: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#107c10" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M8 12l3 3 5-6"/></svg>',
      share: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/></svg>',
      chevron: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>'
    };
    return (
      '<button class="cmd icon-only" data-cmd="back" title="Back">' + ic.back + '</button>' +
      '<button class="cmd icon-only" title="Demo: display only">' + ic.popout + '</button>' +
      '<button class="cmd icon-only" title="Demo: display only">' + ic.formsel + '</button>' +
      '<span class="cmd-sep"></span>' +
      '<button class="cmd" disabled title="Demo dataset is read-only">' + ic.save + ' Save</button>' +
      '<button class="cmd" disabled title="Demo dataset is read-only">' + ic.saveclose + ' Save &amp; Close</button>' +
      '<button class="cmd" disabled title="Demo dataset is read-only">' + ic.trash + ' Delete</button>' +
      '<button class="cmd" data-cmd="refresh">' + ic.refresh + ' Refresh</button>' +
      '<button class="cmd" data-cmd="summary">' + ic.doc + ' Event Summary</button>' +
      '<span class="cmd-flyout" data-flyout>' +
      '<button class="cmd" data-cmd="flyout">' + ic.flow + ' Approval Process ' + ic.chevron + '</button>' +
      '<span class="cmd-flyout-menu">' +
      '<button class="cmd" data-cmd="precheck">' + ic.check + ' Pre-Submit Check</button>' +
      '<button class="cmd" data-cmd="submit"' + (submitEnabled ? '' : ' disabled title="Already pending approval"') + '>' + ic.send + ' Submit for Approval</button>' +
      '<button class="cmd" disabled title="Role-gated in production (Admins and Approvers)">' + ic.approve + ' Approve</button>' +
      '</span></span>' +
      '<span class="cmd-right"><span class="share-btn">' + ic.share + ' Share ' + ic.chevron + '</span></span>'
    );
  }

  /* ---------- screen renderer ---------- */

  function render(root, id, activeTabId) {
    loadFormData(id).then(function (results) {
      var ev = results[0];
      var d = {
        clients: results[1], partners: results[2], products: results[3],
        contracts: results[4], childEvents: results[5], budgets: results[6],
        team: results[7], kpis: results[8], speakers: results[9]
      };
      // Keep the user's tab across refreshes (quick create, submission,
      // Refresh) - production subgrids refresh in place without a form reload.
      var rerender = function () {
        var active = root.querySelector('.tab-btn.active');
        render(root, id, active ? active.getAttribute('data-tab') : null);
      };
      var fc = makeFormContext(root, ev, rerender);

      var html =
        '<div class="form-cmdbar" data-zone="cmdbar">' + commandBar(fc) + '</div>' +
        '<div class="form-headcard">' +
        '<div class="form-header-top">' +
        '<span class="form-title">' + fmt(ev, 'evt_autonumber') + '</span>' +
        '<span class="form-savestate">- Saved</span>' +
        '<span class="form-headvalues"><span data-el="headname">' + esc(ev.evt_eventname || '') + '</span>' +
        '<span class="hv-sep">|</span><span data-el="headstatus">' + fmt(ev, 'evt_status') + '</span></span>' +
        '</div>' +
        '<div class="form-entitylabel">Event</div>' +
        '<div class="tabstrip">' + TABS.map(function (t, i) {
          return '<button class="tab-btn' + (i === 0 ? ' active' : '') + '" data-tab="' + t.id + '">' + esc(t.label) + '</button>';
        }).join('') + '</div>' +
        '</div>' +
        '<div class="form-body">' +
        '<div class="form-tab" data-tabpanel="tab_EventBasics">' + buildBasics(ev, d) + '</div>' +
        '<div class="form-tab" data-tabpanel="tab_EventInvestment" hidden>' + buildInvestment(ev, d) + '</div>' +
        '<div class="form-tab" data-tabpanel="tab_EventTeam" hidden>' + buildTeam(ev, d) + '</div>' +
        '<div class="form-tab" data-tabpanel="tab_Goals" hidden>' + buildGoals(ev, d) + '</div>' +
        '<div class="form-tab" data-tabpanel="tab_QuickOverview" hidden>' + buildOverview(ev) + '</div>' +
        '</div>';

      setHTML(root, html);
      window.DemoShell.registerFormContext(fc);
      if (activeTabId) activateTab(root, activeTabId);

      /* mount embedded panels */
      var budgetHost = root.querySelector('[data-panel="budget"]');
      if (budgetHost) window.DemoPanels.budget.mount(budgetHost);
      var leaderHost = root.querySelector('[data-panel="leadership"]');
      if (leaderHost) window.DemoPanels.leadership.mount(leaderHost);
      var helpHost = root.querySelector('[data-panel="helpnote"]');
      if (helpHost) window.DemoPanels.helpNote.mount(helpHost);

      /* wire chrome */
      root.querySelectorAll('.tab-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { activateTab(root, btn.getAttribute('data-tab')); });
      });
      var flyout = root.querySelector('[data-flyout]');
      root.querySelector('[data-cmd="flyout"]').addEventListener('click', function (e) {
        e.stopPropagation();
        // Re-arm the outside-click closer on every open (a single { once: true }
        // listener registered at render time dies on the first click anywhere).
        if (flyout.classList.toggle('open')) {
          document.addEventListener('click', function () { flyout.classList.remove('open'); }, { once: true });
        }
      });
      root.querySelector('[data-cmd="back"]').addEventListener('click', function () { location.hash = '#/events'; });
      root.querySelector('[data-cmd="precheck"]').addEventListener('click', function () {
        flyout.classList.remove('open');
        window.EvtValidation.runCheck(fc);
      });
      var submitBtn = root.querySelector('[data-cmd="submit"]');
      if (submitBtn && !submitBtn.disabled) submitBtn.addEventListener('click', function () {
        flyout.classList.remove('open');
        window.EvtValidation.submitForApproval(fc);
      });
      root.querySelector('[data-cmd="summary"]').addEventListener('click', function () { window.EvtSummary.generateDocument(fc); });
      root.querySelector('[data-cmd="refresh"]').addEventListener('click', rerender);
      root.querySelectorAll('[data-qc]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cfg = JSON.parse(decodeURIComponent(btn.getAttribute('data-qc')));
          window.QuickCreate.open(cfg.entity, cfg.defaults, rerender);
        });
      });
      var rlToggle = root.querySelector('[data-act="toggle-rl"]');
      if (rlToggle) rlToggle.addEventListener('click', function () {
        var ctrl = fc.getControl('WebResource_ResourceLevelHelpNote');
        if (ctrl) ctrl.setVisible(!ctrl.getVisible());
      });
    }).catch(function (e) {
      console.error('[form] load failed', e);
      setHTML(root, '<div class="static-screen"><h1>Record not found</h1></div>');
    });
  }

  window.FormScreen = { render: render };

  // The validation dialog writes the new status through the mock WebApi;
  // refresh the open form so the header status and Submit button react.
  document.addEventListener('demo:record-updated', function (e) {
    var open = window.DemoShell.currentFormContext();
    if (open && e.detail.entity === 'evt_event' && open.recordId.toLowerCase() === e.detail.id.toLowerCase()) {
      open.data.refresh();
    }
  });
})();
