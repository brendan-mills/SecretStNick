// The gift draw. Rules: nobody draws themselves, no two people draw each other,
// and nobody draws their partner. Loops of three or more are fine.

/** Drop couples that mention someone who is no longer in the group. */
export function activeCouples(ids, couples) {
  const present = new Set(ids);
  return couples.filter(({ a, b }) => present.has(a) && present.has(b));
}

/** Returns a plain-English reason the draw can't happen, or null if it can. */
export function whyNot(ids, couples = []) {
  if (ids.length < 3) return `You need at least 3 people. You have ${ids.length}.`;
  if (ids.length === 3 && activeCouples(ids, couples).length) {
    return "With a couple in the group, you need at least 4 people.";
  }
  return null;
}

function randomBelow(n) {
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}

function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function isValidDraw(ids, pairs, couples = []) {
  const partner = new Map();
  for (const { a, b } of couples) { partner.set(a, b); partner.set(b, a); }
  return new Set(pairs.values()).size === ids.length && ids.every((id) => {
    const to = pairs.get(id);
    return ids.includes(to) && to !== id && pairs.get(to) !== id && partner.get(id) !== to;
  });
}

/**
 * Returns a Map of giver id -> recipient id. Shuffles until a valid draw comes
 * up, so every valid draw is equally likely. Each person is in at most one
 * couple, so a valid draw always exists once whyNot() returns null.
 */
export function draw(ids, couples = []) {
  const reason = whyNot(ids, couples);
  if (reason) throw new Error(reason);
  const active = activeCouples(ids, couples);
  for (let i = 0; i < 20000; i++) {
    const to = shuffled(ids);
    const pairs = new Map(ids.map((id, k) => [id, to[k]]));
    if (isValidDraw(ids, pairs, active)) return pairs;
  }
  throw new Error("Couldn't find a draw that fits the couples you've set.");
}
