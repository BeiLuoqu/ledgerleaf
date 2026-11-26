// DOM 小工具：HTML 转义、事件委托、下拉选项生成
export function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 在 root 上委托监听，匹配 selector 的元素触发 handler(event, element)
export function on(root, type, selector, handler) {
  root.addEventListener(type, (event) => {
    const target = event.target.closest(selector);
    if (target && root.contains(target)) handler(event, target);
  });
}

export function options(items, selected) {
  return items
    .map((item) => `<option value="${esc(item.value)}"${item.value === selected ? ' selected' : ''}>${esc(item.label)}</option>`)
    .join('');
}

// 类别下拉：按支出 / 收入分组
export function categoryOptions(categories, selected) {
  const group = (kind, label) =>
    `<optgroup label="${label}">${options(
      categories.filter((c) => c.kind === kind).map((c) => ({ value: c.id, label: c.name })),
      selected,
    )}</optgroup>`;
  return group('expense', 'Spending') + group('income', 'Income');
}

export function categoryChip(category) {
  return `<span class="chip"><i class="dot" style="background:${category.color}"></i>${esc(category.name)}</span>`;
}

export function progressBar(ratio, status, pace) {
  const width = Math.min(ratio, 1) * 100;
  const marker = pace === undefined ? '' : `<i class="pace" style="left:${(pace * 100).toFixed(1)}%" title="Share of the month gone"></i>`;
  return `<div class="bar bar-${status}" role="presentation"><b style="width:${width.toFixed(1)}%"></b>${marker}</div>`;
}
