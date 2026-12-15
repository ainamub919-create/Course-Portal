"use client";

import { useState, useEffect } from "react";

/**
 * SafeImage — renders an <img> with automatic fallback when the image
 * fails to load (e.g. 404 or broken external URL), preventing broken
 * browser image placeholders from appearing in the UI.
 */
export function SafeImage({
  src,
  alt = "",
  className,
  fallback = null,
}: {
  src: string | null | undefined;
  alt?: string;
  className?: string;
  fallback?: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
