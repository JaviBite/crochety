import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "./route";

const { auth, readUpload } = vi.hoisted(() => ({ auth: vi.fn(), readUpload: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/files.server", () => ({ readUpload }));

const id = "123e4567-e89b-42d3-a456-426614174000";
function request(...path: string[]) {
  return GET(new Request("http://localhost/api/files"), { params: Promise.resolve({ path }) });
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue(null);
  readUpload.mockResolvedValue(new Uint8Array([0]));
});

it("una miniatura pública no requiere sesión y sigue siendo inmutable", async () => {
  const response = await request("patterns", `${id}.jpg`);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("s-maxage=31536000");
  expect(auth).not.toHaveBeenCalled();
});

it("solo lee documentos y recibos después de autorizar una ruta válida", async () => {
  expect((await request("patterns", `${id}.pdf`)).status).toBe(401);
  expect((await request("expenses", `${id}.jpg`)).status).toBe(401);
  expect((await request(`expenses/${id}.jpg`)).status).toBe(404);
  expect(readUpload).not.toHaveBeenCalled();
  auth.mockResolvedValue({ user: { id: "a" } });
  const result = await request("patterns", `${id}.html`);
  expect(result.headers.get("content-disposition")).toBe("attachment");
  expect(result.headers.get("cache-control")).toContain("private");
  expect(result.headers.get("x-content-type-options")).toBe("nosniff");
});
