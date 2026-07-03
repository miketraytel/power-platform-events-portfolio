/* ============================================================
   Resource Level help note (rebuilt work sample).
   ------------------------------------------------------------
   Pattern: a completely static, zero-dependency help web resource.
   No script runs inside it in production (this module only injects
   the markup); no Xrm, no record context - it can never break the
   form that hosts it. The host form shows/hides it via an info-icon
   toggle on a sibling panel (see leadership.js).
   Graphics are hand-rolled inline SVGs: pie fractions for resource
   demand, person silhouettes for staffing - no image web resources
   to deploy.
   ============================================================ */
(function () {
  'use strict';

  function pie(fraction) {
    if (fraction === 0) {
      return '<svg class="rl-pie" viewBox="0 0 32 32" width="24" height="24" aria-label="0 percent">' +
        '<circle cx="16" cy="16" r="14" fill="none" stroke="#323130" stroke-width="2"/></svg>';
    }
    if (fraction === 25) {
      return '<svg class="rl-pie" viewBox="0 0 32 32" width="24" height="24" aria-label="25 percent">' +
        '<circle cx="16" cy="16" r="16" fill="#eeeeee"/><path d="M16 16 L16 0 A16 16 0 0 1 32 16 Z" fill="#323130"/></svg>';
    }
    if (fraction === 50) {
      return '<svg class="rl-pie" viewBox="0 0 32 32" width="24" height="24" aria-label="50 percent">' +
        '<circle cx="16" cy="16" r="16" fill="#eeeeee"/><path d="M16 16 L16 0 A16 16 0 0 1 16 32 Z" fill="#323130"/></svg>';
    }
    return '<svg class="rl-pie" viewBox="0 0 32 32" width="24" height="24" aria-label="100 percent">' +
      '<circle cx="16" cy="16" r="16" fill="#323130"/></svg>';
  }

  function person(x) {
    return '<circle cx="' + x + '" cy="8" r="5" fill="#605e5c"/>' +
      '<path d="M' + (x - 8) + ' 30 Q' + x + ' 16 ' + (x + 8) + ' 30 Z" fill="#605e5c"/>';
  }
  function staff(count, caption) {
    if (count === 0) return '<div class="rl-staff-na">N/A</div>';
    var w = 12 + count * 16;
    var svg = '<svg viewBox="0 0 ' + w + ' 32" width="' + (count * 20) + '" height="32">';
    for (var i = 0; i < count; i++) svg += person(12 + i * 16);
    svg += '</svg>';
    return '<div class="rl-staff">' + svg + (caption ? '<div class="rl-staff-caption">' + caption + '</div>' : '') + '</div>';
  }

  function ul(items) {
    return '<ul class="rl-ul">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>';
  }

  var ROWS = [
    {
      level: 'Level 0 - Little to no resource needs',
      pie: pie(0), cost: '$, Zero funds from Marketing', size: '~10-20 people', lead: "6 weeks' notice",
      staff: staff(0),
      chars: ul([
        'Hyper-local activity',
        'Business Contact led, planned, and managed outside Marketing',
        'Zero funds from the Marketing budget',
        'On-brand templates and do-it-yourself assets only',
        'No corporate social promotion',
        'No registration assistance',
        'Lead management and ROI tracked by the Business Contact'
      ]),
      examples: ul([
        'Local meetup or user group talk',
        'Client-hosted event',
        'Contoso attends tradeshow (attending, not sponsoring - e.g. a major industry expo)'
      ])
    },
    {
      level: 'Level I - Small resource needs',
      pie: pie(25), cost: '$', size: '~10-50 people', lead: "6 weeks' notice",
      staff: staff(1, 'Marketing consult'),
      chars: ul([
        'Everything in Level 0, plus:',
        'Some Marketing consulting (no dedicated marketer assigned)',
        'Possible registration-app assistance'
      ]),
      examples: ul([
        'Executive roundtable dinner',
        'Small partner workshop'
      ])
    },
    {
      level: 'Level II - Medium resource needs',
      pie: pie(50), cost: '$$', size: '~50-300 people', lead: "10 weeks' notice",
      staff: staff(2),
      chars: ul([
        'Customize or create branded templates and assets',
        'Post event on contoso.com',
        'Organic social promotion',
        'Marketing approval and registration support',
        'Booth, web page, and swag support',
        'ROI assessment'
      ]),
      examples: ul([
        'Regional conference sponsorship',
        'Contoso-hosted community day'
      ])
    },
    {
      level: 'Level III - Large resource needs',
      pie: pie(100), cost: '$$$', size: '~100-3,000+ people', lead: "4 months (16 weeks' notice)",
      staff: staff(3),
      chars: ul([
        'All of the above in Level II, plus:',
        'Ancillary and breakout event support',
        'Technical support for registration, live webinars, and internal employee events',
        'Virtual-assistant setup and shipment',
        'Paid social advertising',
        'Sponsorship-specific support'
      ]),
      examples: ul([
        'Contoso sponsors tradeshow',
        'Contoso-hosted flagship events, including live webinars or alliance events',
        'Executive client activities, flagship partner conference'
      ])
    }
  ];

  var HEADERS = ['Marketing Resource Level', 'Resource Demand*', 'Cost to Run Event', 'General Attendee Size**', 'Lead Times***', 'Marketing Staff', 'Characteristics/Types of Assets', 'Event Examples'];

  function render() {
    var html = '<div class="rl-scroll"><table class="rl-table"><thead><tr>';
    HEADERS.forEach(function (h) { html += '<th>' + h + '</th>'; });
    html += '</tr></thead><tbody>';
    ROWS.forEach(function (r) {
      html += '<tr>' +
        '<td class="rl-level">' + r.level + '</td>' +
        '<td class="rl-icon">' + r.pie + '</td>' +
        '<td>' + r.cost + '</td>' +
        '<td>' + r.size + '</td>' +
        '<td>' + r.lead + '</td>' +
        '<td class="rl-icon">' + r.staff + '</td>' +
        '<td>' + r.chars + '</td>' +
        '<td>' + r.examples + '</td>' +
        '</tr>';
    });
    html += '</tbody></table></div>' +
      '<div class="rl-footnote">' +
      '<p>* Resource demand includes funding plus Marketing staff involvement across the full pre-event, during-event, and post-event lifecycle.</p>' +
      '<p>** Attendee size is a guide, not a rule - a small C-level audience weighs heavier than headcount suggests.</p>' +
      '<p>*** Lead times include planning, theme, design, speakers, approvals, vendor production, shipping, and the promotion/RSVP window.</p>' +
      '</div>';
    return html;
  }

  window.DemoPanels.helpNote = {
    mount: function (container) {
      container.classList.add('panel-helpnote');
      PanelUtils.setHTML(container, render());
    }
  };
})();
