// app/manifest.ts  (needed for iPhone notifications)
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TheSpFood",
    short_name: "TheSpFood",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [{ src: "/logo.png", sizes: "any", type: "image/png" }],
  };
}