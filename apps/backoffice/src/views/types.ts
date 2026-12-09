import type { Row, Store } from '../store.ts';
export type Ctx = { store: Store; roles: string[]; email: string; props: Row[]; isAdmin: boolean; canManage: boolean };
export type View = (el: HTMLElement, ctx: Ctx) => Promise<void>;
export const propName = (ctx: Ctx, id: string) => ctx.props.find((p) => p.id === id)?.name_fr ?? id;
/** Référence de réservation : 8 caractères, comme côté serveur. */
export function newRef() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => A[b % A.length]).join('');
}
