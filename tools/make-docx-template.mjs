#!/usr/bin/env node
// Authors src/assets/event-summary-template.docx from scratch.
// The production template lives in a Dataverse file column (never read);
// this rebuilds an equivalent template from the documented tag inventory
// : docxtemplater {tags}, {#sections}, table row
// loops, {link:...} hyperlink-module tags, and a real footer.
//
// Conditional-row pattern: {#flag} and {/flag} each live in their OWN
// paragraph so paragraphLoop:true removes them (and the content row)
// cleanly - no stray blank lines when a field is empty.

import PizZip from 'pizzip';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, 'src', 'assets', 'event-summary-template.docx');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------- low-level OOXML builders ---------- */

// One run; keepSpace preserves leading/trailing spaces around tags.
const run = (text, { bold = false, size = null, color = null } = {}) => {
  const props = [
    bold ? '<w:b/>' : '',
    size ? `<w:sz w:val="${size * 2}"/><w:szCs w:val="${size * 2}"/>` : '',
    color ? `<w:color w:val="${color}"/>` : ''
  ].join('');
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
};

const para = (runsXml, { style = null, spacingAfter = null, pageBreakBefore = false } = {}) => {
  const props = [
    style ? `<w:pStyle w:val="${style}"/>` : '',
    pageBreakBefore ? '<w:pageBreakBefore/>' : '',
    spacingAfter != null ? `<w:spacing w:after="${spacingAfter}"/>` : ''
  ].join('');
  return `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ''}${runsXml}</w:p>`;
};

const textPara = (text, opts = {}) => para(run(text, opts), opts);

// {#flag} / {/flag} alone in their own paragraphs (paragraphLoop removal)
const cond = (flag, ...innerParas) =>
  para(run(`{#${flag}}`)) + innerParas.join('') + para(run(`{/${flag}}`));

// "Label: {tag}" row, wrapped in its own conditional section
const condRow = (tag, label, flag = tag) =>
  cond(flag, para(run(label + ': ', { bold: true }) + run(`{${tag}}`)));

const plainRow = (tag, label) =>
  para(run(label + ': ', { bold: true }) + run(`{${tag}}`));

// content that is already OOXML (starts with a w: element) is used as-is;
// anything else is treated as plain text. Passing built para() strings
// through the plain-text path would escape them into literal XML text -
// the exact bug this guard prevents.
const cell = (content, { width = null, shaded = false, bold = false } = {}) => {
  const props =
    '<w:tcPr>' +
    (width ? `<w:tcW w:w="${width}" w:type="dxa"/>` : '<w:tcW w:w="0" w:type="auto"/>') +
    (shaded ? '<w:shd w:val="clear" w:color="auto" w:fill="F3F2F1"/>' : '') +
    '</w:tcPr>';
  const inner = String(content).trimStart().startsWith('<w:') ? content : para(run(content, { bold }));
  return `<w:tc>${props}${inner}</w:tc>`;
};

const row = (cells, { header = false } = {}) =>
  `<w:tr>${header ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : '<w:trPr><w:cantSplit/></w:trPr>'}${cells.join('')}</w:tr>`;

const table = (rowsXml, colWidths = null) =>
  '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>' +
  ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="D0CECE"/>`)
    .join('') +
  '</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr>' +
  (colWidths ? '<w:tblGrid>' + colWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join('') + '</w:tblGrid>' : '') +
  rowsXml + '</w:tbl>';

const heading = (text) => textPara(text, { style: 'Heading1' });

/* ---------- document body ---------- */

const body =
  textPara('Event Summary', { style: 'TitleC' }) +
  textPara('{eventName}', { style: 'Subtitle2' }) +

  heading('Event Details') +
  condRow('eventStatus', 'Event status') +
  condRow('eventStatusLastUpdated', 'Status last updated') +
  condRow('dates', 'Dates') +
  condRow('region', 'Region') +
  condRow('country', 'Country') +
  condRow('city', 'City') +
  condRow('mainBrand', 'Primary brand') +
  condRow('host', 'Host type') +
  condRow('eventFormat', 'Format') +
  condRow('anticipatedAttendeeSize', 'Anticipated attendee size') +
  cond('hasEventUrl', para(run('Event website: ', { bold: true }) + run('{link:eventUrl}'))) +
  cond('hasCampaignLink', para(run('CRM campaign: ', { bold: true }) + run('{link:campaignLink}'))) +
  condRow('anniversaryYear', 'Anniversary campaign') +
  condRow('isInternal', 'Internal event') +
  plainRow('isAncillary', 'Ancillary event') +
  condRow('parentEventDetails', 'Parent event') +
  condRow('childEvents', 'Child events') +
  condRow('isParentWithChildren', 'Parent event with children') +
  plainRow('speakerOpportunity', 'Speaking opportunity') +

  heading('Event Team') +
  plainRow('primaryPointPerson', 'Primary point person') +
  plainRow('marketingLead', 'Marketing lead') +
  plainRow('businessContact', 'Business contact / demand owner') +
  plainRow('dataCoordinator', 'Data coordinator') +
  plainRow('totalTeamMembers', 'Total team members') +
  plainRow('totalEmployeesAttending', 'Employees attending') +

  heading('Description & Audience') +
  condRow('eventDescription', 'Description') +
  condRow('primaryVertical', 'Primary industry / segment') +
  condRow('targetedClients', 'Targeted clients') +
  condRow('partnersInvolved', 'Partners involved') +
  condRow('customersInvolved', 'Customers involved') +
  plainRow('productsInvolved', 'Products involved') +

  heading('Budget') +
  table(
    row([
      cell('Budget type', { shaded: true, bold: true, width: 2400 }),
      cell('Sponsorship fee (est.)', { shaded: true, bold: true, width: 1920 }),
      cell('Total cost (est.)', { shaded: true, bold: true, width: 1920 }),
      cell('Sponsorship fee (actual)', { shaded: true, bold: true, width: 1920 }),
      cell('Total cost (actual)', { shaded: true, bold: true, width: 1920 })
    ], { header: true }) +
    row([
      cell(para(run('{#budgetItems}{type}')), { width: 2400 }),
      cell(para(run('{sponsorshipFee}')), { width: 1920 }),
      cell(para(run('{totalCost}')), { width: 1920 }),
      cell(para(run('{sponsorshipFeeActual}')), { width: 1920 }),
      cell(para(run('{totalCostActual}{/budgetItems}')), { width: 1920 })
    ]) +
    row([
      cell(para(run('Total', { bold: true })), { shaded: true, width: 2400 }),
      cell(para(run('{budgetTotals.sponsorshipFee}', { bold: true })), { shaded: true, width: 1920 }),
      cell(para(run('{budgetTotals.totalCost}', { bold: true })), { shaded: true, width: 1920 }),
      cell(para(run('{budgetTotals.sponsorshipFeeActual}', { bold: true })), { shaded: true, width: 1920 }),
      cell(para(run('{budgetTotals.totalCostActual}', { bold: true })), { shaded: true, width: 1920 })
    ]),
    [2400, 1920, 1920, 1920, 1920]
  ) +

  heading2PageBreak('Sponsorship') +
  plainRow('isSponsor', 'Sponsoring this event') +
  cond('hasSponsorshipPackage',
    para(run('Sponsorship package: ', { bold: true })),
    textPara('{sponsorshipPackage}')) +

  heading('Marketing KPIs') +
  kpiTable('marketingKpis') +
  cond('marketingKpisPlaceholder', textPara('{marketingKpisPlaceholder}')) +

  heading('Business KPIs') +
  kpiTable('businessKpis') +
  cond('businessKpisPlaceholder', textPara('{businessKpisPlaceholder}')) +

  textPara('', { spacingAfter: 120 }) +
  para(run('{link:deepLink}'));

function heading2PageBreak(text) {
  return textPara(text, { style: 'Heading1', pageBreakBefore: true });
}

function kpiTable(loopName) {
  return (
    cond('has' + loopName[0].toUpperCase() + loopName.slice(1),
      table(
        row([
          cell('KPI', { shaded: true, bold: true, width: 4680 }),
          cell('Target', { shaded: true, bold: true, width: 2700 }),
          cell('Actual', { shaded: true, bold: true, width: 2700 })
        ], { header: true }) +
        row([
          cell(para(run(`{#${loopName}}{description}`)), { width: 4680 }),
          cell(para(run('{targetValue}')), { width: 2700 }),
          cell(para(run(`{actualValue}{/${loopName}}`)), { width: 2700 })
        ]),
        [4680, 2700, 2700]
      )
    )
  );
}

/* ---------- package parts ---------- */

const sectPr =
  '<w:sectPr>' +
  '<w:footerReference w:type="default" r:id="rIdFooter1"/>' +
  '<w:pgSz w:w="12240" w:h="15840"/>' +
  '<w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720"/>' +
  '</w:sectPr>';

const documentXml =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  `<w:body>${body}${sectPr}</w:body></w:document>`;

const stylesXml =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:docDefaults><w:rPrDefault><w:rPr>' +
  '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>' +
  '<w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault>' +
  '<w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="TitleC"><w:name w:val="TitleC"/><w:basedOn w:val="Normal"/>' +
  '<w:pPr><w:spacing w:after="40"/></w:pPr>' +
  '<w:rPr><w:b/><w:sz w:val="40"/><w:szCs w:val="40"/><w:color w:val="1F4E79"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Subtitle2"><w:name w:val="Subtitle2"/><w:basedOn w:val="Normal"/>' +
  '<w:pPr><w:spacing w:after="240"/></w:pPr>' +
  '<w:rPr><w:sz w:val="26"/><w:szCs w:val="26"/><w:color w:val="605E5C"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/>' +
  '<w:pPr><w:spacing w:before="240" w:after="80"/>' +
  '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="2E74B5"/></w:pBdr></w:pPr>' +
  '<w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/><w:color w:val="2E74B5"/></w:rPr></w:style>' +
  '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/>' +
  '<w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr></w:style>' +
  '</w:styles>';

const footerXml =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  para(run('Generated: ') + run('{generatedDate}')) +
  '</w:ftr>';

const contentTypes =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
  '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
  '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
  '</Types>';

const packageRels =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
  '</Relationships>';

const documentRels =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
  '<Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
  '</Relationships>';

/* ---------- zip it ---------- */

const zip = new PizZip();
zip.file('[Content_Types].xml', contentTypes);
zip.file('_rels/.rels', packageRels);
zip.file('word/document.xml', documentXml);
zip.file('word/styles.xml', stylesXml);
zip.file('word/footer1.xml', footerXml);
zip.file('word/_rels/document.xml.rels', documentRels);

const buf = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, buf);
console.log(`OK ${OUT} (${buf.length} bytes)`);
