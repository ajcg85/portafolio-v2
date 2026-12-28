export default function manifest() {
  return { name: "Kordanza", short_name: "Kordanza", start_url: "/", display: "standalone", background_color: "#17181C", theme_color: "#17181C",
    icons: [{ src: "/icono-192.png", sizes: "192x192", type: "image/png" }, { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" }, { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
