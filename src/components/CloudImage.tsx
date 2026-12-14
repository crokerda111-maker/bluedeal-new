"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

const images: Record<string, string> = JSON.parse(process.env.NEXT_PUBLIC_BLUEDEAL_IMAGES || "{}");

export default function CloudImage({ src, alt, onError, ...props }: Omit<ImageProps, "src"> & { src: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const published = Object.hasOwn(images, src) ? images[src] : undefined;
  const cdn = failed === src ? undefined : published;

  return <Image {...props} src={cdn || src} alt={alt}
    unoptimized={!!published || props.unoptimized}
    referrerPolicy={cdn ? "no-referrer" : props.referrerPolicy}
    onError={cdn ? () => setFailed(src) : onError} />;
}
