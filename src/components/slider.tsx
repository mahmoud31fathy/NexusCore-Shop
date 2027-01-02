"use client";

import { Children, type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "./art";
import { useT } from "./prefs";

/** Moves to the next child by itself, and stops while someone touches, points at or tabs through it. */
export function Slider({ label, children }: { label: string; children: ReactNode }) {
  const t = useT();
  const track = useRef<HTMLDivElement>(null);
  const held = useRef(false);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const slides = Children.toArray(children);
  const count = slides.length;
  // Left of the first slide in Arabic, right of it in English.
  const go = (i: number) => {
    const box = track.current!;
    const [first, to] = [box.children[0], box.children[i]] as HTMLElement[];
    box.scrollTo({ left: to.offsetLeft - first.offsetLeft });
  };
  useEffect(() => {
    if (!playing || count < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => held.current || document.hidden || go((at + 1) % count), 5000);
    return () => clearInterval(id);
  }, [at, playing, count]);
  const hold = () => { held.current = true; };
  const release = () => { held.current = false; };
  return (
    <section className="slider" aria-roledescription="carousel" aria-label={label} onPointerEnter={hold} onPointerLeave={release} onPointerCancel={release} onFocus={hold} onBlur={release}>
      <div className="slides" ref={track} onScroll={(e) => setAt(Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth))}>{slides}</div>
      {count > 1 && (
        <div className="dots">
          {slides.map((_, i) => <button key={i} aria-label={t("الإعلان {0} من {1}", i + 1, count)} aria-current={i === at || undefined} onClick={() => go(i)}><i /></button>)}
          <button className="play" aria-label={t(playing ? "إيقاف التحريك" : "تشغيل التحريك")} onClick={() => setPlaying(!playing)}><Icon name={playing ? "pause" : "play"} size={16} /></button>
        </div>
      )}
    </section>
  );
}
