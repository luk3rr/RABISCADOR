/*
 * Filename: src/core/ids.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Returns a function that makes unique ids: a time-and-random prefix plus a counter. */
export function createIdGenerator(random: () => number = Math.random): () => string {
  const prefix = Math.floor(random() * 0xffffff)
    .toString(36)
    .padStart(5, '0');
  let counter = 0;
  return () => {
    counter += 1;
    return `${prefix}-${counter.toString(36)}`;
  };
}
