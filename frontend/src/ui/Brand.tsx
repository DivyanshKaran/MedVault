import { Link } from 'react-router';

export const Brand = ({ to = '/', light = false }: { to?: string; light?: boolean }) => (
  <Link to={to} className={`brand${light ? ' brand-light' : ''}`}>
    <img src="/mark.svg" alt="" width="32" height="32" /> MedVault
  </Link>
);

// One week at a clinic, seen from far away: every block is a half hour, the bright ones are free.
const COLS = 16;
const ROWS = 11;
const FREE = new Set([7, 22, 40, 58, 61, 79, 93, 111, 124, 140, 163]);
const TAKEN = (i: number) => (i * 7919 + 13) % 10 < 4;

export const SlotField = () => (
  <svg className="slot-field" viewBox={`0 0 ${COLS * 44} ${ROWS * 30}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    {Array.from({ length: COLS * ROWS }, (_, i) => (
      <rect
        key={i}
        x={(i % COLS) * 44 + 3}
        y={Math.floor(i / COLS) * 30 + 3}
        width="38"
        height="24"
        rx="5"
        className={FREE.has(i) ? 'sf-free' : TAKEN(i) ? 'sf-taken' : 'sf-idle'}
      />
    ))}
  </svg>
);
