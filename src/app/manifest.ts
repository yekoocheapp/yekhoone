import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "یه خونه | سامانه هوشمند املاک و نقشه سراسر ایران",
    short_name: "یه خونه",
    description:
      "اپلیکیشن هوشمند معاملات مسکن، تهاتر، مشارکت در ساخت و اطلس نقشه پلاک‌به‌پلاک در ۳۱ استان ایران",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    dir: "rtl",
    lang: "fa",
    background_color: "#020617",
    theme_color: "#020617",
    categories: ["business", "lifestyle", "navigation"],
    icons: [
      {
        src: "/logo.jpg",
        sizes: "192x192",
        type: "image/jpeg",
        purpose: "any",
      },
      {
        src: "/logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "اطلس نقشه هوشمند",
        short_name: "نقشه",
        url: "/map",
      },
      {
        name: "ثبت ملک یا درخواست",
        short_name: "ثبت ملک",
        url: "/submit-property",
      },
    ],
  };
}
