import NumberFlow, { canAnimate } from 'number-flow';
import { animate } from 'motion/mini';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ease = [0.22, 0.72, 0.24, 1];
const timing = { duration: 260, easing: 'cubic-bezier(' + ease.join(',') + ')' };
// Saltos grandes (por exemplo, uma página digitada) não devem percorrer dezenas de dígitos.
const maxRoll = 5;
const allowed = () => !reduced.matches && !document.hidden;
const property = el => el.matches('circle') ? 'strokeDashoffset' : 'transform';

// O render recria a aba. Guarde somente o que pode continuar no mesmo dia e registro.
function capture(root) {
  if (!allowed()) return;
  const before = new Map();
  for (const el of root.querySelectorAll('[data-motion]')) {
    if (el.dataset.count !== undefined) {
      before.set(el.dataset.motion, { value: Number(el.dataset.count), flow: el.querySelector('number-flow') });
    } else {
      const prop = property(el);
      const style = el.getAnimations().length ? getComputedStyle(el) : el.style;
      before.set(el.dataset.motion, { from: style[prop], opacity: style.opacity });
    }
  }
  return before;
}

// O número real fica no fluxo e na árvore de acessibilidade durante toda a transição.
function roll(el, { value, flow }) {
  const next = Number(el.dataset.count);
  if (!canAnimate || !Number.isSafeInteger(next) || !Number.isSafeInteger(value)
      || Math.abs(next - value) > maxRoll || (next === value && !flow)) return;
  // Algarismos tabulares em pt-BR. Mudar a quantidade também pode inserir ou
  // retirar o separador de milhar. Mostre o novo valor sem sobrepor o rótulo.
  if (String(value).length !== String(next).length) return;
  if (!flow) {
    flow = new NumberFlow();
    flow.setAttribute('aria-hidden', 'true');
    flow.locales = 'pt-BR';
    flow.transformTiming = timing;
    flow.spinTiming = timing;
    flow.opacityTiming = { duration: 120, easing: 'ease-out' };
    flow.update(value);
    flow.addEventListener('animationsfinish', () => flow.remove(), { once: true });
  }
  el.append(flow);
  if (next !== value) flow.update(next);
  if (!flow.computedAnimated) flow.remove();
}

function play(root, before) {
  if (!before || !allowed()) return;
  const changes = [];
  for (const el of root.querySelectorAll('[data-motion]')) {
    const old = before.get(el.dataset.motion);
    if (!old) continue;
    const count = el.dataset.count !== undefined;
    const unchanged = count
      ? !old.flow && old.value === Number(el.dataset.count)
      : old.from === el.style[property(el)];
    if (unchanged) continue;
    const rect = el.getBoundingClientRect();
    if (rect.height && rect.bottom > 0 && rect.top < innerHeight) changes.push({el, old, count});
  }
  for (const {el, old, count} of changes) {
    if (count) {
      roll(el, old);
      continue;
    }
    const prop = property(el);
    const frames = { [prop]: [old.from, el.style[prop]] };
    if (old.opacity !== el.style.opacity) frames.opacity = [Number(old.opacity), Number(el.style.opacity)];
    animate(el, frames, { duration: timing.duration / 1000, ease });
  }
}

// Mesmo quando a preferência muda no meio de um gesto, o valor final já está no HTML.
reduced.addEventListener('change', () => {
  if (!reduced.matches) return;
  for (const el of document.querySelectorAll('[data-motion]')) {
    for (const animation of el.getAnimations()) animation.finish();
    const flow = el.querySelector('number-flow');
    if (flow) { flow.animated = false; flow.remove(); }
  }
});
window.PVMotion = { capture, play };
