import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/data";
import { FlowerSvg, brandColors } from "@/lib/brand-image";

export const revalidate = 3600;
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  const settings = await getSettings();
  const { primary, accent } = brandColors(settings.primary_color, settings.accent_color);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff" }}>
        <FlowerSvg size={140} primary={primary} accent={accent} />
      </div>
    ),
    size,
  );
}
