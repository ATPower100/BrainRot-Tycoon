import { isCalm } from './effects.ts';

/** Scrolls silly headlines forever; with reduced motion they just swap. */
export function startTicker(el: HTMLElement, headlines: () => string[]): void {
  let current = '';
  const next = (): void => {
    const options = headlines().filter((h) => h !== current);
    current = options[Math.floor(Math.random() * options.length)];
    el.textContent = current;
    if (isCalm()) {
      setTimeout(next, 9000);
      return;
    }
    const distance = el.parentElement!.clientWidth + el.scrollWidth;
    el.animate([{ transform: `translateX(${el.parentElement!.clientWidth}px)` }, { transform: `translateX(${-el.scrollWidth}px)` }], {
      duration: distance * 16,
    }).onfinish = next;
  };
  next();
}
