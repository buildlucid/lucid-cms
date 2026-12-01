/** Reads up to `length` bytes from `start`, giving fewer, or none, past the end of the file. */
export type ReadBytes = (start: number, length: number) => Promise<Uint8Array>;
