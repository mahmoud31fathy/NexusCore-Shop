import { useId } from "react";
import { Art, type ArtName } from "./art";

/** Each item fills part of the space that is left, so the basket always reacts and never overflows. */
export const fillFor = (items: number) => 1 - 0.7 ** items;

/** The logo as a real basket: `fill` goes from 0 to 1 and the last three `goods` stick out of it. `light` is for blue backgrounds. */
export function Basket({ fill, goods = [], light }: { fill: number; goods?: ArtName[]; light?: boolean }) {
  const id = useId();
  return (
    <span className={light ? "basket light" : "basket"} aria-hidden="true">
      <svg viewBox="292 122 442 442">
        <clipPath id={id}><path d="M353 273C331 273 317 292 322 313L366 470C373 496 394 513 420 513H615A70 70 0 0 0 685 443C685 420 676 398 660 382L699 324C712 300 695 273 670 273z" /></clipPath>
        <g clipPath={`url(#${id})`}><rect className="level" x="300" y="273" width="430" height="240" style={{ transform: `translateY(${Math.round((1 - fill) * 240)}px)` }} /></g>
      </svg>
      <img src="/icon.svg" alt="" />
      <span className="goods">{[...new Set(goods)].slice(-3).map((name) => <Art key={name} name={name} />)}</span>
      <img className="front" src="/icon.svg" alt="" />
    </span>
  );
}
