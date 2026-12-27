import { toElement } from './dom.ts';

export interface DialogOptions {
  title: string;
  /** Trusted HTML written by us, never player text. */
  html: string;
  /** Button value -> label. The first one is the main button. */
  buttons: Record<string, string>;
  danger?: boolean;
}

/** Resolves with the pressed button's value, or '' if dismissed. */
export function ask({ title, html, buttons, danger }: DialogOptions): Promise<string> {
  const el = toElement(`
<dialog class="dialog"><form method="dialog"><h2>${title}</h2>${html}<div class="dialog-buttons">${Object.entries(buttons)
    .map(([value, label], i) => `<button class="btn ${i > 0 ? 'plain' : danger ? 'danger' : ''}" value="${value}">${label}</button>`)
    .join('')}</div></form></dialog>`) as HTMLDialogElement;
  document.body.append(el);
  el.showModal();
  return new Promise((resolve) => {
    el.addEventListener('close', () => {
      resolve(el.returnValue);
      el.remove();
    });
  });
}
