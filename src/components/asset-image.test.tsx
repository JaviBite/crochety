// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AssetImage } from "./asset-image";

const file = "123e4567-e89b-42d3-a456-426614174000.jpg";
const src = `/api/files/orders/${file}`;

describe("AssetImage", () => {
  it("ofrece variantes de la foto y el ancho de la galería", () => {
    render(<AssetImage alt="Rana" src={src} displaySize="50vw" />);
    const img = screen.getByRole("img");
    expect(img.getAttribute("srcset")).toContain("/_next/image?");
    expect(img).toHaveAttribute("sizes", "50vw");
    expect(img).toHaveAttribute("loading", "lazy");
  });

  it.each([
    `/api/files/expenses/${file}`,
    `/api/files/patterns/${file}.pdf`,
    "blob:local", "data:image/jpeg;base64,abc", "https://example.com/image.jpg",
  ])("conserva directamente %s", (source) => {
    render(<AssetImage alt="Foto" src={source} displaySize={48} />);
    expect(screen.getByRole("img")).toHaveAttribute("src", source);
    expect(screen.getByRole("img")).not.toHaveAttribute("srcset");
  });

  it("si falla la miniatura prueba el original, después el icono y recupera al cambiar", () => {
    const { rerender } = render(<AssetImage alt="Rana" src={src} displaySize={48} />);
    expect(screen.getByRole("img").getAttribute("srcset")).toContain(" 2x");
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("img")).toHaveAttribute("src", src);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("img").tagName).toBe("DIV");
    rerender(<AssetImage alt="Rana" src={src.replace("orders", "materials")} displaySize={48} />);
    expect(screen.getByRole("img")).toHaveAttribute("srcset");
  });
});
