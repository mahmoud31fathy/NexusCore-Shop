import { useId } from "react";
import { Art, type ArtName } from "./art";

/** Each item fills part of the space that is left, so the basket always reacts and never overflows. */
export const fillFor = (items: number) => 1 - 0.7 ** items;

/** The logo as a delivery bag: `fill` goes from 0 to 1 and the last three `goods` stick out of it. `light` is for purple backgrounds. */
export function Basket({ fill, goods = [], light }: { fill: number; goods?: ArtName[]; light?: boolean }) {
  const id = useId();
  return (
    <span className={light ? "basket light" : "basket"} aria-hidden="true">
      <span className="goods">{[...new Set(goods)].slice(-3).map((name) => <Art key={name} name={name} />)}</span>
      <svg viewBox="0 0 100 100">
        <clipPath id={id}><rect x="10" y="32" width="80" height="64" rx="15" /></clipPath>
        <rect className="bag" x="6" y="28" width="88" height="72" rx="19" />
        <g clipPath={`url(#${id})`}><rect className="level" x="10" y="32" width="80" height="64" style={{ transform: `translateY(${Math.round((1 - fill) * 64)}px)` }} /></g>
        <rect className="seam" x="10" y="32" width="80" height="64" rx="15" />
        <path className="strap" d="M35 25h30v20a8 8 0 0 1-8 8H43a8 8 0 0 1-8-8z" />
        <path className="arrow" d="M42 39h15M51 32l7 7-7 7" />
      </svg>
    </span>
  );
}
