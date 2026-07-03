/* ============================================================
   Event Budget Overview panel (rebuilt work sample).
   ------------------------------------------------------------
   Read-only rollup embedded above the Budget Details subgrid on
   the event form. One OData query; aggregation happens client-side
   into three pre-seeded funding buckets, with a sponsorship-only
   breakout derived from the budget category name and inverted
   variance arrows (overspend = red up, underspend = green down).
   The refresh entry point is exposed on window so form script can
   re-tally after a subgrid save - same hook as production.
   ============================================================ */
(function () {
  'use strict';

  var esc = PanelUtils.esc;

  // Fixed funding buckets: display label by budget-type name. Pre-seeded so
  // all three rows always render - an all-$0.00 table doubles as the empty
  // state and keeps the layout stable while line items are being added.
  var BUCKETS = [
    { typeName: 'Contoso Marketing', label: 'Marketing Budget' },
    { typeName: 'Other Business Units (Outside Marketing)', label: 'Other Business Unit Budget' },
    { typeName: 'External / Partner Budget', label: 'External / Partner Budget' }
  ];

  function money(v) {
    return '$' + Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // Variance semantics are deliberately inverted vs "green = up":
  // actual above estimate is overspend (red, arrow up), below is good (green, down).
  function arrow(actual, estimate) {
    if (actual > estimate) {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#d13438" stroke-width="2.4"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    }
    if (actual < estimate) {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#107c10" stroke-width="2.4"><path d="M12 5v14M5 12l7 7 7-7"/></svg>';
    }
    return '';
  }

  function valueCell(amount, iconHtml, dataLabel) {
    return '<td data-label="' + dataLabel + '"><span class="value-icon-wrapper">' +
      '<span class="value-container">' + money(amount) + '</span>' +
      '<span class="icon-container">' + (iconHtml || '') + '</span></span></td>';
  }

  function getEventId() {
    // Production pattern (legacy but still everywhere in the wild):
    // window.parent.Xrm.Page.data.entity.getId(). The demo shell serves it.
    var Xrm = PanelUtils.getXrm();
    var raw = Xrm && Xrm.Page && Xrm.Page.data && Xrm.Page.data.entity ? Xrm.Page.data.entity.getId() : '';
    return PanelUtils.stripBraces(raw);
  }

  function loadBudgetData(root) {
    var Xrm = PanelUtils.getXrm();
    var eventId = getEventId();
    if (!Xrm || !eventId) { console.error('[budget] no Xrm/record context'); return Promise.resolve(); }

    var q = '?$select=evt_totalestimatedamount,evt_totalactualamountpostevent' +
      '&$expand=evt_budgettypeid($select=evt_name),evt_budgetcategoryid($select=evt_name)' +
      '&$filter=_evt_eventid_value eq ' + eventId;

    return Xrm.WebApi.retrieveMultipleRecords('evt_budgetline', q).then(function (result) {
      var agg = {};
      BUCKETS.forEach(function (b) {
        agg[b.typeName] = { label: b.label, estimate: 0, actual: 0, sponsorEstimate: 0, sponsorActual: 0 };
      });
      (result.entities || []).forEach(function (rec) {
        var typeName = rec.evt_budgettypeid ? rec.evt_budgettypeid.evt_name : null;
        var bucket = agg[typeName];
        if (!bucket) return; // unknown funding type: skip silently, same as production
        var est = rec.evt_totalestimatedamount || 0;
        var act = rec.evt_totalactualamountpostevent || 0;
        var catName = rec.evt_budgetcategoryid ? String(rec.evt_budgetcategoryid.evt_name || '') : '';
        var isSponsorship = catName.toLowerCase().indexOf('sponsorship') !== -1;
        bucket.estimate += est;
        bucket.actual += act;
        if (isSponsorship) { bucket.sponsorEstimate += est; bucket.sponsorActual += act; }
      });

      var totals = { estimate: 0, actual: 0, sponsorEstimate: 0, sponsorActual: 0 };
      var bodyHtml = '';
      BUCKETS.forEach(function (b) {
        var a = agg[b.typeName];
        totals.estimate += a.estimate; totals.actual += a.actual;
        totals.sponsorEstimate += a.sponsorEstimate; totals.sponsorActual += a.sponsorActual;
        bodyHtml += '<tr>' +
          '<td data-label="Budget Type">' + esc(a.label) + '</td>' +
          valueCell(a.sponsorEstimate, '', 'Sponsor Est.') +
          valueCell(a.estimate, '', 'Cost Est.') +
          valueCell(a.sponsorActual, arrow(a.sponsorActual, a.sponsorEstimate), 'Sponsor Actual') +
          valueCell(a.actual, arrow(a.actual, a.estimate), 'Total Actual') +
          '</tr>';
      });
      PanelUtils.setHTML(root.querySelector('tbody'), bodyHtml);

      var footHtml = '<tr>' +
        '<td data-label="Budget Type"><b>Total</b></td>' +
        valueCell(totals.sponsorEstimate, '', 'Sponsor Est.') +
        valueCell(totals.estimate, '', 'Cost Est.') +
        valueCell(totals.sponsorActual, arrow(totals.sponsorActual, totals.sponsorEstimate), 'Sponsor Actual') +
        valueCell(totals.actual, arrow(totals.actual, totals.estimate), 'Total Actual') +
        '</tr>';
      PanelUtils.setHTML(root.querySelector('tfoot'), footHtml);
    }).catch(function (e) {
      console.error('[budget] load failed', e);
    });
  }

  var TEMPLATE =
    '<div class="investment-note">' +
    '<p><b>Share how your event will be funded</b></p>' +
    '<p>&#8226; Events are financed in whole, or in part, by Marketing, other Business Units, and/or through Partner contributions. For the most accurate budgeting and ROI assessments, be sure to track costs such as employee travel and lodging, which are paid by the employee\'s Business Unit.</p>' +
    '<p>&#8226; <svg width="13" height="13" viewBox="0 0 24 24" fill="#ffb900" stroke="#8a6d00" stroke-width="1" style="vertical-align:-2px"><path d="M10.3 3.6L1.8 18.4c-.8 1.3.2 3 1.7 3h17c1.5 0 2.5-1.7 1.7-3L13.7 3.6c-.7-1.3-2.6-1.3-3.4 0z"/><path d="M12 9v5M12 17h.01" stroke="#5c4a00" fill="none"/></svg> At least one budget item is required for final submission.</p>' +
    '</div>' +
    '<div class="panel-spacer"></div>' +
    '<div class="header-row"><h3>Event Budget Overview ' +
    '<svg class="refresh-icon" viewBox="0 0 24 24" role="button" aria-label="Refresh" tabindex="0"><path d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>' +
    '</h3><div class="toast" role="status"></div></div>' +
    '<div class="help-note">' +
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="#0078d4"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>' +
    '<span>The Budget Overview section is automatically tallied based on the information provided in the Budget Details sections below. Click "+ New Budget Item". Multiples can be added, one at a time.</span>' +
    '</div>' +
    '<div class="panel-spacer-sm"></div>' +
    '<div class="table-wrapper"><table id="budgetTable">' +
    '<thead><tr><th>Budget Type</th><th>Sponsorship Fee Estimate</th><th>Total Cost Estimate</th><th>Sponsorship Fee Actual Spend</th><th>Total Actual Post Event Spend</th></tr></thead>' +
    '<tbody></tbody><tfoot></tfoot>' +
    '</table></div>';

  window.DemoPanels.budget = {
    mount: function (container) {
      container.classList.add('panel-budget');
      PanelUtils.setHTML(container, TEMPLATE);
      var toast = container.querySelector('.toast');
      var refresh = function () {
        loadBudgetData(container).then(function () {
          PanelUtils.showToast(toast, 'Event Budget updated successfully');
        });
      };
      container.querySelector('.refresh-icon').addEventListener('click', refresh);
      // Same global hook production exposes so form script can re-tally
      // after the subgrid saves a line item.
      window.loadBudgetData = refresh;
      loadBudgetData(container);
    }
  };
})();
