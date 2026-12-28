import "server-only";
import { AwsClient } from "aws4fetch";

// Bucket privado, direccionamiento por ruta (endpoint/bucket/objeto).
// Las credenciales y la respuesta del proveedor se quedan en el servidor.
export async function s3Request(
  method: "PUT" | "GET" | "DELETE",
  path: string,
  upload?: { file: File; mime: string },
) {
  const {
    S3_ENDPOINT: endpoint, S3_BUCKET: bucket, S3_REGION: region,
    S3_ACCESS_KEY_ID: accessKeyId, S3_SECRET_ACCESS_KEY: secretAccessKey,
  } = process.env;
  if (!endpoint || !bucket || !region || !accessKeyId || !secretAccessKey) {
    throw new Error("Configuración S3 incompleta");
  }

  const client = new AwsClient({ service: "s3", region, accessKeyId, secretAccessKey, retries: 1 });
  const url = `${endpoint.replace(/\/+$/, "")}/${encodeURIComponent(bucket)}/${path}`;
  const response = await client.fetch(url, {
    method,
    redirect: "error",
    ...(upload && {
      body: await upload.file.arrayBuffer(),
      headers: { "Content-Type": upload.mime },
    }),
  });
  if (method === "GET" && response.status === 404) return null;
  if (!response.ok) throw new Error(`S3 ${method}: HTTP ${response.status}`);
  return response.body;
}
