import { useEffect, useRef } from 'react';

/** Elements that use keys themselves while focused: Space and Enter press a button, arrows move a slider. */
export function usesKeys(target: EventTarget | null): boolean {
  const el = target as Element | null;
  if (!el || typeof el.closest !== 'function') return false;
  return !!el.closest('button, a[href], input, select, textarea, [role="button"], [role="slider"], [contenteditable="true"]');
}

/** Single-key shortcuts: `KeyboardEvent.key` in lower case ('l', '1'), or 'Space'. */
export type Shortcuts = Record<string, () => void>;

/** The shortcut a key press names, or null when shortcuts should leave it alone. */
export function shortcutName(e: Pick<KeyboardEvent, 'repeat' | 'metaKey' | 'ctrlKey' | 'altKey' | 'code' | 'key' | 'target'>): string | null {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || usesKeys(e.target)) return null;
  return e.code === 'Space' ? 'Space' : e.key.toLowerCase();
}

/**
 * Shortcuts while a component is shown. Ignored with modifier keys, on auto-repeat, and while the focused
 * element uses keys itself, so Space presses a focused button instead of, say, restarting the drill.
 */
export function useShortcuts(shortcuts: Shortcuts): void {
  const current = useRef(shortcuts);
  current.current = shortcuts;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const run = current.current[shortcutName(e) ?? ''];
      if (!run) return;
      e.preventDefault();
      run();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

/**
 * After a mouse click on a button, hand focus back to the page so Space and the other shortcuts work at once.
 * Keyboard focus is untouched (a click from Enter or Space has `detail` 0), and Tab carries on from the button.
 */
export function releaseMouseFocus(doc: Document = document): () => void {
  const onClick = (e: MouseEvent): void => {
    if (e.detail === 0) return;
    const b = (e.target as Element | null)?.closest?.('button');
    if (b && b === doc.activeElement) (b as HTMLButtonElement).blur();
  };
  doc.addEventListener('click', onClick);
  return () => doc.removeEventListener('click', onClick);
}

/** Move focus to the screen's main area, for the "Skip to the screen" link. */
export function focusMain(doc: Document = document): void {
  const main = doc.querySelector('main');
  if (!main) return;
  if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
  (main as HTMLElement).focus();
}

const GROUP = '[role="group"], [role="toolbar"], nav';
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

/** Where an arrow, Home or End key moves focus among `count` buttons from `index`, wrapping at the ends; null for other keys. */
export function groupStep(key: string, index: number, count: number): number | null {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return key in STEP ? (index + STEP[key] + count) % count : null;
}

/**
 * Arrow keys move focus between the buttons of a group (the screen tabs, a key picker, a set of choices),
 * Home and End to its first and last. Tab still moves from group to group; Enter or Space presses.
 */
export function arrowsInGroups(doc: Document = document): () => void {
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const button = e.target instanceof HTMLButtonElement ? e.target : null;
    const group = button?.closest(GROUP);
    if (!button || !group) return;
    const buttons = [...group.querySelectorAll('button')].filter((b) => !b.disabled && b.closest(GROUP) === group);
    const next = groupStep(e.key, buttons.indexOf(button), buttons.length);
    if (next == null) return;
    e.preventDefault();
    buttons[next].focus();
  };
  doc.addEventListener('keydown', onKeyDown);
  return () => doc.removeEventListener('keydown', onKeyDown);
}
