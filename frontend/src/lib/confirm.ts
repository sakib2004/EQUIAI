/** Global confirm bridge — AppRoot registers the handler; screens call confirmAsync. */
type ConfirmFn = (message: string, title?: string) => Promise<boolean>;

let handler: ConfirmFn | null = null;

export function registerConfirm(fn: ConfirmFn) {
  handler = fn;
}

export async function confirmDialog(message: string, title = 'Please confirm'): Promise<boolean> {
  if (handler) return handler(message, title);
  // Fallback
  if (typeof globalThis !== 'undefined' && typeof (globalThis as any).confirm === 'function') {
    return (globalThis as any).confirm(message);
  }
  return true;
}
