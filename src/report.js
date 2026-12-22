const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function toHtml(findings, t, lang = 'en') {
  const rows = findings.map((f) => `<tr class="${f.severity}"><td>${f.severity}</td><td>${escape(f.code)}</td><td>${escape(f.endpoint)}</td><td>${escape(f.detail)}</td></tr>`).join('');
  const head = ['severity', 'code', 'endpoint', 'detail'].map((k) => `<th scope="col">${escape(t(k))}</th>`).join('');
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${escape(t('title'))}</title>
<style>body{font:16px system-ui;margin:2rem}table{border-collapse:collapse}td,th{border:1px solid #777;padding:.3rem .6rem;text-align:left}.BREAKING td:first-child{font-weight:700;color:#a40000}</style>
<h1>${escape(t('title'))}</h1>${findings.length ? `<table><tr>${head}</tr>${rows}</table>` : `<p>${escape(t('none'))}</p>`}</html>`;
}
