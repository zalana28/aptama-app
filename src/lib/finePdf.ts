import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { fineRate, formatFineDate, rupiah, type FineReport } from './fines'

export function downloadFinePdf(r: FineReport) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const width = doc.internal.pageSize.width
  const left = 28,
    right = width - left
  const ink = '#1D2833',
    red = '#A73327',
    green = '#226945',
    gray = '#485963'
  doc.setProperties({ title: 'Laporan Denda Absen APTAMA', author: 'APTAMA' })
  function text(
    str: string,
    x: number,
    y: number,
    size: number,
    bold = false,
    color = ink,
    align: 'left' | 'center' | 'right' = 'left',
  ) {
    doc
      .setTextColor(color)
      .setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .text(str, x, y, { align })
  }
  function next(gap: number, need: number) {
    let y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + gap
    if (y + need > doc.internal.pageSize.height - 42) {
      doc.addPage()
      y = 44
    }
    return y
  }
  const styles = {
    fontSize: 10,
    cellPadding: 6,
    textColor: ink,
    overflow: 'linebreak' as const,
    valign: 'middle' as const,
  }
  const margin = { left, right: left, top: 36, bottom: 42 }
  const titles = [...new Set(r.events.map((e) => e.title))]
  const series = titles.length === 1 && titles[0].length <= 34 ? titles[0] : 'Semua kegiatan'
  text('APTAMA    /    PEMUDA PEMUDI PUCANGANOM DK 14', width / 2, 33, 10, true, green, 'center')
  text('LAPORAN DENDA ABSEN', width / 2, 62, 22, true, ink, 'center')
  text(series + '    /    ' + r.period, width / 2, 82, 11, false, gray, 'center')
  doc.setDrawColor('#D6DFDB').line(left, 96, right, 96)
  text('Daftar tanpa izin', left, 119, 14, true, red)
  text(
    r.events.length + ' kegiatan    /    ' + rupiah(fineRate) + ' per kejadian',
    right,
    119,
    10,
    true,
    gray,
    'right',
  )
  function dates(charges: FineReport['members'][number]['charges']) {
    const lines: string[] = []
    doc.setFont('helvetica', 'normal').setFontSize(9)
    for (const charge of charges) {
      const date = formatFineDate(charge.event.date, true)
      const combined = lines.at(-1) + ', ' + date
      if (lines.length && doc.getTextWidth(combined) < 154) lines[lines.length - 1] = combined
      else lines.push(date)
    }
    return lines.join('\n')
  }
  autoTable(doc, {
    startY: 130,
    margin,
    styles,
    headStyles: { fillColor: red, textColor: '#ffffff' },
    rowPageBreak: 'avoid',
    head: [
      [
        'No.',
        'Nama',
        'Tanggal tanpa izin',
        { content: 'Kali', styles: { halign: 'center' } },
        { content: 'Denda awal', styles: { halign: 'right' } },
      ],
    ],
    body: r.members.map((m, i) => [
      String(i + 1),
      m.name,
      dates(m.charges),
      String(m.charges.length),
      rupiah(m.charges.length * fineRate),
    ]),
    columnStyles: {
      0: { cellWidth: 30 },
      1: { cellWidth: 160 },
      2: { fontSize: 9 },
      3: { cellWidth: 36, halign: 'center' },
      4: { cellWidth: 96, halign: 'right', fontStyle: 'bold' },
    },
    foot: [
      [
        {
          content:
            'Total awal untuk ' +
            r.members.length +
            ' orang (' +
            r.count +
            ' × ' +
            rupiah(fineRate) +
            ')',
          colSpan: 4,
        },
        { content: rupiah(r.gross), styles: { halign: 'right' } },
      ],
    ],
    footStyles: { fillColor: '#FBE9E5', textColor: red },
    showFoot: 'lastPage',
    didParseCell: ({ section, row, cell }) => {
      if (section !== 'body') return
      const m = r.members[row.index]
      if (m.waived === m.charges.length * fineRate) cell.styles.fillColor = '#FFF5E5'
      else if (!m.open) cell.styles.fillColor = '#EAF6EE'
    },
    didDrawCell: ({ section, column, row, cell }) => {
      if (section !== 'body' || column.index !== 1) return
      const m = r.members[row.index]
      if (m.waived !== m.charges.length * fineRate) return
      const line = doc.getLineHeight()
      cell.text.forEach((s, i) => {
        const y = cell.y + cell.height / 2 + (i - (cell.text.length - 1) / 2) * line
        doc
          .setDrawColor(ink)
          .setLineWidth(0.9)
          .line(cell.x + 5, y, cell.x + 7 + doc.getTextWidth(s), y)
      })
    },
  })
  const settled = r.members.flatMap((m) =>
    (['waived', 'paid'] as const).flatMap((state) => {
      const entries = m.charges.filter((c) => c.state === state)
      return entries.length
        ? [[m.name, state === 'paid' ? 'Lunas' : 'Dibebaskan', dates(entries), rupiah(m[state])]]
        : []
    }),
  )
  if (settled.length) {
    const y = next(27, 70)
    text('Pembebasan dan pembayaran', left, y, 13, true, green)
    autoTable(doc, {
      startY: y + 10,
      margin,
      styles,
      headStyles: { fillColor: green, textColor: '#ffffff' },
      rowPageBreak: 'avoid',
      head: [['Nama', 'Status', 'Tanggal kegiatan', { content: 'Jumlah', styles: { halign: 'right' } }]],
      body: settled,
      columnStyles: {
        0: { cellWidth: 168 },
        1: { cellWidth: 94 },
        2: { fontSize: 9 },
        3: { cellWidth: 96, halign: 'right' },
      },
    })
  }
  const y = next(27, 112)
  text('Ringkasan', left, y, 13, true, green)
  const lines = [
    ['Dibebaskan', r.waived],
    ['Denda setelah pembebasan', r.gross - r.waived],
    ['Sudah dibayar', r.paid],
    ['Sisa belum dibayar', r.open],
  ] as const
  lines.forEach(([label, amount], i) => {
    const top = y + 9 + i * 23
    const last = i === 3
    doc.setFillColor(last ? green : i % 2 ? '#FFFFFF' : '#F2F6F4').rect(left, top, right - left, 23, 'F')
    text(label, left + 7, top + 15, last ? 12 : 10, last, last ? '#FFFFFF' : ink)
    text(rupiah(amount), right - 7, top + 15, last ? 12 : 10, true, last ? '#FFFFFF' : ink, 'right')
  })
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    text('APTAMA    /    Rekap denda', left, 820, 9, false, gray)
    text(i + ' / ' + pages, right, 820, 9, false, gray, 'right')
  }
  doc.save('Denda-APTAMA-' + r.events[0].date + '_' + r.events.at(-1)!.date + '.pdf')
}
