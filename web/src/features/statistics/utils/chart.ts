// The numbers behind the charts. Pure functions.

/** Round values for the axis, from 0 to at least `max`: 730 → [0, 200, 400, 600, 800]. */
export function axisTicks(max: number): number[] {
  if (max <= 0) return [0]
  const rough = max / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((s) => s >= rough) ?? 10 * power
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}

/** Shows at most `most` labels under the columns, always with the last one. */
export function showsLabel(index: number, count: number, most: number): boolean {
  return (count - 1 - index) % Math.ceil(count / most) === 0
}

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
