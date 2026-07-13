/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep pg / Prisma out of the bundler so their full dependency trees (e.g.
  // pg-types) are traced into the Lambda instead of a broken partial bundle.
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg"],
  // The Prisma client is generated to a non-standard path; ensure all of it
  // (including the query-compiler wasm) is included in the server output.
  outputFileTracingIncludes: {
    "/**": ["./lib/generated/prisma/**/*"],
  },
};

export default nextConfig;
