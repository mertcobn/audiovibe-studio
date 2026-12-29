import { createContext, useContext } from 'react'

/** Sayfanın üstünde gösterilen kısa hata (ör. içe aktarma): kenar çubuğu kapalıyken de görünsün diye Shell'de. */
export const NoticeContext = createContext<(message: string | null) => void>(() => {})
export const useNotice = () => useContext(NoticeContext)
