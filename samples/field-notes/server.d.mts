export function start(port?: number): Promise<{ origin: string; close: () => Promise<void> }>
