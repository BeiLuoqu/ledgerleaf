// 内联 SVG 图表：环形图（类别占比）与分组柱状图（收入 / 支出趋势），均返回 SVG 字符串
import { esc } from './dom.js';

// 环形图：用 stroke-dasharray 画每一段，段间留 1.5 的空隙
export function donutChart(slices, { size = 200, thickness = 30, title, centerTop, centerBottom }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 1.5 : 0;
  let offset = 0;
  const arcs = slices
    .map((slice) => {
      const length = (slice.value / total) * circumference;
      const arc = `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${slice.color}" stroke-width="${thickness}"
        stroke-dasharray="${Math.max(length - gap, 0.1).toFixed(2)} ${(circumference - length + gap).toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}"><title>${esc(slice.label)}: ${esc(slice.display)}</title></circle>`;
      offset += length;
      return arc;
    })
    .join('');
  return `<svg class="donut" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(title)}">
    <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${thickness}"/>
    <g transform="rotate(-90 ${c} ${c})">${arcs}</g>
    <text x="${c}" y="${c - 4}" text-anchor="middle" class="donut-top">${esc(centerTop)}</text>
    <text x="${c}" y="${c + 16}" text-anchor="middle" class="donut-bottom">${esc(centerBottom)}</text>
  </svg>`;
}

// 手机上用更窄的画布，SVG 缩放后文字依然清晰可读
export function chartWidth(desktopWidth) {
  return matchMedia('(max-width: 600px)').matches ? 360 : desktopWidth;
}

// 坐标轴上限取“好看”的整数
function niceMax(value) {
  if (value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * exp >= value);
  return step * exp;
}

// 分组柱状图：每组若干系列，柱下方标注月份与差额（净现金流）
export function groupedBarChart(groups, series, { width = 600, height = 250, title, formatAxis, formatNet }) {
  const m = { top: 14, right: 8, bottom: formatNet ? 46 : 28, left: 54 };
  const innerW = width - m.left - m.right;
  const innerH = height - m.top - m.bottom;
  const max = niceMax(Math.max(...groups.flatMap((g) => series.map((s) => g[s.key]))));
  const y = (v) => m.top + innerH - (v / max) * innerH;
  const band = innerW / groups.length;
  const barW = Math.min(30, (band * 0.62) / series.length);

  const ticks = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const v = max * f;
      return `<line x1="${m.left}" x2="${width - m.right}" y1="${y(v)}" y2="${y(v)}" class="grid"/>
        <text x="${m.left - 8}" y="${y(v) + 4}" text-anchor="end" class="axis">${esc(formatAxis(v))}</text>`;
    })
    .join('');

  const bars = groups
    .map((g, i) => {
      const cx = m.left + band * i + band / 2;
      const start = cx - (barW * series.length) / 2;
      const rects = series
        .map((s, j) => {
          const h = Math.max(innerH - (y(g[s.key]) - m.top), 0);
          return `<rect x="${(start + j * barW + 1).toFixed(1)}" y="${y(g[s.key]).toFixed(1)}" width="${(barW - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${s.color}"><title>${esc(g.label)} ${esc(s.label)}: ${esc(s.format(g[s.key]))}</title></rect>`;
        })
        .join('');
      const netLabel = formatNet
        ? `<text x="${cx}" y="${height - 10}" text-anchor="middle" class="${g.net >= 0 ? 'net-pos' : 'net-neg'}">${esc(formatNet(g.net))}</text>`
        : '';
      return `${rects}<text x="${cx}" y="${m.top + innerH + 18}" text-anchor="middle" class="axis-month">${esc(g.label)}</text>${netLabel}`;
    })
    .join('');

  return `<svg class="bars" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">${ticks}${bars}</svg>`;
}

export function legend(items) {
  return `<ul class="legend">${items
    .map((it) => `<li><i class="dot" style="background:${it.color}"></i><span>${esc(it.label)}</span>${it.value ? `<b>${esc(it.value)}</b>` : ''}</li>`)
    .join('')}</ul>`;
}
