const FALLBACK_IMAGE = `${process.env.PUBLIC_URL || ""}/store-images/rootstock.png`;

export function storeImageSrc(imagePath) {
  if (!imagePath || typeof imagePath !== "string") {
    return FALLBACK_IMAGE;
  }

  const trimmed = imagePath.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }

  const withoutRelativePrefix = trimmed.replace(/^\.\//, "").replace(/^\.\.\//, "");
  if (withoutRelativePrefix.startsWith("/")) {
    return withoutRelativePrefix;
  }
  if (withoutRelativePrefix.startsWith("store-images/")) {
    return `${process.env.PUBLIC_URL || ""}/${withoutRelativePrefix}`;
  }

  return trimmed;
}

export function storeImageFallback() {
  return FALLBACK_IMAGE;
}
