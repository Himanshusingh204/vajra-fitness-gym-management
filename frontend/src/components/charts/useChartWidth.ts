import { useEffect, useState, type RefObject } from 'react';

// Draw at the size the chart really has, so text stays readable on phones and wide cards are filled.
export const useChartWidth = (ref: RefObject<SVGSVGElement | null>, fallback: number) => {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return width;
};

/** Show every nth label so neighbours do not touch. */
export const labelStep = (count: number, chartWidth: number) => Math.max(1, Math.ceil(count / (chartWidth / 48)));
