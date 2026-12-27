function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const isHexColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

/** Black or white, whichever is easier to read on a customer's brand colour. */
export function readableOn(hex: string) {
  if (!isHexColor(hex)) return "#ffffff";
  const l = luminance(hex);
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0623 ? "#ffffff" : "#13212b";
}
