/** RFC 4122 v4 UUID. Hermes has no guaranteed `crypto.randomUUID`, and the
 * API's `requestId` only has to be unique per tap (it dedupes retries), not
 * secret, so Math.random is enough. */
export function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}
