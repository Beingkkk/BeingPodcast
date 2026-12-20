export const BLUEPRINT_TOGGLE_EVENT = 'being:blueprint-xray-toggle';

export function dispatchBlueprintToggle(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(BLUEPRINT_TOGGLE_EVENT));
}
