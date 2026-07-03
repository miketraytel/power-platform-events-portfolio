/* ============================================================
   Event Summary generator - form-side module (rebuilt work sample).
   ------------------------------------------------------------
   Ribbon-launched .docx generation, entirely client-side: no
   plugin, no cloud flow, no server render. This module fans out
   9 parallel OData reads in the form context, flattens them into
   one document-data object, and hands it to the dialog via the
   navigateTo data parameter. Aggregation is identifier-driven
   (natural keys on budget/KPI types), so the logic survives
   environment moves where GUIDs do not.
   ============================================================ */
(function () {
  'use strict';

  var DIALOG_WR = 'evt_EventSummaryHTML';
  var POST_EVENT_STATUSES = [100000006, 100000007]; // Past Event, Completed
  var SPONSOR_CATEGORY_CODES = ['CAT-SPONSOR-1', 'CAT-SPONSOR-2'];
  var BUDGET_BUCKETS = [
    { code: 'BT-INTERNAL', label: 'Contoso Marketing' },
    { code: 'BT-OTHERBU', label: 'Other Business Units' },
    { code: 'BT-EXTERNAL', label: 'External' }
  ];

  function getXrm() { return PanelUtils.getXrm(); }

  /* ---------- transformation helpers ---------- */

  function val(v) { return v == null ? '' : v; }
  // Reads the display text the platform attaches to lookups/option sets.
  function formattedVal(rec, field) {
    return val(rec[field + '@OData.Community.Display.V1.FormattedValue']);
  }
  // D365 booleans arrive as true/1/"true"/"1" depending on the path - never
  // compare with === true alone.
  function yesNo(v) { return (v === true || v === 1 || v === 'true' || v === '1') ? 'Yes' : 'No'; }
  function yesOnlyOrEmpty(v) { return (v === true || v === 1 || v === 'true' || v === '1') ? 'Yes' : ''; }
  function stripHtml(html) {
    if (!html) return '';
    var doc = new DOMParser().parseFromString(String(html), 'text/html');
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear();
  }
  function fmtDateRange(a, b) {
    if (!a && !b) return '';
    if (a && b) return fmtDate(a) + ' - ' + fmtDate(b);
    return fmtDate(a || b);
  }
  function money2(v) {
    return Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function joinNames(result, pick) {
    return (result.entities || []).map(pick).filter(Boolean).join('; ');
  }

  /* ---------- collection ---------- */

  function collect(fc) {
    var Xrm = getXrm();
    var id = String(fc.data.entity.getId() || '').replace(/[{}]/g, '');

    var eventQ = '?$select=evt_eventname,evt_status,evt_statuslastupdateddate,evt_startdate,evt_enddate,' +
      'evt_websiteurl,evt_campaignlink,evt_isinternalevent,evt_isparentevent,evt_sponsorshippackage,' +
      'evt_targetaudiencedescription,evt_scope_speaker,evt_scope_sponsor,evt_scope_cosponsor,' +
      '_evt_regionid_value,_evt_countryid_value,_evt_cityid_value,_evt_brandid_value,_evt_hosttypeid_value,' +
      '_evt_eventformatid_value,_evt_attendeesizeid_value,_evt_anniversaryyearid_value,_evt_eventservesid_value,' +
      '_evt_pointpersonid_value,_evt_marketingownerid_value,_evt_demandownerid_value,_evt_datacoordinatorid_value,' +
      '_evt_parenteventid_value' +
      '&$expand=evt_parenteventid($select=evt_eventname,evt_startdate,evt_status)';

    return Promise.all([
      Xrm.WebApi.retrieveRecord('evt_event', id, eventQ),
      Xrm.WebApi.retrieveMultipleRecords('evt_teammember', "?$select=evt_teammemberid&$filter=_evt_eventid_value eq '" + id + "'"),
      Xrm.WebApi.retrieveMultipleRecords('evt_teammember', "?$select=evt_teammemberid&$filter=evt_attendingevent eq true and _evt_eventid_value eq '" + id + "'"),
      Xrm.WebApi.retrieveMultipleRecords('evt_budgetline',
        '?$select=evt_totalestimatedamount,evt_totalactualamountpostevent' +
        '&$expand=evt_budgettypeid($select=evt_code,evt_name),evt_budgetcategoryid($select=evt_code,evt_name)' +
        "&$filter=_evt_eventid_value eq '" + id + "'"),
      Xrm.WebApi.retrieveMultipleRecords('evt_kpi',
        '?$select=evt_kpi,evt_targetvalue,evt_actualvalue&$expand=evt_kpitypeid($select=evt_code,evt_name)' +
        "&$filter=_evt_eventid_value eq '" + id + "'"),
      Xrm.WebApi.retrieveMultipleRecords('evt_eventclient',
        "?$expand=evt_clientcatalogid($select=evt_name)&$filter=_evt_eventid_value eq '" + id + "'"),
      Xrm.WebApi.retrieveMultipleRecords('evt_partner',
        "?$expand=evt_partnercatalogid($select=evt_name)&$filter=_evt_eventid_value eq '" + id + "'"),
      Xrm.WebApi.retrieveMultipleRecords('evt_product',
        "?$expand=evt_productcatalogid($select=evt_name)&$filter=_evt_eventid_value eq '" + id + "'"),
      Xrm.WebApi.retrieveMultipleRecords('evt_appsetting', "?$select=evt_value&$filter=evt_code eq 'URL-BASE-001'"),
      Xrm.WebApi.retrieveMultipleRecords('evt_childevent',
        "?$expand=evt_childrecordid($select=evt_eventname)&$filter=_evt_parenteventid_value eq '" + id + "'")
    ]).then(function (r) {
      return transform(id, r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9]);
    });
  }

  function transform(id, ev, teamAll, teamAttending, budgets, kpis, clients, partners, products, settings, childEvents) {
    /* budget: identifier-driven three-bucket aggregation.
       CRITICAL (production lesson baked into a code comment there): sum the
       TOTAL amount fields, not the pre-tax estimate fields. */
    var buckets = {};
    BUDGET_BUCKETS.forEach(function (b) {
      buckets[b.code] = { type: b.label, fee: 0, cost: 0, feeActual: 0, costActual: 0 };
    });
    (budgets.entities || []).forEach(function (line) {
      var typeCode = line.evt_budgettypeid && line.evt_budgettypeid.evt_code;
      var b = buckets[typeCode];
      if (!b) return;
      var est = line.evt_totalestimatedamount || 0;
      var act = line.evt_totalactualamountpostevent || 0;
      var catCode = line.evt_budgetcategoryid && line.evt_budgetcategoryid.evt_code;
      var isSponsorCat = SPONSOR_CATEGORY_CODES.indexOf(catCode) !== -1;
      b.cost += est; b.costActual += act;
      if (isSponsorCat) { b.fee += est; b.feeActual += act; }
    });
    var totals = { fee: 0, cost: 0, feeActual: 0, costActual: 0 };
    var budgetItems = BUDGET_BUCKETS.map(function (bb) {
      var b = buckets[bb.code];
      totals.fee += b.fee; totals.cost += b.cost; totals.feeActual += b.feeActual; totals.costActual += b.costActual;
      return {
        type: b.type,
        sponsorshipFee: money2(b.fee), totalCost: money2(b.cost),
        sponsorshipFeeActual: money2(b.feeActual), totalCostActual: money2(b.costActual)
      };
    });

    /* KPIs: split by type code; actuals get status-aware placeholders. */
    var isPostEvent = POST_EVENT_STATUSES.indexOf(ev.evt_status) !== -1;
    function kpiRow(k) {
      var actual = k.evt_actualvalue;
      if (actual == null || actual === '') {
        actual = isPostEvent ? 'Required/not provided' : 'Will be provided after event end date';
      }
      return { description: val(k.evt_kpi), targetValue: val(k.evt_targetvalue), actualValue: actual };
    }
    var mktKpis = [], bizKpis = [];
    (kpis.entities || []).forEach(function (k) {
      var code = k.evt_kpitypeid && k.evt_kpitypeid.evt_code;
      if (code === 'KPI-BIZ') bizKpis.push(kpiRow(k)); else mktKpis.push(kpiRow(k));
    });
    function kpiPlaceholder(mine, other) {
      if (mine.length) return '';
      return other.length ? 'Optional/not provided' : 'Required/not provided';
    }

    /* deep link: identifier-configured base URL with client-url fallback. */
    var base = (settings.entities && settings.entities[0] && settings.entities[0].evt_value) || '';
    var Xrm = getXrm();
    if (!base) base = Xrm.Utility.getGlobalContext().getClientUrl() + '/main.aspx?';
    var deepLink = {
      text: 'View entire event details (authorized users only)',
      url: base + '&forceUCI=1&pagetype=entityrecord&etn=evt_event&id=' + id
    };

    var parent = ev.evt_parenteventid;
    var childNames = joinNames(childEvents, function (c) { return c.evt_childrecordid && c.evt_childrecordid.evt_eventname; });
    var websiteUrl = val(ev.evt_websiteurl);
    var campaignUrl = val(ev.evt_campaignlink);

    return {
      recordId: id,
      eventName: val(ev.evt_eventname),
      eventStatus: formattedVal(ev, 'evt_status'),
      eventStatusLastUpdated: fmtDate(ev.evt_statuslastupdateddate),
      dates: fmtDateRange(ev.evt_startdate, ev.evt_enddate),
      region: formattedVal(ev, '_evt_regionid_value'),
      country: formattedVal(ev, '_evt_countryid_value'),
      city: formattedVal(ev, '_evt_cityid_value'),
      mainBrand: formattedVal(ev, '_evt_brandid_value'),
      host: formattedVal(ev, '_evt_hosttypeid_value'),
      eventFormat: formattedVal(ev, '_evt_eventformatid_value'),
      anticipatedAttendeeSize: formattedVal(ev, '_evt_attendeesizeid_value'),
      // has-flags exist because link values are OBJECTS, and objects break
      // {#section} truthiness in docxtemplater - a non-obvious gotcha.
      hasEventUrl: !!websiteUrl,
      eventUrl: websiteUrl ? { text: websiteUrl, url: websiteUrl } : '',
      hasCampaignLink: !!campaignUrl,
      campaignLink: campaignUrl ? { text: 'Review CRM Campaign Link', url: campaignUrl } : '',
      anniversaryYear: formattedVal(ev, '_evt_anniversaryyearid_value'),
      isInternal: yesOnlyOrEmpty(ev.evt_isinternalevent),
      isAncillary: ev._evt_parenteventid_value ? 'Yes' : 'No',
      parentEventDetails: parent
        ? val(parent.evt_eventname) + ', Start Date - ' + fmtDate(parent.evt_startdate) + ', Event Status - ' + formattedVal(parent, 'evt_status')
        : '',
      childEvents: childNames,
      isParentWithChildren: childNames ? 'Yes' : '',
      speakerOpportunity: yesNo(ev.evt_scope_speaker),
      primaryPointPerson: formattedVal(ev, '_evt_pointpersonid_value') || 'Not assigned',
      marketingLead: formattedVal(ev, '_evt_marketingownerid_value') || 'Not assigned',
      businessContact: formattedVal(ev, '_evt_demandownerid_value') || 'Not assigned',
      dataCoordinator: formattedVal(ev, '_evt_datacoordinatorid_value') || 'Not assigned',
      totalTeamMembers: (teamAll.entities || []).length,
      totalEmployeesAttending: (teamAttending.entities || []).length,
      eventDescription: stripHtml(ev.evt_targetaudiencedescription),
      primaryVertical: formattedVal(ev, '_evt_eventservesid_value'),
      targetedClients: joinNames(clients, function (c) { return c.evt_clientcatalogid && c.evt_clientcatalogid.evt_name; }),
      partnersInvolved: joinNames(partners, function (c) { return c.evt_partnercatalogid && c.evt_partnercatalogid.evt_name; }),
      customersInvolved: '',
      productsInvolved: joinNames(products, function (c) { return c.evt_productcatalogid && c.evt_productcatalogid.evt_name; }) || 'Optional/not provided',
      budgetItems: budgetItems,
      budgetTotals: {
        sponsorshipFee: money2(totals.fee), totalCost: money2(totals.cost),
        sponsorshipFeeActual: money2(totals.feeActual), totalCostActual: money2(totals.costActual)
      },
      isSponsor: yesNo(ev.evt_scope_sponsor),
      hasSponsorshipPackage: !!stripHtml(ev.evt_sponsorshippackage),
      sponsorshipPackage: stripHtml(ev.evt_sponsorshippackage) || 'Required/not provided',
      hasMarketingKpis: mktKpis.length > 0,
      marketingKpis: mktKpis,
      marketingKpisPlaceholder: kpiPlaceholder(mktKpis, bizKpis),
      hasBusinessKpis: bizKpis.length > 0,
      businessKpis: bizKpis,
      businessKpisPlaceholder: kpiPlaceholder(bizKpis, mktKpis),
      deepLink: deepLink,
      generatedDate: fmtDate(new Date().toISOString())
    };
  }

  /* ---------- ribbon entry point ---------- */

  window.EvtSummary = {
    generateDocument: function (fc) {
      var Xrm = getXrm();
      if (!fc || !fc.data) { console.error('[summary] invalid form context'); return; }
      var proceed = function () {
        Xrm.Utility.showProgressIndicator('Collecting event data...');
        collect(fc)
          .then(function (data) {
            Xrm.Utility.closeProgressIndicator();
            return Xrm.Navigation.navigateTo(
              { pageType: 'webresource', webresourceName: DIALOG_WR, data: encodeURIComponent(JSON.stringify(data)) },
              { target: 2, position: 1, width: 500, height: 400, title: ' ' }
            );
          })
          .catch(function (e) {
            Xrm.Utility.closeProgressIndicator();
            Xrm.Navigation.openAlertDialog({ title: 'Event Summary', text: 'Failed to collect event data: ' + (e && e.message ? e.message : e) });
          });
      };
      // Only meaningful on a saved Update form; save first if dirty so the
      // document reflects persisted data.
      if (fc.data.entity.getIsDirty && fc.data.entity.getIsDirty()) {
        fc.data.save().then(proceed, function () {
          Xrm.Navigation.openAlertDialog({ title: 'Event Summary', text: 'Failed to save record. Please save manually and try again.' });
        });
      } else proceed();
    },
    enableGenerateButton: function (fc) {
      try { return !!String(fc.data.entity.getId() || '').replace(/[{}]/g, ''); } catch (e) { return false; }
    }
  };
})();
