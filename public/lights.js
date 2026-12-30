// The translucent discs drift behind the lettering, but in front of the
// paper and sky. Measurements in the 1920-wide source use the first frame
// of the festival as t = 0. Each path wraps only while completely offscreen.
// Radius, centre at t = 0, displacement per frame, RGB ink and opacity.
// A light moving towards the viewer also has a change in depth per frame.
const discs = [
  [99.22, 419.96, 357.06, -23.618, -13.85, [203, 229, 70], .069, .001814],
  [69.7, 419.3, 162.6, 2.503, 1.928, [201, 47, 31], .072, -.001301],
  [55.57, 570.32, 322.9, -2.379, -1.588, [34, 18, 181], .072, -.000239],
  [26.23, 604.3, 670, 4.403, 5.91, [125, 26, 124], .072, -.000255],
  [17.5, 244.61, 682, .672, 2.092, [114, 9, 121], .072, -.00168],
  [54.2, 1653.11, 667.71, -5.915, -7.973, [17, 7, 137], .072, -.003399],
  [58.7, 1527.5, 844.1, -4.323, -3.577, [24, 69, 73], .072, -.001362, 12],
  [8.75, 1187.77, 838.96, .90142, .76222, [113, 25, 188], .07, -.00167],
  [158.04, 564.54, 980.61, -29.067, -7.412, [209, 124, 200], .076, .008298],
  [40.81, 1207.34, 396.77, -22.334, -22.615, [115, 13, 105], .069, .007692],
  [56.9, 192, 99.68, 3.608, 4.577, [55, 116, 103], .072, -.001781],
  [21.4, 917, 1010, .854, 1.04, [122, 130, 82], .072, -.00085],
  [7.5, 994.75, 781.9, .667, .64, [131, 108, 78], .072, -.00208],
  // This small pink disc clears the lettering and passes the blue pupil
  // in both episodes. Several lights graze the top of the opening shot.
  [13.59, -12, -150.88, 6.431, 10.318, [164, 108, 161], .074, .001835],
  [53.66, 706.56, 80.15, -15.912, -14.086, [69, 33, 195], .074, -.001015, 12],
  [79.04, 1119.87, -26.72, -2.283, -2.961, [59, 38, 186], .082, 0, 12],
  [65.36, 1806.31, 410.31, -1.705, -4.245, [59, 54, 156], .074, .000358, 12],
  [21.59, 720.71, -3.58, -3.91, -3.744, [124, 3, 98], .074, .0025, 12],
  [43.53, 533.51, -27.47, 2.051, .602, [45, 151, 52], .074, -.0022, 12],
  [18.72, 247.46, -37.63, 12.128, 6.417, [141, 193, 140], .074, -.0065, 12],
  [5.77, 544.53, 863.85, .906, 1.649, [166, 96, 101], .074, -.0001, 12],
  [76.59, 205.49, 1547.08, 1.1, 7.96, [76, 197, 77], .074, .00118],
  [78.45, 496.6, 1965.35, 1.67, 6.83, [33, 193, 19], .078, -.000295],
  [51, 455, 1858, 2, 8.28, [123, 75, 58], .072],
  [40, 727, 1819, -10.06, 2.23, [61, 185, 201], .074],
  [129.66, 1601, 1558.66, -8.35, 2.31, [207, 216, 99], .069, .004495, 12],
  [121.6, 1468.63, 1554.57, -2.5, .56, [72, 59, 150], .073, .00165, 12],
  [94.54, 1664.46, 1870.11, -11.6, 10.22, [39, 4, 164], .069, .005013],
  [68.48, 2025.31, 1300.57, -10.37, -5.94, [51, 65, 123], .074, .001493, 12],
  // Enters from the far right, disappearing behind the 4 before
  // crossing the gap between the two numerals.
  [78.53, 3136.54, 2583.45, -18.31, -23.133, [54, 113, 21], .074, -.002785, 12],
  [50.52, 2685.89, 1924.76, -16.571, -17.333, [99, 157, 80], .074, -.001525, 12],
  [68.66, 2161.76, 1329.51, -1.89118, -3.61622, [69, 146, 172], .074, .007238, 12],
  // The green lights are visible through gaps in the paper rolls
  // and on either side of the navigation strip as the page scrolls.
  [64.23, 3036.03, 1678.8, -30.748, -10.302, [89, 226, 102], .074, -.006537, 12],
  [29.6, 2412.56, 1220.46, -16.254, 13.061, [142, 240, 124], .074, .000953, 12],
  [20.74, 1427.34, 1616.03, -13.098, 3.808, [155, 66, 92], .074, -.001608, 12],
  [66.34, 1640.73, 2581.33, -.308, 2.32, [40, 105, 88], .074, 0, 12],
  // Smaller lights cross the gap beneath the menu, then pass behind the
  // translucent welcome panel and the two animated column headings.
  [37.33, 622.64, 1031.74, .865, 1.591, [57, 77, 172], .074, -.001068],
  [67.79, 1348.51, 1147.05, -6.775, -2, [183, 88, 31], .074, -.002443, 12],
  [61.31, 1756.53, 1124.45, -1.142, -.694, [22, 96, 126], .074, -.000867, 12],
  [42, 841, 1068, 1.2, 1.88, [84, 29, 202], .074, -.002, 12],
  [20.65, 558.27, 1337.11, -3.85, -.152, [109, 50, 50], .074, -.001373, 12],
  [14.14, 1865.72, 1471.54, -8.937, 2.108, [173, 225, 102], .074, -.002433, 12],
  [19.49, 1011.51, 1571.96, .472, .793, [73, 206, 54], .074, -.000657, 12],
  [32.6, 1613.05, 1585.33, 5.013, 5.339, [48, 5, 124], .078, -.000374, 12],
  [17, 844.79, 1606.97, -.595, .131, [100, 164, 155], .074, -.001449, 12],
  [17.7, 1574.48, 1624.64, -1.552, .59, [126, 22, 131], .074, -.00222, 12],
  [21.56, 1002.36, 1637.52, -1.563, .333, [110, 245, 102], .074, -.001303, 12],
  [33.56, 818.75, 1670.4, .771, 2.058, [210, 94, 96], .074, -.003279, 12],
  [46.83, 811.57, 1707.37, -2.589, .492, [98, 189, 150], .074, -.003293, 12],
];

export const lights = discs.map(([r, x, y, vx, vy, ink, opacity, depth = 0, episode]) => {
  // The final insert starts at exposure 113 and lasts 48 frames. The
  // small purple disc behind the walking pupil is still receding then.
  const lastFrame = episode === 12 ? 130 : 160;
  // Stop enlarging a light as soon as its trailing edge has passed the
  // top or the left of the page, before the projection reaches the eye.
  const exit = (p, speed) => depth > 0 && speed < 0
    ? Math.ceil((p + r) / (p * depth - speed)) : lastFrame;
  const through = Math.min(lastFrame, exit(x, vx), exit(y, vy));
  // Project the centre and radius together so the light grows faster
  // as it approaches. The extraction script uses this same projection.
  function at(t) {
    // Beyond the observed interval continue along the tangent, so the
    // projection never passes through the camera when the loop repeats.
    const sample = Math.min(through, Math.max(0, t));
    const scale = 1 / (1 - depth * sample);
    const distance = (sample + (t - sample) * scale) * scale;
    return { x: x + vx * distance, y: y + vy * distance, scale };
  }
  const endScale = at(through).scale;
  const travel = (p, speed, length) => {
    const first = (-r - p) / speed;
    const last = (length + r - p) / speed;
    // A light that leaves early mustn't re-enter during the same shot.
    if (!depth) return [Math.min(0, first, last), Math.max(lastFrame, first, last)];
    const edge = speed < 0 ? -r * endScale : length + r * endScale;
    const end = through + (edge - p - speed * through * endScale) / (speed * endScale ** 2);
    return [Math.min(0, first, last), Math.max(lastFrame, end)];
  };
  const [left, right] = travel(x, vx, 1920);
  const [top, bottom] = travel(y, vy, 2646);
  const from = Math.floor(Math.max(left, top)) - 1;
  const to = Math.ceil(Math.min(right, bottom)) + 1;
  // WAAPI interpolates linearly between samples. Subdivide a curved
  // path until even the rim moves less than a fifth of a pixel away
  // from the projection. Straight stretches only need their endpoints.
  const samples = [];
  function project(start, end) {
    if (end - start > 1) {
      const mid = (depth > 0 ? Math.ceil : Math.floor)((start + end) / 2);
      const a = at(start), b = at(end), m = at(mid);
      const weight = (mid - start) / (end - start);
      const offset = key => m[key] - a[key] - (b[key] - a[key]) * weight;
      if (Math.hypot(offset('x'), offset('y')) + r * Math.abs(offset('scale')) > .2) {
        project(start, mid);
        project(mid, end);
        return;
      }
    }
    samples.push(start);
  }
  if (depth) {
    project(0, through);
    samples.push(through);
  }
  return { r, x, y, ink, opacity, from, to, at, samples, episode };
});

// The sky is visible for a few frames while the browser changes
// documents. Keep the same geometry and cadence on both sides of the cut.
export function placeLights(layer, episode, exposure = 0, firstPose = exposure) {
  const visible = lights.filter(light => !light.episode || light.episode === episode);
  return visible.map(({ x, y, r, ink, opacity, from, to, at, samples }) => {
    const el = document.createElement('span');
    const position = t => {
      const point = at(t);
      return `translate(${point.x - x}px,${point.y - y}px) scale(${point.scale})`;
    };
    Object.assign(el.style, {
      left: (x - 163 - r) + 'px', top: (y - r) + 'px',
      width: r * 2 + 'px', height: r * 2 + 'px',
      background: `rgba(${ink.join(',')},${opacity})`,
      transform: position(firstPose),
    });
    layer.append(el);
    const duration = Math.max(240, to - from);
    const poses = [from, ...samples, from + duration].map(t => ({
      offset: (t - from) / duration, transform: position(t),
    }));
    return [el, poses, duration, {
      delay: (from - exposure) * 1001 / 24, iterations: Infinity, easing: `steps(${duration})`,
    }];
  });
}
