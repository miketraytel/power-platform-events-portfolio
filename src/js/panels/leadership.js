/* ============================================================
   Event Leadership panel (rebuilt work sample).
   ------------------------------------------------------------
   "Who's who" strip on the Team tab: three leadership contacts
   auto-resolved from Event Team Member rows via ONE OR-filtered
   query with a directory-user expand (production expands the
   aaduser virtual table - an uncommon pattern worth showing).
   Each populated card deep-links to a Teams chat and an email
   draft. The "i" badge toggles a sibling help web resource on the
   host form - a cross-web-resource visibility trick - via
   Xrm.Page.getControl(...).setVisible().
   ============================================================ */
(function () {
  'use strict';

  var esc = PanelUtils.esc;

  var ROLES = [
    { key: 'pointPerson', flag: 'evt_pointperson', label: 'Event Primary Point Person', required: true },
    { key: 'demandOwner', flag: 'evt_demandowner', label: 'Business Contact/Event Demand Owner', required: true },
    { key: 'marketingLead', flag: 'evt_marketinglead', label: 'Event Lead', required: false }
  ];

  var WARN_TRI = '<svg width="13" height="13" viewBox="0 0 24 24" fill="#ffb900" stroke="#8a6d00" stroke-width="1"><path d="M10.3 3.6L1.8 18.4c-.8 1.3.2 3 1.7 3h17c1.5 0 2.5-1.7 1.7-3L13.7 3.6c-.7-1.3-2.6-1.3-3.4 0z"/><path d="M12 9v5M12 17h.01" stroke="#5c4a00" fill="none"/></svg>';

  var CHAT_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="#ffffff"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-5 4V6a2 2 0 0 1 2-2z"/></svg>';
  var MAIL_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#ffffff" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 7l10 6L22 7"/></svg>';

  function cardHtml(role) {
    return '<div class="contact-card" data-role="' + role.key + '">' +
      '<div class="contact-role">' + esc(role.label) + (role.required ? ' <span class="req-marker">' + WARN_TRI + '</span>' : '') + '</div>' +
      '<div class="contact-name-row">' +
      '<span class="contact-name not-selected">Not selected</span>' +
      '<span class="contact-icons" style="display:none">' +
      '<button class="contact-icon icon-chat" title="Open Teams chat" aria-label="Open Teams chat">' + CHAT_ICON + '</button>' +
      '<button class="contact-icon icon-mail" title="Send email" aria-label="Send email">' + MAIL_ICON + '</button>' +
      '</span></div></div>';
  }

  var TEMPLATE =
    '<div class="stakeholders-note">' +
    '<p><b>Tell us about the Event Planning Team</b></p>' +
    '<p>&#8226; Each event Contoso executes needs a dedicated core team with the skills, time, and availability to effectively plan, organize, and implement all the event-related projects. Please list all team members below.</p>' +
    '<p>&#8226; ' + WARN_TRI + ' When adding event team members, note every event must have, at minimum, both an <b>Event Primary Point Person</b> and a <b>Business Contact/Event Demand Owner</b> assigned before final submission.</p>' +
    '</div>' +
    '<div class="panel-spacer"></div>' +
    '<div class="leader-header">' +
    '<div class="leader-header-left"><span class="leader-title">Event Leadership</span>' +
    '<button class="info-icon" title="Toggle additional information" aria-label="Toggle role definitions">i</button></div>' +
    '<div class="leader-header-right"><span class="last-updated" id="leaderLastUpdated"></span><div class="toast" role="status"></div></div>' +
    '</div>' +
    '<div class="help-note">' +
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="#0078d4"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>' +
    '<span>The Event Team Leadership section is automatically populated based on the information provided in the team member sections below.</span>' +
    '</div>' +
    '<div class="contacts-grid">' + ROLES.map(cardHtml).join('') + '</div>' +
    '<div class="roles-description"><b>Reminder:</b><ul>' +
    '<li><b>Event Primary Point Person</b> (required; can be a Marketer or Non-Marketer)</li>' +
    '<li><b>Business Contact/Event Demand Owner</b> (required; a Non-Marketer, such as someone from Sales)</li>' +
    '<li><b>Event Lead</b> (optional; assign if the event requires dedicated marketing leadership. This role is fulfilled only by a Marketer. For more details, click the "i" icon next to Event Leadership.)</li>' +
    '</ul>Assign these roles below. Click "+ New Event Team Member."</div>';

  function getEventId() {
    var Xrm = PanelUtils.getXrm();
    var raw = Xrm && Xrm.Page && Xrm.Page.data && Xrm.Page.data.entity ? Xrm.Page.data.entity.getId() : '';
    return PanelUtils.stripBraces(raw);
  }

  function loadKeyContacts(root) {
    var Xrm = PanelUtils.getXrm();
    var eventId = getEventId();
    var container = root.querySelector('.contacts-grid');
    if (!Xrm || !eventId) { console.error('[leadership] no Xrm/record context'); return Promise.resolve(false); }
    container.classList.add('loading');

    // One round trip resolves all three roles: OR-filter on the flags plus a
    // directory-user expand for display name + mail.
    var q = '?$select=evt_teammemberid,evt_marketinglead,evt_pointperson,evt_demandowner,_evt_directoryuserid_value' +
      '&$expand=evt_directoryuserid($select=displayname,mail)' +
      "&$filter=_evt_eventid_value eq '" + eventId + "'" +
      ' and (evt_marketinglead eq true or evt_pointperson eq true or evt_demandowner eq true)';

    return Xrm.WebApi.retrieveMultipleRecords('evt_teammember', q).then(function (result) {
      var resolved = {}; // role key -> {name, email}; last-wins like production
      (result.entities || []).forEach(function (rec) {
        var user = rec.evt_directoryuserid;
        if (!user) return;
        ROLES.forEach(function (role) {
          if (rec[role.flag] === true) resolved[role.key] = { name: user.displayname, email: user.mail };
        });
      });
      ROLES.forEach(function (role) {
        var card = container.querySelector('[data-role="' + role.key + '"]');
        var nameEl = card.querySelector('.contact-name');
        var icons = card.querySelector('.contact-icons');
        var contact = resolved[role.key];
        if (contact) {
          nameEl.textContent = contact.name;
          nameEl.classList.remove('not-selected');
          icons.style.display = 'flex';
          card.querySelector('.icon-chat').onclick = function () {
            window.open('https://teams.microsoft.com/l/chat/0/0?users=' + encodeURIComponent(contact.email), '_blank', 'noopener');
          };
          card.querySelector('.icon-mail').onclick = function () {
            window.location.href = 'mailto:' + encodeURIComponent(contact.email);
          };
        } else {
          nameEl.textContent = 'Not selected';
          nameEl.classList.add('not-selected');
          icons.style.display = 'none';
        }
      });
      container.classList.remove('loading');
      var stamp = root.querySelector('#leaderLastUpdated');
      var now = new Date();
      stamp.textContent = 'Last updated: ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      return true;
    }).catch(function (e) {
      console.error('[leadership] load failed', e);
      container.classList.remove('loading');
      PanelUtils.showToast(root.querySelector('.toast'), 'Error updating event leadership.');
      return false;
    });
  }

  window.DemoPanels.leadership = {
    mount: function (container) {
      container.classList.add('panel-leader');
      PanelUtils.setHTML(container, TEMPLATE);
      var toast = container.querySelector('.toast');

      // Cross-web-resource toggle: this panel flips the visibility of the
      // sibling help web resource control on the HOST form - same call path
      // as production (Xrm.Page.getControl(...).setVisible()).
      container.querySelector('.info-icon').addEventListener('click', function () {
        var Xrm = PanelUtils.getXrm();
        var ctrl = Xrm && Xrm.Page && Xrm.Page.getControl ? Xrm.Page.getControl('WebResource_tab_EventTeam_LeadershipHelpNote') : null;
        if (ctrl) ctrl.setVisible(!ctrl.getVisible());
        else console.warn('[leadership] help-note control not found on host form');
      });

      var refresh = function () {
        loadKeyContacts(container).then(function (ok) {
          // Only report success when the load actually succeeded - the error
          // toast from the failed load must not be overwritten.
          if (ok) PanelUtils.showToast(toast, 'Event Leadership updated successfully.');
        });
      };
      // Same global hook production exposes for form script to call after
      // the team-members subgrid saves.
      window.loadKeyContacts = refresh;
      loadKeyContacts(container);
    }
  };
})();
