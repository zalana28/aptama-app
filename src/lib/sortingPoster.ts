import { labels } from './sorting'

export function eventDay(date: string) {
  return new Date(date + 'T12:00:00').toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
}

export async function sortingPoster(date: string, names: string[][]) {
  const logo = new Image()
  logo.src = '/logos/aptama-3d.webp'
  await Promise.all([logo.decode().catch(() => null), document.fonts.ready])
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const green = '#146436', mint = '#e6f2ea', ink = '#172e27'
  const family = getComputedStyle(document.body).fontFamily
  ctx.font = '500 24px ' + family
  function wrap(name: string) {
    const rows = ['']
    for (const word of name.split(/\s+/)) {
      const last = rows.length - 1
      const next = (rows[last] + ' ' + word).trim()
      if (ctx.measureText(next).width <= 404) rows[last] = next
      else {
        if (rows[last]) rows.push('')
        for (const char of word) {
          if (ctx.measureText(rows.at(-1)! + char).width > 404) rows.push('')
          rows[rows.length - 1] += char
        }
      }
    }
    return rows
  }
  const teams = names.map(team => team.map(wrap))
  const rowHeight = (lines: string[]) => 16 + lines.length * 31
  const height = (team: string[][]) => 146 + team.reduce((h, lines) => h + rowHeight(lines), 0)
  const y2 = 248 + Math.max(height(teams[0]), height(teams[1]))
  const y3 = y2 + 28 + Math.max(height(teams[2]), height(teams[3]))
  const pairs = Array.from({length: Math.ceil(teams[4].length / 2)}, (_, i) => teams[4].slice(2*i, 2*i+2))
  const h = y3 + 146 + pairs.reduce((s,pair) => s + Math.max(...pair.map(rowHeight)), 0)
  canvas.width = 2160
  canvas.height = h * 2
  ctx.scale(2,2)
  function rect(x:number,y:number,w:number,h:number,color:string) {
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  function text(value:string,x:number,y:number,size=24,weight=500,color=ink,align:CanvasTextAlign='center') {
    ctx.fillStyle=color
    ctx.textBaseline='middle'
    ctx.textAlign=align
    ctx.font=weight+' '+size+'px '+family
    ctx.fillText(value,x,y)
  }
  rect(0,0,1080,h,'white')
  if (logo.naturalWidth) {
    ctx.globalAlpha=0.065
    ctx.drawImage(logo,240,(h-600)/2,600,600)
    ctx.globalAlpha=1
  }
  text('PEMBAGIAN KELOMPOK KEGIATAN',540,65,42,800,green)
  text('PILAH SAMPAH',540,112,42,800,green)
  text('APTAMA  •  '+eventDay(date)+'  •  Total '+names.flat().length+' peserta',540,161,24,500,'#53665e')
  rect(44,193,992,3,green)
  teams.forEach((team,i) => {
    const wide = i === 4
    const x = 44 + (i%2)*508, w = wide ? 992 : 484
    let y = wide ? y3 : i < 2 ? 220 : y2
    rect(x,y,w,56,green)
    text(labels[i].toUpperCase(),x+w/2,y+28,27,700,'white')
    y+=56
    const top = y
    if (!wide) {
      rect(x,y,w,42,mint)
      text('No.',x+34,y+21,21,700)
      text('Nama',x+64,y+21,21,700,ink,'left')
      y+=42
    }
    const rows = wide ? pairs : team.map(lines => [lines])
    rows.forEach((row,j) => {
      const rh = Math.max(...row.map(rowHeight))
      if (!wide) text(String(j+1),x+34,y+rh/2,22,500,'#596b63')
      row.forEach((lines,k) => lines.forEach((line,l) =>
        text(line,wide ? x+248+496*k : x+64,y+rh/2+31*(l-(lines.length-1)/2),24,500,ink,wide?'center':'left')))
      y+=rh
      rect(x,y-1,w,1,'#b5cebe')
    })
    rect(x,top,1,y-top,green)
    rect(x+w-1,top,1,y-top,green)
    rect(x,y,w,48,mint)
    text(team.length+' orang',x+w/2,y+24,23,750)
  })
  return canvas.toDataURL('image/png')
}
