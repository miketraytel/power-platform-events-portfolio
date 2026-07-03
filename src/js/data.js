/* ============================================================
   Demo dataset - fictional Contoso Events tenant.
   ------------------------------------------------------------
   All names, people, clients, and numbers are fictional. GUIDs
   are deterministic fakes. Records are stored in OData wire
   shape (lookups as _field_value) so the mock WebApi can serve
   production-shaped queries against them.
   Dataset design goals: each event exercises different states -
   E1 passes every validation check, E2 fails several, E4 is
   post-event (docgen placeholder paths), E5 is pending approval
   (submit button hidden).
   ============================================================ */
(function () {
  'use strict';

  /* ---------- ids ---------- */
  var U = {
    // users (directoryuser)
    ava: 'd0000000-0000-4000-8000-000000000001',
    marcus: 'd0000000-0000-4000-8000-000000000002',
    priya: 'd0000000-0000-4000-8000-000000000003',
    daniel: 'd0000000-0000-4000-8000-000000000004',
    sofia: 'd0000000-0000-4000-8000-000000000005',
    james: 'd0000000-0000-4000-8000-000000000006',
    elena: 'd0000000-0000-4000-8000-000000000007',
    tom: 'd0000000-0000-4000-8000-000000000008'
  };
  var REF = {
    hostInternal: 'a0000000-0000-4000-8000-000000000001',
    hostExternal: 'a0000000-0000-4000-8000-000000000002',
    regionNA: 'a0000000-0000-4000-8000-000000000010',
    regionEMEA: 'a0000000-0000-4000-8000-000000000011',
    regionAPAC: 'a0000000-0000-4000-8000-000000000012',
    countryUS: 'a0000000-0000-4000-8000-000000000020',
    countryDE: 'a0000000-0000-4000-8000-000000000021',
    countryPL: 'a0000000-0000-4000-8000-000000000022',
    cityNYC: 'a0000000-0000-4000-8000-000000000030',
    cityBerlin: 'a0000000-0000-4000-8000-000000000031',
    cityWarsaw: 'a0000000-0000-4000-8000-000000000032',
    fmtInPerson: 'a0000000-0000-4000-8000-000000000040',
    fmtVirtual: 'a0000000-0000-4000-8000-000000000041',
    fmtHybrid: 'a0000000-0000-4000-8000-000000000042',
    size50: 'a0000000-0000-4000-8000-000000000050',
    size300: 'a0000000-0000-4000-8000-000000000051',
    size1000: 'a0000000-0000-4000-8000-000000000052',
    brandContoso: 'a0000000-0000-4000-8000-000000000060',
    brandCloud: 'a0000000-0000-4000-8000-000000000061',
    servesFin: 'a0000000-0000-4000-8000-000000000070',
    servesHealth: 'a0000000-0000-4000-8000-000000000071',
    servesTech: 'a0000000-0000-4000-8000-000000000072',
    anniv2026: 'a0000000-0000-4000-8000-000000000080',
    btInternal: 'b0000000-0000-4000-8000-000000000001',
    btOtherBU: 'b0000000-0000-4000-8000-000000000002',
    btExternal: 'b0000000-0000-4000-8000-000000000003',
    catSponsorFee: 'b0000000-0000-4000-8000-000000000010',
    catSponsorAddon: 'b0000000-0000-4000-8000-000000000011',
    catVenue: 'b0000000-0000-4000-8000-000000000012',
    catTravel: 'b0000000-0000-4000-8000-000000000013',
    catSwag: 'b0000000-0000-4000-8000-000000000014',
    catAds: 'b0000000-0000-4000-8000-000000000015',
    kpiMkt: 'b0000000-0000-4000-8000-000000000020',
    kpiBiz: 'b0000000-0000-4000-8000-000000000021',
    setTemplate: 'b0000000-0000-4000-8000-000000000030',
    setUrlBase: 'b0000000-0000-4000-8000-000000000031',
    clientNorthwind: 'c0000000-0000-4000-8000-000000000001',
    clientFabrikam: 'c0000000-0000-4000-8000-000000000002',
    clientAdventure: 'c0000000-0000-4000-8000-000000000003',
    partnerFourthCoffee: 'c0000000-0000-4000-8000-000000000010',
    partnerLitware: 'c0000000-0000-4000-8000-000000000011',
    productInsight: 'c0000000-0000-4000-8000-000000000020',
    productCloudSuite: 'c0000000-0000-4000-8000-000000000021'
  };
  var E = {
    summit: 'e0000000-0000-4000-8000-000000000001',
    roundtable: 'e0000000-0000-4000-8000-000000000002',
    devdays: 'e0000000-0000-4000-8000-000000000003',
    webinar: 'e0000000-0000-4000-8000-000000000004',
    forum: 'e0000000-0000-4000-8000-000000000005'
  };

  /* ---------- optionset labels ---------- */
  // Production-shaped lifecycle: two-stage approval (Manager -> Director).
  var STATUS = {
    100000000: 'Draft',
    100000001: 'Pending Marketing Manager Approval',
    100000002: 'Pending Marketing Director Approval',
    100000003: 'Approved',
    100000004: 'Disapproved',
    100000005: 'Cancelled',
    100000006: 'Past Event',
    100000007: 'Completed'
  };
  var LEADPLAN = {
    100000000: 'Yes - plan in place',
    100000001: 'No - not required',
    100000002: 'Needs marketing support'
  };
  var RESLEVEL = {
    100000000: 'Level 0 - Little to no resource needs',
    100000001: 'Level I - Small resource needs',
    100000002: 'Level II - Medium resource needs',
    100000003: 'Level III - Large resource needs'
  };
  var YESNO = { 0: 'No', 1: 'Yes' };

  /* ---------- helper to build event records ---------- */
  function lk(field, id) { var o = {}; o['_' + field + '_value'] = id; return o; }
  function merge() {
    var out = {};
    for (var i = 0; i < arguments.length; i++) {
      var src = arguments[i];
      for (var k in src) out[k] = src[k];
    }
    return out;
  }

  /* ---------- reference records ---------- */
  var records = {};

  records.evt_hosttype = [
    { evt_hosttypeid: REF.hostInternal, evt_name: 'Contoso-Hosted Event', evt_code: 'HOST-INTERNAL' },
    { evt_hosttypeid: REF.hostExternal, evt_name: 'Third-Party / Industry Event', evt_code: 'HOST-EXTERNAL' }
  ];
  records.evt_region = [
    { evt_regionid: REF.regionNA, evt_name: 'North America' },
    { evt_regionid: REF.regionEMEA, evt_name: 'EMEA' },
    { evt_regionid: REF.regionAPAC, evt_name: 'APAC' }
  ];
  records.evt_country = [
    { evt_countryid: REF.countryUS, evt_name: 'United States' },
    { evt_countryid: REF.countryDE, evt_name: 'Germany' },
    { evt_countryid: REF.countryPL, evt_name: 'Poland' }
  ];
  records.evt_city = [
    { evt_cityid: REF.cityNYC, evt_name: 'New York' },
    { evt_cityid: REF.cityBerlin, evt_name: 'Berlin' },
    { evt_cityid: REF.cityWarsaw, evt_name: 'Warsaw' }
  ];
  records.evt_eventformat = [
    { evt_eventformatid: REF.fmtInPerson, evt_name: 'In-Person' },
    { evt_eventformatid: REF.fmtVirtual, evt_name: 'Virtual' },
    { evt_eventformatid: REF.fmtHybrid, evt_name: 'Hybrid' }
  ];
  records.evt_attendeesize = [
    { evt_attendeesizeid: REF.size50, evt_name: '10 - 50' },
    { evt_attendeesizeid: REF.size300, evt_name: '50 - 300' },
    { evt_attendeesizeid: REF.size1000, evt_name: '300 - 1,000+' }
  ];
  records.evt_brand = [
    { evt_brandid: REF.brandContoso, evt_name: 'Contoso' },
    { evt_brandid: REF.brandCloud, evt_name: 'Contoso Cloud' }
  ];
  records.evt_eventserves = [
    { evt_eventservesid: REF.servesFin, evt_name: 'Financial Services' },
    { evt_eventservesid: REF.servesHealth, evt_name: 'Healthcare & Life Sciences' },
    { evt_eventservesid: REF.servesTech, evt_name: 'Technology' }
  ];
  records.evt_anniversaryyear = [
    { evt_anniversaryyearid: REF.anniv2026, evt_name: 'Contoso 25th Anniversary (2026)' }
  ];
  records.evt_budgettype = [
    { evt_budgettypeid: REF.btInternal, evt_name: 'Contoso Marketing', evt_code: 'BT-INTERNAL' },
    { evt_budgettypeid: REF.btOtherBU, evt_name: 'Other Business Units (Outside Marketing)', evt_code: 'BT-OTHERBU' },
    { evt_budgettypeid: REF.btExternal, evt_name: 'External / Partner Budget', evt_code: 'BT-EXTERNAL' }
  ];
  records.evt_budgetcategory = [
    { evt_budgetcategoryid: REF.catSponsorFee, evt_name: 'Sponsorship Fee', evt_code: 'CAT-SPONSOR-1' },
    { evt_budgetcategoryid: REF.catSponsorAddon, evt_name: 'Sponsorship Package Add-ons', evt_code: 'CAT-SPONSOR-2' },
    { evt_budgetcategoryid: REF.catVenue, evt_name: 'Venue & Catering', evt_code: 'CAT-VENUE' },
    { evt_budgetcategoryid: REF.catTravel, evt_name: 'Travel & Lodging', evt_code: 'CAT-TRAVEL' },
    { evt_budgetcategoryid: REF.catSwag, evt_name: 'Swag & Production', evt_code: 'CAT-SWAG' },
    { evt_budgetcategoryid: REF.catAds, evt_name: 'Digital Advertising', evt_code: 'CAT-ADS' }
  ];
  records.evt_kpitype = [
    { evt_kpitypeid: REF.kpiMkt, evt_name: 'Marketing KPI', evt_code: 'KPI-MKT' },
    { evt_kpitypeid: REF.kpiBiz, evt_name: 'Business KPI', evt_code: 'KPI-BIZ' }
  ];
  records.evt_appsetting = [
    { evt_appsettingid: REF.setTemplate, evt_name: 'Event summary template', evt_code: 'TPL-DOCX-001', evt_value: 'embedded' },
    { evt_appsettingid: REF.setUrlBase, evt_name: 'Deep link base URL', evt_code: 'URL-BASE-001', evt_value: 'https://demo.contoso-events.example/main.aspx?' }
  ];
  records.directoryuser = [
    { directoryuserid: U.ava, displayname: 'Ava Chen', mail: 'ava.chen@contoso.com' },
    { directoryuserid: U.marcus, displayname: 'Marcus Webb', mail: 'marcus.webb@contoso.com' },
    { directoryuserid: U.priya, displayname: 'Priya Sharma', mail: 'priya.sharma@contoso.com' },
    { directoryuserid: U.daniel, displayname: 'Daniel Kovacs', mail: 'daniel.kovacs@contoso.com' },
    { directoryuserid: U.sofia, displayname: 'Sofia Rossi', mail: 'sofia.rossi@contoso.com' },
    { directoryuserid: U.james, displayname: 'James Okafor', mail: 'james.okafor@contoso.com' },
    { directoryuserid: U.elena, displayname: 'Elena Petrova', mail: 'elena.petrova@contoso.com' },
    { directoryuserid: U.tom, displayname: 'Tom Becker', mail: 'tom.becker@contoso.com' }
  ];
  records.evt_clientcatalog = [
    { evt_clientcatalogid: REF.clientNorthwind, evt_name: 'Northwind Traders' },
    { evt_clientcatalogid: REF.clientFabrikam, evt_name: 'Fabrikam Industries' },
    { evt_clientcatalogid: REF.clientAdventure, evt_name: 'Adventure Works' }
  ];
  records.evt_partnercatalog = [
    { evt_partnercatalogid: REF.partnerFourthCoffee, evt_name: 'Fourth Coffee' },
    { evt_partnercatalogid: REF.partnerLitware, evt_name: 'Litware Solutions' }
  ];
  records.evt_productcatalog = [
    { evt_productcatalogid: REF.productInsight, evt_name: 'Contoso Insight Platform' },
    { evt_productcatalogid: REF.productCloudSuite, evt_name: 'Contoso Cloud Suite' }
  ];

  /* ---------- events ---------- */
  records.evt_event = [
    // E1 - flagship parent event: passes EVERY validation check.
    merge({
      evt_eventid: E.summit,
      evt_eventname: 'Contoso Innovation Summit 2026',
      evt_autonumber: 'ME-001101',
      evt_status: 100000000,
      evt_statuslastupdateddate: '2026-06-20T10:00:00Z',
      evt_startdate: '2026-09-15',
      evt_enddate: '2026-09-17',
      evt_targetaudiencedescription: 'CTOs, VPs of Engineering, and platform leads from enterprise accounts across North America. Focus on applied AI and low-code platform modernization.',
      evt_businessjustification: 'Flagship demand-generation event. Target: 250 qualified leads, $1.2M influenced pipeline, strengthen 3 strategic partner relationships.',
      evt_partnerinvolved: 1,
      evt_productpromotioninvolved: 1,
      evt_contractrequired: 1,
      evt_isparentevent: true,
      evt_leadcaptureplan: 100000000,
      evt_resourcelevel: 100000003,
      evt_scope_speaker: true,
      evt_scope_sponsor: true,
      evt_scope_attendee: false,
      evt_scope_exhibitor: true,
      evt_scope_cosponsor: false,
      evt_scope_ancillary: true,
      evt_isinternalevent: false,
      evt_websiteurl: 'https://events.contoso.com/innovation-summit-2026',
      evt_campaignlink: 'https://crm.contoso.com/campaigns/summit-2026',
      evt_sponsorshippackage: '<p>Platinum package: keynote slot, 6x6 booth, logo on all materials, 20 passes.</p>'
    },
    lk('evt_hosttypeid', REF.hostInternal),
    lk('evt_brandid', REF.brandContoso),
    lk('evt_eventformatid', REF.fmtHybrid),
    lk('evt_regionid', REF.regionNA),
    lk('evt_countryid', REF.countryUS),
    lk('evt_cityid', REF.cityNYC),
    lk('evt_attendeesizeid', REF.size1000),
    lk('evt_eventservesid', REF.servesTech),
    lk('evt_anniversaryyearid', REF.anniv2026),
    lk('evt_pointpersonid', U.ava),
    lk('evt_demandownerid', U.marcus),
    lk('evt_datacoordinatorid', U.elena),
    lk('evt_marketingownerid', U.priya)),

    // E2 - external-host event with deliberate gaps: fails several checks.
    merge({
      evt_eventid: E.roundtable,
      evt_eventname: 'FinTech Leaders Roundtable',
      evt_autonumber: 'ME-001102',
      evt_status: 100000000,
      evt_statuslastupdateddate: '2026-06-28T09:00:00Z',
      evt_startdate: '2026-10-08',
      evt_enddate: '2026-10-08',
      evt_targetaudiencedescription: '',
      evt_businessjustification: 'Executive relationship-building with 12 target financial services accounts.',
      evt_partnerinvolved: 0,
      evt_productpromotioninvolved: null,
      evt_contractrequired: 1,
      evt_isparentevent: false,
      evt_leadcaptureplan: null,
      evt_resourcelevel: null,
      evt_scope_speaker: true,
      evt_scope_sponsor: true,
      evt_scope_attendee: true,
      evt_scope_exhibitor: false,
      evt_scope_cosponsor: false,
      evt_scope_ancillary: false,
      evt_isinternalevent: false,
      evt_websiteurl: '',
      evt_campaignlink: '',
      evt_sponsorshippackage: ''
    },
    lk('evt_hosttypeid', REF.hostExternal),
    lk('evt_brandid', REF.brandContoso),
    lk('evt_eventformatid', REF.fmtInPerson),
    lk('evt_regionid', REF.regionNA),
    lk('evt_countryid', REF.countryUS),
    lk('evt_cityid', REF.cityNYC),
    lk('evt_attendeesizeid', REF.size50),
    lk('evt_eventservesid', REF.servesFin),
    lk('evt_pointpersonid', U.daniel),
    lk('evt_demandownerid', null),
    lk('evt_datacoordinatorid', null),
    lk('evt_marketingownerid', null)),

    // E3 - child of E1, approved, complete.
    merge({
      evt_eventid: E.devdays,
      evt_eventname: 'Contoso DevDays Berlin',
      evt_autonumber: 'ME-001103',
      evt_status: 100000003,
      evt_statuslastupdateddate: '2026-06-10T14:00:00Z',
      evt_startdate: '2026-09-16',
      evt_enddate: '2026-09-16',
      evt_targetaudiencedescription: 'Hands-on developer community day for EMEA partners and customers.',
      evt_businessjustification: 'Ancillary community event feeding the Innovation Summit funnel in EMEA.',
      evt_partnerinvolved: 1,
      evt_productpromotioninvolved: 1,
      evt_contractrequired: 0,
      evt_isparentevent: false,
      evt_leadcaptureplan: 100000000,
      evt_resourcelevel: 100000001,
      evt_scope_speaker: false,
      evt_scope_sponsor: false,
      evt_scope_attendee: true,
      evt_scope_exhibitor: false,
      evt_scope_cosponsor: false,
      evt_scope_ancillary: true,
      evt_isinternalevent: false,
      evt_websiteurl: 'https://events.contoso.com/devdays-berlin',
      evt_campaignlink: '',
      evt_sponsorshippackage: ''
    },
    lk('evt_hosttypeid', REF.hostInternal),
    lk('evt_brandid', REF.brandCloud),
    lk('evt_eventformatid', REF.fmtInPerson),
    lk('evt_regionid', REF.regionEMEA),
    lk('evt_countryid', REF.countryDE),
    lk('evt_cityid', REF.cityBerlin),
    lk('evt_attendeesizeid', REF.size300),
    lk('evt_eventservesid', REF.servesTech),
    lk('evt_parenteventid', E.summit),
    lk('evt_pointpersonid', U.sofia),
    lk('evt_demandownerid', U.tom),
    lk('evt_datacoordinatorid', U.elena),
    lk('evt_marketingownerid', U.priya)),

    // E4 - post-event virtual webinar (docgen placeholder paths).
    merge({
      evt_eventid: E.webinar,
      evt_eventname: 'Healthcare AI Webinar Series',
      evt_autonumber: 'ME-001104',
      evt_status: 100000006,
      evt_statuslastupdateddate: '2026-05-30T16:00:00Z',
      evt_startdate: '2026-05-22',
      evt_enddate: '2026-05-22',
      evt_targetaudiencedescription: 'Clinical informatics and digital health leaders; regulatory-safe AI adoption.',
      evt_businessjustification: 'Thought-leadership webinar to warm the healthcare vertical pipeline.',
      evt_partnerinvolved: null,
      evt_productpromotioninvolved: 0,
      evt_contractrequired: 0,
      evt_isparentevent: null,
      evt_leadcaptureplan: 100000002,
      evt_resourcelevel: 100000000,
      evt_scope_speaker: true,
      evt_scope_sponsor: false,
      evt_scope_attendee: false,
      evt_scope_exhibitor: false,
      evt_scope_cosponsor: false,
      evt_scope_ancillary: false,
      evt_isinternalevent: true,
      evt_websiteurl: 'https://events.contoso.com/healthcare-ai',
      evt_campaignlink: 'https://crm.contoso.com/campaigns/health-ai',
      evt_sponsorshippackage: ''
    },
    lk('evt_hosttypeid', REF.hostInternal),
    lk('evt_brandid', REF.brandContoso),
    lk('evt_eventformatid', REF.fmtVirtual),
    lk('evt_regionid', REF.regionNA),
    lk('evt_attendeesizeid', REF.size300),
    lk('evt_eventservesid', REF.servesHealth),
    lk('evt_pointpersonid', U.james),
    lk('evt_demandownerid', U.marcus),
    lk('evt_datacoordinatorid', U.sofia),
    lk('evt_marketingownerid', null)),

    // E5 - child of E1, pending approval (submit button hidden).
    merge({
      evt_eventid: E.forum,
      evt_eventname: 'Regional Partner Forum Warsaw',
      evt_autonumber: 'ME-001105',
      evt_status: 100000001,
      evt_statuslastupdateddate: '2026-07-01T08:00:00Z',
      evt_startdate: '2026-09-18',
      evt_enddate: '2026-09-18',
      evt_targetaudiencedescription: 'Regional delivery partners and resellers, CEE market.',
      evt_businessjustification: 'Partner enablement and co-sell alignment for CEE.',
      evt_partnerinvolved: 1,
      evt_productpromotioninvolved: 0,
      evt_contractrequired: 0,
      evt_isparentevent: false,
      evt_leadcaptureplan: 100000001,
      evt_resourcelevel: 100000001,
      evt_scope_speaker: false,
      evt_scope_sponsor: false,
      evt_scope_attendee: true,
      evt_scope_exhibitor: false,
      evt_scope_cosponsor: true,
      evt_scope_ancillary: true,
      evt_isinternalevent: false,
      evt_websiteurl: '',
      evt_campaignlink: '',
      evt_sponsorshippackage: ''
    },
    lk('evt_hosttypeid', REF.hostInternal),
    lk('evt_brandid', REF.brandContoso),
    lk('evt_eventformatid', REF.fmtInPerson),
    lk('evt_regionid', REF.regionEMEA),
    lk('evt_countryid', REF.countryPL),
    lk('evt_cityid', REF.cityWarsaw),
    lk('evt_attendeesizeid', REF.size50),
    lk('evt_eventservesid', REF.servesTech),
    lk('evt_parenteventid', E.summit),
    lk('evt_pointpersonid', U.tom),
    lk('evt_demandownerid', U.daniel),
    lk('evt_datacoordinatorid', U.elena),
    lk('evt_marketingownerid', U.priya))
  ];

  /* ---------- child records ---------- */

  var bl = 0;
  function budgetLine(eventId, typeId, catId, est, actual) {
    bl++;
    return merge({
      evt_budgetlineid: 'f1000000-0000-4000-8000-' + String(bl).padStart(12, '0'),
      evt_totalestimatedamount: est,
      evt_totalactualamountpostevent: actual
    }, lk('evt_eventid', eventId), lk('evt_budgettypeid', typeId), lk('evt_budgetcategoryid', catId));
  }
  records.evt_budgetline = [
    budgetLine(E.summit, REF.btInternal, REF.catSponsorFee, 25000, 27500),   // overspend -> red up
    budgetLine(E.summit, REF.btInternal, REF.catVenue, 40000, 38200),        // underspend -> green down
    budgetLine(E.summit, REF.btOtherBU, REF.catTravel, 12000, 0),
    budgetLine(E.summit, REF.btExternal, REF.catSponsorAddon, 15000, 15000), // equal -> no arrow
    budgetLine(E.devdays, REF.btInternal, REF.catSwag, 6000, 5400),
    budgetLine(E.devdays, REF.btInternal, REF.catAds, 3500, 4100),
    budgetLine(E.webinar, REF.btInternal, REF.catAds, 2000, 1850),
    budgetLine(E.forum, REF.btOtherBU, REF.catVenue, 8000, 0),
    budgetLine(E.devdays, REF.btOtherBU, REF.catTravel, 4500, 3900),
    budgetLine(E.webinar, REF.btInternal, REF.catSwag, 800, 640),
    budgetLine(E.forum, REF.btInternal, REF.catSwag, 1500, 0),
    budgetLine(E.summit, REF.btInternal, REF.catAds, 18000, 12300)
    // E2 (roundtable) deliberately has NO budget lines -> validation fails there.
  ];

  var kp = 0;
  function kpi(eventId, typeId, desc, target, actual) {
    kp++;
    return merge({
      evt_kpiid: 'f2000000-0000-4000-8000-' + String(kp).padStart(12, '0'),
      evt_kpi: desc,
      evt_targetvalue: target,
      evt_actualvalue: actual
    }, lk('evt_eventid', eventId), lk('evt_kpitypeid', typeId));
  }
  records.evt_kpi = [
    kpi(E.summit, REF.kpiMkt, 'Qualified leads captured', '250', null),
    kpi(E.summit, REF.kpiMkt, 'Social impressions', '500,000', '620,000'),
    kpi(E.summit, REF.kpiBiz, 'Pipeline influenced (USD)', '1,200,000', null),
    kpi(E.summit, REF.kpiBiz, 'Client meetings booked', '40', '52'),
    kpi(E.devdays, REF.kpiMkt, 'Workshop registrations', '150', null),
    kpi(E.webinar, REF.kpiMkt, 'Live attendees', '400', null), // post-event, actual missing -> "Required/not provided"
    kpi(E.forum, REF.kpiBiz, 'Partner co-sell plans signed', '8', null),
    kpi(E.devdays, REF.kpiBiz, 'Partner-led opportunities created', '12', null),
    kpi(E.webinar, REF.kpiMkt, 'On-demand replays (30 days)', '1,200', '1,834'),
    kpi(E.webinar, REF.kpiBiz, 'Follow-up meetings booked', '15', '11'),
    kpi(E.forum, REF.kpiMkt, 'Partner attendance rate', '80%', null)
    // E2 has NO KPIs -> validation fails there.
  ];

  var tm = 0;
  function teamMember(eventId, userId, flags) {
    tm++;
    return merge({
      evt_teammemberid: 'f3000000-0000-4000-8000-' + String(tm).padStart(12, '0'),
      evt_marketinglead: !!(flags && flags.lead),
      evt_pointperson: !!(flags && flags.point),
      evt_demandowner: !!(flags && flags.demand),
      evt_attendingevent: !!(flags && flags.attending)
    }, lk('evt_eventid', eventId), lk('evt_directoryuserid', userId));
  }
  records.evt_teammember = [
    teamMember(E.summit, U.ava, { point: true, attending: true }),
    teamMember(E.summit, U.marcus, { demand: true }),
    teamMember(E.summit, U.priya, { lead: true, attending: true }),
    teamMember(E.summit, U.elena, { attending: true }),
    teamMember(E.summit, U.james, { attending: true }),
    teamMember(E.roundtable, U.daniel, { point: true }), // no demand owner, no data coordinator -> gaps
    teamMember(E.devdays, U.sofia, { point: true, attending: true }),
    teamMember(E.devdays, U.tom, { demand: true, attending: true }),
    teamMember(E.devdays, U.priya, { lead: true }),
    teamMember(E.webinar, U.james, { point: true }),
    teamMember(E.webinar, U.marcus, { demand: true }),
    teamMember(E.forum, U.tom, { point: true }),
    teamMember(E.forum, U.daniel, { demand: true }),
    teamMember(E.summit, U.sofia, { attending: true }),
    teamMember(E.summit, U.tom, {}),
    teamMember(E.devdays, U.james, { attending: true }),
    teamMember(E.webinar, U.elena, { attending: true }),
    teamMember(E.forum, U.priya, { lead: true, attending: true }),
    teamMember(E.forum, U.elena, { attending: true })
  ];

  var sp = 0;
  function speaker(eventId, name, topic) {
    sp++;
    return merge({
      evt_speakerid: 'f4000000-0000-4000-8000-' + String(sp).padStart(12, '0'),
      evt_name: name,
      evt_topic: topic
    }, lk('evt_eventid', eventId));
  }
  records.evt_speaker = [
    speaker(E.summit, 'Dr. Lena Fischer', 'Applied AI in regulated industries'),
    speaker(E.summit, 'Raj Patel', 'Scaling low-code platforms to 10,000 users'),
    speaker(E.webinar, 'Dr. Omar Haddad', 'Clinical AI adoption playbook'),
    speaker(E.summit, 'Mei-Lin Zhao', 'Governance for citizen development at scale'),
    speaker(E.devdays, 'Jonas Weber', 'Hands-on: custom connectors in 60 minutes')
  ];

  var jr = 0;
  function junction(entity, idField, eventId, refField, refId) {
    jr++;
    return merge(
      (function () { var o = {}; o[idField] = 'f5000000-0000-4000-8000-' + String(jr).padStart(12, '0'); return o; })(),
      lk('evt_eventid', eventId),
      lk(refField, refId)
    );
  }
  records.evt_partner = [
    junction('evt_partner', 'evt_partnerid', E.summit, 'evt_partnercatalogid', REF.partnerFourthCoffee),
    junction('evt_partner', 'evt_partnerid', E.summit, 'evt_partnercatalogid', REF.partnerLitware),
    junction('evt_partner', 'evt_partnerid', E.devdays, 'evt_partnercatalogid', REF.partnerLitware),
    junction('evt_partner', 'evt_partnerid', E.forum, 'evt_partnercatalogid', REF.partnerFourthCoffee)
  ];
  records.evt_product = [
    junction('evt_product', 'evt_productid', E.summit, 'evt_productcatalogid', REF.productInsight),
    junction('evt_product', 'evt_productid', E.summit, 'evt_productcatalogid', REF.productCloudSuite),
    junction('evt_product', 'evt_productid', E.devdays, 'evt_productcatalogid', REF.productCloudSuite),
    junction('evt_product', 'evt_productid', E.webinar, 'evt_productcatalogid', REF.productInsight)
  ];
  records.evt_eventclient = [
    junction('evt_eventclient', 'evt_eventclientid', E.summit, 'evt_clientcatalogid', REF.clientNorthwind),
    junction('evt_eventclient', 'evt_eventclientid', E.summit, 'evt_clientcatalogid', REF.clientFabrikam),
    junction('evt_eventclient', 'evt_eventclientid', E.roundtable, 'evt_clientcatalogid', REF.clientAdventure),
    junction('evt_eventclient', 'evt_eventclientid', E.devdays, 'evt_clientcatalogid', REF.clientFabrikam),
    junction('evt_eventclient', 'evt_eventclientid', E.webinar, 'evt_clientcatalogid', REF.clientNorthwind)
  ];

  records.evt_contract = [
    merge({ evt_contractid: 'f6000000-0000-4000-8000-000000000001', evt_name: 'Venue Master Services Agreement' }, lk('evt_eventid', E.summit)),
    merge({ evt_contractid: 'f6000000-0000-4000-8000-000000000002', evt_name: 'AV Production Services Contract' }, lk('evt_eventid', E.summit))
    // E2 says contractrequired = Yes but has no contract rows -> validation fails there.
  ];

  records.evt_childevent = [
    merge({ evt_childeventid: 'f7000000-0000-4000-8000-000000000001' }, lk('evt_parenteventid', E.summit), lk('evt_childrecordid', E.devdays)),
    merge({ evt_childeventid: 'f7000000-0000-4000-8000-000000000002' }, lk('evt_parenteventid', E.summit), lk('evt_childrecordid', E.forum))
  ];

  /* ---------- entity metadata for the mock WebApi ---------- */

  var meta = {
    entities: {
      evt_event: {
        primaryId: 'evt_eventid',
        primaryName: 'evt_eventname',
        optionSets: {
          evt_status: STATUS,
          evt_leadcaptureplan: LEADPLAN,
          evt_resourcelevel: RESLEVEL,
          evt_partnerinvolved: YESNO,
          evt_productpromotioninvolved: YESNO,
          evt_contractrequired: YESNO
        },
        booleans: ['evt_isparentevent', 'evt_isinternalevent', 'evt_scope_speaker', 'evt_scope_sponsor', 'evt_scope_attendee', 'evt_scope_exhibitor', 'evt_scope_cosponsor', 'evt_scope_ancillary'],
        dates: ['evt_startdate', 'evt_enddate', 'evt_statuslastupdateddate'],
        lookups: {
          evt_hosttypeid: 'evt_hosttype',
          evt_brandid: 'evt_brand',
          evt_eventformatid: 'evt_eventformat',
          evt_regionid: 'evt_region',
          evt_countryid: 'evt_country',
          evt_cityid: 'evt_city',
          evt_attendeesizeid: 'evt_attendeesize',
          evt_eventservesid: 'evt_eventserves',
          evt_anniversaryyearid: 'evt_anniversaryyear',
          evt_parenteventid: 'evt_event',
          evt_pointpersonid: 'directoryuser',
          evt_demandownerid: 'directoryuser',
          evt_datacoordinatorid: 'directoryuser',
          evt_marketingownerid: 'directoryuser'
        }
      },
      evt_budgetline: {
        primaryId: 'evt_budgetlineid',
        primaryName: 'evt_budgetlineid',
        money: ['evt_totalestimatedamount', 'evt_totalactualamountpostevent'],
        lookups: { evt_eventid: 'evt_event', evt_budgettypeid: 'evt_budgettype', evt_budgetcategoryid: 'evt_budgetcategory' }
      },
      evt_kpi: {
        primaryId: 'evt_kpiid',
        primaryName: 'evt_kpi',
        lookups: { evt_eventid: 'evt_event', evt_kpitypeid: 'evt_kpitype' }
      },
      evt_teammember: {
        primaryId: 'evt_teammemberid',
        primaryName: 'evt_teammemberid',
        booleans: ['evt_marketinglead', 'evt_pointperson', 'evt_demandowner', 'evt_attendingevent'],
        lookups: { evt_eventid: 'evt_event', evt_directoryuserid: 'directoryuser' }
      },
      evt_speaker: { primaryId: 'evt_speakerid', primaryName: 'evt_name', lookups: { evt_eventid: 'evt_event' } },
      evt_partner: { primaryId: 'evt_partnerid', primaryName: 'evt_partnerid', lookups: { evt_eventid: 'evt_event', evt_partnercatalogid: 'evt_partnercatalog' } },
      evt_product: { primaryId: 'evt_productid', primaryName: 'evt_productid', lookups: { evt_eventid: 'evt_event', evt_productcatalogid: 'evt_productcatalog' } },
      evt_eventclient: { primaryId: 'evt_eventclientid', primaryName: 'evt_eventclientid', lookups: { evt_eventid: 'evt_event', evt_clientcatalogid: 'evt_clientcatalog' } },
      evt_contract: { primaryId: 'evt_contractid', primaryName: 'evt_name', lookups: { evt_eventid: 'evt_event' } },
      evt_childevent: { primaryId: 'evt_childeventid', primaryName: 'evt_childeventid', lookups: { evt_parenteventid: 'evt_event', evt_childrecordid: 'evt_event' } },
      evt_hosttype: { primaryId: 'evt_hosttypeid', primaryName: 'evt_name' },
      evt_region: { primaryId: 'evt_regionid', primaryName: 'evt_name' },
      evt_country: { primaryId: 'evt_countryid', primaryName: 'evt_name' },
      evt_city: { primaryId: 'evt_cityid', primaryName: 'evt_name' },
      evt_eventformat: { primaryId: 'evt_eventformatid', primaryName: 'evt_name' },
      evt_attendeesize: { primaryId: 'evt_attendeesizeid', primaryName: 'evt_name' },
      evt_brand: { primaryId: 'evt_brandid', primaryName: 'evt_name' },
      evt_eventserves: { primaryId: 'evt_eventservesid', primaryName: 'evt_name' },
      evt_anniversaryyear: { primaryId: 'evt_anniversaryyearid', primaryName: 'evt_name' },
      evt_budgettype: { primaryId: 'evt_budgettypeid', primaryName: 'evt_name' },
      evt_budgetcategory: { primaryId: 'evt_budgetcategoryid', primaryName: 'evt_name' },
      evt_kpitype: { primaryId: 'evt_kpitypeid', primaryName: 'evt_name' },
      evt_appsetting: { primaryId: 'evt_appsettingid', primaryName: 'evt_name' },
      evt_clientcatalog: { primaryId: 'evt_clientcatalogid', primaryName: 'evt_name' },
      evt_partnercatalog: { primaryId: 'evt_partnercatalogid', primaryName: 'evt_name' },
      evt_productcatalog: { primaryId: 'evt_productcatalogid', primaryName: 'evt_name' },
      directoryuser: { primaryId: 'directoryuserid', primaryName: 'displayname' }
    },
    statusLabels: STATUS,
    pendingApprovalValue: 100000001,
    pendingStatusValues: [100000001, 100000002],
    postEventStatusValues: [100000006, 100000007]
  };

  window.DemoData = { meta: meta, records: records, ids: { events: E, users: U, ref: REF } };
})();
