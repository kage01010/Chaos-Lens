const style = `
:root{color-scheme:light dark;--bg:#f7f8fc;--card:#fff;--ink:#171921;--muted:#525868;--line:#dce0ec;--violet:#5438bd;--ok:#086743;--bad:#a01e36}
@media(prefers-color-scheme:dark){:root{--bg:#101117;--card:#191b24;--ink:#f3f3fa;--muted:#b8bed1;--line:#36394a;--violet:#bba6ff;--ok:#63e9af;--bad:#ff9aaa}}
*{box-sizing:border-box}body{background:var(--bg);color:var(--ink);margin:0;font:15px/1.6 system-ui}main{max-width:1080px;margin:auto;padding:4vw}header,article{background:var(--card);border:1px solid var(--line);border-radius:10px;margin-bottom:18px;overflow:hidden}header{border-top:4px solid var(--violet);padding:28px}
h1{font-size:clamp(22px,3vw,32px);line-height:1.25;margin:14px 0}h2{padding:15px 22px;font-size:17px;border-bottom:1px solid var(--line);margin:0}
small{color:var(--violet);letter-spacing:2px;font:600 13px monospace}b{border:1px solid currentColor;border-radius:6px;padding:4px 10px;font:600 14px monospace}.ok{color:var(--ok)}.bad{color:var(--bad)}
p,th{color:var(--muted)}p{margin-bottom:0}pre,td{white-space:pre-wrap;font:14px/1.6 ui-monospace,Consolas,monospace}pre{padding:20px;margin:0}td,pre,h1{overflow-wrap:anywhere}
table{width:100%;border-collapse:collapse;text-align:left}td,th{border-top:1px solid var(--line);padding:10px 20px;vertical-align:top}th{font-size:13px}img{max-width:100%}footer{color:var(--muted)}
@media(max-width:600px){td,th{padding:7px;font-size:12px}table{table-layout:fixed}header,pre{padding:14px}th{overflow-wrap:anywhere}}
@media print{*{background:white!important;color:black!important}main{padding:0}tr,header,pre{break-inside:avoid}h2{break-after:avoid}td{font-size:10pt}article{overflow:visible}}
`
function esc(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
export function grid(headings: string[], rows: string[][]) {
  return (
    '<table><thead><tr>' +
    headings.map((h) => '<th scope="col">' + esc(h) + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows
      .map((cols) => '<tr>' + cols.map((v) => '<td>' + esc(v) + '</td>').join('') + '</tr>')
      .join('') +
    '</tbody></table>'
  )
}
export function documentHtml(
  name: string,
  scope: string,
  status: string,
  summary: string,
  sections: string[][],
  tables: Record<string, string>,
  image = '',
) {
  const title = 'Chaos Lens · ' + name + ' · ' + status
  const badge = ['PASS', 'PASSED'].includes(status) ? 'ok' : status.includes('FAIL') ? 'bad' : ''
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; img-src data:"><title>' +
    esc(title) +
    '</title><style>' +
    style +
    '</style><main><header><small>CHAOS LENS / ' +
    esc(scope) +
    '</small><h1>' +
    esc(name) +
    '</h1><b class="' +
    badge +
    '">' +
    esc(status) +
    '</b><p>' +
    esc(summary) +
    '</p></header>' +
    sections
      .map(
        ([h, v]) =>
          '<article><h2>' +
          esc(h) +
          '</h2>' +
          (Object.hasOwn(tables, h) ? tables[h] : '<pre>' + esc(v) + '</pre>') +
          '</article>',
      )
      .join('') +
    (image ? '<img alt="Final fixture state" src="' + esc(image) + '">' : '') +
    '<footer>Chaos Lens · Local experiment record · Times in milliseconds</footer></main></html>'
  )
}

export const cliInvocation = import.meta.url.endsWith('.ts')
  ? 'pnpm chaos-lens'
  : 'npx --offline chaos-lens'
