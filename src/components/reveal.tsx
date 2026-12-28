"use client";

import { useEffect, useRef, type ComponentProps } from "react";

// La primera pantalla se ve ya en el HTML. Un solo observador anima el
// resto al hacer scroll sin esperar a hidratar un componente por foto.
export function Reveal({ children, ...props }: ComponentProps<"section">) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = ref.current;
    if (
      !section ||
      !window.IntersectionObserver ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.replace("reveal-pending", "reveal-visible");
          observer.unobserve(entry.target);
        }
      }
    });
    const belowFold = Array.from(section.children).filter(
      (tile) => tile.getBoundingClientRect().top >= window.innerHeight,
    );
    for (const tile of belowFold) {
      tile.classList.add("reveal-pending");
      observer.observe(tile);
    }
    return () => {
      observer.disconnect();
      for (const tile of belowFold) {
        tile.classList.remove("reveal-pending", "reveal-visible");
      }
    };
  }, [children]);

  return <section ref={ref} {...props}>{children}</section>;
}
