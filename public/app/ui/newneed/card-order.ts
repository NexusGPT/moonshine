/* A stored search comes back with its fields in the database's order, not the window's: the card says them in the window's. */

export function inWindowOrder(fields: { [id: string]: { inc: string[] } }, order: string[]) {
  const at = (id: string) => (order.indexOf(id) < 0 ? order.length : order.indexOf(id));
  return Object.entries(fields)
    .sort(([a], [b]) => at(a) - at(b))
    .flatMap(([, v]) => v.inc);
}
