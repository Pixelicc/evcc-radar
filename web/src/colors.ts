export type PaletteColor = {
  hex: string;
  rgb: string;
};

export const COLORS = {
  green: { hex: "#0fdd41", rgb: "15, 221, 65" },
  darkGreen: { hex: "#076f20", rgb: "7, 111, 32" },
  orange: { hex: "#ff9000", rgb: "255, 144, 0" },
  yellow: { hex: "#faf000", rgb: "250, 240, 0" },
  navy: { hex: "#1c2445", rgb: "28, 36, 69" },
} as const satisfies Record<string, PaletteColor>;

export type ColorName = keyof typeof COLORS;

export const rgba = (color: PaletteColor, alpha: number): string =>
  `rgba(${color.rgb}, ${alpha})`;
