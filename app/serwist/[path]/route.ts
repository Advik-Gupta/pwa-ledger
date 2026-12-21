import { createSerwistRoute } from "@serwist/turbopack";

const revision = crypto.randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "sw.ts",
  useNativeEsbuild: true,
  additionalPrecacheEntries: [{ url: "/", revision }],
  globPatterns: [".next/static/**/*.{js,css,html,ico,png,svg,webp,woff2,json,webmanifest}", "public/**/*"],
  globIgnores: ["public/splash/**", "public/landing/**"],
  maximumFileSizeToCacheInBytes: 20 * 1024 * 1024,
});
