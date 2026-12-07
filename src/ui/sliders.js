/* A labelled range slider with its value readout. def = [key, label, min, max, step] */
export function slider(host, [key, label, min, max, step], onInput) {
  const fmt = v => (+v).toFixed(step >= 1 ? 0 : 2);
  const d = document.createElement('div'); d.className = 'sl';
  d.innerHTML = `<label for="s-${key}"></label><output id="o-${key}"></output><input id="s-${key}" type="range" min="${min}" max="${max}" step="${step}">`;
  d.querySelector('label').textContent = label; host.appendChild(d);
  const inp = d.querySelector('input'), out = d.querySelector('output');
  inp.oninput = () => { out.textContent = fmt(inp.value); onInput(key, +inp.value); };
  return { key, inp, set: v => { inp.value = v; out.textContent = fmt(v); } };
}
