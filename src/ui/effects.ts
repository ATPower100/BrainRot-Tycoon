/** Toasts, floating numbers, confetti and the big reveal card. */
import { toElement } from './dom.ts';

const layer = toElement('<div class="fx" aria-hidden="true"></div>');
const toasts = toElement('<div class="toasts" role="status"></div>');
document.body.append(layer, toasts);

export const isCalm = () => document.documentElement.classList.contains('calm');

export function toast(text: string, kind: '' | 'big' | 'bad' = ''): void {
  const el = toElement(`<div class="toast ${kind}"></div>`);
  el.textContent = text;
  toasts.append(el);
  while (toasts.children.length > 3) toasts.firstElementChild!.remove();
  setTimeout(() => el.remove(), kind === 'big' ? 5000 : 3200);
}

export function floatText(from: Element, text: string, kind = ''): void {
  if (isCalm() || document.hidden || layer.children.length > 24) return;
  const r = from.getBoundingClientRect();
  if (r.bottom < 60 || r.top > innerHeight) return;
  // Numbers from the mine should not float over the panel that covers it.
  const panel = document.querySelector('.panel.open');
  const cover = panel?.contains(from) ? undefined : panel?.getBoundingClientRect();
  if (cover && r.top > cover.top - 10 && r.left < cover.right && r.right > cover.left) return;
  const el = toElement(`<span class="float ${kind}"></span>`);
  el.textContent = text;
  el.style.left = `${r.left + r.width / 2 + (Math.random() - 0.5) * 24}px`;
  el.style.top = `${r.top}px`;
  layer.append(el);
  el.addEventListener('animationend', () => el.remove());
}

export function confetti(pieces: string[], count = 44): void {
  if (isCalm()) return;
  for (let i = 0; i < count; i++) {
    const el = toElement('<span class="bit"></span>');
    el.textContent = pieces[i % pieces.length];
    layer.append(el);
    const x = innerWidth * Math.random();
    const drift = (Math.random() - 0.5) * 240;
    el.animate(
      [
        { transform: `translate(${x}px, -40px) rotate(0)` },
        { transform: `translate(${x + drift}px, ${innerHeight + 40}px) rotate(${Math.random() * 1000 - 500}deg)` },
      ],
      { duration: 1600 + Math.random() * 1600, delay: Math.random() * 500, easing: 'cubic-bezier(.3,.2,.7,1)', fill: 'both' },
    ).onfinish = () => el.remove();
  }
}

/** A card over spinning rays. Closes itself, or on tap. */
export function reveal(card: { art: string; title: string; text: string; detail?: string; heading?: string }): void {
  document.querySelector('.reveal')?.remove();
  const el = toElement(`
<div class="reveal" role="status"><div class="rays" aria-hidden="true"></div>
  <div class="reveal-card"><small></small><div class="reveal-art">${card.art}</div><h2></h2><p></p><p class="ability"></p></div>
</div>`);
  el.querySelector('small')!.textContent = card.heading ?? 'New hire!';
  el.querySelector('h2')!.textContent = card.title;
  const [text, detail] = el.querySelectorAll('p');
  text.textContent = card.text;
  detail.textContent = card.detail ?? '';
  el.addEventListener('click', () => el.remove());
  document.body.append(el);
  setTimeout(() => el.remove(), 3200);
}
