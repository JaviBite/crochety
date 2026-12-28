// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { expect, it } from "vitest";
import es from "../../../messages/es.json";
import { PatternImages } from "./pattern-images";

it("carga una sola página al abrir y permite navegar y consultar el original", async () => {
  const user = userEvent.setup();
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <PatternImages paths={["patterns/1.jpg", "patterns/2.jpg"]} title="Rana" className="" />
    </NextIntlClientProvider>,
  );
  expect(screen.queryByRole("img")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Ver imágenes (2)" }));
  expect(screen.getByRole("img")).toHaveAttribute("src", "/api/files/patterns/1.jpg");
  expect(screen.getByRole("button", { name: "Imagen anterior" })).toBeDisabled();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("img")).toHaveAttribute("src", "/api/files/patterns/2.jpg");
  expect(screen.getByRole("link")).toHaveAttribute("href", "/api/files/patterns/2.jpg");
  expect(screen.getByRole("button", { name: "Imagen siguiente" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Imagen anterior" }));
  expect(screen.getByRole("img")).toHaveAccessibleName("Rana · Imagen 1 de 2");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("img")).toBeNull();
});
