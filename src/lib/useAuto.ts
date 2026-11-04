// حركة تلقائية تتوقف عند التفاعل: تبديل دوري بين عناصر 
import { useEffect, useState } from 'react';

export function useAutoCycle(count: number, ms: number, active: boolean) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!active || count < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), ms);
    return () => clearInterval(id);
  }, [active, count, ms]);
  return [index, setIndex] as const;
}
