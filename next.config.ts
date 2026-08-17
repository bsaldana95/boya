import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname),
  },
  // PGlite (solo desarrollo local) no debe empaquetarse en el server bundle
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
