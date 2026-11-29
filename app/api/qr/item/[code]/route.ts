import QRCode from "qrcode";
import { APP_URL } from "@/lib/env";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const target = `${APP_URL}/assets/${encodeURIComponent(code)}`;

  const png = await QRCode.toBuffer(target, {
    type: "png",
    width: 512,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#1D4FA3", light: "#FFFFFF" },
  });

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
