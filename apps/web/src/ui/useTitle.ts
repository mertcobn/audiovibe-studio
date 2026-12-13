import { useEffect } from 'react'

/** Sekme başlığı: "audiovibe · Sayfa · Ayrıntı". Boş parçalar atlanır. */
export function useTitle(...parts: (string | undefined)[]) {
  const title = ['audiovibe', ...parts.filter(Boolean)].join(' · ')
  useEffect(() => { document.title = title }, [title])
}
