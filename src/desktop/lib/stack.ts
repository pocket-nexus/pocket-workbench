// Which window is in front. `order` lists window names from back to front.

export const raised = <T>(order: readonly T[], id: T): readonly T[] => (order[order.length - 1] === id ? order : [...order.filter((x) => x !== id), id]);
export const removed = <T>(order: readonly T[], id: T): readonly T[] => order.filter((x) => x !== id);
/** The front window that is not hidden: it has the keyboard. */
export const front = <T>(order: readonly T[], hidden: (id: T) => boolean): T | undefined => order.findLast((id) => !hidden(id));
/** To the back, for "next window": repeated, it walks through all of them. */
export const lowered = <T>(order: readonly T[], id: T): readonly T[] => (order[0] === id ? order : [id, ...order.filter((x) => x !== id)]);
