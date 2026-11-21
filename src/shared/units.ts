export function wToKw(watts: number): number {
  return watts / 1000;
}

export function kwToMw(kw: number): number {
  return kw / 1000;
}

export function kwhToGwh(kwh: number): number {
  return kwh / 1_000_000;
}
