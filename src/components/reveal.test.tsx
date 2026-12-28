// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Reveal } from "./reveal";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("muestra la primera pantalla sin esperar al observador y anima el resto una sola vez", () => {
  const observe = vi.fn();
  const unobserve = vi.fn();
  const disconnect = vi.fn();
  type Callback = (entries: Pick<IntersectionObserverEntry, "target" | "isIntersecting">[]) => void;
  let onIntersect: Callback;
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: Callback) { onIntersect = callback; }
    observe = observe;
    unobserve = unobserve;
    disconnect = disconnect;
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, this.textContent === "Portada" ? 0 : window.innerHeight);
  });
  const { unmount } = render(
    <Reveal><div>Portada</div><div>Flor</div><div>Rana</div></Reveal>,
  );
  expect(screen.getByText("Portada")).not.toHaveClass("reveal-pending");
  expect(observe).toHaveBeenCalledTimes(2);
  const tile = screen.getByText("Flor");
  expect(tile).toHaveClass("reveal-pending");
  onIntersect!([{ target: tile, isIntersecting: true }]);
  expect(tile).toHaveClass("reveal-visible");
  expect(unobserve).toHaveBeenCalledWith(tile);
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});

it("respeta la preferencia de movimiento reducido", () => {
  const observer = vi.fn();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal("IntersectionObserver", observer);
  render(<Reveal><div>Portada</div></Reveal>);
  expect(observer).not.toHaveBeenCalled();
  expect(screen.getByText("Portada")).not.toHaveClass("reveal-pending");
});
