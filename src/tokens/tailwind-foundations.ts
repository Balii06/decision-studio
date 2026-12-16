import { oklchToHex } from '../color/oklch';
import type { ColorScaleName } from '../types';
import { COLOR_STEPS } from '../types';

type OklchTuple = readonly [l: number, c: number, h: number];

// Tailwind CSS v4.3 default OKLCH palettes, converted to the closest sRGB
// colors for Figma's plugin color API. Brand palettes remain user-generated.
const PALETTES: Record<'neutral' | 'success' | 'warning' | 'error' | 'info', readonly OklchTuple[]> = {
  neutral: [
    [0.985, 0, 0], [0.970, 0, 0], [0.922, 0, 0], [0.870, 0, 0],
    [0.708, 0, 0], [0.556, 0, 0], [0.439, 0, 0], [0.371, 0, 0],
    [0.269, 0, 0], [0.205, 0, 0], [0.145, 0, 0],
  ],
  success: [
    [0.979, 0.021, 166.113], [0.950, 0.052, 163.051], [0.905, 0.093, 164.150],
    [0.845, 0.143, 164.978], [0.765, 0.177, 163.223], [0.696, 0.170, 162.480],
    [0.596, 0.145, 163.225], [0.508, 0.118, 165.612], [0.432, 0.095, 166.913],
    [0.378, 0.077, 168.940], [0.262, 0.051, 172.552],
  ],
  warning: [
    [0.987, 0.022, 95.277], [0.962, 0.059, 95.617], [0.924, 0.120, 95.746],
    [0.879, 0.169, 91.605], [0.828, 0.189, 84.429], [0.769, 0.188, 70.080],
    [0.666, 0.179, 58.318], [0.555, 0.163, 48.998], [0.473, 0.137, 46.201],
    [0.414, 0.112, 45.904], [0.279, 0.077, 45.635],
  ],
  error: [
    [0.971, 0.013, 17.380], [0.936, 0.032, 17.717], [0.885, 0.062, 18.334],
    [0.808, 0.114, 19.571], [0.704, 0.191, 22.216], [0.637, 0.237, 25.331],
    [0.577, 0.245, 27.325], [0.505, 0.213, 27.518], [0.444, 0.177, 26.899],
    [0.396, 0.141, 25.723], [0.258, 0.092, 26.042],
  ],
  info: [
    [0.977, 0.013, 236.620], [0.951, 0.026, 236.824], [0.901, 0.058, 230.902],
    [0.828, 0.111, 230.318], [0.746, 0.160, 232.661], [0.685, 0.169, 237.323],
    [0.588, 0.158, 241.966], [0.500, 0.134, 242.749], [0.443, 0.110, 240.790],
    [0.391, 0.090, 240.876], [0.293, 0.066, 243.157],
  ],
};

export function buildTailwindFoundationScales(): Partial<
  Record<ColorScaleName, Record<number, string>>
> {
  return Object.fromEntries(
    Object.entries(PALETTES).map(([name, colors]) => [
      name,
      Object.fromEntries(
        COLOR_STEPS.map((step, index) => [step, oklchToHex({
          l: colors[index][0],
          c: colors[index][1],
          h: colors[index][2],
        })]),
      ),
    ]),
  );
}
