import { createSerwistRoute } from "@serwist/turbopack";

const revision = crypto.randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "sw.ts",
  useNativeEsbuild: true,
  additionalPrecacheEntries: [{ url: "/", revision }],
  globIgnores: ["public/splash/**"],
  maximumFileSizeToCacheInBytes: 20 * 1024 * 1024,
});
