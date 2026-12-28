import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // Build autocontenida para la imagen Docker self-hosted (deploy/README.md).
  // Solo el Dockerfile define DOCKER_BUILD: el deploy de Vercel no cambia.
  ...(process.env.DOCKER_BUILD === "1" ? { output: "standalone" as const } : {}),
  // Módulo nativo (binarios .node) usado por unpdf para rasterizar PDFs
  // escaneados: no debe empaquetarse, se carga externo en el servidor.
  serverExternalPackages: ["@napi-rs/canvas", "@prisma/adapter-libsql"],
  // El cliente PostgreSQL no usa los binarios nativos de SQLite. Evitar
  // incluirlos en cada función de Vercel al rastrear el adaptador común.
  outputFileTracingExcludes: process.env.DATABASE_URL?.startsWith("file:")
    ? {}
    : {
        "/*": [
          "./node_modules/@libsql/**/*",
          "./node_modules/libsql/**/*",
          "./node_modules/@prisma/adapter-libsql/**/*",
        ],
      },
  images: {
    // Solo fotos públicas e inmutables. Nunca mandar al optimizador un
    // documento, una foto de gasto o una URL con parámetros.
    localPatterns: ["orders", "patterns", "materials"].flatMap((kind) =>
      ["jpg", "jpeg", "png", "webp"].map((ext) => ({
        pathname: `/api/files/${kind}/*.${ext}`,
        search: "",
      })),
    ),
    deviceSizes: [320, 480, 640, 960, 1280, 1920],
    imageSizes: [48, 96, 192, 256],
  },
  experimental: {
    serverActions: {
      // Fotos (materiales/pedidos) e imágenes del extractor IA viajan en la
      // action; 4 MB queda bajo el tope de 4,5 MB de las funciones de Vercel.
      // Los ficheros grandes (PDFs de patrones) van aparte por /api/uploads.
      bodySizeLimit: "4mb",
    },
  },
};

export default withNextIntl(nextConfig);
