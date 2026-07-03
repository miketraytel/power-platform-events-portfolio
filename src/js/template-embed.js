/* Demo infrastructure: the .docx template, embedded at build time.
   Production stores this file in a Dataverse file column and resolves it by
   natural-key app setting (TPL-DOCX-001); the demo inlines the same bytes.
   The template itself is authored by tools/make-docx-template.mjs. */
window.DocxTemplateB64 = '{{base64:assets/event-summary-template.docx}}';
