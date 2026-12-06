// Fit lists to the screen instead of scrolling: how many rows fit, and a small pager for the rest.

import { useEffect, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';

/** Rows of rowPx that fit in a sheet after reservedPx of header and footer (sheets cap at 86vh). */
export const useFitRows = (rowPx: number, reservedPx: number, min = 3, max = 12): number => {
  const calc = () => Math.max(min, Math.min(max, Math.floor((Math.min(window.innerHeight * 0.86, 760) - reservedPx) / rowPx)));
  const [n, setN] = useState(calc);
  useEffect(() => {
    const on = () => setN(Math.max(min, Math.min(max, Math.floor((Math.min(window.innerHeight * 0.86, 760) - reservedPx) / rowPx))));
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, [rowPx, reservedPx, min, max]);
  return n;
};

/** "1 to 6 of 14" with previous and next arrows. Hidden when everything fits. */
export const Pager = ({ page, per, total, onPage }: { page: number; per: number; total: number; onPage: (p: number) => void }) => {
  if (total <= per) return null;
  const last = Math.ceil(total / per) - 1;
  return (
    <div className="pager">
      <button className="icon-btn is-quiet" aria-label="Previous" disabled={page <= 0} onClick={() => onPage(page - 1)}>
        <ChevronLeftIcon />
      </button>
      <span>
        {page * per + 1} to {Math.min(total, (page + 1) * per)} of {total}
      </span>
      <button className="icon-btn is-quiet" aria-label="Next page" disabled={page >= last} onClick={() => onPage(page + 1)}>
        <ChevronRightIcon />
      </button>
    </div>
  );
};
