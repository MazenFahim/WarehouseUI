function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportCsv(filename: string, header: string[], rows: string[][]) {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const body = [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
  download(new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' }), filename)
}

/** Minimal single-font landscape A4 PDF writer (text-only tables). */
export function exportPdf(filename: string, title: string, subtitle: string, header: string[], rows: string[][]) {
  const ascii = (s: string) => s.replace(/[·•]/g, '-').replace(/[–—]/g, '-').replace(/[’‘]/g, "'").replace(/[^\x20-\x7e]/g, '')
  const esc = (s: string) => ascii(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  const W = 842
  const H = 595
  const cols = header.length
  // Proportional widths by longest content per column.
  const lens = header.map((h, i) => Math.max(h.length, ...rows.map((r) => Math.min(r[i].length, 70))))
  const total = lens.reduce((a, b) => a + b, 0)
  const usable = W - 80
  const xs: number[] = []
  let x = 40
  for (let i = 0; i < cols; i++) {
    xs.push(x)
    x += (lens[i] / total) * usable
  }
  const maxChars = lens.map((_, i) => Math.floor((((i < cols - 1 ? xs[i + 1] : W - 40) - xs[i]) / 4.6)) - 1)
  const clip = (s: string, i: number) => (s.length > maxChars[i] ? s.slice(0, Math.max(1, maxChars[i] - 1)) + '.' : s)

  const pages: string[] = []
  const perPage = 32
  for (let p = 0; p < Math.max(1, Math.ceil(rows.length / perPage)); p++) {
    const ops: string[] = []
    ops.push('0.165 0.365 0.204 rg', `BT /F2 16 Tf 40 ${H - 50} Td (${esc(title)}) Tj ET`)
    ops.push('0.42 0.44 0.40 rg', `BT /F1 9 Tf 40 ${H - 66} Td (${esc(subtitle)}) Tj ET`)
    let y = H - 96
    ops.push('0.882 0.89 0.871 rg', `36 ${y - 5} ${W - 72} 18 re f`, '0.145 0.16 0.145 rg')
    header.forEach((h, i) => ops.push(`BT /F2 8.5 Tf ${xs[i].toFixed(1)} ${y} Td (${esc(clip(h, i))}) Tj ET`))
    y -= 20
    for (const r of rows.slice(p * perPage, (p + 1) * perPage)) {
      r.forEach((c, i) => ops.push(`BT /F1 8.5 Tf ${xs[i].toFixed(1)} ${y} Td (${esc(clip(c, i))}) Tj ET`))
      ops.push('0.776 0.78 0.761 RG 0.4 w', `36 ${y - 5} m ${W - 36} ${y - 5} l S`)
      y -= 14
    }
    ops.push('0.42 0.44 0.40 rg', `BT /F1 8 Tf 40 24 Td (RMO Warehouse & Inventory Operations - page ${p + 1}) Tj ET`)
    pages.push(ops.join('\n'))
  }

  const objs: string[] = []
  const pageIds = pages.map((_, i) => 5 + i * 2)
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objs[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'
  pages.forEach((content, i) => {
    const id = pageIds[i]
    objs[id] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${id + 1} 0 R >>`
    objs[id + 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`
  })
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  for (let i = 1; i < objs.length; i++) {
    offsets[i] = out.length
    out += `${i} 0 obj\n${objs[i]}\nendobj\n`
  }
  const xref = out.length
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`
  for (let i = 1; i < objs.length; i++) out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  download(new Blob([out], { type: 'application/pdf' }), filename)
}
