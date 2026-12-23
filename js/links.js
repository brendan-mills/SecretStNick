const base = () => location.origin + location.pathname + location.search;
export const inviteLink = (id) => `${base()}#e=${id}`;
export const privateLink = (id, token) => `${base()}#e=${id}&p=${token}`;

/** A random id that can't be guessed. */
export function secret(length = 22) {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let out = "";
  while (out.length < length) {
    for (const n of crypto.getRandomValues(new Uint8Array(length))) {
      if (n < abc.length * 4 && out.length < length) out += abc[n % abc.length];
    }
  }
  return out;
}
