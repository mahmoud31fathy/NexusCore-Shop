import type { ReactNode } from "react";
import { storeById } from "@/lib/catalog";

const w = "#fff";
const line = (d: string, color = w, width = 4) => <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;

/** Sample logos, one per shop, on a 64 x 64 tile. A shop without one gets its first letter. */
const logos: Record<string, [string, ReactNode]> = {
  reef: ["#A63A22", <>{line("M14 46h36M20 46V32l12-12 12 12v14")}{line("M32 46v-9", "#FFC65C", 6)}</>],
  moallem: ["#E0A12B", <><path d="M14 34h36c0 11-7 17-18 17S14 45 14 34z" fill="#3A2410" />{line("M20 27c4-5 8 4 12 0s8 4 12 0M25 18c3-4 5 3 8 0s4 2 6 0", "#3A2410")}</>],
  hara: ["#2C6E49", <><path d="M32 52L13 20c12-8 26-8 38 0z" fill="#FFD36B" />{line("M13 20c12-8 26-8 38 0", "#F4F1E4", 6)}<circle cx="28" cy="27" r="4" fill="#D9452B" /><circle cx="38" cy="29" r="4" fill="#D9452B" /><circle cx="32" cy="39" r="3.5" fill="#D9452B" /></>],
  hoda: ["#1D6F8A", <>{line("M12 18h6l6 22h20l6-16H21")}<circle cx="27" cy="48" r="4" fill="#FFC65C" /><circle cx="42" cy="48" r="4" fill="#FFC65C" /></>],
  baladna: ["#6C8F2E", <>{line("M32 52V28")}<path d="M32 32c-14 0-18-8-18-16 12 0 18 6 18 16zM32 40c0-12 6-17 18-17 0 11-6 17-18 17z" fill={w} /></>],
  nile: ["#2458A6", <>{line("M12 24c7-7 13 7 20 0s13 7 20 0M12 35c7-7 13 7 20 0s13 7 20 0")}{line("M12 46c7-7 13 7 20 0s13 7 20 0", "#8FD0F2")}</>],
  zawya: ["#6A4A8C", <>{line("M16 14v34h34")}<path d="M26 22h18v8c0 6-4 9-9 9s-9-3-9-9z" fill="#F7C9A0" />{line("M44 24c6 0 6 8 0 8", "#F7C9A0", 3)}</>],
  rokn: ["#7A4B2A", <><ellipse cx="32" cy="32" rx="12" ry="18" fill="#F3DDBB" transform="rotate(28 32 32)" />{line("M39 17c-10 8-2 18-14 30", "#7A4B2A")}</>],
  aseer: ["#E2642B", <><circle cx="32" cy="32" r="18" fill="#FFE3B0" />{line("M32 18v28M18 32h28M22 22l20 20M42 22L22 42", "#E2642B", 3)}</>],
  sonbola: ["#B27A1E", <>{line("M32 54V18", "#FFF1CC")}<g fill="#FFF1CC"><ellipse cx="32" cy="14" rx="4" ry="7" /><ellipse cx="23" cy="24" rx="4" ry="7.5" transform="rotate(-35 23 24)" /><ellipse cx="41" cy="24" rx="4" ry="7.5" transform="rotate(35 41 24)" /><ellipse cx="23" cy="37" rx="4" ry="7.5" transform="rotate(-35 23 37)" /><ellipse cx="41" cy="37" rx="4" ry="7.5" transform="rotate(35 41 37)" /></g></>],
  hassan: ["#8C3B2E", <><path d="M12 48V34c0-12 9-20 20-20s20 8 20 20v14z" fill="#F6D7B0" /><path d="M22 48V38c0-6 4-10 10-10s10 4 10 10v10z" fill="#8C3B2E" /><path d="M32 33c6 6 5 13 0 13s-6-7 0-13z" fill="#FFB31F" /></>],
  sokkar: ["#C2476B", <><path d="M18 36h28l-4 16H22z" fill="#FFE1C2" /><path d="M14 36c0-8 6-10 9-10 0-8 18-8 18 0 4 0 9 3 9 10z" fill={w} /><circle cx="32" cy="16" r="4.5" fill="#FFC65C" /></>],
  nour: ["#1F8A70", <><path d="M27 15h10v12h12v10H37v12H27V37H15V27h12z" fill={w} /><circle cx="48" cy="16" r="4" fill="#FFE07A" /></>],
  shefa: ["#3C62B8", <><path d="M32 51C12 38 12 18 24 17c5 0 8 4 8 7 0-3 3-7 8-7 12 1 12 21-8 34z" fill={w} />{line("M20 33h7l3-6 5 11 3-5h6", "#3C62B8", 3)}</>],
  hayat: ["#A33E5C", <>{line("M32 14v36")}{line("M40 20c-16-4-20 6-8 9s10 12-9 9", "#FFD9A0")}<circle cx="32" cy="12" r="4" fill={w} /></>],
};

export function Logo({ id, className = "logo" }: { id: string; className?: string }) {
  const [color, mark] = logos[id] ?? ["#56635B", <text key="letter" x="32" y="43" textAnchor="middle" fontSize="32" fontWeight="700" fill={w}>{storeById(id)?.name[0]}</text>];
  return <svg className={className} viewBox="0 0 64 64" aria-hidden="true"><path d="M0 0h64v64H0z" fill={color} />{mark}</svg>;
}
