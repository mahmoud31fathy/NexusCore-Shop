import type { ReactNode } from "react";
import { goods } from "./goods";

// Every drawing sits on the same floor line (y = 88) of a 120 x 90 box.
const drawings = {
  ...goods,
  kofta: (
    <>
      <ellipse cx="60" cy="70" rx="56" ry="18" fill="#fff" />
      <path d="M18 66c10-20 72-22 84 0-14 12-70 12-84 0z" fill="#FFF6DC" />
      <g fill="#7A3516"><rect x="26" y="40" width="56" height="13" rx="6.5" transform="rotate(-8 54 46)" /><rect x="33" y="54" width="56" height="13" rx="6.5" transform="rotate(-8 61 60)" /></g>
      <path d="M38 44l3 8M50 42l3 8M62 40l3 8M46 58l3 8M58 56l3 8M70 54l3 8" stroke="#4E1E0A" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="95" cy="58" r="9" fill="#D9351E" /><path d="M90 50c3-6 8-6 11-4" stroke="#2E7D46" strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  tagen: (
    <>
      <path d="M14 46h92c0 26-16 42-46 42S14 72 14 46z" fill="#A4482A" /><path d="M20 62h80" stroke="#7D311A" strokeWidth="4" />
      <ellipse cx="60" cy="46" rx="46" ry="13" fill="#7D311A" /><ellipse cx="60" cy="45" rx="39" ry="9" fill="#D9351E" />
      <g fill="#3E8E4F"><rect x="34" y="38" width="22" height="8" rx="4" transform="rotate(12 45 42)" /><rect x="66" y="37" width="22" height="8" rx="4" transform="rotate(-14 77 41)" /><rect x="52" y="44" width="20" height="7" rx="3.5" /></g>
      <circle cx="59" cy="37" r="7" fill="#6B2F18" /><path d="M46 24c-6-6 6-9 0-16M72 24c-6-6 6-9 0-16" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  feteer: (
    <>
      <ellipse cx="60" cy="76" rx="56" ry="12" fill="#fff" /><path d="M12 56h96v14c0 8-96 8-96 0z" fill="#B5702B" />
      <path d="M12 60c30 9 66 9 96 0M12 66c30 9 66 9 96 0" stroke="#F0C27A" strokeWidth="2.5" fill="none" />
      <ellipse cx="60" cy="54" rx="48" ry="17" fill="#E0A04A" /><path d="M60 54c-14-2-12-12 0-11s22 6 14 12-34 9-42-1 10-19 30-17" stroke="#A8621F" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <circle cx="88" cy="50" r="3" fill="#A8621F" /><circle cx="30" cy="60" r="2.5" fill="#A8621F" />
    </>
  ),
  koshary: (
    <>
      <path d="M18 44h84L92 88H28z" fill="#fff" /><path d="M21 58h78l-3 13H24z" fill="#E8412A" />
      <path d="M18 44c4-16 20-22 42-22s38 6 42 22z" fill="#E9C77F" /><path d="M34 38c6-5 10 3 16-2M62 32c6-5 10 3 16-2M50 41c6-5 10 3 16-2" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M38 30c6-10 38-10 44 0-12 7-32 7-44 0z" fill="#C93A20" /><path d="M46 24l6 6M58 20l2 8M70 22l-4 7" stroke="#6B3210" strokeWidth="4" strokeLinecap="round" />
      <circle cx="30" cy="40" r="3" fill="#5B3A1E" /><circle cx="86" cy="38" r="3" fill="#5B3A1E" /><circle cx="80" cy="41" r="3" fill="#5B3A1E" />
    </>
  ),
  box: (
    <>
      <path d="M14 46h54v42H14z" fill="#F7C948" /><path d="M14 46h54v9H14z" fill="#D9A21B" /><rect x="23" y="62" width="36" height="17" rx="2" fill="#fff" /><path d="M29 70h24" stroke="#D9351E" strokeWidth="4" />
      <path d="M78 34h20v10l7 10v34H71V54l7-10z" fill="#2E8B57" /><rect x="78" y="22" width="20" height="13" rx="3" fill="#174D30" /><rect x="71" y="60" width="34" height="17" fill="#FFF6DC" /><path d="M80 68h16" stroke="#2E8B57" strokeWidth="4" />
      <circle cx="32" cy="34" r="12" fill="#D9351E" /><circle cx="53" cy="36" r="10" fill="#EF5A3C" /><path d="M32 23c2-6 6-7 10-7" stroke="#2E8B57" strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  tomato: (
    <>
      <circle cx="36" cy="66" r="22" fill="#D9351E" /><circle cx="82" cy="65" r="23" fill="#C22C17" /><circle cx="59" cy="44" r="22" fill="#EB4B30" />
      <path d="M59 28l-11-5M59 28l11-5M59 28l-3 9M59 28v-12M36 50l-8-3M36 50l3 8M84 48l9-2M84 48l-1 9" stroke="#2E7D46" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M46 46c1-6 4-9 8-10" stroke="#FF9A85" strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  milk: (
    <>
      <path d="M36 34l10-18h28l10 18v54H36z" fill="#fff" /><path d="M36 34l10-18h28l10 18z" fill="#DDE9F5" /><rect x="44" y="8" width="32" height="9" fill="#2F6FB0" />
      <path d="M36 60c10-8 18 8 28 0s14-2 20-4v32H36z" fill="#2F6FB0" /><circle cx="60" cy="46" r="7" fill="#17130F" /><path d="M46 44c4-6 6 2 4 6s-6-1-4-6zM72 42c5-3 5 4 2 7s-6-3-2-7z" fill="#17130F" />
    </>
  ),
  eggs: (
    <>
      <g fill="#C98252"><ellipse cx="28" cy="50" rx="13" ry="18" /><ellipse cx="60" cy="50" rx="13" ry="18" /><ellipse cx="92" cy="50" rx="13" ry="18" /></g>
      <path d="M24 42c1-4 3-6 5-6M56 42c1-4 3-6 5-6M88 42c1-4 3-6 5-6" stroke="#EDBD98" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <path d="M6 58c8 0 8 8 22 8s12-8 16-8 4 8 16 8 12-8 16-8 4 8 16 8 14-8 22-8l-6 30H12z" fill="#8C9A8E" /><path d="M12 76h96" stroke="#6C7A6F" strokeWidth="4" />
    </>
  ),
  latte: (
    <>
      <path d="M36 32h48l-7 56H43z" fill="#F5D7AE" /><path d="M38 48h44l-3 24H41z" fill="#8A4B2A" /><rect x="31" y="21" width="58" height="12" rx="4" fill="#3B1D10" /><path d="M64 21l6-17" stroke="#D9351E" strokeWidth="5" strokeLinecap="round" /><circle cx="60" cy="60" r="8" fill="#F3D9B8" />
    </>
  ),
  turkish: (
    <>
      <ellipse cx="54" cy="82" rx="42" ry="6" fill="#D9B45B" /><path d="M24 40h58c0 24-6 40-29 40S24 64 24 40z" fill="#fff" /><path d="M26 54h54M29 62h48" stroke="#0B6B6B" strokeWidth="4" />
      <path d="M82 46c18-4 18 20-4 18" stroke="#fff" strokeWidth="7" fill="none" /><ellipse cx="53" cy="40" rx="29" ry="8" fill="#D9B45B" /><ellipse cx="53" cy="40" rx="24" ry="5.5" fill="#3B1D10" /><path d="M46 26c-6-6 6-9 0-17M61 26c-6-6 6-9 0-17" stroke="#A98BB5" strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  croissant: (
    <>
      <path d="M8 78C10 44 34 26 60 26s50 18 52 52c-8 6-16 2-20-6-6-10-18-15-32-15s-26 5-32 15c-4 8-12 12-20 6z" fill="#D88A34" />
      <path d="M44 30l-5 29M76 30l5 29M25 42l6 26M95 42l-6 26" stroke="#9C5A1B" strokeWidth="4" strokeLinecap="round" /><path d="M54 35c4-1 8-1 12 0" stroke="#F6C98B" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  cheesecake: (
    <>
      <path d="M14 52l88-18v44L14 88z" fill="#FFF3D1" /><path d="M14 78l88-11v11L14 88z" fill="#A8672B" /><path d="M14 52l66-32c14 0 22 6 22 14z" fill="#E03A52" />
      <path d="M22 51c0 9 9 9 9-1M50 45c0 13 10 11 10-2M80 39c0 9 9 9 9-2" fill="#E03A52" /><path d="M64 28c-9-4-9-16 0-17s14 9 8 16z" fill="#C2182F" /><path d="M60 11l5-6M68 11l5-4" stroke="#2E7D46" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  baladi: (
    <>
      <ellipse cx="60" cy="78" rx="50" ry="10" fill="#A86A33" /><ellipse cx="60" cy="68" rx="50" ry="11" fill="#D29A58" /><ellipse cx="60" cy="58" rx="50" ry="11" fill="#A86A33" /><ellipse cx="60" cy="44" rx="50" ry="17" fill="#DDA968" />
      <g fill="#9A5E2A"><ellipse cx="42" cy="40" rx="8" ry="3.5" /><ellipse cx="70" cy="48" rx="10" ry="4" /><ellipse cx="80" cy="37" rx="6" ry="2.5" /><ellipse cx="32" cy="50" rx="5" ry="2.5" /></g>
    </>
  ),
  fino: (
    <>
      <g fill="#D9913E"><rect x="8" y="64" width="100" height="24" rx="12" /><rect x="16" y="44" width="96" height="24" rx="12" /></g><rect x="24" y="24" width="80" height="24" rx="12" fill="#E5A755" />
      <path d="M42 30l8 10M60 30l8 10M78 30l8 10M36 50l8 10M56 50l8 10M76 50l8 10M30 70l8 10M50 70l8 10M70 70l8 10" stroke="#A8621F" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  kahk: (
    <>
      <ellipse cx="60" cy="80" rx="54" ry="8" fill="#5B7FA6" /><g fill="#D79A55"><path d="M10 76c0-22 40-22 40 0zM70 76c0-22 40-22 40 0z" /><path d="M36 54c0-24 48-24 48 0 0 6-48 6-48 0z" /></g>
      <g fill="#fff"><path d="M14 68c6-12 26-12 32 0-8-4-10 3-16 0s-10 3-16 0zM74 68c6-12 26-12 32 0-8-4-10 3-16 0s-10 3-16 0zM40 46c6-14 34-14 40 0-8-4-12 4-20 0s-12 4-20 0z" /></g><path d="M50 53h20M56 57h8M24 74h12M84 74h12" stroke="#A8621F" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  simit: (
    <>
      <circle cx="42" cy="56" r="25" stroke="#B5662A" strokeWidth="14" fill="none" /><circle cx="78" cy="50" r="25" stroke="#D08238" strokeWidth="14" fill="none" />
      <path d="M78 24l3 2M95 32l2 3M103 49l1 4M96 67l-3 2M79 75l-4 0M60 67l-2-3M53 50l0-4M61 32l3-2M24 40l-2 3M18 58l1 4M29 76l3 2M46 81l4-1" stroke="#FFF3D1" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  sunscreen: (
    <>
      <path d="M38 14h44l-6 58H44z" fill="#FFC933" /><path d="M38 14h44v-6H38z" fill="#E59A12" /><rect x="44" y="72" width="32" height="16" rx="2" fill="#E8412A" /><circle cx="60" cy="38" r="9" fill="#E8412A" /><path d="M60 22v4M60 50v4M44 38h4M72 38h4M49 27l3 3M68 46l3 3M71 27l-3 3M52 46l-3 3" stroke="#E8412A" strokeWidth="3.5" strokeLinecap="round" /><path d="M50 62h20" stroke="#17130F" strokeWidth="4" />
    </>
  ),
  shampoo: (
    <>
      <path d="M40 34h40c5 4 6 8 6 14v40H34V48c0-6 1-10 6-14z" fill="#3FA27A" /><rect x="53" y="20" width="14" height="14" fill="#174D30" /><path d="M42 12h26v10H50z" fill="#174D30" /><rect x="34" y="52" width="52" height="24" fill="#FFF8E8" /><path d="M60 55c8 9 8 17 0 17s-8-8 0-17z" fill="#2F6FB0" />
    </>
  ),
  toothpaste: (
    <>
      <path d="M12 42l72 6v30l-72 8z" fill="#fff" /><path d="M12 42l72 6v10L12 56z" fill="#2F9E8F" /><path d="M8 38h7v52H8z" fill="#2F9E8F" /><path d="M84 50h8v26h-8z" fill="#DDE9F5" /><rect x="92" y="52" width="18" height="22" rx="3" fill="#E8412A" /><path d="M30 70h34" stroke="#17365F" strokeWidth="5" strokeLinecap="round" /><path d="M66 34c8-14 22-10 26-22-14 0-26 6-26 22z" fill="#3E8E4F" />
    </>
  ),
  plaster: (
    <>
      <path d="M16 44h88v44H16z" fill="#fff" /><path d="M16 44h88v12H16z" fill="#E8412A" /><path d="M52 72h16M60 64v16" stroke="#E8412A" strokeWidth="6" />
      <g transform="rotate(-16 60 26)"><rect x="24" y="15" width="72" height="22" rx="11" fill="#E9B98A" /><rect x="47" y="15" width="26" height="22" fill="#F8DEC3" /><path d="M54 22v0M66 22v0M54 30v0M66 30v0M34 26v0M86 26v0" stroke="#A8672B" strokeWidth="3" strokeLinecap="round" /></g>
    </>
  ),
} satisfies Record<string, ReactNode>;

export type ArtName = keyof typeof drawings;
export const artNames = Object.keys(drawings) as ArtName[];

export function Art({ name, className }: { name: ArtName; className?: string }) {
  return <svg className={className} viewBox="0 0 120 90" aria-hidden="true">{drawings[name]}</svg>;
}

const icons = {
  fork: <><path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3" /><path d="M17 21V3c-3 2-4 5-4 10h4" /></>,
  cart: <><path d="M3 4h2.500l2.500 11h10l2-8H6.500" /><circle cx="9.500" cy="19" r="1.300" /><circle cx="16.500" cy="19" r="1.300" /></>,
  cup: <><path d="M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" /><path d="M17 11h1.500a2.500 2.500 0 0 1 0 5H17M9 3v3M13 3v3" /></>,
  bread: <><path d="M7 20V12a4 4 0 0 1 1-7.500h8A4 4 0 0 1 17 12v8z" /><path d="M10.500 9.500v3M14 9.500v3" /></>,
  health: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.500v7M8.500 12h7" /></>,
  heart: <path d="M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20z" />,
  pin: <><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z" /><circle cx="12" cy="10" r="2" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></>,
  home: <><path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-6h4v6" /></>,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  wallet: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M15 12h6" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-5 4-7 8-7s7 2 8 7" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  star: <path fill="currentColor" d="M12 2.6l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6l-5.9 3.2 1.2-6.6L2.5 9.6l6.6-.9z" />,
  bell: <><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7z" /><path d="M10 20.500h4" /></>,
  sliders: <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.500" /><circle cx="8" cy="17" r="2.500" /></>,
  tag: <><path d="M4 4h8l8.500 8.500-8 8L4 12z" /><circle cx="8.500" cy="8.500" r="1.200" /></>,
  bag: <><path d="M4 9h16l-2 11H6z" /><path d="M8 9l3-5h2l3 5" /></>,
  globe: <><circle cx="12" cy="12" r="8.500" /><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17" /></>,
  eye: <><path d="M2.500 12c2.500-4.500 5.700-6.500 9.500-6.500s7 2 9.500 6.500c-2.500 4.500-5.700 6.500-9.500 6.500s-7-2-9.500-6.500z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M2.500 12c2.500-4.500 5.700-6.500 9.500-6.500s7 2 9.500 6.500c-2.500 4.500-5.700 6.500-9.500 6.500s-7-2-9.500-6.500z" /><circle cx="12" cy="12" r="3" /><path d="M4 20L20 4" /></>,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7.500V12l3 2" /></>,
  pause: <path d="M9 6v12M15 6v12" />,
  play: <path fill="currentColor" d="M8 6l10 6-10 6z" />,
  forward: <path d="M15 5l-7 7 7 7" />,
  back: <path d="M9 5l7 7-7 7" />,
};
export function Icon({ name, size = 22, weight = 2 }: { name: keyof typeof icons; size?: number; weight?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

/** The green scooter of the company picture. It rides to the right. */
export function Scooter({ className = "scooter" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 40" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path strokeWidth="2.500" d="M1 16h7M3 23h6M0 30h10" />
      <circle cx="23" cy="33" r="4.500" strokeWidth="3.500" /><circle cx="55" cy="33" r="4.500" strokeWidth="3.500" />
      <rect x="13" y="3" width="14" height="12" rx="2.500" fill="currentColor" stroke="none" />
      <path fill="currentColor" strokeWidth="2" d="M14 28c0-6 4-9 10-9h13l2 9z" />
      <path strokeWidth="3.500" d="M31 15h6M37 28h9l4-18M44 8h7M50 11l5 20" />
      <path strokeWidth="3" d="M49 25c6-2 10 0 12 5" />
    </svg>
  );
}
