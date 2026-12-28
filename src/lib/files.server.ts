import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { del, get, put } from "@vercel/blob";
import {
  DOCUMENT_MIME_TO_EXT,
  IMAGE_MIME_TO_EXT,
  isValidUploadPath,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_BYTES,
  resolveUploadMime,
  type UploadKind,
  UploadError,
} from "./files";
import { s3Request } from "./s3.server";

// Almacenamiento de subidas con tres drivers tras el mismo contrato (en la BD
// se persiste siempre el pathname relativo, p. ej. "orders/ckxyz.jpg"):
// - Vercel Blob cuando hay BLOB_READ_WRITE_TOKEN (producción/previews).
// - S3 compatible si hay S3_ENDPOINT y no hay token de Vercel.
// - Disco local (UPLOAD_DIR, ./uploads por defecto) sin token: desarrollo
//   offline sin depender de servicios de Vercel.

function hasBlobToken(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

// Modo de acceso del store de Blob: los stores clásicos son públicos, pero los
// nuevos pueden crearse privados y el SDK exige que cada operación coincida
// con el modo real. Se asume "public" y, si el store contesta que es del otro
// tipo, se cambia y se memoriza para el resto del proceso. Da igual el modo:
// el cliente solo ve /api/files, que aplica el control de acceso fino.
type BlobAccess = "public" | "private";
let blobAccess: BlobAccess | undefined;
let accessProbe: Promise<BlobAccess> | undefined;

function isWrongAccessError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /access on a (public|private) store/i.test(error.message)
  );
}

async function withStoreAccess<T>(
  operation: (access: BlobAccess) => Promise<T>,
): Promise<T> {
  // Cada llamada reintenta según SU primer intento, aunque haya otras en vuelo.
  let access = blobAccess ?? "public";
  let result: T;
  try {
    result = await operation(access);
  } catch (error) {
    if (!isWrongAccessError(error)) throw error;
    access = access === "public" ? "private" : "public";
    result = await operation(access);
  }
  blobAccess = access;
  return result;
}

/** Solo hace falta sondear para la subida directa si aún no hubo lecturas
 * o escrituras correctas. Las subidas en paralelo comparten la misma sonda. */
export async function getBlobAccess(): Promise<BlobAccess> {
  if (!hasBlobToken()) return "public";
  if (blobAccess) return blobAccess;
  accessProbe ??= withStoreAccess(async (access) => {
    const path = `_probe_${randomUUID()}.txt`;
    await put(path, "probe", { access, addRandomSuffix: false });
    await del(path);
    return access;
  })
    .catch((): BlobAccess => blobAccess ?? "public")
    .finally(() => { accessProbe = undefined; });
  return accessProbe;
}

// Solo recibe rutas relativas generadas o validadas. El volumen se monta
// en ejecución, por lo que Turbopack no debe rastrear sus ficheros.
function diskPath(relPath: string): string {
  return `${process.env.UPLOAD_DIR || "./uploads"}/${relPath}`;
}

/**
 * Sube un fichero con nombre generado (nunca el nombre original) dentro de la
 * subcarpeta del tipo. Devuelve el pathname relativo, p. ej. "orders/ckxyz.jpg"
 * — es lo que se persiste en la BD.
 */
export async function saveUpload(kind: UploadKind, file: File): Promise<string> {
  // Algunos navegadores/OS mandan File.type vacío o con parámetros (drag&drop,
  // PDFs locales): se infiere del nombre antes de dar el fichero por no válido.
  const mime = resolveUploadMime(file);

  const isImage = mime in IMAGE_MIME_TO_EXT;
  const isDocument = mime in DOCUMENT_MIME_TO_EXT;

  if (!isImage && !isDocument) {
    throw new UploadError(
      `«${file.name || "fichero"}» no es un tipo admitido (${mime || "tipo no reconocido"}). `
        + "Imágenes: JPG/PNG/WEBP/GIF · documentos de patrón: PDF/DOCX/HTML.",
    );
  }
  // Los documentos (PDF/DOCX) solo tienen sentido en la biblioteca de patrones.
  if (isDocument && kind !== "patterns") {
    throw new UploadError(
      "Solo se admiten documentos (PDF/DOCX/HTML) en la biblioteca de patrones",
    );
  }
  const maxBytes = isImage ? MAX_IMAGE_BYTES : MAX_DOCUMENT_BYTES;
  if (file.size > maxBytes) {
    throw new UploadError(
      `«${file.name}» ocupa ${(file.size / 1024 / 1024).toFixed(1)} MB `
        + `(máx. ${Math.round(maxBytes / 1024 / 1024)} MB)`,
    );
  }

  const ext = isImage ? IMAGE_MIME_TO_EXT[mime] : DOCUMENT_MIME_TO_EXT[mime];
  const relPath = `${kind}/${randomUUID()}${ext}`;

  if (hasBlobToken()) {
    // El UUID ya hace la URL del blob no adivinable; el control de acceso fino
    // (sesión para documentos de patrones y fotos de compra) lo aplica
    // /api/files, la única URL que ve el cliente.
    await withStoreAccess((access) =>
      put(relPath, file, {
        access,
        addRandomSuffix: false,
        contentType: mime,
        cacheControlMaxAge: 31536000,
      }),
    );
  } else if (process.env.S3_ENDPOINT) {
    await s3Request("PUT", relPath, { file, mime });
  } else {
    await mkdir(diskPath(kind), { recursive: true });
    await writeFile(diskPath(relPath), Buffer.from(await file.arrayBuffer()));
  }

  return relPath;
}

/**
 * Devuelve el contenido de un fichero subido (stream con Blob, bytes con
 * disco) o null si el pathname es inválido o no existe.
 */
export async function readUpload(
  relPath: string,
): Promise<ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer> | null> {
  if (!isValidUploadPath(relPath)) return null;

  if (hasBlobToken()) {
    // get() usa hosts distintos según el modo. En un arranque en frío un
    // store privado puede devolver 404 en el host público, sin el error
    // explícito de put(). Solo una lectura correcta confirma el modo.
    const knownAccess = blobAccess;
    let access: BlobAccess = knownAccess ?? "public";
    let result;
    try {
      result = await get(relPath, { access });
    } catch (error) {
      if (knownAccess || !isWrongAccessError(error)) throw error;
    }
    if (!result && !knownAccess) {
      access = "private";
      result = await get(relPath, { access });
    }
    if (result) blobAccess = access;
    return result?.stream ?? null;
  }

  if (process.env.S3_ENDPOINT) return s3Request("GET", relPath);

  try {
    const bytes = await readFile(/* turbopackIgnore: true */ diskPath(relPath));
    return new Uint8Array(bytes);
  } catch {
    return null;
  }
}

/**
 * Borra un fichero subido a partir de su pathname relativo. Ignora rutas
 * nulas, inválidas o ya inexistentes: borrar es best-effort (evita ficheros
 * huérfanos al eliminar/reemplazar) y nunca debe tumbar la operación principal.
 */
export async function deleteUpload(
  relPath: string | null | undefined,
): Promise<void> {
  if (!relPath || !isValidUploadPath(relPath)) return;
  try {
    if (hasBlobToken()) {
      // del() acepta el pathname y es idempotente (borrar algo ausente no falla).
      await del(relPath);
    } else if (process.env.S3_ENDPOINT) {
      await s3Request("DELETE", relPath);
    } else {
      await unlink(diskPath(relPath));
    }
  } catch {
    // fichero ausente o fallo puntual del almacenamiento: no es un error fatal
  }
}
