import { PrismaPg } from "@prisma/adapter-pg";

// El cliente se genera para el proveedor de cada imagen. La rama SQLite
// carga su binario solo en el contenedor local, nunca al arrancar en Neon.
export function createAdapter(url: string | undefined) {
  if (url?.startsWith("file:")) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaLibSql } = require("@prisma/adapter-libsql") as typeof import("@prisma/adapter-libsql");
    return new PrismaLibSql({ url });
  }
  return new PrismaPg({ connectionString: url });
}
