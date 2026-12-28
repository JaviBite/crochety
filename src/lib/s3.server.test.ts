import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteUpload, readUpload, saveUpload } from "./files.server";

describe("almacenamiento S3", () => {
  const request = vi.fn<typeof fetch>();
  beforeEach(() => {
    request.mockReset();
    vi.stubGlobal("fetch", request);
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.stubEnv("S3_ENDPOINT", "https://objects.example.org/");
    vi.stubEnv("S3_BUCKET", "taller");
    vi.stubEnv("S3_REGION", "eu-west-1");
    vi.stubEnv("S3_ACCESS_KEY_ID", "test");
    vi.stubEnv("S3_SECRET_ACCESS_KEY", "example");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("firma altas, lecturas y borrados sin cambiar los pathnames de la BD", async () => {
    request.mockResolvedValueOnce(new Response())
      .mockResolvedValueOnce(new Response("foto"))
      .mockResolvedValueOnce(new Response());
    const path = await saveUpload("orders", new File(["foto"], "foto.jpg"));
    expect(path).toMatch(/^orders\/[a-f0-9-]+\.jpg$/);
    expect(await new Response(await readUpload(path)).text()).toBe("foto");
    await deleteUpload(path);
    const calls = request.mock.calls.map(([req]) => req as Request);
    expect(calls.map((req) => req.method)).toEqual(["PUT", "GET", "DELETE"]);
    for (const req of calls) {
      expect(req.url).toBe(`https://objects.example.org/taller/${path}`);
      expect(req.headers.get("authorization")).toContain("AWS4-HMAC-SHA256");
    }
    expect(calls[0].headers.get("content-type")).toBe("image/jpeg");
  });

  it("distingue ausencias de errores y rechaza rutas ajenas", async () => {
    const path = "patterns/123e4567-e89b-42d3-a456-426614174000.jpg";
    expect(await readUpload("../x")).toBeNull();
    expect(request).not.toHaveBeenCalled();
    request.mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }));
    expect(await readUpload(path)).toBeNull();
    await expect(readUpload(path)).rejects.toThrow("HTTP 403");
    vi.stubEnv("S3_SECRET_ACCESS_KEY", "");
    await expect(readUpload(path)).rejects.toThrow("incompleta");
  });
});
