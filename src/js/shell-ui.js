/* ============================================================
   Demo infrastructure: app chrome, router, grid + static screens.
   Chrome and grid page match the production-style shell: white top bar with search + environment
   watermark, per-area sitemap with bottom "Change area" switcher,
   view-title dropdown with the production numbered views, command
   row, ask box, filter pills, Rows footer.
   ============================================================ */
(function () {
  'use strict';

  var esc = PanelUtils.esc;
  var setHTML = PanelUtils.setHTML;

  /* ---------- icons ---------- */
  function icon(name) {
    var p = {
      calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
      dollar: '<circle cx="12" cy="12" r="10"/><path d="M12 6v12M15 9.5c0-1-1.3-1.5-3-1.5s-3 .6-3 1.7c0 2.6 6 1.4 6 4 0 1.2-1.3 1.8-3 1.8s-3-.6-3-1.6"/>',
      bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
      board: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M3 9h6"/>',
      book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-2.5"/>',
      shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
      info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
      grid2: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
      chart: '<path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/>',
      trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',
      refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
      dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
      search: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>',
      sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>'
    };
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p[name] + '</svg>';
  }

  /* ---------- areas + sitemap config (live: bottom area switcher) ---------- */
  var DICTIONARIES = [
    { entity: 'evt_brand', label: 'Brands' },
    { entity: 'evt_region', label: 'Regions' },
    { entity: 'evt_country', label: 'Countries' },
    { entity: 'evt_city', label: 'Cities' },
    { entity: 'evt_eventformat', label: 'Event Formats' },
    { entity: 'evt_attendeesize', label: 'Attendee Sizes' },
    { entity: 'evt_budgettype', label: 'Budget Types' },
    { entity: 'evt_budgetcategory', label: 'Budget Categories' },
    { entity: 'evt_hosttype', label: 'Host Types' },
    { entity: 'evt_kpitype', label: 'KPI Types' }
  ];

  var AREAS = [
    {
      id: 'events', label: 'Events', letter: 'E',
      items: [
        { id: 'events', label: 'Events', icon: 'calendar', route: '#/events' },
        { id: 'budgets', label: 'Event Budgets', icon: 'dollar', route: '#/budgets' },
        { id: 'notifications', label: 'Notifications', icon: 'bell', route: '#/notifications' },
        { id: 'feedback', label: 'Feedback Board', icon: 'board', route: '#/feedback' },
        { id: 'roles', label: 'Roles & Permissions', icon: 'shield', route: '#/roles', divider: true },
        { id: 'about', label: 'About this portfolio', icon: 'info', route: '#/about' }
      ]
    },
    {
      id: 'dictionaries', label: 'Dictionaries', letter: 'D',
      items: DICTIONARIES.map(function (d) {
        return { id: 'dict-' + d.entity, label: d.label, icon: 'book', route: '#/dict/' + d.entity };
      })
    }
  ];
  var currentAreaId = 'events';

  /* ---------- statuses ---------- */
  var STATUS_CLASS = {
    100000000: 'st-draft',
    100000001: 'st-pending-mgr',
    100000002: 'st-pending-dir',
    100000003: 'st-approved',
    100000004: 'st-disapproved',
    100000005: 'st-cancelled',
    100000006: 'st-pastevent',
    100000007: 'st-completed'
  };
  function statusBadge(v) {
    var label = window.DemoData.meta.statusLabels[v] || '---';
    return '<span class="status-badge ' + (STATUS_CLASS[v] || 'st-draft') + '">' + esc(label) + '</span>';
  }
  function fmtv(rec, f) {
    var v = rec[f + '@OData.Community.Display.V1.FormattedValue'];
    return v != null ? esc(v) : (rec[f] == null ? '' : esc(rec[f]));
  }
  window.DemoStatus = { badge: statusBadge, cls: STATUS_CLASS };

  /* ---------- events grid (live chrome) ---------- */

  var EVENT_VIEWS = [
    { id: 'my', label: '0. My Events List', isDefault: true, filter: function () { return true; } },
    { id: 'mybu', label: '1. My BU Event List', filter: function () { return true; } },
    { id: 'all', label: '2. All Events List', filter: function () { return true; } },
    { id: 'draft', label: '3. _Draft Events', filter: function (ev) { return ev.evt_status === 100000000; } },
    { id: 'pending', label: '4. _Pending Approval Events', filter: function (ev) { return ev.evt_status === 100000001 || ev.evt_status === 100000002; } },
    { id: 'approved', label: '5. _Approved Events', filter: function (ev) { return ev.evt_status === 100000003; } },
    { id: 'cancelled', label: '6. _Cancelled Events', filter: function (ev) { return ev.evt_status === 100000005; } },
    { id: 'disapproved', label: '7. _Disapproved Events', filter: function (ev) { return ev.evt_status === 100000004; } },
    { id: 'calendar', label: '8. All Events Calendar', filter: function () { return true; } }
  ];

  function th(label, opts) {
    opts = opts || {};
    return '<th>' + esc(label) +
      (opts.sorted ? '<span class="th-sort">&#8595;</span>' : '') +
      '<span class="th-caret">&#8964;</span></th>';
  }

  /* ---------- calendar view ("8. All Events Calendar") ----------
     The real "today" falls outside the fictional 2026 event window, so
     Today/the initial view point at September 2026 - the month with the
     richest overlap (Summit Sep 15-17, DevDays Sep 16, Forum Sep 18). Back
     and Next page by a real calendar month via plain Date math; event bars
     are computed generically from each event's date range against whatever
     month is visible, so paging is not scripted/faked. */
  var calYear = 2026, calMonth = 8;

  function buildMonthWeeks(y, m) {
    var firstOfMonth = new Date(y, m, 1);
    var lastOfMonth = new Date(y, m + 1, 0);
    var startOffset = firstOfMonth.getDay();
    var totalCells = Math.ceil((startOffset + lastOfMonth.getDate()) / 7) * 7;
    var gridStart = new Date(y, m, 1 - startOffset);
    var days = [];
    for (var i = 0; i < totalCells; i++) {
      days.push(new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
    }
    var weeks = [];
    for (var w = 0; w < days.length; w += 7) weeks.push(days.slice(w, w + 7));
    return weeks;
  }
  function dateOnly(v) { var d = new Date(v); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function monthLabel(y, m) { return new Date(y, m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }

  function calendarHtml(rows, year, month) {
    var weeks = buildMonthWeeks(year, month);
    var evList = rows.map(function (ev) {
      return {
        id: ev.evt_eventid, name: ev.evt_eventname, status: ev.evt_status,
        start: dateOnly(ev.evt_startdate), end: dateOnly(ev.evt_enddate || ev.evt_startdate)
      };
    });
    var labeled = {};
    var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    var weeksHtml = weeks.map(function (week) {
      var weekStart = week[0], weekEnd = week[6];

      // Background layer: full-height day cells with the day number top-right,
      // matching the live calendar's tall boxes (out-of-month cells get a
      // solid gray fill, not just dimmed text).
      var cellRow = '<div class="cal-cellrow">' + week.map(function (d) {
        return '<div class="cal-cell' + (d.getMonth() === month ? '' : ' cal-outmonth') + '">' +
          '<span class="cal-daynum">' + d.getDate() + '</span></div>';
      }).join('') + '</div>';

      // Bar layer: each event gets one grid item per week it touches, column-
      // spanning its visible date range. No manual lane bookkeeping - CSS
      // grid's native sparse auto-placement stacks overlapping items into
      // the next free row on its own (the same technique real calendar
      // libraries use), so two events on the same day stack automatically.
      var segments = [];
      evList.forEach(function (ev) {
        if (ev.end < weekStart || ev.start > weekEnd) return;
        var segStart = ev.start < weekStart ? weekStart : ev.start;
        var segEnd = ev.end > weekEnd ? weekEnd : ev.end;
        var col = Math.round((segStart - weekStart) / 86400000);
        var span = Math.round((segEnd - segStart) / 86400000) + 1;
        var showLabel = !labeled[ev.id];
        labeled[ev.id] = true;
        segments.push({ col: col, span: span, ev: ev, showLabel: showLabel });
      });
      segments.sort(function (a, b) { return a.col - b.col; });
      var barLayer = '<div class="cal-barlayer">' + segments.map(function (seg) {
        var cls = window.DemoStatus.cls[seg.ev.status] || 'st-draft';
        return '<a class="cal-bar ' + cls + '" href="#/event/' + esc(seg.ev.id) + '" ' +
          'style="grid-column:' + (seg.col + 1) + ' / span ' + seg.span + '" title="' + esc(seg.ev.name) + '">' +
          (seg.showLabel ? esc(seg.ev.name) : '&nbsp;') + '</a>';
      }).join('') + '</div>';

      return '<div class="cal-week">' + cellRow + barLayer + '</div>';
    }).join('');

    return '<div class="cal-card">' +
      '<div class="cal-toolbar">' +
      '<button class="cal-nav" data-cal="today">Today</button>' +
      '<button class="cal-nav" data-cal="back">Back</button>' +
      '<button class="cal-nav" data-cal="next">Next</button>' +
      '<span class="cal-title">' + esc(monthLabel(year, month)) + '</span>' +
      '<span class="cal-viewtoggle">' +
      '<button class="cal-vt active">Month</button>' +
      '<button class="cal-vt" disabled title="Demo: Month view only">Week</button>' +
      '<button class="cal-vt" disabled title="Demo: Month view only">Work Week</button>' +
      '<button class="cal-vt" disabled title="Demo: Month view only">Day</button>' +
      '<button class="cal-vt" disabled title="Demo: Month view only">Agenda</button>' +
      '</span></div>' +
      '<div class="cal-weekdays">' + WEEKDAYS.map(function (w) { return '<div>' + w + '</div>'; }).join('') + '</div>' +
      '<div class="cal-weeks">' + weeksHtml + '</div>' +
      '</div>';
  }

  function wireCalendarNav(root, rows) {
    root.querySelectorAll('[data-cal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var action = btn.getAttribute('data-cal');
        if (action === 'today') { calYear = 2026; calMonth = 8; }
        else if (action === 'back') { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } }
        else if (action === 'next') { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } }
        var wrap = root.querySelector('.cal-wrap');
        setHTML(wrap, calendarHtml(rows, calYear, calMonth));
        wireCalendarNav(root, rows);
      });
    });
  }

  function renderEventsGrid(root, viewId) {
    var view = EVENT_VIEWS.find(function (v) { return v.id === viewId; }) || EVENT_VIEWS[0];
    window.Xrm.WebApi.retrieveMultipleRecords('evt_event').then(function (res) {
      var rows = res.entities.filter(view.filter).sort(function (a, b) {
        return String(b.evt_startdate).localeCompare(String(a.evt_startdate));
      });
      var isCalendar = view.id === 'calendar';

      var toprow =
        '<div class="grid-shell">' +
        '<div class="grid-toprow">' +
        '<button class="grid-back" title="Back">&#8592;</button>' +
        '<span class="view-dd" data-el="viewdd">' +
        '<button class="view-title-btn" data-el="viewbtn">' + esc(view.label) + ' <span class="vt-chev">&#9013;</span></button>' +
        '<span class="view-menu">' +
        '<span class="vm-search">' + icon('search') + ' Search views</span>' +
        EVENT_VIEWS.map(function (v) {
          return '<button class="vm-item' + (v.id === view.id ? ' selected' : '') + '" data-view="' + v.id + '">' +
            (v.id === view.id ? '&#10003;&nbsp;&nbsp;' : '<span style="display:inline-block;width:17px"></span>') + esc(v.label) +
            (v.isDefault ? '<span class="vm-default">Default</span>' : '') + '</button>';
        }).join('') +
        '<button class="vm-item vm-footer">' + icon('grid2') + '&nbsp; Manage and share views</button>' +
        '</span></span>' +
        '<span class="grid-cmds">' +
        '<button class="gcmd" disabled title="Demo dataset is read-only"><span class="gc-plus">+</span> New</button>' +
        '<button class="gcmd" disabled title="Demo dataset is read-only">' + icon('trash') + ' Delete <span class="th-caret">&#8964;</span></button>' +
        '<button class="gcmd" data-cmd="refresh">' + icon('refresh') + ' Refresh</button>' +
        '<button class="gcmd" title="Demo: display only">' + icon('dots') + '</button>' +
        '</span>' +
        '</div>' +
        (isCalendar ? '' :
          '<div class="grid-filterrow">' +
          '<span class="ask-box">' + icon('sparkle') + ' Ask about data in this table.</span>' +
          '<span class="filter-pill"><b>Status:</b> Active <span class="fp-x">&#10005;</span></span>' +
          '<span class="filter-pill"><b>Owner:</b> Me <span class="fp-x">&#10005;</span></span>' +
          '<button class="visualize-btn">' + icon('chart') + ' Visualize</button>' +
          '</div>') +
        '</div>';

      var body = isCalendar
        ? '<div class="cal-wrap">' + calendarHtml(rows, calYear, calMonth) + '</div>'
        : '<div class="grid-card"><div class="grid-wrap"><table class="data-grid"><thead><tr>' +
          '<th class="cell-check"><span class="row-check"></span></th>' +
          th('Event Name') + th('Event Status') + th('Event Primary Point Person') + th('Business Contact') +
          th('Start Date', { sorted: true }) + th('End Date') +
          '</tr></thead><tbody>' +
          rows.map(function (ev) {
            return '<tr data-id="' + esc(ev.evt_eventid) + '">' +
              '<td class="cell-check"><span class="row-check"></span></td>' +
              '<td><span class="row-name">' + esc(ev.evt_eventname) + '</span></td>' +
              '<td>' + statusBadge(ev.evt_status) + '</td>' +
              '<td>' + fmtv(ev, '_evt_pointpersonid_value') + '</td>' +
              '<td>' + fmtv(ev, '_evt_demandownerid_value') + '</td>' +
              '<td>' + fmtv(ev, 'evt_startdate') + '</td>' +
              '<td>' + fmtv(ev, 'evt_enddate') + '</td>' +
              '</tr>';
          }).join('') +
          '</tbody></table></div><div class="grid-count">Rows: <b>' + rows.length + '</b></div></div>';

      setHTML(root, toprow + body);

      var dd = root.querySelector('[data-el="viewdd"]');
      root.querySelector('[data-el="viewbtn"]').addEventListener('click', function (e) {
        e.stopPropagation();
        dd.classList.toggle('open');
      });
      document.addEventListener('click', function () { dd.classList.remove('open'); }, { once: true });
      root.querySelectorAll('.vm-item[data-view]').forEach(function (b) {
        b.addEventListener('click', function () { renderEventsGrid(root, b.getAttribute('data-view')); });
      });
      root.querySelector('[data-cmd="refresh"]').addEventListener('click', function () { renderEventsGrid(root, view.id); });

      if (isCalendar) {
        wireCalendarNav(root, rows);
      } else {
        root.querySelectorAll('tbody tr').forEach(function (tr) {
          tr.addEventListener('click', function () { location.hash = '#/event/' + tr.getAttribute('data-id'); });
        });
      }
    });
  }

  function simpleGridShell(title) {
    return '<div class="grid-shell"><div class="grid-toprow">' +
      '<button class="grid-back" title="Back">&#8592;</button>' +
      '<button class="view-title-btn">' + esc(title) + ' <span class="vt-chev">&#9013;</span></button>' +
      '<span class="grid-cmds"><button class="gcmd" title="Demo: display only">' + icon('refresh') + ' Refresh</button></span>' +
      '</div></div>';
  }

  function renderBudgetsGrid(root) {
    window.Xrm.WebApi.retrieveMultipleRecords('evt_budgetline',
      '?$select=evt_totalestimatedamount,evt_totalactualamountpostevent,_evt_eventid_value' +
      '&$expand=evt_budgettypeid($select=evt_name),evt_budgetcategoryid($select=evt_name)'
    ).then(function (res) {
      var html = simpleGridShell('Active Event Budgets') +
        '<div class="grid-card"><div class="grid-wrap"><table class="data-grid"><thead><tr>' +
        '<th class="cell-check"><span class="row-check"></span></th>' +
        th('Event') + th('Budget Item Category') + th('Budget Type') + th('Total Estimated Amount') + th('Total Actual Post Event') +
        '</tr></thead><tbody>' +
        res.entities.map(function (r) {
          return '<tr>' +
            '<td class="cell-check"><span class="row-check"></span></td>' +
            '<td>' + fmtv(r, '_evt_eventid_value') + '</td>' +
            '<td>' + esc(r.evt_budgetcategoryid ? r.evt_budgetcategoryid.evt_name : '') + '</td>' +
            '<td>' + esc(r.evt_budgettypeid ? r.evt_budgettypeid.evt_name : '') + '</td>' +
            '<td>' + fmtv(r, 'evt_totalestimatedamount') + '</td>' +
            '<td>' + fmtv(r, 'evt_totalactualamountpostevent') + '</td>' +
            '</tr>';
        }).join('') +
        '</tbody></table></div><div class="grid-count">Rows: <b>' + res.entities.length + '</b></div></div>';
      setHTML(root, html);
      root.querySelectorAll('tbody tr').forEach(function (tr) { tr.style.cursor = 'default'; });
    });
  }

  function renderDictGrid(root, entity) {
    var dict = DICTIONARIES.find(function (d) { return d.entity === entity; });
    window.Xrm.WebApi.retrieveMultipleRecords(entity).then(function (res) {
      var hasCode = res.entities.some(function (r) { return r.evt_code; });
      var html = simpleGridShell('Active ' + (dict ? dict.label : entity)) +
        '<div class="grid-card"><div class="grid-wrap"><table class="data-grid"><thead><tr>' +
        '<th class="cell-check"><span class="row-check"></span></th>' +
        th('Name') + (hasCode ? th('Code') : '') +
        '</tr></thead><tbody>' +
        res.entities.map(function (r) {
          return '<tr><td class="cell-check"><span class="row-check"></span></td><td>' + esc(r.evt_name || '') + '</td>' + (hasCode ? '<td>' + esc(r.evt_code || '') + '</td>' : '') + '</tr>';
        }).join('') +
        '</tbody></table></div><div class="grid-count">Rows: <b>' + res.entities.length + '</b></div></div>';
      setHTML(root, html);
      root.querySelectorAll('tbody tr').forEach(function (tr) { tr.style.cursor = 'default'; });
    });
  }

  /* ---------- static screens ---------- */

  function renderNotifications(root) {
    setHTML(root, simpleGridShell('My Notifications') +
      '<div class="static-card"><h3>No notifications</h3>' +
      '<p>In production this list carries flow-generated alerts: approval requests, status changes, attendance-request decisions, and deadline reminders, each deep-linking back to its event record.</p></div>');
  }

  function renderFeedback(root) {
    function card(title, prio, prioCls, tag, person) {
      var initials = person.split(' ').map(function (w) { return w[0]; }).join('');
      return '<div class="fb-card"><p class="fb-card-title">' + title + '</p>' +
        '<div class="fb-chips"><span class="fb-chip ' + prioCls + '">' + prio + '</span><span class="fb-chip">' + tag + '</span></div>' +
        '<div class="fb-assignee"><span class="fb-avatar">' + initials + '</span>' + person + '</div></div>';
    }
    function col(name, cards) {
      return '<div class="fb-col"><div class="fb-col-head"><span>' + name + '</span><span class="fb-col-count">' + cards.length + '</span></div>' + cards.join('') + '</div>';
    }
    setHTML(root,
      '<div class="static-screen fb-screen">' +
      '<h1>Feedback Board</h1>' +
      '<p class="lead">In the production app this sitemap entry opens a <b>Power Apps generative page</b> (custom page): a React 17 + Fluent UI v9 feedback board where users post, vote, and track feature requests and issues for the app itself - a modern pro-code page running inside the model-driven app shell.</p>' +
      '<div class="pill-row"><span class="tech-pill">Generative pages (genux)</span><span class="tech-pill">React 17</span><span class="tech-pill">TypeScript</span><span class="tech-pill">Fluent UI v9</span><span class="tech-pill">Dataverse Web API</span></div>' +
      '<div class="fb-board">' +
      col('Backlog', [
        card('CSV export for the Event Investment grid', 'Medium', 'fb-med', 'Budget / Feature', 'Ava Chen'),
        card('Show KPI baseline hints inline on the Measurement tab', 'Low', 'fb-lo', 'KPIs / Idea', 'Priya Sharma')
      ]) +
      col('To Do', [
        card('Bulk-add team members from a saved template', 'High', 'fb-hi', 'Team / Feature', 'Marcus Webb'),
        card('Filter attendees by registration status', 'Medium', 'fb-med', 'Attendees / Feature', 'Elena Petrova')
      ]) +
      col('In Progress', [
        card('Pre-Submit Check: jump straight to the failing field', 'High', 'fb-hi', 'Validation / Enhancement', 'Sofia Rossi'),
        card('Speaker cards: show session count per speaker', 'Medium', 'fb-med', 'Speakers / Feature', 'James Okafor')
      ]) +
      col('QA', [
        card('Budget rollup rounds multi-line sponsorships inconsistently', 'High', 'fb-hi', 'Budget / Bug', 'Ava Chen')
      ]) +
      col('Done', [
        card('Event Summary DOCX: clickable hyperlinks in the export', 'High', 'fb-hi', 'Docgen / Feature', 'Sofia Rossi'),
        card('Leadership strip: Teams chat deep links', 'Medium', 'fb-med', 'Team / Feature', 'Marcus Webb')
      ]) +
      col('Resolved', [
        card('Quick Create keeps the active tab after refresh', 'Medium', 'fb-med', 'Shell / Bug', 'Elena Petrova'),
        card('Calendar: Today / Back / Next month paging', 'Low', 'fb-lo', 'Calendar / Feature', 'Priya Sharma')
      ]) +
      '</div>' +
      '<p class="fb-caption">Static recreation with fictional data. Kanban lanes track feedback from Backlog to Resolved; each card carries priority, assignee, and area / type tags that map back to the app\'s form tabs.</p>' +
      '<div class="static-card"><h3>Why it is not interactive here</h3>' +
      '<p>The real page is a compiled React bundle deployed through the Power Apps CLI. Rebuilding it exceeds the scope of this single-file demo, so this screen is an illustrative mock-up; the validation, budget, leadership, quick-create, and document-generation experiences on the event form are fully interactive instead.</p></div>' +
      '</div>');
  }

  function renderRoles(root) {
    setHTML(root,
      '<div class="roles-note">Fully interactive - a plain-language explainer of the app\x27s 6-role permission topology: a fully genericized snapshot of a production visualization, all names fictional. Pick a role, toggle technical detail, drill into the matrix.</div>' +
      '<iframe class="roles-frame" title="Security roles visualization"></iframe>');
    root.classList.add('screen-roles');
    root.querySelector('iframe').srcdoc = window.RolesVizHtml;
  }

  function renderAbout(root) {
    setHTML(root,
      '<div class="static-screen">' +
      '<h1>About this portfolio</h1>' +
      '<p class="lead">An interactive, single-file simulation of a production Microsoft Power Platform solution I architected and delivered: a model-driven app that manages the full lifecycle of corporate marketing events - intake, budgeting, team assignment, a two-stage approval workflow (Marketing Manager, then Marketing Director), and post-event measurement. Screen layouts, command bar, dialogs, and wording follow the production app\x27s UX.</p>' +

      '<h2>Integrity note</h2>' +
      '<div class="static-card">' +
      '<p>My production work belongs to my employers and their clients and is covered by confidentiality obligations. <b>No production code or data is included.</b> Every feature was rebuilt from scratch against a fictional "Contoso" tenant with invented data (the Roles & Permissions explainer is a fully genericized snapshot of a production visualization, all names fictional); the patterns, UX, and architecture mirror what runs in production. Employer and project context is available in interviews. The demo itself was built with an AI-assisted workflow that I designed, directed, and reviewed. This demo is not affiliated with Microsoft; the styling is Fluent-inspired.</p>' +
      '</div>' +

      '<h2>What to click</h2>' +
      '<div class="static-card"><h3>1. Pre-Submit Check (Events -> open an event -> Approval Process)</h3>' +
      '<p>A cross-entity validation gate: 20+ rules over the form and 7 child tables, tri-state (pass / fail / not-applicable), with a jsPDF gap-analysis export and Fix buttons that navigate to the offending tab and control. Try "Contoso Innovation Summit 2026" (all green - and submit it for approval) vs "FinTech Leaders Roundtable" (gaps).</p></div>' +
      '<div class="static-card"><h3>2. Event Summary (same command bar)</h3>' +
      '<p>Client-side Word document generation: docxtemplater + PizZip fill a real .docx template in the browser - including a hand-rolled docxtemplater module that injects real OOXML hyperlinks (the open-source core cannot do links). You get an actual file download.</p></div>' +
      '<div class="static-card"><h3>3. Event Investment tab</h3>' +
      '<p>The budget rollup panel: one OData query aggregated client-side into three funding buckets with a sponsorship breakout and inverted variance arrows (overspend red, underspend green).</p></div>' +
      '<div class="static-card"><h3>4. Event Team / Attendees tab</h3>' +
      '<p>The leadership strip: one OR-filtered query with a directory-user expand resolves three roles; Teams-chat and email deep links; the "i" icon toggles a sibling web resource on the host form - a cross-web-resource composition trick.</p></div>' +
      '<div class="static-card"><h3>5. Roles & Permissions (bottom of the left navigation)</h3>' +
      '<p>A plain-language explainer over the app\'s 6-role permission topology: two-dimension badges (reach vs actions), generated sentences, and a full role-comparison matrix with drill-down.</p></div>' +

      '<h2>Under the hood</h2>' +
      '<div class="static-card">' +
      '<p>The panels run the <b>same code shapes they run in production</b>: <code>Xrm.WebApi</code> OData queries ($select / $filter / $expand and aggregate FetchXML counts), <code>Xrm.Navigation.navigateTo</code> web-resource dialogs with payload-over-URL, formatted-value annotations, and <code>window.returnValue</code> dialog round trips. Here they execute against a small mock Xrm layer over an in-browser dataset - swap the mock for the real platform and the panels are back home.</p>' +
      '<div class="pill-row"><span class="tech-pill">Power Apps (Model-Driven)</span><span class="tech-pill">Dataverse</span><span class="tech-pill">Xrm client API</span><span class="tech-pill">OData / FetchXML</span><span class="tech-pill">jsPDF</span><span class="tech-pill">docxtemplater + PizZip</span><span class="tech-pill">Vanilla JS, zero frameworks</span><span class="tech-pill">Single self-contained HTML file</span></div>' +
      '</div>' +

      '<h2>What the demo cannot show</h2>' +
      '<div class="static-card">' +
      '<p>The production solution also includes a C# Dataverse plugin suite with dozens of registered steps - including pre-validation enforcement of per-relationship append security the platform privilege model cannot express - a multi-role security model managed through Dataverse Teams with automated provisioning, multi-environment ALM with pipelines, and an AI-augmented delivery workflow. Code samples: <a href="https://github.com/mikhail-traitel" target="_blank" rel="noopener">github.com/mikhail-traitel</a>.</p>' +
      '</div>' +

      '<h2>Author</h2>' +
      '<div class="static-card">' +
      '<p><b>Mikhail Traitel</b> - Power Platform Developer / Solution Architect, 15 years in business process automation. Remote (UTC+4).</p>' +
      '<p><a href="https://www.linkedin.com/in/mikhail-traitel" target="_blank" rel="noopener">linkedin.com/in/mikhail-traitel</a> - <a href="https://github.com/mikhail-traitel" target="_blank" rel="noopener">github.com/mikhail-traitel</a> - traytel.mike@gmail.com</p>' +
      '</div>' +
      '<p style="font-size:12px;color:var(--fluent-neutral-tertiary)">All names, people, companies, and numbers in this demo are fictional. Built as a portfolio work sample.</p>' +
      '</div>');
  }

  /* ---------- sitemap + area switcher ---------- */

  function areaById(id) { return AREAS.find(function (a) { return a.id === id; }) || AREAS[0]; }

  function renderSitemap() {
    var area = areaById(currentAreaId);
    var nav = document.querySelector('.sitemap');
    setHTML(nav,
      '<div class="nav-scroll">' +
      '<button class="nav-burger" aria-label="Navigation"><i></i><i></i><i></i></button>' +
      area.items.map(function (it) {
        return '<button class="nav-item' + (it.divider ? ' nav-divider' : '') + '" data-nav="' + it.id + '" data-route="' + it.route + '">' + icon(it.icon) + '<span>' + esc(it.label) + '</span></button>';
      }).join('') +
      '</div>' +
      '<div class="area-switcher" data-el="areasw">' +
      '<button class="as-btn"><span class="as-icon">' + esc(area.letter) + '</span><span>' + esc(area.label) + '</span>' +
      '<span class="as-chevrons">&#9650;<br>&#9660;</span></button>' +
      '<div class="area-menu"><div class="am-title">Change area</div>' +
      AREAS.map(function (a) {
        return '<button class="am-item" data-area="' + a.id + '"><span class="am-check">' + (a.id === area.id ? '&#10003;' : '') + '</span>' + esc(a.label) + '</button>';
      }).join('') +
      '</div></div>');

    nav.querySelectorAll('.nav-item').forEach(function (b) {
      b.addEventListener('click', function () { location.hash = b.getAttribute('data-route'); });
    });
    var sw = nav.querySelector('[data-el="areasw"]');
    sw.querySelector('.as-btn').addEventListener('click', function (e) {
      e.stopPropagation();
      sw.classList.toggle('open');
    });
    document.addEventListener('click', function () { sw.classList.remove('open'); });
    nav.querySelectorAll('.am-item').forEach(function (b) {
      b.addEventListener('click', function () {
        var a = areaById(b.getAttribute('data-area'));
        currentAreaId = a.id;
        location.hash = a.items[0].route;
        renderSitemap();
      });
    });
  }

  /* ---------- router ---------- */

  var screenEl;

  function areaForNav(navId) {
    for (var i = 0; i < AREAS.length; i++) {
      if (AREAS[i].items.some(function (it) { return it.id === navId; })) return AREAS[i].id;
    }
    return currentAreaId;
  }

  function route() {
    var hash = location.hash || '#/events';
    var parts = hash.replace(/^#\//, '').split('/');
    window.DemoShell.unregisterFormContext();
    screenEl.className = 'screen';
    var navId;

    if (parts[0] === 'event' && parts[1]) {
      navId = 'events';
      window.FormScreen.render(screenEl, parts[1]);
    } else if (parts[0] === 'budgets') {
      navId = 'budgets';
      renderBudgetsGrid(screenEl);
    } else if (parts[0] === 'notifications') {
      navId = 'notifications';
      renderNotifications(screenEl);
    } else if (parts[0] === 'feedback') {
      navId = 'feedback';
      renderFeedback(screenEl);
    } else if (parts[0] === 'dict' && parts[1]) {
      navId = 'dict-' + parts[1];
      renderDictGrid(screenEl, parts[1]);
    } else if (parts[0] === 'roles') {
      navId = 'roles';
      renderRoles(screenEl);
    } else if (parts[0] === 'about') {
      navId = 'about';
      renderAbout(screenEl);
    } else {
      navId = 'events';
      renderEventsGrid(screenEl, 'my');
    }

    var areaId = areaForNav(navId);
    if (areaId !== currentAreaId) { currentAreaId = areaId; renderSitemap(); }
    document.querySelectorAll('.sitemap .nav-item').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-nav') === navId);
    });
  }

  /* ---------- boot ---------- */

  function boot() {
    setHTML(document.body,
      '<div class="app-root">' +
      '<div class="topbar">' +
      '<span class="waffle" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<span class="product-name">Contoso Apps</span>' +
      '<span class="app-divider"></span>' +
      '<span class="app-name">Events Management App</span>' +
      '<span class="top-search">' + icon('search') + ' Search</span>' +
      '<span class="env-watermark">DEMO</span>' +
      '<span class="avatar" title="Demo User">DU</span>' +
      '</div>' +
      '<div class="app-body">' +
      '<nav class="sitemap"></nav>' +
      '<div class="content"><div class="screen" data-screen="main"></div></div>' +
      '</div></div>');
    screenEl = document.querySelector('[data-screen="main"]');
    renderSitemap();
    window.addEventListener('hashchange', route);
    route();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
