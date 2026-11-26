// 通用表单对话框：按字段描述生成表单，提交时调用 validate，全部通过后才执行 onSubmit
import { esc, options } from './dom.js';

function fieldHtml(field, value) {
  const id = `f-${field.name}`;
  const describedBy = `${id}-err${field.hint ? ` ${id}-hint` : ''}`;
  const common = `id="${id}" name="${field.name}" aria-describedby="${describedBy}"${field.required ? ' required' : ''}`;
  let control;
  if (field.type === 'select') {
    control = `<select ${common}>${field.optionsHtml ?? options(field.options, value)}</select>`;
  } else {
    const type = field.type === 'money' ? 'text' : field.type;
    const extra = field.type === 'money' ? ' inputmode="decimal" autocomplete="off"' : field.attrs ?? '';
    control = `<input type="${type}" ${common} value="${esc(value ?? '')}"${extra}>`;
  }
  return `<div class="field${field.wide ? ' wide' : ''}">
    <label for="${id}">${esc(field.label)}</label>
    ${control}
    ${field.hint ? `<small id="${id}-hint" class="hint">${esc(field.hint)}</small>` : ''}
    <small id="${id}-err" class="field-error" aria-live="polite"></small>
  </div>`;
}

export function openForm({ title, intro, fields, values, submitLabel, validate, onSubmit }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'sheet';
  dialog.setAttribute('aria-labelledby', 'sheet-title');
  dialog.innerHTML = `<form novalidate>
    <h2 id="sheet-title">${esc(title)}</h2>
    ${intro ? `<p class="muted">${esc(intro)}</p>` : ''}
    <div class="form-grid">${fields.map((f) => fieldHtml(f, values[f.name])).join('')}</div>
    <div class="form-actions">
      <button type="button" class="btn ghost" data-cancel>Cancel</button>
      <button type="submit" class="btn primary">${esc(submitLabel)}</button>
    </div>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const { errors, clean } = validate(data);
    for (const field of fields) {
      const input = form.elements[field.name];
      const message = errors[field.name] ?? '';
      form.querySelector(`#f-${field.name}-err`).textContent = message;
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
    const firstBad = fields.find((f) => errors[f.name]);
    if (firstBad) {
      form.elements[firstBad.name].focus();
      return;
    }
    dialog.close();
    onSubmit(clean);
  });
  dialog.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
  form.elements[fields[0].name].focus();
}
