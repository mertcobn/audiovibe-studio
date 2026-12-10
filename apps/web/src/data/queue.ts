/**
 * One key's jobs run one after another (a project's saves and removes): packing takes time,
 * so an older save must not land on top of a newer one.
 */
export function keyedQueue() {
  const queue = new Map<string, Promise<void>>()
  return (key: string, job: () => Promise<void>): Promise<void> => {
    const next = (queue.get(key) ?? Promise.resolve()).then(job)
    queue.set(key, next)
    void next.finally(() => { if (queue.get(key) === next) queue.delete(key) })
    return next
  }
}
