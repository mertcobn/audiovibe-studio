// Hız testleri için: paylaşılan makinede (CI, yük altındaki bulut makinesi) bir ölçüm ara ara
// başka işin gecikmesini de sayar. Süre sınırı aşılırsa ölçüm en çok `tries` kez tekrarlanır ve
// en kısası döner; kod gerçekten yavaşsa her denemede aşar ve test yine kırılır.
export function fastest(limitMs: number, run: () => void, tries = 3): number {
  let best = Infinity
  for (let i = 0; i < tries && best >= limitMs; i++) {
    const t0 = performance.now()
    run()
    best = Math.min(best, performance.now() - t0)
  }
  return best
}
