/* ============================================================
   Event validation - dialog web resource (rebuilt work sample).
   ------------------------------------------------------------
   A pure renderer: everything it needs arrives in one serialized
   payload (payload-over-URL architecture), so it is testable in a
   plain browser with a pasted data string. It evaluates the rule
   set client-side, renders a grouped pass/fail/skip checklist,
   exports a jsPDF gap analysis, and - in submit mode - performs
   exactly one write back through the host Xrm.
   Tri-state model: skipped rules stay visible (dimmed, with the
   reason) but are excluded from every denominator.
   ============================================================ */
(function () {
  'use strict';

  var esc = PanelUtils.esc;

  /* ---------- icons (inline SVG dictionary, stroke currentColor) ---------- */
  function icon(name, size) {
    var paths = {
      check: '<path d="M20 6L9 17l-5-5"/>',
      x: '<path d="M18 6L6 18M6 6l12 12"/>',
      minus: '<path d="M5 12h14"/>',
      checkCircle: '<circle cx="12" cy="12" r="10"/><path d="M8 12l3 3 5-6"/>',
      alertCircle: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
      download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
      lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
      arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>'
    };
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
  }

  /* ---------- rule engine ---------- */

  function fmtDate(iso) {
    return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  // Rule helpers. Each returns {label, state, detail, navKey}.
  function required(label, value, detail, navKey) {
    var has = value != null && value !== '';
    return { label: label, state: has ? 'pass' : 'fail', detail: has ? (detail || 'Provided') : 'Required field is empty', navKey: navKey };
  }
  function requiredLookup(label, lookup, navKey) {
    return { label: label, state: lookup ? 'pass' : 'fail', detail: lookup ? lookup.name : 'Required field is empty', navKey: navKey };
  }
  function notBlankChoice(label, value, navKey) {
    var blank = value == null;
    return { label: label, state: blank ? 'fail' : 'pass', detail: blank ? 'Not selected' : (value === 1 || value === true ? 'Yes' : value === 0 || value === false ? 'No' : 'Selected'), navKey: navKey };
  }
  // Child records driven by a Yes/No field: required / not required / waiting.
  function threeWay(label, driver, driverLabel, count, navKey) {
    if (driver === 1 || driver === true) {
      return { label: label, state: count >= 1 ? 'pass' : 'fail', detail: count >= 1 ? count + ' record(s)' : 'At least 1 record required', navKey: navKey };
    }
    if (driver === 0 || driver === false) {
      return { label: label, state: 'skip', detail: 'Not required (' + driverLabel + ' = No)', navKey: navKey };
    }
    return { label: label, state: 'skip', detail: "Waiting for '" + driverLabel + "' selection", navKey: navKey };
  }

  function buildSections(p) {
    var f = p.formData;
    var c = p.childRecords;
    var basics = [];

    basics.push(required('Event Name', f.eventName, f.eventName, 'eventName'));
    basics.push({ label: 'Start Date', state: f.startDate ? 'pass' : 'fail', detail: f.startDate ? fmtDate(f.startDate) : 'Required field is empty', navKey: 'dates' });
    basics.push({ label: 'End Date', state: f.endDate ? 'pass' : 'fail', detail: f.endDate ? fmtDate(f.endDate) : 'Required field is empty', navKey: 'dates' });
    if (f.startDate && f.endDate) {
      var ok = new Date(f.endDate) >= new Date(f.startDate);
      basics.push({ label: 'Date Range Validation', state: ok ? 'pass' : 'fail', detail: ok ? 'End date is on or after start date' : 'End date is before start date', navKey: 'dates' });
    }
    basics.push(requiredLookup('Event Host Type', f.hostType, 'hostType'));
    basics.push(requiredLookup('Primary Brand', f.brand, 'brand'));

    // Conditional scope rule: only third-party-hosted events must declare
    // how the company participates. The driving code was resolved
    // server-side at gather time.
    if (p.hostTypeCode === 'HOST-EXTERNAL') {
      var s = f.scope || {};
      var any = !!(s.speaker || s.sponsor || s.attendee || s.exhibitor || s.cosponsor || s.ancillary);
      basics.push({ label: 'Scope of Participation', state: any ? 'pass' : 'fail', detail: any ? 'At least 1 option selected' : 'No options selected - at least 1 required', navKey: 'scope' });
    } else {
      basics.push({ label: 'Scope of Participation', state: 'skip', detail: 'Not required for this event type', navKey: 'scope' });
    }

    basics.push(requiredLookup('Event Format', f.format, 'format'));
    basics.push(requiredLookup('Region', f.region, 'region'));
    basics.push(requiredLookup('Anticipated Attendee Size', f.attendeeSize, 'attendeeSize'));
    basics.push(required('Event description and target audience', f.targetAudience, 'Provided', 'targetAudience'));
    basics.push(requiredLookup('Event Primarily Serves (Industry / Segment)', f.serves, 'serves'));
    basics.push(notBlankChoice('Partner Involved', f.partnerInvolved, 'partnerInvolved'));
    basics.push(threeWay('Involved Partners', f.partnerInvolved, 'Partner Involved', c.partners, 'partners'));
    basics.push(notBlankChoice('Product Promotion Involved', f.productPromotion, 'productPromotion'));
    basics.push(threeWay('Involved Products', f.productPromotion, 'Product Promotion Involved', c.products, 'products'));
    basics.push(notBlankChoice('Contract Required', f.contractRequired, 'contractRequired'));
    basics.push(threeWay('Event Contracts', f.contractRequired, 'Contract Required', c.contracts, 'contracts'));
    basics.push(threeWay('Ancillary Child Events', f.isParentEvent, 'Parent Event', c.childEvents, 'childEvents'));

    var investment = [
      { label: 'Event Budget', state: c.budgets >= 1 ? 'pass' : 'fail', detail: c.budgets >= 1 ? c.budgets + ' budget line(s)' : 'At least 1 budget item required', navKey: 'budgets' }
    ];

    // Team lookups are populated by a flow from the Team Members subgrid,
    // so every Fix here lands on the subgrid rather than the fields.
    var team = [
      { label: 'Data Coordinator', state: f.dataCoordinator ? 'pass' : 'fail', detail: f.dataCoordinator ? f.dataCoordinator.name : 'Not assigned', navKey: 'team' },
      { label: 'Primary Point Person', state: f.pointPerson ? 'pass' : 'fail', detail: f.pointPerson ? f.pointPerson.name : 'Not assigned', navKey: 'team' },
      { label: 'Business Contact / Demand Owner', state: f.demandOwner ? 'pass' : 'fail', detail: f.demandOwner ? f.demandOwner.name : 'Not assigned', navKey: 'team' }
    ];

    var goals = [];
    goals.push(required('Business Goals', f.businessJustification, 'Provided', 'businessJustification'));
    goals.push({ label: 'Event KPI', state: c.kpis >= 1 ? 'pass' : 'fail', detail: c.kpis >= 1 ? c.kpis + ' KPI(s)' : 'At least 1 KPI required', navKey: 'kpis' });
    goals.push(notBlankChoice('Speaking Opportunity', f.scope ? f.scope.speaker : null, 'speakerScope'));
    goals.push(threeWay('Event Speakers', f.scope ? f.scope.speaker : null, 'Speaking Opportunity', c.speakers, 'speakers'));
    goals.push(notBlankChoice('Plan to capture leads', f.leadCapturePlan != null ? 1 : null, 'leadCapturePlan'));
    goals.push({ label: 'Anticipated Marketing Resource Level', state: f.resourceLevel != null ? 'pass' : 'fail', detail: f.resourceLevel != null ? 'Selected' : 'Required field is empty', navKey: 'resourceLevel' });

    return [
      { title: 'Event Basics', items: basics },
      { title: 'Event Investment', items: investment },
      { title: 'Event Team', items: team },
      { title: 'Goals / Measurement / Promotion', items: goals }
    ];
  }

  function totals(sections) {
    var pass = 0, active = 0;
    sections.forEach(function (s) {
      s.items.forEach(function (i) {
        if (i.state === 'skip') return;
        active++;
        if (i.state === 'pass') pass++;
      });
    });
    return { pass: pass, active: active, allPass: pass === active };
  }

  /* ---------- rendering ---------- */

  function itemHtml(item, mode) {
    var ic = item.state === 'pass' ? '<span class="vi-icon vi-pass">' + icon('check', 16) + '</span>'
      : item.state === 'fail' ? '<span class="vi-icon vi-fail">' + icon('x', 16) + '</span>'
        : '<span class="vi-icon vi-skip">' + icon('minus', 16) + '</span>';
    var fix = item.state === 'fail' && item.navKey
      ? '<button class="vi-fix" data-nav="' + esc(item.navKey) + '">Fix ' + icon('arrowRight', 14) + '</button>'
      : '';
    return '<div class="vi-item vi-' + item.state + '">' + ic +
      '<span class="vi-text"><span class="vi-label">' + esc(item.label) + '</span>' +
      '<span class="vi-detail">' + esc(item.detail) + '</span></span>' + fix + '</div>';
  }

  function sectionHtml(section, mode) {
    var pass = 0, active = 0;
    section.items.forEach(function (i) { if (i.state !== 'skip') { active++; if (i.state === 'pass') pass++; } });
    var stateIcon = pass === active
      ? '<span class="vs-icon vs-ok">' + icon('checkCircle', 20) + '</span>'
      : '<span class="vs-icon vs-bad">' + icon('alertCircle', 20) + '</span>';
    return '<div class="vs-card"><div class="vs-head">' + stateIcon +
      '<span class="vs-title">' + esc(section.title) + '</span>' +
      '<span class="vs-counter">[' + pass + '/' + active + ']</span></div>' +
      section.items.map(function (i) { return itemHtml(i, mode); }).join('') +
      '</div>';
  }

  function render(container, payload, dialog) {
    var sections = buildSections(payload);
    var t = totals(sections);
    var isSubmit = payload.mode === 'submit';

    var summary = t.allPass
      ? '<div class="v-summary v-summary-ok"><span class="vsu-icon">' + icon('checkCircle', 24) + '</span>All ' + t.active + ' requirements met.</div>'
      : '<div class="v-summary v-summary-bad"><span class="vsu-icon">' + icon('alertCircle', 24) + '</span>' + (t.active - t.pass) + ' of ' + t.active + ' requirements missing.</div>';

    var footer =
      '<div class="v-footer">' +
      (isSubmit
        ? '<div class="v-lock-note">' + icon('lock', 18) + '<span>After submission the record will be locked while awaiting approval.</span></div>'
        : '') +
      '<div class="v-btnrow">' +
      '<button class="v-btn" data-act="pdf">' + icon('download', 16) + ' Download Gap Analysis</button>' +
      (isSubmit
        ? '<button class="v-btn v-btn-primary" data-act="confirm"' + (t.allPass ? '' : ' disabled') + '>Confirm Submission</button>'
        : '<button class="v-btn" data-act="close">Close</button>') +
      '</div></div>';

    var html =
      '<div class="v-header"><div class="v-title">Event Readiness Check ' +
      '<span class="v-badge v-badge-' + (isSubmit ? 'submit' : 'check') + '">' + (isSubmit ? 'Submit' : 'Check') + '</span></div>' +
      '<div class="v-subtitle">' + esc(payload.recordName) + '</div></div>' +
      '<div class="v-content">' + summary + sections.map(function (s) { return sectionHtml(s, payload.mode); }).join('') + '</div>' +
      footer;

    PanelUtils.setHTML(container, html);

    /* ---------- wire interactions ---------- */

    container.querySelectorAll('.vi-fix').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nav = payload.navigationMap[btn.getAttribute('data-nav')];
        if (!nav) return;
        // Official pattern for returning data from a web-resource dialog:
        // set window.returnValue, then close; navigateTo's success callback
        // on the form side receives it and performs the navigation.
        dialog.setReturnValue({ action: 'fix', tabName: nav.tabName, controlId: nav.controlId });
        closeDialog(dialog);
      });
    });

    var pdfBtn = container.querySelector('[data-act="pdf"]');
    if (pdfBtn) pdfBtn.addEventListener('click', function () { exportPdf(payload, sections, t); });

    var closeBtn = container.querySelector('[data-act="close"]');
    if (closeBtn) closeBtn.addEventListener('click', function () { closeDialog(dialog); });

    var confirmBtn = container.querySelector('[data-act="confirm"]');
    if (confirmBtn) confirmBtn.addEventListener('click', function () {
      var Xrm = PanelUtils.getXrm();
      Xrm.Utility.showProgressIndicator('Submitting event for approval...');
      var patch = {};
      patch[payload.statusFieldName] = payload.submittedStatusValue;
      Xrm.WebApi.updateRecord(payload.entityName, payload.recordId, patch)
        .then(function () {
          Xrm.Utility.closeProgressIndicator();
          closeDialog(dialog);
          // Production reloads the parent form here (parent.location.reload());
          // the demo shell refreshes the open form via its record-updated event.
        })
        .catch(function (e) {
          Xrm.Utility.closeProgressIndicator();
          Xrm.Navigation.openAlertDialog({ title: 'Submission failed', text: (e && e.message) || String(e) });
        });
    });
  }

  function closeDialog(dialog) {
    // Production closes by clicking the platform chrome's close button; the
    // demo shell renders the same button with the same data-id, so the
    // original technique still works - dialog.close() is the fallback.
    var chromeBtn = window.parent.document.querySelector('button[data-id="dialogCloseIconButton"]');
    if (chromeBtn) chromeBtn.click();
    else dialog.close();
  }

  /* ---------- PDF export (jsPDF) ---------- */

  function exportPdf(payload, sections, t) {
    var jsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!jsPDF) { console.error('[validation] jsPDF not loaded'); return; }
    var doc = new jsPDF();
    var margin = 20;
    var pageWidth = doc.internal.pageSize.getWidth();
    var y = 20;

    doc.setFontSize(18); doc.setFont(undefined, 'bold');
    doc.text('Event Readiness Gap Analysis', margin, y); y += 9;
    doc.setFontSize(12); doc.setFont(undefined, 'normal'); doc.setTextColor(100, 100, 100);
    doc.text(payload.recordName || '', margin, y); y += 7;
    doc.setFontSize(10);
    doc.text('Generated: ' + new Date().toLocaleString(), margin, y); y += 5;
    doc.text('Mode: ' + (payload.mode === 'submit' ? 'Submission Check' : 'Readiness Check'), margin, y); y += 9;

    doc.setFontSize(12); doc.setFont(undefined, 'bold');
    if (t.allPass) { doc.setTextColor(40, 167, 69); doc.text('All ' + t.active + ' requirements met', margin, y); }
    else { doc.setTextColor(220, 53, 69); doc.text((t.active - t.pass) + ' of ' + t.active + ' requirements missing', margin, y); }
    y += 10;

    sections.forEach(function (s) {
      if (y > 260) { doc.addPage(); y = 20; }
      var pass = 0, active = 0;
      s.items.forEach(function (i) { if (i.state !== 'skip') { active++; if (i.state === 'pass') pass++; } });
      doc.setFontSize(12); doc.setFont(undefined, 'bold'); doc.setTextColor(50, 49, 48);
      doc.text(s.title + ' [' + pass + '/' + active + ']', margin, y); y += 7;
      doc.setFontSize(10); doc.setFont(undefined, 'normal');
      s.items.forEach(function (i) {
        if (y > 270) { doc.addPage(); y = 20; }
        if (i.state === 'pass') { doc.setTextColor(40, 167, 69); doc.text('[OK]', margin + 5, y); }
        else if (i.state === 'fail') { doc.setTextColor(220, 53, 69); doc.text('[X]', margin + 5, y); }
        else { doc.setTextColor(160, 160, 160); doc.text('[N/A]', margin + 5, y); }
        doc.setTextColor(50, 49, 48);
        doc.text(i.label, margin + 15, y); y += 5;
        doc.setFontSize(9); doc.setTextColor(120, 120, 120);
        doc.splitTextToSize(i.detail, pageWidth - margin * 2 - 15).forEach(function (line) {
          if (y > 280) { doc.addPage(); y = 20; }
          doc.text(line, margin + 15, y); y += 4;
        });
        doc.setFontSize(10); y += 2;
      });
      y += 4;
    });

    if (payload.mode === 'submit') {
      if (y > 275) { doc.addPage(); y = 20; }
      doc.setFontSize(9); doc.setTextColor(120, 120, 120);
      doc.text('After submission the record will be locked while awaiting approval.', margin, y);
    }

    var safeName = (payload.recordName || 'event').toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 50);
    var d = new Date();
    var stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    doc.save('Gap_Analysis_' + safeName + '_' + stamp + '.pdf');
  }

  /* ---------- mount (dialog entry point) ---------- */

  window.DemoShell.registerWebResource('evt_EventValidationHTML', {
    mount: function (container, dataParam, dialog) {
      container.classList.add('evtval');
      // Production parses ?data= from its iframe URL (with hash and regex
      // fallbacks); the demo host hands the same encoded string directly.
      PanelUtils.setHTML(container, '<div class="v-loading"><div class="v-spinner"></div>Loading validation data...</div>');
      var payload;
      try {
        payload = JSON.parse(decodeURIComponent(dataParam));
      } catch (e) {
        PanelUtils.setHTML(container, '<div class="v-error">' + icon('alertCircle', 48) + '<p>Failed to parse validation data.</p><button class="v-btn" data-act="close">Close</button></div>');
        container.querySelector('[data-act="close"]').addEventListener('click', function () { dialog.close(); });
        return;
      }
      render(container, payload, dialog);
    }
  });
})();
