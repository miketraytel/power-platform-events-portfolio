/* ============================================================
   Event validation - form-side module (rebuilt work sample).
   ------------------------------------------------------------
   Ribbon-launched pre-submission quality gate. This module runs
   in the form context: it gathers every form value plus 7 child
   record counts (aggregate FetchXML - counts rows server-side,
   never pulls them) and one conditional metadata read, all in
   parallel, then hands ONE serialized payload to the dialog via
   the navigateTo data parameter. The dialog is a pure renderer.
   The Fix round trip comes back through window.returnValue ->
   navigateTo's success callback -> tab expand + delayed focus.
   ============================================================ */
(function () {
  'use strict';

  var ENTITY = 'evt_event';
  var STATUS_FIELD = 'evt_status';
  var PENDING_APPROVAL = 100000001; // Pending Marketing Manager Approval (stage 1)
  var SUBMITTABLE_STATUSES = [100000000, 100000004]; // Draft, Disapproved - the only states a submission can start from
  var DIALOG_WR = 'evt_EventValidationHTML';

  function getXrm() { return PanelUtils.getXrm(); }

  /* ---------- safe readers ---------- */

  function attrValue(fc, name) {
    var a = fc.getAttribute(name);
    return a ? a.getValue() : null;
  }
  function lookupValue(fc, name) {
    var v = attrValue(fc, name);
    if (!v || !v.length) return null;
    // Platform occasionally returns a lookup with an empty name; production
    // falls back to "Selected" and backfills real names afterwards.
    return { id: String(v[0].id || '').replace(/[{}]/g, ''), name: v[0].name || 'Selected' };
  }
  function recordId(fc) {
    return String(fc.data.entity.getId() || '').replace(/[{}]/g, '');
  }

  /* ---------- child counts: aggregate FetchXML ---------- */

  function countChildRecords(entity, parentField, parentId) {
    var Xrm = getXrm();
    var fetch =
      "<fetch aggregate='true'><entity name='" + entity + "'>" +
      "<attribute name='" + entity + "id' alias='count' aggregate='count'/>" +
      "<filter><condition attribute='" + parentField + "' operator='eq' value='" + parentId + "'/></filter>" +
      '</entity></fetch>';
    return Xrm.WebApi.retrieveMultipleRecords(entity, '?fetchXml=' + encodeURIComponent(fetch))
      .then(function (r) { return (r.entities && r.entities[0] && r.entities[0].count) || 0; })
      .catch(function (e) { console.error('[validation] count failed for ' + entity, e); return 0; }); // never reject
  }

  /* ---------- gather ---------- */

  function gatherValidationData(fc, mode) {
    var Xrm = getXrm();
    var id = recordId(fc);
    var hostType = lookupValue(fc, 'evt_hosttypeid');

    var hostCodePromise = hostType
      ? Xrm.WebApi.retrieveRecord('evt_hosttype', hostType.id, '?$select=evt_code')
          .then(function (r) { return r.evt_code || null; })
          .catch(function () { return null; })
      : Promise.resolve(null);

    var counts = {
      partners: countChildRecords('evt_partner', 'evt_eventid', id),
      products: countChildRecords('evt_product', 'evt_eventid', id),
      contracts: countChildRecords('evt_contract', 'evt_eventid', id),
      budgets: countChildRecords('evt_budgetline', 'evt_eventid', id),
      kpis: countChildRecords('evt_kpi', 'evt_eventid', id),
      speakers: countChildRecords('evt_speaker', 'evt_eventid', id),
      childEvents: countChildRecords('evt_childevent', 'evt_parenteventid', id)
    };

    return Promise.all([
      hostCodePromise,
      counts.partners, counts.products, counts.contracts, counts.budgets,
      counts.kpis, counts.speakers, counts.childEvents
    ]).then(function (res) {
      var start = attrValue(fc, 'evt_startdate');
      var end = attrValue(fc, 'evt_enddate');
      return {
        recordId: id,
        // Display name comes from the name field, not the primary attribute -
        // the primary attribute is an autonumber-style record ID.
        recordName: attrValue(fc, 'evt_eventname') || '',
        entityName: ENTITY,
        statusFieldName: STATUS_FIELD,
        submittedStatusValue: PENDING_APPROVAL,
        mode: mode,
        hostTypeCode: res[0],
        formData: {
          eventName: attrValue(fc, 'evt_eventname'),
          startDate: start ? start.toISOString() : null,
          endDate: end ? end.toISOString() : null,
          hostType: hostType,
          brand: lookupValue(fc, 'evt_brandid'),
          format: lookupValue(fc, 'evt_eventformatid'),
          region: lookupValue(fc, 'evt_regionid'),
          attendeeSize: lookupValue(fc, 'evt_attendeesizeid'),
          serves: lookupValue(fc, 'evt_eventservesid'),
          targetAudience: attrValue(fc, 'evt_targetaudiencedescription'),
          businessJustification: attrValue(fc, 'evt_businessjustification'),
          partnerInvolved: attrValue(fc, 'evt_partnerinvolved'),
          productPromotion: attrValue(fc, 'evt_productpromotioninvolved'),
          contractRequired: attrValue(fc, 'evt_contractrequired'),
          isParentEvent: attrValue(fc, 'evt_isparentevent'),
          leadCapturePlan: attrValue(fc, 'evt_leadcaptureplan'),
          resourceLevel: attrValue(fc, 'evt_resourcelevel'),
          scope: {
            speaker: attrValue(fc, 'evt_scope_speaker'),
            sponsor: attrValue(fc, 'evt_scope_sponsor'),
            attendee: attrValue(fc, 'evt_scope_attendee'),
            exhibitor: attrValue(fc, 'evt_scope_exhibitor'),
            cosponsor: attrValue(fc, 'evt_scope_cosponsor'),
            ancillary: attrValue(fc, 'evt_scope_ancillary')
          },
          pointPerson: lookupValue(fc, 'evt_pointpersonid'),
          demandOwner: lookupValue(fc, 'evt_demandownerid'),
          dataCoordinator: lookupValue(fc, 'evt_datacoordinatorid')
        },
        childRecords: {
          partners: res[1], products: res[2], contracts: res[3], budgets: res[4],
          kpis: res[5], speakers: res[6], childEvents: res[7]
        },
        // Where each Fix button lands: tab + control, resolved on the form side
        // so the dialog stays a pure renderer.
        navigationMap: {
          eventName: { tabName: 'tab_EventBasics', controlId: 'evt_eventname' },
          dates: { tabName: 'tab_EventBasics', controlId: 'evt_startdate' },
          hostType: { tabName: 'tab_EventBasics', controlId: 'evt_hosttypeid' },
          brand: { tabName: 'tab_EventBasics', controlId: 'evt_brandid' },
          scope: { tabName: 'tab_EventBasics', controlId: 'section_scope' },
          format: { tabName: 'tab_EventBasics', controlId: 'evt_eventformatid' },
          region: { tabName: 'tab_EventBasics', controlId: 'evt_regionid' },
          attendeeSize: { tabName: 'tab_EventBasics', controlId: 'evt_attendeesizeid' },
          targetAudience: { tabName: 'tab_EventBasics', controlId: 'evt_targetaudiencedescription' },
          serves: { tabName: 'tab_EventBasics', controlId: 'evt_eventservesid' },
          partnerInvolved: { tabName: 'tab_EventBasics', controlId: 'evt_partnerinvolved' },
          partners: { tabName: 'tab_EventBasics', controlId: 'subgrid_partners' },
          productPromotion: { tabName: 'tab_EventBasics', controlId: 'evt_productpromotioninvolved' },
          products: { tabName: 'tab_EventBasics', controlId: 'subgrid_products' },
          contractRequired: { tabName: 'tab_EventBasics', controlId: 'evt_contractrequired' },
          contracts: { tabName: 'tab_EventBasics', controlId: 'subgrid_contracts' },
          childEvents: { tabName: 'tab_EventBasics', controlId: 'subgrid_childevents' },
          budgets: { tabName: 'tab_EventInvestment', controlId: 'panel_budget' },
          team: { tabName: 'tab_EventTeam', controlId: 'subgrid_team' },
          businessJustification: { tabName: 'tab_Goals', controlId: 'evt_businessjustification' },
          kpis: { tabName: 'tab_Goals', controlId: 'subgrid_kpis' },
          speakerScope: { tabName: 'tab_EventBasics', controlId: 'section_scope' },
          speakers: { tabName: 'tab_Goals', controlId: 'subgrid_speakers' },
          leadCapturePlan: { tabName: 'tab_Goals', controlId: 'evt_leadcaptureplan' },
          resourceLevel: { tabName: 'tab_Goals', controlId: 'evt_resourcelevel' }
        }
      };
    });
  }

  /* ---------- fix navigation (dialog -> form round trip) ---------- */

  function navigateToControl(fc, tabName, controlId) {
    try {
      var tab = fc.ui.tabs.get(tabName);
      if (tab) {
        tab.setDisplayState('expanded');
        tab.setFocus();
      }
      // Give the tab a beat to render before focusing the control -
      // same 300ms the production module uses.
      setTimeout(function () {
        var ctrl = fc.getControl(controlId);
        if (ctrl && ctrl.setFocus) ctrl.setFocus();
      }, 300);
    } catch (e) {
      console.error('[validation] fix navigation failed', e);
    }
  }

  /* ---------- launch ---------- */

  function openDialog(fc, mode) {
    var Xrm = getXrm();
    var launch = function () {
      Xrm.Utility.showProgressIndicator('Loading validation data...');
      gatherValidationData(fc, mode)
        .then(function (payload) {
          Xrm.Utility.closeProgressIndicator();
          return Xrm.Navigation.navigateTo(
            {
              pageType: 'webresource',
              webresourceName: DIALOG_WR,
              data: encodeURIComponent(JSON.stringify(payload))
            },
            // Single-space title suppresses the platform dialog header text.
            { target: 2, position: 1, width: 700, height: 700, title: ' ' }
          );
        })
        .then(function (result) {
          // The dialog returns {action:'fix', ...} via window.returnValue.
          // Handle both result shapes the platform has shipped.
          var rv = result && (result.returnValue && result.returnValue.action ? result.returnValue : result);
          if (rv && rv.action === 'fix') navigateToControl(fc, rv.tabName, rv.controlId);
        })
        .catch(function (e) {
          Xrm.Utility.closeProgressIndicator();
          console.error('[validation] launch failed', e);
          Xrm.Navigation.openAlertDialog({ title: 'Validation', text: 'Failed to collect validation data: ' + (e && e.message ? e.message : e) });
        });
    };

    // Auto-save first if the form is dirty so validation reflects saved data.
    if (fc.data.entity.getIsDirty && fc.data.entity.getIsDirty()) {
      fc.data.save().then(launch, function () {
        Xrm.Navigation.openAlertDialog({ title: 'Validation', text: 'Failed to save the record. Please save manually and try again.' });
      });
    } else {
      launch();
    }
  }

  /* ---------- public namespace (ribbon entry points) ---------- */

  window.EvtValidation = {
    runCheck: function (fc) { openDialog(fc, 'check'); },
    submitForApproval: function (fc) { openDialog(fc, 'submit'); },
    // Ribbon enable rules
    enableCheckButton: function (fc) {
      try { return !!recordId(fc); } catch (e) { return false; }
    },
    enableSubmitButton: function (fc) {
      try { return SUBMITTABLE_STATUSES.indexOf(attrValue(fc, STATUS_FIELD)) !== -1; } catch (e) { return false; }
    }
  };
})();
