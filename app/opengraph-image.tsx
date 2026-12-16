import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/data";
import { FlowerSvg, brandColors } from "@/lib/brand-image";

export const revalidate = 3600;
export const alt = "Bloomy Creations";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const settings = await getSettings();
  const { primary, accent } = brandColors(settings.primary_color, settings.accent_color);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 48,
          padding: 80,
          background: `linear-gradient(135deg, #ffffff 0%, #fff4f8 60%, ${accent}55 100%)`,
        }}
      >
        <FlowerSvg size={260} primary={primary} accent={accent} />
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 84, fontWeight: 800, color: primary, lineHeight: 1 }}>{settings.store_name}</div>
          <div style={{ fontSize: 34, color: "#444", maxWidth: 700 }}>{settings.tagline}</div>
          <div
            style={{
              display: "flex",
              marginTop: 16,
              fontSize: 26,
              color: "#fff",
              background: primary,
              padding: "12px 28px",
              borderRadius: 999,
              alignSelf: "flex-start",
            }}
          >
            Order on Instagram @{settings.instagram_username}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
