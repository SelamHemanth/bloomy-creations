import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/data";
import { FlowerSvg, brandColors } from "@/lib/brand-image";
import { resolveImageSrc } from "@/lib/local/media";

export const revalidate = 3600;
export const contentType = "image/png";

export function generateImageMetadata() {
  return [
    { id: "32", size: { width: 32, height: 32 }, contentType },
    { id: "192", size: { width: 192, height: 192 }, contentType },
    { id: "512", size: { width: 512, height: 512 }, contentType },
  ];
}

export default async function Icon({ id }: { id: Promise<string> | string }) {
  const size = Number(await id) || 192;
  const settings = await getSettings();
  const { primary, accent } = brandColors(settings.primary_color, settings.accent_color);
  const inner = Math.round(size * 0.78);
  const logo = settings.logo_url ? await resolveImageSrc(settings.logo_url) : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          borderRadius: size <= 32 ? 6 : 0,
        }}
      >
        {logo ? (
          <img src={logo} width={inner} height={inner} style={{ borderRadius: inner / 2, objectFit: "cover" }} alt="" />
        ) : (
          <FlowerSvg size={inner} primary={primary} accent={accent} />
        )}
      </div>
    ),
    { width: size, height: size },
  );
}
