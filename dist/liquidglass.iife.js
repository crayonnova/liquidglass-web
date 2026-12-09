(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  function __accessProp(key) {
    return this[key];
  }
  var __toCommonJS = (from) => {
    var entry = (__moduleCache ??= new WeakMap).get(from), desc;
    if (entry)
      return entry;
    entry = __defProp({}, "__esModule", { value: true });
    if (from && typeof from === "object" || typeof from === "function") {
      for (var key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(entry, key))
          __defProp(entry, key, {
            get: __accessProp.bind(from, key),
            enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
          });
    }
    __moduleCache.set(from, entry);
    return entry;
  };
  var __moduleCache;
  var __returnValue = (v) => v;
  function __exportSetter(name, newValue) {
    this[name] = __returnValue.bind(null, newValue);
  }
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, {
        get: all[name],
        enumerable: true,
        configurable: true,
        set: __exportSetter.bind(all, name)
      });
  };

  // src/index.ts
  var exports_src = {};
  __export(exports_src, {
    destroy: () => destroy,
    enhance: () => enhance,
    press: () => press,
    refit: () => refit,
    refract: () => refract
  });

  // src/engine/spring.ts
  var moving = new Set;
  var stirred = -Infinity;
  var springing = () => moving.size > 0 && within(stirred, 250);
  function within(since, span) {
    const ago = Date.now() - since;
    return ago >= 0 && ago < span;
  }
  var frame = 0;
  var last = 0;
  function advance(s, dt) {
    const x = s.value - s.target;
    const v = s.velocity;
    const half = s.damping / 2;
    const discriminant = half * half - s.stiffness;
    if (Math.abs(discriminant) < 0.0001) {
      const decay = Math.exp(-half * dt);
      const b = v + half * x;
      s.value = s.target + decay * (x + b * dt);
      s.velocity = decay * (v - half * b * dt);
    } else if (discriminant > 0) {
      const root = Math.sqrt(discriminant);
      const r1 = -half + root;
      const r2 = -half - root;
      const a = (v - r2 * x) / (r1 - r2);
      const b = x - a;
      s.value = s.target + a * Math.exp(r1 * dt) + b * Math.exp(r2 * dt);
      s.velocity = a * r1 * Math.exp(r1 * dt) + b * r2 * Math.exp(r2 * dt);
    } else {
      const omega = Math.sqrt(-discriminant);
      const decay = Math.exp(-half * dt);
      const cos = Math.cos(omega * dt);
      const sin = Math.sin(omega * dt);
      s.value = s.target + decay * (x * cos + (v + half * x) / omega * sin);
      s.velocity = decay * (v * cos - (half * v + s.stiffness * x) / omega * sin);
    }
  }
  function tick(time) {
    frame = 0;
    stirred = Date.now();
    const dt = Math.min(0.1, Math.max(0, (time - last) / 1000));
    last = time;
    for (const s of moving) {
      advance(s, dt);
      if (Math.abs(s.value - s.target) < 0.0001 && Math.abs(s.velocity) < 0.001) {
        s.value = s.target;
        s.velocity = 0;
        moving.delete(s);
      }
      s.paint(s.value);
    }
    if (moving.size)
      frame = requestAnimationFrame(tick);
  }
  function prefersReducedMotion() {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function createSpring(value, stiffness, damping, paint) {
    const s = { value, target: value, velocity: 0, stiffness, damping, paint };
    return {
      paint: () => paint(s.value),
      set(target, instant = false, velocity) {
        s.target = target;
        if (velocity !== undefined)
          s.velocity = velocity;
        if (instant || document.hidden || prefersReducedMotion()) {
          s.value = target;
          s.velocity = 0;
          moving.delete(s);
          paint(target);
          return;
        }
        moving.add(s);
        stirred = Date.now();
        if (!frame) {
          last = Number(document.timeline?.currentTime ?? performance.now());
          frame = requestAnimationFrame(tick);
        }
      },
      tune(nextStiffness, nextDamping) {
        s.stiffness = nextStiffness;
        s.damping = nextDamping;
      },
      stop: () => {
        moving.delete(s);
      }
    };
  }

  // src/engine/svg.ts
  var SVG = "http://www.w3.org/2000/svg";
  var defs;
  function svg(name, attributes) {
    const element = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attributes))
      element.setAttribute(key, String(value));
    return element;
  }
  function container() {
    if (defs?.isConnected)
      return defs;
    const root = svg("svg", { width: 0, height: 0, "aria-hidden": "true" });
    root.style.cssText = "position:absolute;pointer-events:none";
    defs = svg("defs", {});
    root.append(defs);
    document.body.append(root);
    return defs;
  }

  // src/engine/lens.ts
  var DARK = { angle: 45, glow: 0.4, spread: 0.5, glowPower: 1.5, edge: 0.5, edgeWidth: 2, edgePower: 1.5 };
  var LIGHT = { angle: 30, glow: 0.4, spread: 0.5, glowPower: 2, edge: 0.5, edgeWidth: 1.5, edgePower: 1 };
  var clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  var erf = (x) => Math.tanh(1.7724538509 * x);
  function squarer(x, y, radius, exponent, edge) {
    const most = Math.max(x, y);
    const across = x / most;
    const down = y / most;
    const level = most * (across ** exponent + down ** exponent) ** (1 / exponent);
    const nx = across ** (exponent - 1);
    const ny = down ** (exponent - 1);
    const length = Math.hypot(nx, ny);
    const slope = length / (level / most) ** (exponent - 1);
    const depth = radius - level;
    const eased = depth > 0 ? slope + (1 - slope) * depth / radius : slope;
    edge.distance = -Math.min(radius, depth / eased);
    edge.x = nx / length;
    edge.y = ny / length;
  }
  function edgeOf(x, y, halfWidth, halfHeight, radius, exponent, edge) {
    const qx = Math.abs(x) - halfWidth + radius;
    const qy = Math.abs(y) - halfHeight + radius;
    if (qx > 0 && qy > 0) {
      if (exponent === 2 || radius <= 0) {
        const length = Math.hypot(qx, qy);
        edge.distance = length - radius;
        edge.x = qx / length;
        edge.y = qy / length;
      } else
        squarer(qx, qy, radius, exponent, edge);
    } else if (qx > qy) {
      edge.distance = qx - radius;
      edge.x = 1;
      edge.y = 0;
    } else {
      edge.distance = qy - radius;
      edge.x = 0;
      edge.y = 1;
    }
  }
  var measured = { distance: 0, x: 0, y: 0 };
  function distance(x, y, halfWidth, halfHeight, radius, exponent = 2) {
    if (exponent !== 2) {
      edgeOf(x, y, halfWidth, halfHeight, radius, exponent, measured);
      return measured.distance;
    }
    const qx = Math.abs(x) - halfWidth + radius;
    const qy = Math.abs(y) - halfHeight + radius;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
  }
  function outline({ width, height, radius, exponent = 2 }) {
    let path = "";
    const corners = [
      [width - radius, radius, 1, -1],
      [width - radius, height - radius, 1, 1],
      [radius, height - radius, -1, 1],
      [radius, radius, -1, -1]
    ];
    corners.forEach(([x, y, across, down], corner) => {
      for (let step = 0;step <= 32; step++) {
        const angle = (corner % 2 ? step : 32 - step) / 32 * (Math.PI / 2);
        const [u, v] = [Math.cos(angle) ** (2 / exponent), Math.sin(angle) ** (2 / exponent)];
        path += `${path ? "L" : "M"}${(x + across * radius * u).toFixed(2)} ${(y + down * radius * v).toFixed(2)}`;
      }
    });
    return `${path}Z`;
  }
  function arc(sag, half) {
    const radius = (half * half + sag * sag) / (2 * sag);
    let sum = 0;
    for (let i = 0;i <= 200; i++) {
      const x = i / 200 * half;
      const slope = x / Math.sqrt(radius * radius - x * x);
      sum += i === 0 || i === 200 ? slope / 2 : slope;
    }
    const mean = sum / 200;
    return { radius, scale: mean > 0 ? 0.5 / mean : 1 };
  }
  var slope = (x, { radius, scale }) => {
    const inside = Math.min(x, 0.999 * radius);
    return inside / Math.sqrt(radius * radius - inside * inside) * scale;
  };
  var BEZEL = (() => {
    const samples = new Float32Array(256);
    let most = 0;
    for (let i = 0;i < samples.length; i++) {
      const t = Math.max(0.004, i / (samples.length - 1));
      const surface = (1 - (1 - t) ** 4) ** 0.25;
      const incident = Math.atan((1 - t) ** 3 / surface ** 3);
      const refracted = Math.asin(Math.sin(incident) / 1.5);
      samples[i] = Math.tan(incident - refracted) * (0.6 + surface);
      most = Math.max(most, samples[i]);
    }
    return samples.map((sample) => sample / most);
  })();
  function bezel(t) {
    const at = clamp(t, 0, 1) * (BEZEL.length - 1);
    const lower = Math.floor(at);
    const a = BEZEL[lower];
    return a + (BEZEL[Math.min(lower + 1, BEZEL.length - 1)] - a) * (at - lower);
  }
  function depthOf({ width, height }, options) {
    const depth = options.depth * (options.relative ? Math.min(width, height) : 1);
    return options.maxDepth === undefined ? depth : Math.min(depth, options.maxDepth);
  }
  function puller(shape, options) {
    const halfWidth = shape.width / 2;
    const halfHeight = shape.height / 2;
    const radius = clamp(shape.radius, 0, Math.min(halfWidth, halfHeight));
    const exponent = shape.exponent ?? 2;
    const depth = depthOf(shape, options);
    if (options.bezel) {
      const round = clamp(Math.max(radius, depth), 0, Math.min(halfWidth, halfHeight));
      return (x, y, pull) => {
        pull.edge = distance(x, y, halfWidth, halfHeight, radius, exponent);
        pull.x = pull.y = pull.amount = 0;
        if (pull.edge >= 0 || depth <= 0 || -pull.edge >= depth)
          return;
        const qx = Math.abs(x) - halfWidth + round;
        const qy = Math.abs(y) - halfHeight + round;
        if (qx > 0 && qy > 0) {
          const most = Math.max(qx, qy);
          const towardsX = exponent === 2 ? qx : (qx / most) ** (exponent - 1);
          const towardsY = exponent === 2 ? qy : (qy / most) ** (exponent - 1);
          const length = Math.hypot(towardsX, towardsY);
          pull.x = Math.sign(x) * towardsX / length;
          pull.y = Math.sign(y) * towardsY / length;
        } else if (qx > qy)
          pull.x = Math.sign(x);
        else
          pull.y = Math.sign(y);
        pull.amount = bezel(-pull.edge / depth);
      };
    }
    const dome = options.dome * (options.relative ? Math.min(shape.width, shape.height) : 1);
    const { splay } = options;
    const innerWidth2 = Math.max(0, halfWidth - depth);
    const innerHeight2 = Math.max(0, halfHeight - depth);
    const innerRadius = clamp(radius, 0, Math.min(innerWidth2, innerHeight2));
    const ramp = depth > 0 ? 1 / (depth * Math.SQRT2) : 1e6;
    const sag = Math.max(0.01, Math.min(dome, Math.min(halfWidth, halfHeight) - 1));
    const across = dome > 0 ? arc(sag, halfWidth) : null;
    const down = dome > 0 ? arc(sag, halfHeight) : null;
    const reach = 0.5 * Math.min(halfWidth, halfHeight);
    return (x, y, pull) => {
      pull.edge = distance(x, y, halfWidth, halfHeight, radius, exponent);
      pull.x = pull.y = pull.amount = 0;
      if (pull.edge >= 0)
        return;
      const ax = Math.abs(x);
      const ay = Math.abs(y);
      let dx = across ? Math.sign(x) * slope(ax, across) : clamp(x / halfWidth, -1, 1);
      let dy = down ? Math.sign(y) * slope(ay, down) : clamp(y / halfHeight, -1, 1);
      if (splay < 1 && reach > 0) {
        const keepX = Math.max(0, 1 - (halfHeight - ay) / reach) * (1 - splay);
        const keepY = Math.max(0, 1 - (halfWidth - ax) / reach) * (1 - splay);
        if (keepX > 0.001 || keepY > 0.001) {
          const before = Math.hypot(dx, dy);
          dx *= 1 - keepX;
          dy *= 1 - keepY;
          const after = Math.hypot(dx, dy);
          if (after > 0.001) {
            dx *= before / after;
            dy *= before / after;
          }
        }
      }
      pull.x = dx;
      pull.y = dy;
      pull.amount = 0.5 * (1 + erf(distance(x, y, innerWidth2, innerHeight2, innerRadius, exponent) * ramp));
    };
  }
  var bends = ({ edge, amount }) => Math.min(1, amount * 20, -edge);
  function lensMap(shape, options, light, density) {
    const { width, height } = shape;
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const columns = Math.max(1, Math.round(width * density));
    const rows = Math.max(1, Math.round(height * density));
    const pullAcross = new Uint8ClampedArray(columns * rows * 4);
    const pullDown = new Uint8ClampedArray(columns * rows * 4);
    const caught = new Uint8ClampedArray(columns * rows * 4);
    const shapeMask = new Uint8ClampedArray(columns * rows * 4);
    const grey = (data, i, value, alpha = 255) => {
      data[i] = data[i + 1] = data[i + 2] = value;
      data[i + 3] = alpha;
    };
    const pullAt = puller(shape, options);
    const pull = { edge: 0, x: 0, y: 0, amount: 0 };
    const cos = Math.cos(light.angle * Math.PI / 180);
    const sin = Math.sin(light.angle * Math.PI / 180);
    const glowStart = (1 - light.spread) * Math.SQRT2;
    const glowRange = light.spread * Math.SQRT2;
    for (let row = 0;row < rows; row++) {
      for (let column = 0;column < columns; column++) {
        const i = (row * columns + column) * 4;
        const x = (column + 0.5) / columns * width - halfWidth;
        const y = (row + 0.5) / rows * height - halfHeight;
        pullAt(x, y, pull);
        const { edge, amount: falloff } = pull;
        const inside = Math.round(255 * clamp(-edge, 0, 1));
        if (edge >= 0) {
          grey(shapeMask, i, 0, inside);
          grey(pullAcross, i, 128);
          grey(pullDown, i, 128);
          grey(caught, i, 128, 0);
          continue;
        }
        grey(shapeMask, i, Math.round(255 * falloff), inside);
        grey(pullAcross, i, Math.round((0.5 - 0.5 * pull.x * falloff) * 255));
        grey(pullDown, i, Math.round((0.5 - 0.5 * pull.y * falloff) * 255));
        const facing = Math.abs(clamp(x / halfWidth, -1, 1) * cos + clamp(y / halfHeight, -1, 1) * sin);
        const glow = glowRange > 0.001 ? light.glow * clamp((facing - glowStart) / glowRange, 0, 1) ** light.glowPower * falloff : 0;
        const rim = light.edge * Math.max(0, 1 + edge / light.edgeWidth) * facing ** light.edgePower;
        const amount = Math.min(1, glow + rim);
        grey(caught, i, Math.round(127 * amount + 128), Math.round(255 * bends(pull)));
      }
    }
    return { columns, rows, across: pullAcross, down: pullDown, light: caught, shape: shapeMask };
  }
  function lensField(shape, options, density) {
    const { width, height } = shape;
    const columns = Math.max(1, Math.round(width * density));
    const rows = Math.max(1, Math.round(height * density));
    const data = new Float32Array(columns * rows * 4);
    const pullAt = puller(shape, options);
    const pull = { edge: 0, x: 0, y: 0, amount: 0 };
    for (let row = 0;row < rows; row++) {
      for (let column = 0;column < columns; column++) {
        pullAt((column + 0.5) / columns * width - width / 2, (row + 0.5) / rows * height - height / 2, pull);
        if (pull.edge >= 0)
          continue;
        const i = (row * columns + column) * 4;
        data[i] = pull.x * pull.amount;
        data[i + 1] = pull.y * pull.amount;
        data[i + 2] = Math.max(0, bends(pull));
        data[i + 3] = clamp(-pull.edge, 0, 1);
      }
    }
    return { columns, rows, data };
  }
  var encoded = new Map;
  function encode(key, draw) {
    const cached = encoded.get(key);
    if (cached)
      return cached;
    const map = draw();
    const canvas = document.createElement("canvas");
    canvas.width = map.columns;
    canvas.height = map.rows;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context)
      return null;
    const image = context.createImageData(map.columns, map.rows);
    const png = (data) => {
      image.data.set(data);
      context.putImageData(image, 0, 0);
      return canvas.toDataURL();
    };
    const result = {
      across: png(map.across),
      down: png(map.down),
      light: png(map.light),
      shape: png(map.shape)
    };
    encoded.set(key, result);
    return result;
  }
  var boxUnits = () => /AppleWebKit\//.test(navigator.userAgent) && !/Chrom(?:e|ium)\//.test(navigator.userAgent);
  var CHANNELS = ["1 0 0 0 0  0 0 0 0 0  0 0 0 0 0", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0"];
  var matrix = (input, values, result) => svg("feColorMatrix", { in: input, type: "matrix", values, result });
  var sum = (a, b, k2, k3, result) => svg("feComposite", { in: a, in2: b, operator: "arithmetic", k2, k3, result });
  function spread(k) {
    return [
      ...CHANNELS.map((channel, i) => matrix(`ray-${k}-${i}`, `${channel}  0 0 0 0.3333 0`, `light-${k}-${i}`)),
      sum(`light-${k}-0`, `light-${k}-1`, 1, 1, `light-${k}-01`),
      sum(`light-${k}-01`, `light-${k}-2`, 1, 1, `spread-${k}`),
      matrix(`spread-${k}`, "3 0 0 0 0  0 3 0 0 0  0 0 3 0 0  0 0 0 1 0", `bent-${k}`)
    ];
  }
  function inked(k, page) {
    const white = page === "light" ? 1 : 0;
    const steps = [];
    const own = (i) => [0, 1, 2].map((r) => r === i ? `${[0, 1, 2].map((c) => c === i ? white ? -1 : 1 : 0).join(" ")} 0 ${white}` : "0 0 0 0 0").join("  ") + "  0 0 0 1 0";
    CHANNELS.forEach((_, i) => {
      const ray = `ray-${k}-${i}`;
      steps.push(matrix(ray, "0 0 0 1 0  0 0 0 1 0  0 0 0 1 0  0 0 0 0 1", `cover-${k}-${i}`), matrix(ray, "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", `covers-${k}-${i}`), matrix(ray, own(i), `inks-${k}-${i}`));
    });
    steps.push(svg("feBlend", { in: `cover-${k}-0`, in2: `cover-${k}-1`, mode: "lighten", result: `most-${k}-01` }), svg("feBlend", { in: `most-${k}-01`, in2: `cover-${k}-2`, mode: "lighten", result: `most-${k}` }), matrix(`most-${k}`, `0 0 0 0 ${white}  0 0 0 0 ${white}  0 0 0 0 ${white}  1 0 0 0 0`, `inked-${k}`));
    let at = `inked-${k}`;
    CHANNELS.forEach((_, i) => {
      const [gain, loss] = white ? [`covers-${k}-${i}`, `inks-${k}-${i}`] : [`inks-${k}-${i}`, `covers-${k}-${i}`];
      steps.push(sum(at, gain, i === 0 ? 0.5 : 1, 0.5, `inked-${k}-${i}a`), sum(`inked-${k}-${i}a`, loss, 1, -0.5, `inked-${k}-${i}b`));
      at = `inked-${k}-${i}b`;
    });
    const double = svg("feComponentTransfer", { in: at, result: `bent-${k}` });
    double.append(svg("feFuncA", { type: "linear", slope: 2, intercept: 0 }));
    steps.push(double);
    return steps;
  }
  function graph(lenses, box, standIn) {
    const unit = box ? "objectBoundingBox" : "userSpaceOnUse";
    const filter = svg("filter", { filterUnits: unit, primitiveUnits: unit, "color-interpolation-filters": "sRGB" });
    if (box) {
      for (const [key, value] of Object.entries({ x: 0, y: 0, width: 1, height: 1 }))
        filter.setAttribute(key, String(value));
    }
    const single = lenses.length === 1;
    const parts = lenses.map(({ maps, shine, blur, ink }, k) => {
      const merged = (name) => single ? name : `${name}-${k}`;
      const image = (href, result) => svg("feImage", { href, preserveAspectRatio: "none", result });
      const boxed = [
        image(maps.across, `across-${k}`),
        image(maps.down, `down-${k}`),
        image(maps.light, merged("raw")),
        svg("feFlood", { "flood-color": "rgb(128, 128, 128)", result: `neutral-${k}` })
      ];
      if (standIn)
        boxed.push(image(maps.shape, merged("shape")));
      filter.append(...boxed);
      for (const pull of ["across", "down"]) {
        const half = svg("feComponentTransfer", { in: `${pull}-grey-${k}`, result: `${pull}-pull-${k}` });
        half.append(svg("feFuncA", { type: "linear", slope: 0, intercept: 0.5 }));
        filter.append(svg("feComposite", { in: `${pull}-${k}`, in2: `neutral-${k}`, operator: "over", result: `${pull}-grey-${k}` }), half);
      }
      const rays = CHANNELS.map((_, i) => {
        const across = svg("feDisplacementMap", {
          in: "SourceGraphic",
          in2: `across-pull-${k}`,
          xChannelSelector: "R",
          yChannelSelector: "A",
          result: `across-${k}-${i}`
        });
        const down = svg("feDisplacementMap", {
          in: `across-${k}-${i}`,
          in2: `down-pull-${k}`,
          xChannelSelector: "A",
          yChannelSelector: "R",
          result: `ray-${k}-${i}`
        });
        boxed.push(across);
        filter.append(across, down);
        return [across, down];
      });
      filter.append(...ink ? inked(k, ink) : spread(k));
      let soften;
      if (blur) {
        soften = svg("feGaussianBlur", { in: `bent-${k}`, result: `soft-${k}` });
        const weight = image(maps.shape, `weight-${k}`);
        boxed.push(weight);
        filter.append(weight, svg("feColorMatrix", { in: `weight-${k}`, type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0", result: `bends-${k}` }), soften, svg("feComposite", { in: `soft-${k}`, in2: `bends-${k}`, operator: "in", result: `soft-in-${k}` }), svg("feComposite", { in: `bent-${k}`, in2: `bends-${k}`, operator: "out", result: `sharp-${k}` }), svg("feComposite", { in: `soft-in-${k}`, in2: `sharp-${k}`, operator: "arithmetic", k2: 1, k3: 1, result: `softened-${k}` }));
      }
      const bent = blur ? `softened-${k}` : `bent-${k}`;
      let lit = bent;
      let light;
      if (shine > 0) {
        const white = `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 1 0 ${-128 / 255}`;
        const add = svg("feComposite", { in: `glint-${k}`, in2: bent, operator: "arithmetic", k2: shine, k3: 1, result: `lit-${k}` });
        filter.append(svg("feColorMatrix", { in: merged("raw"), type: "matrix", values: white, result: `glint-${k}` }), add);
        light = (share) => add.setAttribute("k2", String(shine * share));
        lit = `lit-${k}`;
      } else if (shine < 0) {
        const values = (by) => {
          const row = `0 0 ${by} 0 ${1 - 128 * by / 255}`;
          return `${row}  ${row}  ${row}  0 0 0 0 1`;
        };
        const shade = svg("feColorMatrix", { in: merged("raw"), type: "matrix", values: values(shine), result: `shade-${k}` });
        filter.append(shade, svg("feComposite", { in: `shade-${k}`, in2: bent, operator: "arithmetic", k1: 1, result: `lit-${k}` }));
        light = (share) => shade.setAttribute("values", values(shine * share));
        lit = `lit-${k}`;
      }
      filter.append(svg("feComposite", { in: lit, in2: merged("raw"), operator: "in", result: merged("inside") }));
      return { boxed, rays, soften, light };
    });
    if (!single) {
      for (const name of ["raw", "inside", ...standIn ? ["shape"] : []]) {
        const merge = svg("feMerge", { result: name });
        lenses.forEach((_, k) => merge.append(svg("feMergeNode", { in: `${name}-${k}` })));
        filter.append(merge);
      }
    }
    filter.append(svg("feComposite", { in: "SourceGraphic", in2: "raw", operator: "out", result: "outside" }), svg("feComposite", { in: "inside", in2: "outside", operator: "arithmetic", k2: 1, k3: 1, result: "seen" }));
    if (standIn)
      filter.append(svg("feComposite", { in: "seen", in2: "shape", operator: "in" }));
    return { filter, parts };
  }
  function place(graph, placed, across, down, box) {
    if (!box) {
      for (const [key, value] of Object.entries({ x: 0, y: 0, width: across, height: down })) {
        graph.filter.setAttribute(key, String(value));
      }
    }
    placed.forEach((lens, k) => {
      const part = graph.parts[k];
      const spectrum = [1 + 0.2 * lens.dispersion, 1 + 0.1 * lens.dispersion, 1];
      part.rays.forEach(([pullAcross, pullDown], i) => {
        pullAcross.setAttribute("scale", String((box ? lens.reach / across : lens.reach) * spectrum[i]));
        pullDown.setAttribute("scale", String((box ? lens.reach / down : lens.reach) * spectrum[i]));
      });
      const blur = Math.max(lens.blur, 0.01);
      part.soften?.setAttribute("stdDeviation", box ? `${blur / across} ${blur / down}` : String(blur));
      part.light?.(lens.light ?? 1);
      const rect = box ? { x: lens.x / across, y: lens.y / down, width: lens.width / across, height: lens.height / down } : { x: lens.x, y: lens.y, width: lens.width, height: lens.height };
      for (const element of part.boxed) {
        for (const [key, value] of Object.entries(rect))
          element.setAttribute(key, String(value));
      }
    });
  }
  var SHAPES = new Map([
    ["round", 1],
    ["squircle", 2],
    ["square", Infinity],
    ["bevel", 0],
    ["scoop", -1],
    ["notch", -Infinity]
  ]);
  function squareness(style) {
    const shape = style.getPropertyValue("corner-top-left-shape").trim();
    const named = SHAPES.get(shape);
    if (named !== undefined)
      return named;
    const k = /^superellipse\(\s*(.+?)\s*\)$/.exec(shape)?.[1];
    if (!k)
      return 1;
    if (k.endsWith("infinity"))
      return k.startsWith("-") ? -Infinity : Infinity;
    const value = parseFloat(k);
    return Number.isFinite(value) ? value : 1;
  }
  var SQUARE = 10;
  function shapeOf(glass, style = getComputedStyle(glass)) {
    const width = glass.offsetWidth;
    const height = glass.offsetHeight;
    if (!width || !height)
      return null;
    const corner = style.borderTopLeftRadius;
    const k = squareness(style);
    const radius = k >= SQUARE ? 0 : Math.min(width / 2, height / 2, corner.endsWith("%") ? Math.min(width, height) * parseFloat(corner) / 100 : parseFloat(corner) || 0);
    return k > 1 && radius > 0 ? { width, height, radius, exponent: 2 ** k } : { width, height, radius };
  }
  var REFRACTION = "data-liquidglass-refraction";
  var flat = (glass) => glass.closest(`[${REFRACTION}]`)?.getAttribute(REFRACTION) === "off";
  function tuning(style, shape, options) {
    const page = parseFloat(style.getPropertyValue("--lg-lens-shine")) || 0;
    const tuned = options.strengthProperty ? parseFloat(style.getPropertyValue(options.strengthProperty)) : NaN;
    const own = page > 0 ? options.darkStrength ?? options.strength : options.strength;
    const strength = Number.isFinite(tuned) ? tuned : own;
    const split = options.dispersionProperty ? parseFloat(style.getPropertyValue(options.dispersionProperty)) : NaN;
    const dispersion = Number.isFinite(split) ? Math.max(0, split) : options.dispersion;
    const reach = strength * (options.bezel ? depthOf(shape, options) : Math.min(shape.width, shape.height));
    return { reach, dispersion, page };
  }
  function fit(glass, options, sized = glass) {
    const style = getComputedStyle(glass);
    const shape = sized === glass ? shapeOf(glass, style) : shapeOf(sized);
    if (!shape)
      return null;
    const { width, height, radius } = shape;
    const { reach: bent, dispersion, page } = tuning(style, shape, options);
    const bends = !flat(glass);
    const reach = bends ? bent : 0;
    const shine = options.paintsLight ? 0 : options.shine === undefined ? page : Math.sign(page) * options.shine;
    const density = Math.min(devicePixelRatio || 1, 2);
    const theme = page < 0 && !options.paintsLight ? LIGHT : DARK;
    const light = options.edgeWidth === undefined ? theme : { ...theme, edgeWidth: options.edgeWidth };
    const key = [width, height, radius, shape.exponent ?? 2, density, JSON.stringify(light), JSON.stringify(options)].join("|");
    const maps = encode(key, () => lensMap(shape, options, light, density));
    const blur = bends ? options.blur ?? 0 : 0;
    const ink = options.ink ? page < 0 ? "light" : "dark" : undefined;
    return maps ? { maps, key: `${key}|${shine}|${ink}`, shine, ink, blur, reach, dispersion, width, height } : null;
  }
  var surfaces = new Map;
  var made = 0;
  function render(surface) {
    const { content } = surface;
    const from = content.getBoundingClientRect();
    const across = content.offsetWidth ?? (content.clientWidth || from.width);
    const down = content.offsetHeight ?? (content.clientHeight || from.height);
    const shown = [];
    if (across && down) {
      const unit = from.width / across || 1;
      for (const member of surface.members) {
        const at = member.glass.getBoundingClientRect();
        if (!member.fit || !at.width || !at.height)
          continue;
        const width = at.width / unit;
        const height = at.height / unit;
        const reach = member.fit.reach * (Math.min(width, height) / Math.min(member.fit.width, member.fit.height)) * member.amount;
        const { dispersion } = member.fit;
        const blur = member.fit.blur * member.amount;
        const light = member.options.lightLifts ? member.amount : 1;
        member.placed = { x: (at.left - from.left) / unit, y: (at.top - from.top) / unit, width, height, reach, dispersion, blur, light };
        shown.push(member);
      }
    }
    if (!shown.length) {
      surface.placed = "";
      content.style.removeProperty("filter");
      if (surface.standIn)
        content.style.removeProperty("visibility");
      surface.standIn = false;
      return;
    }
    const box = boxUnits();
    const standIn = shown.some((member) => member.replaces);
    surface.standIn = standIn;
    const structure = shown.map((member) => member.fit.key).join(`
`) + (standIn ? `
stand-in` : "");
    if (structure !== surface.built || !surface.graph) {
      surface.graph?.filter.remove();
      surface.graph = graph(shown.map((member) => member.fit), box, standIn);
      container().append(surface.graph.filter);
      surface.built = structure;
      surface.placed = "";
    }
    const placed = shown.map((member) => member.placed);
    const next = [
      across,
      down,
      ...placed.flatMap(({ x, y, width, height, reach, dispersion, blur, light = 1 }) => [x, y, width, height, reach, dispersion, blur, light])
    ].map((value) => value.toFixed(2)).join(" ");
    if (next === surface.placed)
      return;
    surface.placed = next;
    place(surface.graph, placed, across, down, box);
    surface.graph.filter.id = `${surface.name}-${++surface.version}`;
    content.style.filter = `url("#${surface.graph.filter.id}")`;
    for (const member of shown) {
      if (!member.replaces)
        continue;
      content.style.visibility = "visible";
      const { x, y, width, height } = member.placed;
      const behind = member.replaces.getBoundingClientRect();
      const unit = from.width / across || 1;
      mask(member.replaces, {
        image: `url("${member.fit.maps.shape}"), linear-gradient(#000, #000)`,
        position: `${x + (from.left - behind.left) / unit}px ${y + (from.top - behind.top) / unit}px, 0 0`,
        size: `${width}px ${height}px, 100% 100%`
      });
    }
  }
  function whenIdle(callback) {
    if ("requestIdleCallback" in window) {
      const handle = requestIdleCallback(callback, { timeout: 500 });
      return () => cancelIdleCallback(handle);
    }
    const handle = setTimeout(callback, 50);
    return () => clearTimeout(handle);
  }
  var touched = -Infinity;
  var held = false;
  var listening = false;
  var pressing = new Set;
  var releasing = new Set;
  var touch = () => {
    touched = Date.now();
  };
  var listen = () => {
    if (listening)
      return;
    listening = true;
    const options = { capture: true, passive: true };
    for (const type of ["pointerdown", "pointerup", "keydown"])
      window.addEventListener(type, touch, options);
    window.addEventListener("pointerdown", () => {
      held = true;
      for (const pressed of [...pressing])
        pressed();
    }, options);
    const release = () => {
      if (!held)
        return;
      held = false;
      for (const released of [...releasing])
        released();
    };
    for (const type of ["pointerup", "pointercancel", "blur"])
      window.addEventListener(type, release, options);
    window.addEventListener("pointermove", (event) => {
      if (event.buttons) {
        held = true;
        touch();
      } else
        release();
    }, options);
  };
  function onPress(callback) {
    listen();
    pressing.add(callback);
    return () => void pressing.delete(callback);
  }
  var CALM = 600;
  var PATIENCE = 4000;
  function whenCalm(callback) {
    listen();
    let since = Date.now();
    let cancel = () => {};
    let timer = 0;
    const check = () => {
      if (held) {
        const released = () => {
          releasing.delete(released);
          since = Date.now();
          check();
        };
        releasing.add(released);
        cancel = () => void releasing.delete(released);
        return;
      }
      if ((within(touched, CALM) || springing()) && within(since, PATIENCE)) {
        timer = window.setTimeout(check, 100);
        return;
      }
      cancel = whenIdle(callback);
    };
    check();
    return () => {
      clearTimeout(timer);
      cancel();
    };
  }
  function whenShown(callback) {
    let cancel = () => {};
    const start = () => {
      if (document.hidden)
        return;
      document.removeEventListener("visibilitychange", start);
      cancel = whenIdle(callback);
    };
    document.addEventListener("visibilitychange", start);
    start();
    return () => {
      document.removeEventListener("visibilitychange", start);
      cancel();
    };
  }
  var quiet = () => document.hidden || matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more), (prefers-reduced-motion: reduce)").matches;
  var unseen = (control) => !control.getClientRects().length;
  var over = (control) => {
    const style = getComputedStyle(control);
    const edge = (side) => parseFloat(style[`border${side}Width`]) || 0;
    return `position:absolute;inset:${-edge("Top")}px auto auto ${-edge("Left")}px;box-sizing:border-box;` + `width:calc(100% + ${edge("Left") + edge("Right")}px);height:calc(100% + ${edge("Top") + edge("Bottom")}px);` + `margin:0;opacity:0.01;pointer-events:none`;
  };
  var HOOKS = ["data-testid", "data-test-id", "data-test", "data-cy", "data-qa"];
  function understudy(control) {
    const copy = control.cloneNode(true);
    for (const named of [copy, ...copy.querySelectorAll("*")]) {
      for (const name of ["id", "role", "name", ...HOOKS])
        named.removeAttribute(name);
    }
    copy.inert = true;
    copy.setAttribute("aria-hidden", "true");
    copy.style.cssText += `;${over(control)}`;
    control.append(copy);
    return copy;
  }
  function liftAhead(lift, held) {
    let frames = 0;
    const cancel = whenShown(() => {
      if (held() || quiet())
        return;
      frames = 4;
      lift(0.02);
      const next = () => {
        if (!frames)
          return;
        if (--frames)
          return void requestAnimationFrame(next);
        if (!held())
          lift(0);
      };
      requestAnimationFrame(next);
    });
    return () => {
      cancel();
      frames = 0;
    };
  }
  var MASKING = ["image", "position", "size", "repeat", "composite"];
  function mask(element, layers) {
    for (const part of MASKING) {
      element.style.removeProperty(`-webkit-mask-${part}`);
      element.style.removeProperty(`mask-${part}`);
    }
    if (!layers)
      return;
    const values = { ...layers, repeat: "no-repeat", composite: "exclude" };
    for (const part of MASKING) {
      element.style.setProperty(`-webkit-mask-${part}`, part === "composite" ? "xor" : values[part]);
      element.style.setProperty(`mask-${part}`, values[part]);
    }
  }
  function createLens(glass, content, options, replaces) {
    let surface = surfaces.get(content);
    if (!surface) {
      surface = {
        content,
        lenses: 0,
        members: [],
        name: `liquidglass-lens-${made++}`,
        standIn: false,
        built: "",
        placed: "",
        version: 0
      };
      surfaces.set(content, surface);
    }
    const shared = surface;
    shared.lenses++;
    const member = { glass, options, replaces, amount: 1 };
    let active = false;
    const prepare = () => {
      member.fit = fit(glass, options) ?? undefined;
    };
    const lens = {
      setActive(next) {
        if (next === active)
          return;
        active = next;
        if (active) {
          shared.members.push(member);
          prepare();
        } else {
          shared.members.splice(shared.members.indexOf(member), 1);
          if (replaces)
            mask(replaces);
        }
        render(shared);
      },
      update(amount) {
        if (amount !== undefined)
          member.amount = clamp(amount, 0, 1);
        if (active)
          render(shared);
      },
      refit() {
        if (!active)
          return;
        prepare();
        render(shared);
      },
      destroy() {
        lens.setActive(false);
        if (--shared.lenses > 0)
          return;
        shared.graph?.filter.remove();
        surfaces.delete(content);
      }
    };
    return lens;
  }
  function createBackdropLens(glass, options) {
    const name = `liquidglass-bend-${made++}`;
    let fitted = null;
    let built = null;
    let key = "";
    let amount = 0;
    let version = 0;
    const draw = () => {
      if (!fitted || !built)
        return;
      const { width, height, dispersion, blur } = fitted;
      const reach = fitted.reach * amount;
      place(built, [{ x: 0, y: 0, width, height, reach, dispersion, blur: blur * amount }], width, height, false);
      built.filter.id = `${name}-${++version}`;
      glass.style.setProperty("--lg-filter", `url("#${built.filter.id}")`);
    };
    return {
      update(next) {
        next = Math.round(clamp(next, 0, 1) * 20) / 20;
        if (next === amount)
          return;
        amount = next;
        draw();
      },
      refit() {
        fitted = fit(glass, options);
        if (!fitted)
          return;
        if (fitted.key !== key) {
          built?.filter.remove();
          built = graph([{ maps: fitted.maps, shine: 0, blur: fitted.blur }], false, false);
          container().append(built.filter);
          key = fitted.key;
        }
        draw();
      },
      destroy() {
        built?.filter.remove();
        built = null;
        glass.style.removeProperty("--lg-filter");
      }
    };
  }
  var backdrops = new Map;
  function fitBackdropLens(glass, options, sized = glass) {
    const fitted = fit(glass, options, sized);
    if (!fitted)
      return;
    const { maps, key, shine, reach, dispersion, width, height } = fitted;
    const id = `${key}|${reach}|${dispersion}`;
    let name = backdrops.get(id);
    if (!name) {
      const built = graph([{ maps, shine }], false, false);
      place(built, [{ x: 0, y: 0, width, height, reach, dispersion, blur: 0 }], width, height, false);
      name = `liquidglass-backdrop-${backdrops.size}`;
      built.filter.id = name;
      container().append(built.filter);
      backdrops.set(id, name);
    }
    glass.style.setProperty("--lg-filter", `url("#${name}") var(--lg-finish, saturate(1.5))`);
  }

  // src/engine/optics.ts
  var MEDIA = /^(IMG|VIDEO|CANVAS)$/;
  var VERTEX = `#version 300 es
out vec2 st;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  st = vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;
  var FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D under;
uniform vec2 size;
uniform float radius;
uniform float curve;
uniform float turn;
uniform float depth;
uniform float bend;
uniform float split;
uniform float zoom;
uniform float soft;
uniform float finest;
uniform vec2 origin;
uniform vec2 span;
uniform float saturation;
uniform float gain;
uniform vec3 light;
uniform vec4 tint;
uniform float backed;
uniform int count;
uniform vec4 boxes[4];
uniform float rounds[4];
uniform float curves[4];
uniform vec4 paints[4];
in vec2 st;
out vec4 colour;

// A coarse level read once shows its texels as blocks. Nine readings a texel
// apart, weighted as a Gaussian, one level finer, are as soft and smooth.
vec3 media(vec2 point, float level) {
  vec2 uv = (origin + point) / span;
  if (level < 0.5) return textureLod(under, uv, level).rgb;
  float finer = max(level - 1.0, 0.0);
  vec2 step_ = exp2(finer) / vec2(textureSize(under, 0));
  vec3 sum = textureLod(under, uv, finer).rgb * 4.0;
  sum += (textureLod(under, uv + vec2(step_.x, 0.0), finer).rgb + textureLod(under, uv - vec2(step_.x, 0.0), finer).rgb +
          textureLod(under, uv + vec2(0.0, step_.y), finer).rgb + textureLod(under, uv - vec2(0.0, step_.y), finer).rgb) * 2.0;
  sum += textureLod(under, uv + step_, finer).rgb + textureLod(under, uv - step_, finer).rgb +
         textureLod(under, uv + vec2(step_.x, -step_.y), finer).rgb + textureLod(under, uv + vec2(-step_.x, step_.y), finer).rgb;
  return sum / 16.0;
}

// The way a corner's curve faces where it passes through a point, the curve
// being x^e + y^e = 1: e is 2 for a circle's and more for a squarer one, as
// CSS's corner-shape has it (see lens.ts). The larger of the two is brought
// to 1 first, as a high power of a small number is nothing at all.
vec2 facing(vec2 at, float e) {
  return normalize(pow(at / max(at.x, at.y), vec2(e - 1.0)));
}

// The point of that curve in line with a point, from the corner's centre.
vec2 onto(vec2 at, float e) {
  float most = max(at.x, at.y);
  return at / (most * pow(pow(at.x / most, e) + pow(at.y / most, e), 1.0 / e));
}

// How far outside a rounded box's edge a point is, given how far past the
// centre of its nearest corner it is, the corner being r across. In a corner
// squarer than a circle's there's no formula for it: from the point of the
// curve it's in line with, it's a few steps along the curve to the nearest.
float outside(vec2 corner, float r, float e) {
  if (e == 2.0 || r <= 0.0 || corner.x <= 0.0 || corner.y <= 0.0)
    return length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - r;
  vec2 at = corner / r;
  vec2 near = onto(at, e);
  for (int i = 0; i < 6; i++) {
    vec2 along = facing(near, e).yx * vec2(-1.0, 1.0);
    near = onto(max(near + along * dot(at - near, along), 1e-6), e);
  }
  return sign(dot(at - near, facing(near, e))) * distance(at, near) * r;
}

// What's under the glass at a point: the media, if there is any, then each
// layer over it, a rounded box of one colour, softened as far as the frost.
vec4 seen(vec2 point, float level) {
  vec4 shown = backed > 0.5 ? vec4(media(point, level), 1.0) : vec4(0.0);
  float feather = max(1.0, exp2(soft) * 0.5);
  for (int i = 0; i < 4; i++) {
    if (i >= count) break;
    float away = outside(abs(point - boxes[i].xy) - boxes[i].zw + rounds[i], rounds[i], curves[i]);
    float cover = clamp(0.5 - away / feather, 0.0, 1.0) * paints[i].a;
    shown = shown * (1.0 - cover) + vec4(paints[i].rgb * cover, cover);
  }
  return shown;
}

void main() {
  vec2 point = st * size;
  vec2 from = point - size * 0.5;
  float edge = outside(abs(from) - size * 0.5 + radius, radius, curve);

  // The way in from the rim, turned smoothly round each corner.
  vec2 round = abs(from) - size * 0.5 + turn;
  vec2 out_ = round.x > 0.0 && round.y > 0.0
    ? sign(from) * (curve == 2.0 ? normalize(round) : facing(round, curve))
    : round.x > round.y ? vec2(sign(from.x), 0.0) : vec2(0.0, sign(from.y));

  float x = clamp(-edge / max(depth, 0.001), 0.0, 1.0);
  float pull = bend * (1.0 - sqrt((2.0 - x) * x));
  vec2 base = size * 0.5 + from / zoom - out_ * pull;
  vec2 spread = out_ * pull * split;
  // What's bent is also squeezed, so it's read a little softer.
  float level = max(0.0, finest + soft);

  vec4 shown;
  if (dot(spread, spread) < 0.04) {
    shown = seen(base, level);
  } else {
    // Read as softly as the readings are apart, so the colours run into each other and don't band.
    float wide = max(level, finest + log2(max(length(spread) / 3.0, 1.0)));
    vec4 a = seen(base + spread, wide);
    vec4 b = seen(base + spread * 0.6667, wide);
    vec4 c = seen(base + spread * 0.3333, wide);
    vec4 d = seen(base, wide);
    vec4 e = seen(base - spread * 0.3333, wide);
    vec4 f = seen(base - spread * 0.6667, wide);
    vec4 g = seen(base - spread, wide);
    shown = vec4(
      (a.r + b.r * 0.6667 + c.r * 0.3333) * 0.5,
      (b.g * 0.3333 + c.g * 0.6667 + d.g + e.g * 0.6667 + f.g * 0.3333) / 3.0,
      (e.b * 0.3333 + f.b * 0.6667 + g.b) * 0.5,
      (a.a + b.a + c.a + d.a + e.a + f.a + g.a) / 7.0
    );
  }

  // Colours are held times their alpha.
  shown.rgb = min(shown.rgb * gain, shown.a);
  float grey = dot(shown.rgb, vec3(0.2126, 0.7152, 0.0722));
  shown.rgb = clamp(mix(vec3(grey), shown.rgb, saturation), 0.0, shown.a);
  shown = shown * (1.0 - tint.a) + vec4(tint.rgb * tint.a, tint.a);

  // The rim catches the light as the system's key and fill highlights do: a
  // fine line along the edge and a soft glow inside it, brightest where they
  // face the light from the upper left and, less, its echo from the lower right.
  if (light.y > 0.0) {
    float line = clamp(1.0 + edge / light.x, 0.0, 1.0);
    float glow = clamp(1.0 + edge / light.z, 0.0, 1.0);
    float key = clamp(dot(out_, vec2(-0.7071, -0.7071)), 0.0, 1.0);
    float fill = clamp(dot(out_, vec2(0.7071, 0.7071)), 0.0, 1.0);
    float lit = light.y * (0.3 + 0.7 * max(key, 0.6 * fill)) * max(line * line, 0.45 * glow * glow);
    shown = shown * (1.0 - lit) + vec4(lit);
  }
  colour = shown * clamp(0.5 - edge, 0.0, 1.0);
}`;
  var UNIFORMS = [
    "size",
    "radius",
    "curve",
    "turn",
    "depth",
    "bend",
    "split",
    "zoom",
    "soft",
    "finest",
    "origin",
    "span",
    "saturation",
    "gain",
    "light",
    "tint",
    "backed",
    "count",
    "boxes",
    "rounds",
    "curves",
    "paints"
  ];
  var shared;
  var losses = 0;
  var made2 = 0;
  function stage() {
    if (shared !== undefined)
      return shared;
    shared = null;
    if (typeof document === "undefined")
      return null;
    try {
      shared = build();
    } catch {}
    return shared;
  }
  function build() {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext?.("webgl2", { antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
    const pen = document.createElement("canvas").getContext?.("2d", { willReadFrequently: true });
    if (!gl || !pen)
      return null;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT]
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      return null;
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program, "under"), 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.SCISSOR_TEST);
    canvas.addEventListener("webglcontextlost", () => {
      if (document.visibilityState !== "hidden")
        losses = performance.now() - made2 > 1e4 ? 1 : losses + 1;
      shared = losses > 3 ? null : undefined;
      for (const source of sources.values())
        source.texture = null;
    }, { once: true });
    made2 = performance.now();
    const blank = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.viewport(0, 0, 1, 1);
    gl.scissor(0, 0, 1, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    pen.drawImage(canvas, 0, 0);
    gl.deleteTexture(blank);
    const at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));
    return { canvas, gl, at, largest: Math.min(Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096, 8192), pen };
  }
  var KEPT = 30000;
  var sources = new Map;
  function natural(media) {
    const [width, height] = media instanceof HTMLImageElement ? [media.naturalWidth, media.naturalHeight] : media instanceof HTMLVideoElement ? [media.videoWidth, media.videoHeight] : [media.width, media.height];
    if (!width || !height)
      return null;
    if (media instanceof HTMLImageElement && !media.complete)
      return null;
    if (media instanceof HTMLVideoElement && media.readyState < 2)
      return null;
    return [width, height];
  }
  var showing = ({ media, shot }, frame) => media instanceof HTMLImageElement ? decodedAs(media) : media instanceof HTMLVideoElement ? shot ?? media.currentTime : frame;
  var decodes = new WeakMap;
  function decodedAs(picture) {
    const of = picture.currentSrc || picture.src;
    if (typeof picture.decode !== "function")
      return of;
    let decode = decodes.get(picture);
    if (decode?.of !== of) {
      const made = { of, done: false };
      decodes.set(picture, decode = made);
      const settle = () => void (made.done = true);
      picture.decode().then(settle, settle);
    }
    return decode.done ? of : `${of} `;
  }
  function watch(source) {
    const video = source.media;
    if (video instanceof HTMLCanvasElement)
      return;
    const loaded = () => {
      if (!source.barred)
        return;
      source.barred = false;
      const again = [...source.again];
      source.again.clear();
      for (const draw of again)
        draw();
    };
    const event = video instanceof HTMLVideoElement ? "loadeddata" : "load";
    video.addEventListener(event, loaded);
    source.unwatch = () => video.removeEventListener(event, loaded);
    if (!(video instanceof HTMLVideoElement) || !video.requestVideoFrameCallback)
      return;
    source.shot = 0;
    const next = () => {
      if (!source.held)
        return;
      source.shot++;
      video.requestVideoFrameCallback(next);
    };
    video.requestVideoFrameCallback(next);
  }
  function refresh(on, source, frame) {
    if (source.barred)
      return false;
    if (source.frame === frame)
      return !!source.texture;
    source.frame = frame;
    const { media } = source;
    if (!media.isConnected)
      return !!source.texture;
    if (media instanceof HTMLCanvasElement)
      painted = true;
    const own = natural(media);
    if (!own)
      return !!source.texture;
    const shows = showing(source, frame);
    if (source.texture && shows === source.shows)
      return true;
    const { gl } = on;
    if (!source.texture) {
      source.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, source.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else
      gl.bindTexture(gl.TEXTURE_2D, source.texture);
    try {
      const fits = Math.min(1, on.largest / own[0], on.largest / own[1]);
      if (fits < 1) {
        const paper = on.pen.canvas;
        paper.width = Math.floor(own[0] * fits);
        paper.height = Math.floor(own[1] * fits);
        on.pen.drawImage(media, 0, 0, paper.width, paper.height);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
        [source.width, source.height] = [paper.width, paper.height];
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, media);
        [source.width, source.height] = own;
      }
    } catch {
      source.barred = true;
      gl.deleteTexture(source.texture);
      source.texture = null;
      for (const lens of source.lenses)
        lens.bar();
      return false;
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    source.shows = shows;
    source.version++;
    return true;
  }
  function amountOf(filter, name) {
    const [, amount, percent] = new RegExp(`${name}\\(\\s*([\\d.]+)(%?)\\s*\\)`).exec(filter) ?? [];
    return amount ? parseFloat(amount) / (percent ? 100 : 1) : 1;
  }
  function finishOf(style) {
    const filter = style.getPropertyValue("--lg-filter");
    if (filter.trim())
      return { gain: amountOf(filter, "brightness"), saturation: amountOf(filter, "saturate") };
    const gain = parseFloat(style.getPropertyValue("--lg-gain"));
    const saturation = parseFloat(style.getPropertyValue("--lg-saturate"));
    return { gain: Number.isFinite(gain) ? gain : 1, saturation: Number.isFinite(saturation) ? saturation : 1.5 };
  }
  function placed(media, own, style) {
    const box = media.getBoundingClientRect();
    const fit = style.objectFit;
    if (fit === "fill" || !fit)
      return box;
    const across = box.width / own[0];
    const down = box.height / own[1];
    let scale = fit === "cover" ? Math.max(across, down) : fit === "contain" ? Math.min(across, down) : 1;
    if (fit === "none" || fit === "scale-down") {
      const laid = media.offsetWidth ? box.width / media.offsetWidth : 1;
      scale = fit === "none" ? laid : Math.min(laid, across, down);
    }
    const width = own[0] * scale;
    const height = own[1] * scale;
    const [x = "50%", y = "50%"] = style.objectPosition.split(" ");
    const along = (value, free, laid) => value.endsWith("%") ? free * parseFloat(value) / 100 : (parseFloat(value) || 0) * laid;
    return new DOMRect(box.x + along(x, box.width - width, media.offsetWidth ? box.width / media.offsetWidth : 1), box.y + along(y, box.height - height, media.offsetHeight ? box.height / media.offsetHeight : 1), width, height);
  }
  var lenses = new Set;
  var ticking = 0;
  var frames = 0;
  var painted = false;
  var LATER = -1;
  var after;
  function later() {
    if (!after) {
      after = new MessageChannel;
      after.port1.onmessage = () => {
        if (ticking === LATER)
          ticking = lenses.size ? requestAnimationFrame(tick2) : 0;
      };
    }
    ticking = LATER;
    after.port2.postMessage(0);
  }
  function tick2() {
    frames++;
    painted = false;
    const on = stage();
    if (on) {
      for (const lens of lenses)
        lens.draw(on, frames);
    } else {
      for (const lens of [...lenses])
        lens.bar(true);
      lenses.clear();
    }
    if (!lenses.size)
      ticking = 0;
    else if (painted && typeof MessageChannel !== "undefined")
      later();
    else
      ticking = requestAnimationFrame(tick2);
  }
  var colours = new Map;
  var swatch;
  function parse(colour) {
    let parsed = colours.get(colour);
    if (parsed)
      return parsed;
    if (swatch === undefined) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      swatch = canvas.getContext("2d", { willReadFrequently: true });
    }
    const pen = swatch;
    if (!pen)
      return [0, 0, 0, 0];
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = "#0000";
    pen.fillStyle = colour;
    pen.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = pen.getImageData(0, 0, 1, 1).data;
    parsed = [r / 255, g / 255, b / 255, a / 255];
    if (colours.size > 64)
      colours.clear();
    colours.set(colour, parsed);
    return parsed;
  }
  var drawsWhole = (source) => MEDIA.test(source.tagName) && !!stage();
  var drawsGlass = () => !!stage();
  function bevel(style, shape, options) {
    const share = parseFloat(style.getPropertyValue("--lg-glass-depth"));
    return Number.isFinite(share) ? Math.max(0, Math.min(1, share)) * Math.min(shape.width, shape.height) / 2 : depthOf(shape, options);
  }
  var hole = (shape) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${shape.width} ${shape.height}' preserveAspectRatio='none'>${shape.exponent ? `<path d='${outline(shape)}'/>` : `<rect width='${shape.width}' height='${shape.height}' rx='${shape.radius}'/>`}</svg>`)}")`;
  function createOpticLens(glass, media, options, optic = {}) {
    const { layers, replaces, tune, instead } = optic;
    let other = null;
    const layer = document.createElement("i");
    layer.className = "lg-drawn";
    layer.setAttribute("aria-hidden", "true");
    const canvas = document.createElement("canvas");
    const to = canvas.getContext("2d");
    layer.append(canvas);
    let source = media ? sources.get(media) : undefined;
    if (media && !source) {
      source = { media, texture: null, width: 0, height: 0, shows: undefined, frame: -1, version: 0, barred: false, lenses: new Set, held: 0, again: new Set };
      sources.set(media, source);
    }
    if (source && !source.held++) {
      clearTimeout(source.spare);
      source.unwatch?.();
      watch(source);
    }
    const from = source ?? null;
    const ready = whenIdle(() => {
      if (gone || matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)").matches)
        return;
      const on = stage();
      if (on && from && !from.texture && media instanceof HTMLImageElement)
        refresh(on, from, frames);
    });
    const boxes = new Float32Array(16);
    const rounds = new Float32Array(4);
    const curves = new Float32Array(4);
    const paints = new Float32Array(16);
    let active = false;
    let gone = false;
    let shape = null;
    let depth = 0;
    let bend = 0;
    let dispersion = 0;
    let blur = 0;
    let saturation = 1.5;
    let gain = 1;
    let zoom = 1;
    let last = "";
    let was = "";
    let cut = "";
    let masked = "";
    let style = null;
    let fit = null;
    const read = () => {
      style = getComputedStyle(glass);
      fit = media ? getComputedStyle(media) : null;
      shape = shapeOf(glass, style);
      if (!shape)
        return;
      if (tune) {
        depth = tune.depth * Math.min(shape.width, shape.height) / 2;
        const bends = !flat(glass);
        bend = bends ? tune.bend * depth : 0;
        ({ dispersion, blur } = tune);
        saturation = tune.saturate ?? 1.5;
        gain = 1;
        zoom = bends ? tune.zoom ?? 1 : 1;
      } else {
        depth = bevel(style, shape, options);
        const tuned = tuning(style, shape, options);
        bend = tuned.reach / Math.max(depthOf(shape, options), 0.001) * depth * 0.5;
        dispersion = tuned.dispersion;
        const frost = parseFloat(style.getPropertyValue("--lg-blur"));
        blur = Number.isFinite(frost) ? frost : 3;
        ({ gain, saturation } = finishOf(style));
        const grown = parseFloat(style.getPropertyValue("--lg-glass-zoom"));
        zoom = Number.isFinite(grown) ? Math.max(0.25, Math.min(8, grown)) : 1;
      }
      cut = replaces ? hole(shape) : "";
      const now = [shape.width, shape.height, shape.radius, shape.exponent ?? 2, depth, bend, dispersion, blur, saturation, gain, zoom].join("|");
      if (now === was)
        return;
      was = now;
      last = "";
      masked = "";
    };
    const show = (on) => {
      if (on) {
        if (layer.parentNode !== glass)
          glass.prepend(layer);
      } else {
        layer.remove();
        glass.removeAttribute("data-drawn");
      }
    };
    const retry = () => {
      if (gone || !other)
        return;
      other.setActive(false);
      other.destroy();
      other = null;
      if (!active)
        return;
      active = false;
      lens.setActive(true);
    };
    const drawn = {
      bar(lost) {
        if (layers && !lost)
          return;
        show(false);
        if (replaces)
          mask(replaces);
        masked = "";
        from?.lenses.delete(drawn);
        lenses.delete(drawn);
        if (other || !instead)
          return;
        other = instead();
        if (!lost)
          from?.again.add(retry);
        if (active)
          other.setActive(true);
      },
      draw(on, frame) {
        if (!to || !shape || !style)
          return;
        if (glass.offsetWidth !== shape.width || glass.offsetHeight !== shape.height) {
          read();
          if (!shape)
            return;
        }
        const at = glass.getBoundingClientRect();
        if (!at.width || !at.height || at.bottom < 0 || at.right < 0 || at.top > innerHeight || at.left > innerWidth)
          return;
        if (layer.checkVisibility?.() === false)
          return;
        const density = Math.min(devicePixelRatio || 1, 2);
        let box = at;
        const backing = from && !(from.barred && layers) ? from : null;
        if (backing && media && fit) {
          if (!refresh(on, backing, frame))
            return;
          const own = natural(media);
          if (!own)
            return;
          box = placed(media, own, fit);
          if (!box.width || !box.height)
            return;
        }
        if (layer.parentNode !== glass)
          show(true);
        if (replaces && !backing) {
          const behind = replaces.getBoundingClientRect();
          const unit = replaces.offsetWidth ? behind.width / replaces.offsetWidth : 1;
          const position = `${((at.x - behind.x) / unit).toFixed(2)}px ${((at.y - behind.y) / unit).toFixed(2)}px, 0 0`;
          const size = `${(at.width / unit).toFixed(2)}px ${(at.height / unit).toFixed(2)}px, 100% 100%`;
          if (position + size !== masked) {
            masked = position + size;
            mask(replaces, { image: `${cut}, linear-gradient(#000, #000)`, position, size });
          }
        }
        let count = 0;
        for (const each of layers?.() ?? []) {
          if (count === 4)
            break;
          const its = each.getBoundingClientRect();
          if (!its.width || !its.height)
            continue;
          const look = getComputedStyle(each);
          const [r, g, b, a] = parse(look.backgroundColor);
          const alpha = a * (parseFloat(look.opacity) || 0);
          if (alpha <= 0)
            continue;
          const grown = each.offsetWidth ? its.width / each.offsetWidth : 1;
          boxes.set([
            (its.x + its.width / 2 - at.x) * density,
            (its.y + its.height / 2 - at.y) * density,
            its.width / 2 * density,
            its.height / 2 * density
          ], count * 4);
          const cornered = shapeOf(each, look);
          rounds[count] = (cornered?.radius ?? 0) * grown * density;
          curves[count] = cornered?.exponent ?? 2;
          paints.set([r, g, b, alpha], count * 4);
          count++;
        }
        const tint = style.backgroundColor;
        const key = [
          (at.x - box.x).toFixed(2),
          (at.y - box.y).toFixed(2),
          at.width.toFixed(2),
          at.height.toFixed(2),
          box.width.toFixed(2),
          box.height.toFixed(2),
          density,
          depth,
          bend,
          dispersion,
          blur,
          tint,
          backing?.version,
          count,
          count ? boxes.subarray(0, count * 4).join() + rounds.subarray(0, count).join() + curves.subarray(0, count).join() + paints.subarray(0, count * 4).join() : ""
        ].join("|");
        if (key === last)
          return;
        last = key;
        const width = Math.round(at.width * density);
        const height = Math.round(at.height * density);
        const { gl, at: set } = on;
        const roomy = (side) => Math.ceil(side * 1.25 / 64) * 64;
        if (on.canvas.width < width)
          on.canvas.width = roomy(width);
        if (on.canvas.height < height)
          on.canvas.height = roomy(height);
        const scale = Math.min(at.width, at.height) / Math.min(shape.width, shape.height) * density;
        const round = Math.min(Math.max(shape.radius, depth), Math.min(shape.width, shape.height) / 2);
        gl.viewport(0, 0, width, height);
        gl.scissor(0, 0, width, height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, backing?.texture ?? null);
        gl.uniform1f(set.backed, backing ? 1 : 0);
        gl.uniform1i(set.count, count);
        if (count) {
          gl.uniform4fv(set.boxes, boxes);
          gl.uniform1fv(set.rounds, rounds);
          gl.uniform1fv(set.curves, curves);
          gl.uniform4fv(set.paints, paints);
        }
        gl.uniform2f(set.size, width, height);
        gl.uniform1f(set.radius, shape.radius * scale);
        gl.uniform1f(set.curve, shape.exponent ?? 2);
        gl.uniform1f(set.turn, round * scale);
        gl.uniform1f(set.depth, depth * scale);
        gl.uniform1f(set.bend, bend * scale);
        gl.uniform1f(set.split, 0.2 * dispersion);
        gl.uniform1f(set.zoom, zoom);
        gl.uniform2f(set.origin, (at.x - box.x) * density, (at.y - box.y) * density);
        gl.uniform2f(set.span, box.width * density, box.height * density);
        const texels = from ? Math.max(from.width / (box.width * density), from.height / (box.height * density)) : 1;
        gl.uniform1f(set.finest, Math.log2(Math.max(texels, 0.001)));
        gl.uniform1f(set.soft, Math.log2(Math.max(1, 2.5 * blur * scale)));
        gl.uniform1f(set.saturation, saturation);
        gl.uniform1f(set.gain, gain);
        gl.uniform3f(set.light, 1.5 * density, tune?.rim ?? 0, Math.max(1.5 * density, 0.07 * Math.min(width, height)));
        gl.uniform4f(set.tint, ...parse(tint));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        } else
          to.clearRect(0, 0, width, height);
        to.drawImage(on.canvas, 0, on.canvas.height - height, width, height, 0, 0, width, height);
        if (!glass.hasAttribute("data-drawn"))
          glass.setAttribute("data-drawn", "whole");
      }
    };
    const lens = {
      setActive(next) {
        if (next === active)
          return;
        active = next;
        if (instead && !other && (layers ? !stage() : from?.barred)) {
          other = instead();
          if (stage())
            from?.again.add(retry);
        }
        if (other)
          return other.setActive(next);
        if (active) {
          if (from?.barred && !layers || !stage())
            return;
          read();
          show(true);
          from?.lenses.add(drawn);
          lenses.add(drawn);
          drawn.draw(stage(), frames);
          ticking ||= requestAnimationFrame(tick2);
        } else {
          show(false);
          if (replaces)
            mask(replaces);
          masked = "";
          from?.lenses.delete(drawn);
          lenses.delete(drawn);
        }
      },
      update(amount) {
        other?.update(amount);
      },
      refit() {
        if (other)
          other.refit();
        else if (active)
          read();
      },
      destroy() {
        if (gone)
          return;
        gone = true;
        ready();
        lens.setActive(false);
        other?.destroy();
        from?.again.delete(retry);
        if (!from || !media || --from.held > 0)
          return;
        from.spare = setTimeout(() => {
          if (from.held)
            return;
          from.unwatch?.();
          if (from.texture && shared)
            shared.gl.deleteTexture(from.texture);
          from.texture = null;
          if (sources.get(media) === from)
            sources.delete(media);
        }, KEPT);
      }
    };
    return lens;
  }

  // src/engine/drawn.ts
  var drawsLens = () => boxUnits() && !!stage2();
  var clamp2 = (value, min, max) => Math.min(max, Math.max(min, value));
  var VERTEX2 = `#version 300 es
out vec2 uv;
out vec2 st;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  uv = vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5;
  st = (corner + 1.0) * 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;
  var BEND = `#version 300 es
precision highp float;
uniform sampler2D under;
uniform sampler2D field;
uniform vec2 size;
uniform vec2 window;
uniform vec2 origin;
uniform float scale;
uniform float reach;
uniform float split;
in vec2 st;
out vec4 colour;

vec4 at(vec2 point) {
  vec2 from = (origin + point * scale) / window;
  if (any(lessThan(from, vec2(0.0))) || any(greaterThan(from, vec2(1.0)))) return vec4(0.0);
  return texture(under, from);
}

void main() {
  vec2 point = st * size;
  vec2 pull = texture(field, st).rg * reach;
  vec4 red = at(point - pull * (1.0 + 0.2 * split));
  vec4 green = at(point - pull * (1.0 + 0.1 * split));
  vec4 blue = at(point - pull);
  colour = vec4(red.r, green.g, blue.b, (red.a + green.a + blue.a) / 3.0);
}`;
  var SOFTEN = `#version 300 es
precision highp float;
uniform sampler2D under;
uniform vec2 stride;
in vec2 st;
out vec4 colour;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -8; i <= 8; i++) {
    float x = float(i) * 0.375;
    float weight = exp(-0.5 * x * x);
    sum += texture(under, st + stride * x) * weight;
    total += weight;
  }
  colour = sum / total;
}`;
  var FINISH = `#version 300 es
precision highp float;
uniform sampler2D under;
uniform sampler2D field;
uniform float saturation;
uniform float gain;
uniform vec4 tint;
in vec2 uv;
out vec4 colour;
void main() {
  vec4 lens = texture(field, uv);
  vec4 seen = texture(under, uv);
  seen.rgb = min(seen.rgb * gain, seen.a);
  float grey = dot(seen.rgb, vec3(0.2126, 0.7152, 0.0722));
  seen.rgb = clamp(mix(vec3(grey), seen.rgb, saturation), 0.0, seen.a);
  seen.rgb = seen.rgb * (1.0 - tint.a) + tint.rgb * tint.a * seen.a;
  colour = seen * min(lens.b, lens.a);
}`;
  var shared2;
  function stage2() {
    if (shared2 !== undefined)
      return shared2;
    shared2 = null;
    if (typeof document === "undefined")
      return null;
    try {
      shared2 = build2();
    } catch {}
    return shared2;
  }
  function build2() {
    const canvas = document.createElement("canvas");
    const paper = document.createElement("canvas");
    const gl = canvas.getContext?.("webgl2", { antialias: false, depth: false, stencil: false });
    const pen = paper.getContext?.("2d");
    if (!gl || !pen)
      return null;
    const step = (fragment, ...names) => {
      const program = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, VERTEX2],
        [gl.FRAGMENT_SHADER, fragment]
      ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        return null;
      gl.useProgram(program);
      gl.uniform1i(gl.getUniformLocation(program, "under"), 0);
      gl.uniform1i(gl.getUniformLocation(program, "field"), 1);
      return { program, at: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) };
    };
    const bend = step(BEND, "size", "window", "origin", "scale", "reach", "split");
    const soften = step(SOFTEN, "stride");
    const finish = step(FINISH, "saturation", "gain", "tint");
    if (!bend || !soften || !finish)
      return null;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.SCISSOR_TEST);
    const under = texture(gl);
    const frame = gl.createFramebuffer();
    canvas.addEventListener("webglcontextlost", () => {
      shared2 = undefined;
    });
    const largest = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096;
    return { canvas, gl, bend, soften, finish, under, largest, drawn: new Map, frame, paper, pen };
  }
  function texture(gl) {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  }
  var percent = (value, fallback) => value?.endsWith("%") ? parseFloat(value) / 100 : value === "left" || value === "top" ? 0 : value === "right" || value === "bottom" ? 1 : fallback;
  function rounded(pen, box, radius) {
    pen.beginPath();
    if (radius > 0 && pen.roundRect)
      pen.roundRect(box.x, box.y, box.width, box.height, Math.min(radius, box.width / 2, box.height / 2));
    else
      pen.rect(box.x, box.y, box.width, box.height);
  }
  function place2(pen, media, across, down, box, fit, position, radius) {
    if (!across || !down || !box.width || !box.height)
      return;
    let width = box.width;
    let height = box.height;
    const cover = Math.max(box.width / across, box.height / down);
    const contain = Math.min(box.width / across, box.height / down);
    const scale = fit === "cover" ? cover : fit === "contain" ? contain : fit === "scale-down" ? Math.min(1, contain) : fit === "none" ? 1 : 0;
    if (scale) {
      width = across * scale;
      height = down * scale;
    }
    const [x, y] = position.split(" ");
    pen.save();
    rounded(pen, box, radius);
    pen.clip();
    pen.drawImage(media, box.x + (box.width - width) * percent(x, 0.5), box.y + (box.height - height) * percent(y, 0.5), width, height);
    pen.restore();
  }
  function split(list) {
    const parts = [];
    let depth = 0;
    let from = 0;
    for (let i = 0;i < list.length; i++) {
      if (list[i] === "(")
        depth++;
      else if (list[i] === ")")
        depth--;
      else if (list[i] === "," && !depth) {
        parts.push(list.slice(from, i).trim());
        from = i + 1;
      }
    }
    parts.push(list.slice(from).trim());
    return parts;
  }
  var SIDES = { top: 0, right: 90, bottom: 180, left: 270 };
  function gradient(pen, value, box) {
    const inner = /^linear-gradient\((.*)\)$/s.exec(value)?.[1];
    if (!inner)
      return null;
    const stops = split(inner);
    let angle = 180;
    const first = stops[0];
    if (/^-?[\d.]+deg$/.test(first)) {
      angle = parseFloat(first);
      stops.shift();
    } else if (first.startsWith("to ")) {
      const [a, b] = first.slice(3).split(" ");
      if (b === undefined)
        angle = SIDES[a] ?? 180;
      else {
        const across = a === "left" || b === "left" ? -1 : 1;
        const up = a === "top" || b === "top" ? 1 : -1;
        angle = Math.atan2(across * box.height, up * box.width) * 180 / Math.PI;
      }
      stops.shift();
    }
    const radians = angle * Math.PI / 180;
    const dx = Math.sin(radians);
    const dy = -Math.cos(radians);
    const half = (Math.abs(box.width * dx) + Math.abs(box.height * dy)) / 2;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const made = pen.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
    const placed = stops.map((stop) => {
      const at = /^(.*?)\s+(-?[\d.]+)(%|px)$/.exec(stop);
      return at ? { colour: at[1], at: at[3] === "%" ? parseFloat(at[2]) / 100 : parseFloat(at[2]) / (2 * half) } : { colour: stop, at: NaN };
    });
    if (placed.length < 2)
      return null;
    if (Number.isNaN(placed[0].at))
      placed[0].at = 0;
    if (Number.isNaN(placed.at(-1).at))
      placed.at(-1).at = 1;
    for (let i = 1;i < placed.length; i++) {
      if (!Number.isNaN(placed[i].at))
        continue;
      let next = i;
      while (Number.isNaN(placed[next].at))
        next++;
      for (let k = i;k < next; k++)
        placed[k].at = placed[i - 1].at + (placed[next].at - placed[i - 1].at) * (k - i + 1) / (next - i + 1);
    }
    try {
      let last = 0;
      for (const stop of placed)
        made.addColorStop(last = clamp2(Math.max(stop.at, last), 0, 1), stop.colour);
    } catch {
      return null;
    }
    return made;
  }
  var images = new Map;
  function image(url, loaded) {
    let made = images.get(url);
    if (!made) {
      made = new Image;
      made.crossOrigin = "anonymous";
      made.src = url;
      images.set(url, made);
    }
    if (!made.complete)
      made.addEventListener("load", loaded, { once: true });
    return made;
  }
  var INKED = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "fill-opacity", "stroke-opacity"];
  function drawing(element, style) {
    const copy = element.cloneNode(true);
    const originals = [element, ...element.querySelectorAll("*")];
    const copies = [copy, ...copy.querySelectorAll("*")];
    originals.forEach((original, i) => {
      const look = original === element ? style : getComputedStyle(original);
      for (const name of INKED)
        copies[i].style.setProperty(name, look.getPropertyValue(name));
    });
    const box = element.getBoundingClientRect();
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", String(box.width || 1));
    copy.setAttribute("height", String(box.height || 1));
    for (const name of ["width", "height", "transform", "translate", "rotate", "scale"])
      copy.style.removeProperty(name);
    copy.style.color = style.color;
    return `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  }
  var transparent = (colour) => colour === "transparent" || /,\s*0\)$|\/\s*0\)$/.test(colour);
  function boxes(element, style, alpha, changed, pieces) {
    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    const colour = style.backgroundColor;
    const layer = split(style.backgroundImage).at(-1);
    const url = /^url\(["']?(.*?)["']?\)$/.exec(layer)?.[1];
    const picture = url ? image(url, changed) : null;
    const filled = !transparent(colour);
    if (filled || layer !== "none") {
      const size = style.backgroundSize.split(",").at(-1).trim();
      const position = style.backgroundPosition.split(",").at(-1).trim();
      pieces.push({
        element,
        alpha,
        media: picture ?? undefined,
        paint(pen, box) {
          if (filled) {
            pen.fillStyle = colour;
            rounded(pen, box, radius);
            pen.fill();
          }
          if (picture) {
            if (!this.barred && picture.complete && picture.naturalWidth) {
              const fit = size === "cover" || size === "contain" ? size : size === "auto" ? "none" : "fill";
              place2(pen, picture, picture.naturalWidth, picture.naturalHeight, box, fit, position, radius);
            }
            return;
          }
          const fill = gradient(pen, layer, box);
          if (!fill)
            return;
          pen.fillStyle = fill;
          rounded(pen, box, radius);
          pen.fill();
        }
      });
    }
    const fit = style.objectFit;
    const position = style.objectPosition;
    if (element instanceof HTMLImageElement) {
      if (!element.complete)
        element.addEventListener("load", changed, { once: true });
      pieces.push({
        element,
        alpha,
        media: element,
        paint(pen, box) {
          if (!this.barred && element.complete && element.naturalWidth) {
            place2(pen, element, element.naturalWidth, element.naturalHeight, box, fit, position, radius);
          }
        }
      });
    } else if (element instanceof HTMLVideoElement) {
      pieces.push({
        element,
        alpha,
        media: element,
        live: () => `${element.currentTime}|${element.readyState}`,
        paint(pen, box) {
          if (!this.barred && element.readyState >= 2) {
            place2(pen, element, element.videoWidth, element.videoHeight, box, fit, position, radius);
          }
        }
      });
    } else if (element instanceof SVGSVGElement) {
      const picture = image(drawing(element, style), changed);
      pieces.push({
        element,
        alpha,
        paint(pen, box) {
          if (picture.complete && picture.naturalWidth)
            pen.drawImage(picture, box.x, box.y, box.width, box.height);
        }
      });
    } else if (element instanceof HTMLCanvasElement) {
      let frame = 0;
      pieces.push({
        element,
        alpha,
        media: element,
        live: () => frame++,
        paint(pen, box) {
          if (!this.barred && element.width && element.height) {
            place2(pen, element, element.width, element.height, box, "fill", position, radius);
          }
        }
      });
    }
  }
  function words(node, style, pen, origin) {
    const found = [];
    const range = document.createRange();
    const metrics = pen.measureText("x");
    const ascent = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent;
    const descent = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent;
    const upper = style.textTransform === "uppercase";
    const lower = style.textTransform === "lowercase";
    let word = null;
    let right = 0;
    let top = 0;
    let at = 0;
    for (const letter of node.data) {
      range.setStart(node, at);
      range.setEnd(node, at += letter.length);
      const box = range.getClientRects()[0];
      if (!box || !box.width || !letter.trim()) {
        word = null;
        continue;
      }
      if (word && (Math.abs(box.top - top) > box.height / 2 || box.left < right - 1))
        word = null;
      if (!word) {
        const baseline = box.top + (box.height - ascent - descent) / 2 + ascent;
        found.push(word = { text: "", x: box.left - origin.left, y: baseline - origin.top });
        top = box.top;
      }
      word.text += upper ? letter.toUpperCase() : lower ? letter.toLowerCase() : letter;
      right = box.right;
    }
    return found;
  }
  function text(node, parent, style, alpha, pen, pieces) {
    if (!node.data.trim())
      return;
    const box = parent.getBoundingClientRect();
    const grown = parent instanceof HTMLElement && parent.offsetHeight ? box.height / parent.offsetHeight : 1;
    const font = `${style.fontStyle} ${style.fontWeight} ${parseFloat(style.fontSize) * grown}px ${style.fontFamily}`;
    const spacing = style.letterSpacing === "normal" ? "0px" : `${parseFloat(style.letterSpacing) * grown}px`;
    const colour = style.webkitTextFillColor || style.color;
    pen.font = font;
    const found = words(node, style, pen, box);
    if (!found.length || transparent(colour))
      return;
    pieces.push({
      element: parent,
      alpha,
      paint(to, box) {
        to.font = font;
        to.fillStyle = colour;
        to.textBaseline = "alphabetic";
        if ("letterSpacing" in to)
          to.letterSpacing = spacing;
        for (const word of found)
          to.fillText(word.text, box.x + word.x, box.y + word.y);
        if ("letterSpacing" in to)
          to.letterSpacing = "0px";
      }
    });
  }
  var scenes = new Map;
  function scene(source) {
    const found = scenes.get(source);
    if (found)
      return found;
    const made = {
      source,
      lenses: new Set,
      pieces: [],
      stale: true,
      version: 0,
      measured: -1,
      from: new DOMRect,
      boxes: [],
      key: "",
      whole: null,
      stop() {}
    };
    const mark = () => {
      made.stale = true;
    };
    const observer = new MutationObserver((records) => {
      if (records.some((record) => !(record.target instanceof Element) || !record.target.closest(".lg-drawn")))
        mark();
    });
    observer.observe(source, { subtree: true, childList: true, characterData: true, attributes: true });
    const resizes = new ResizeObserver(mark);
    resizes.observe(source);
    window.addEventListener("resize", mark);
    source.addEventListener("load", mark, true);
    document.fonts?.addEventListener?.("loadingdone", mark);
    const theme = new MutationObserver(mark);
    theme.observe(document.documentElement, { attributes: true });
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener?.("change", mark);
    made.stop = () => {
      theme.disconnect();
      scheme.removeEventListener?.("change", mark);
      observer.disconnect();
      resizes.disconnect();
      window.removeEventListener("resize", mark);
      source.removeEventListener("load", mark, true);
      document.fonts?.removeEventListener?.("loadingdone", mark);
      const { whole } = made;
      if (whole && whole.of === shared2)
        whole.of.gl.deleteTexture(whole.texture);
      made.whole = null;
    };
    scenes.set(source, made);
    return made;
  }
  function survey(made, pen) {
    made.stale = false;
    made.version++;
    const pieces = made.pieces = [];
    const changed = () => {
      made.version++;
    };
    const visit = (element, alpha) => {
      const style = getComputedStyle(element);
      if (style.display === "none" || element.classList.contains("lg-drawn"))
        return;
      alpha *= parseFloat(style.opacity) || 0;
      if (alpha <= 0)
        return;
      const shown = style.visibility !== "hidden";
      if (shown)
        boxes(element, style, alpha, changed, pieces);
      if (element instanceof SVGSVGElement)
        return;
      for (const child of element.childNodes) {
        if (child instanceof Element)
          visit(child, alpha);
        else if (shown && child instanceof Text)
          text(child, element, style, alpha, pen, pieces);
      }
    };
    visit(made.source, 1);
  }
  function measure(made, frame, pen) {
    if (made.measured === frame)
      return;
    made.measured = frame;
    if (made.stale)
      survey(made, pen);
    const from = made.from = made.source.getBoundingClientRect();
    let key = `${made.version}`;
    made.boxes = made.pieces.map((piece) => {
      const box = piece.element.getBoundingClientRect();
      key += `|${(box.x - from.x).toFixed(2)},${(box.y - from.y).toFixed(2)},${box.width.toFixed(2)},${box.height.toFixed(2)}`;
      if (piece.live)
        key += `,${piece.live()}`;
      return box;
    });
    made.key = key;
  }
  function readable(media) {
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const pen = probe.getContext("2d");
    try {
      pen.drawImage(media, 0, 0, 1, 1);
      pen.getImageData(0, 0, 1, 1);
      return true;
    } catch {
      return false;
    }
  }
  function paintInto(on, made, target, left, top, density, across, down, near) {
    const { gl, pen, paper } = on;
    const from = made.from;
    if (paper.width !== across || paper.height !== down) {
      paper.width = across;
      paper.height = down;
    }
    const paint = () => {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, across, down);
      pen.setTransform(density, 0, 0, density, -left * density, -top * density);
      pen.save();
      pen.beginPath();
      pen.rect(from.x, from.y, from.width, from.height);
      pen.clip();
      made.pieces.forEach((piece, i) => {
        const box = made.boxes[i];
        if (near && (box.right < near.left || box.left > near.right || box.bottom < near.top || box.top > near.bottom))
          return;
        pen.globalAlpha = piece.alpha;
        piece.paint(pen, box);
      });
      pen.restore();
    };
    const upload = () => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
    };
    paint();
    try {
      upload();
      return true;
    } catch {
      for (const piece of made.pieces)
        if (piece.media && !piece.barred)
          piece.barred = !readable(piece.media);
      paper.width = across;
      paint();
      try {
        upload();
        return true;
      } catch {
        return false;
      }
    }
  }
  var WHOLE = 1 << 23;
  function paintWhole(on, made, density) {
    const { width, height } = made.from;
    if (!width || !height || made.pieces.some((piece) => piece.live))
      return null;
    const finest = Math.min(density, on.largest / Math.max(width, height), Math.sqrt(WHOLE / (width * height)));
    if (finest < Math.min(density, 2))
      return null;
    const key = `${made.key}|${finest}`;
    let whole = made.whole;
    if (whole?.of === on && whole.key === key)
      return whole;
    if (whole?.of !== on)
      whole = made.whole = { texture: texture(on.gl), of: on, key: "", density: 0, across: 0, down: 0 };
    whole.key = "";
    whole.density = finest;
    whole.across = Math.ceil(width * finest);
    whole.down = Math.ceil(height * finest);
    if (!paintInto(on, made, whole.texture, made.from.x, made.from.y, finest, whole.across, whole.down, null))
      return null;
    on.paper.width = on.paper.height = 0;
    whole.key = key;
    return whole;
  }
  var lenses2 = new Set;
  var ticking2 = 0;
  var frames2 = 0;
  function tick3() {
    frames2++;
    for (const lens of lenses2)
      lens.draw(frames2);
    ticking2 = lenses2.size ? requestAnimationFrame(tick3) : 0;
  }
  var fields = new Map;
  function parse2(pen, colour) {
    pen.fillStyle = "#0000";
    pen.fillStyle = colour;
    const value = String(pen.fillStyle);
    if (value.startsWith("#")) {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16) / 255);
      return [r, g, b, 1];
    }
    const [r = 0, g = 0, b = 0, a = 1] = (value.match(/[\d.]+/g) ?? []).map(Number);
    return [r / 255, g / 255, b / 255, a];
  }
  function createDrawnLens(glass, content, options) {
    const made = scene(content);
    const layer = document.createElement("i");
    layer.className = "lg-drawn";
    layer.setAttribute("aria-hidden", "true");
    const canvas = document.createElement("canvas");
    const to = canvas.getContext("2d");
    layer.append(canvas);
    let active = false;
    let shape = null;
    let reach = 0;
    let dispersion = 0;
    let blur = 0;
    let fieldKey = "";
    let field = null;
    let fieldOf = null;
    let last = "";
    let was = "";
    const read = () => {
      const style = getComputedStyle(glass);
      shape = shapeOf(glass, style);
      if (!shape)
        return;
      ({ reach, dispersion } = tuning(style, shape, options));
      const frost = parseFloat(style.getPropertyValue("--lg-blur"));
      blur = Number.isFinite(frost) ? frost : 3;
      const density = Math.min(devicePixelRatio || 1, 2);
      const key = [shape.width, shape.height, shape.radius, shape.exponent ?? 2, density, JSON.stringify(options)].join("|");
      if (key !== fieldKey)
        field = null;
      fieldKey = key;
      const now = [key, reach, dispersion, blur].join("|");
      if (now === was)
        return;
      was = now;
      last = "";
    };
    const pull = (on) => {
      if (field && fieldOf === on)
        return field;
      let drawn = fields.get(fieldKey);
      if (!drawn) {
        if (fields.size > 32)
          fields.clear();
        const density = Math.min(devicePixelRatio || 1, 2);
        fields.set(fieldKey, drawn = lensField(shape, options, density));
      }
      const { gl } = on;
      gl.activeTexture(gl.TEXTURE1);
      field = texture(gl);
      fieldOf = on;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, drawn.columns, drawn.rows, 0, gl.RGBA, gl.FLOAT, drawn.data);
      return field;
    };
    const drawn = {
      draw(frame) {
        const on = stage2();
        if (!on || !to || !shape)
          return;
        if (layer.parentNode !== glass)
          glass.prepend(layer);
        const at = glass.getBoundingClientRect();
        if (!at.width || !at.height || at.bottom < 0 || at.right < 0 || at.top > innerHeight || at.left > innerWidth)
          return;
        measure(made, frame, on.pen);
        const density = Math.min(devicePixelRatio || 1, 3);
        const scale = Math.min(at.width, at.height) / Math.min(shape.width, shape.height);
        const pulled = reach * scale / 2;
        const frost = blur * scale;
        const margin = Math.ceil(pulled * (1 + 0.2 * dispersion)) + 1;
        const finished = getComputedStyle(glass);
        const tint = finished.backgroundColor;
        const { gain, saturation } = finishOf(finished);
        const from = made.from;
        const key = [
          (at.x - from.x).toFixed(2),
          (at.y - from.y).toFixed(2),
          at.width.toFixed(2),
          at.height.toFixed(2),
          density,
          pulled,
          dispersion,
          frost,
          tint,
          gain,
          saturation,
          fieldKey,
          made.key
        ].join("|");
        if (key === last)
          return;
        last = key;
        const { gl, pen } = on;
        let under;
        let span;
        let origin;
        let finer = 1;
        const whole = paintWhole(on, made, density);
        if (whole) {
          under = whole.texture;
          span = [whole.across, whole.down];
          origin = [(at.x - from.x) * whole.density, (at.y - from.y) * whole.density];
          finer = whole.density / density;
        } else {
          const across = Math.ceil((at.width + 2 * margin) * density);
          const down = Math.ceil((at.height + 2 * margin) * density);
          const near = new DOMRect(at.x - margin, at.y - margin, at.width + 2 * margin, at.height + 2 * margin);
          if (!paintInto(on, made, on.under, near.x, near.y, density, across, down, near))
            return;
          under = on.under;
          span = [across, down];
          origin = [margin * density, margin * density];
        }
        const width = Math.round(at.width * density);
        const height = Math.round(at.height * density);
        if (on.canvas.width < width || on.canvas.height < height) {
          on.canvas.width = Math.max(on.canvas.width, width);
          on.canvas.height = Math.max(on.canvas.height, height);
        }
        const sized = `${width}|${height}`;
        let steps = on.drawn.get(sized);
        if (!steps) {
          if (on.drawn.size >= 16) {
            for (const set of on.drawn.values())
              for (const each of set)
                gl.deleteTexture(each);
            on.drawn.clear();
          }
          steps = [texture(gl), texture(gl), texture(gl)];
          for (const each of steps) {
            gl.bindTexture(gl.TEXTURE_2D, each);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          }
          on.drawn.set(sized, steps);
        }
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, pull(on));
        gl.activeTexture(gl.TEXTURE0);
        gl.viewport(0, 0, width, height);
        gl.scissor(0, 0, width, height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, on.frame);
        let seen = under;
        const into = (step, target) => {
          gl.useProgram(step.program);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
          gl.bindTexture(gl.TEXTURE_2D, seen);
          seen = target;
          return step.at;
        };
        const bent = into(on.bend, steps[0]);
        gl.uniform2f(bent.size, width, height);
        gl.uniform2f(bent.window, ...span);
        gl.uniform2f(bent.origin, ...origin);
        gl.uniform1f(bent.scale, finer);
        gl.uniform1f(bent.reach, pulled * density);
        gl.uniform1f(bent.split, dispersion);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const deviation = frost * density;
        if (deviation >= 0.2) {
          gl.uniform2f(into(on.soften, steps[1]).stride, deviation / width, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.uniform2f(into(on.soften, steps[2]).stride, 0, deviation / height);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(on.finish.program);
        gl.bindTexture(gl.TEXTURE_2D, seen);
        gl.uniform1f(on.finish.at.saturation, saturation);
        gl.uniform1f(on.finish.at.gain, gain);
        gl.uniform4f(on.finish.at.tint, ...parse2(pen, tint));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        } else
          to.clearRect(0, 0, width, height);
        to.drawImage(on.canvas, 0, on.canvas.height - height, width, height, 0, 0, width, height);
      }
    };
    const lens = {
      setActive(next) {
        if (next === active)
          return;
        active = next;
        if (active) {
          read();
          glass.prepend(layer);
          glass.setAttribute("data-drawn", "");
          made.lenses.add(drawn);
          lenses2.add(drawn);
          drawn.draw(frames2);
          ticking2 ||= requestAnimationFrame(tick3);
        } else {
          layer.remove();
          glass.removeAttribute("data-drawn");
          made.lenses.delete(drawn);
          lenses2.delete(drawn);
        }
      },
      update() {},
      refit() {
        if (active)
          read();
      },
      destroy() {
        lens.setActive(false);
        if (field && fieldOf && fieldOf === shared2)
          fieldOf.gl.deleteTexture(field);
        field = null;
        if (made.lenses.size)
          return;
        made.stop();
        scenes.delete(content);
      }
    };
    return lens;
  }

  // src/engine/refraction.ts
  var GLASS = {
    strength: 2,
    strengthProperty: "--lg-glass-bend",
    dispersion: 0.6,
    dispersionProperty: "--lg-glass-dispersion",
    depth: 0.3,
    maxDepth: 36,
    dome: 0,
    splay: 1,
    relative: true,
    bezel: true,
    paintsLight: true
  };
  var clamp3 = (value, min, max) => Math.min(max, Math.max(min, value));
  var RIM_WIDTH = 1.22;
  var EDGE_WIDTH = 0.5;
  function rimMap({ width, height, radius, exponent = 2 }, shine, density, edge = [0, 0, 0, 0]) {
    const columns = Math.max(1, Math.round(width * density));
    const rows = Math.max(1, Math.round(height * density));
    const data = new Uint8ClampedArray(columns * rows * 4);
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const corner = clamp3(radius, 0, Math.min(halfWidth, halfHeight));
    const half = 0.5 / density;
    const at = { distance: 0, x: 0, y: 0 };
    const band = 2 * RIM_WIDTH + 2 / density;
    for (let row = 0;row < rows; row++) {
      const y = (row + 0.5) / rows * height - halfHeight;
      const down = halfHeight - Math.abs(y);
      const inner = down > band ? halfWidth - Math.max(band, down < corner ? corner : 0) : 0;
      const from = inner > 0 ? Math.ceil((halfWidth - inner) / width * columns) : columns;
      const to = columns - from;
      for (let column = 0;column < columns; column++) {
        if (column === from && to > from)
          column = to;
        const x = (column + 0.5) / columns * width - halfWidth;
        edgeOf(x, y, halfWidth, halfHeight, corner, exponent, at);
        const depth = -at.distance;
        if (depth < -half || depth > 2 * RIM_WIDTH)
          continue;
        const nx = Math.sign(x) * at.x;
        const ny = Math.sign(y) * at.y;
        const facing = Math.abs(nx + ny);
        const along = Math.max(0, depth) / (RIM_WIDTH * Math.sqrt(Math.max(1, facing)));
        const cover = clamp3((depth + half) * density, 0, 1);
        const lined = clamp3((Math.min(EDGE_WIDTH, depth + half) - Math.max(0, depth - half)) * density, 0, 1);
        const light = along < 1 ? shine * Math.min(1, facing) ** 1.5 * (1 - along ** 1.5) * cover : 0;
        const line = edge[3] * lined * (1 - light);
        const alpha = light + line;
        if (alpha <= 0)
          continue;
        const i = (row * columns + column) * 4;
        for (let channel = 0;channel < 3; channel++)
          data[i + channel] = Math.round((255 * light + edge[channel] * line) / alpha);
        data[i + 3] = Math.round(255 * alpha);
      }
    }
    return { columns, rows, data };
  }
  function parseColour(context, colour) {
    context.fillStyle = "#0000";
    context.fillStyle = colour;
    const value = String(context.fillStyle);
    if (value.startsWith("#")) {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16));
      return [r, g, b, 1];
    }
    const [r = 0, g = 0, b = 0, a = 1] = (value.match(/[\d.]+/g) ?? []).map(Number);
    return [r, g, b, a];
  }
  var GLOW = 0.31;
  var GLOW_FALL = 2.1;
  var GLOW_REACH = 7;
  function alongRimMap({ width, height, radius, exponent = 2 }, shine, density) {
    const columns = Math.max(1, Math.round(width * density));
    const rows = Math.max(1, Math.round(height * density));
    const data = new Uint8ClampedArray(columns * rows * 4);
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const corner = clamp3(radius, 0, Math.min(halfWidth, halfHeight));
    const half = 0.5 / density;
    const at = { distance: 0, x: 0, y: 0 };
    const band = GLOW_REACH + 2 / density;
    for (let row = 0;row < rows; row++) {
      const y = (row + 0.5) / rows * height - halfHeight;
      if (halfHeight - Math.abs(y) > band)
        continue;
      for (let column = 0;column < columns; column++) {
        const x = (column + 0.5) / columns * width - halfWidth;
        edgeOf(x, y, halfWidth, halfHeight, corner, exponent, at);
        const depth = -at.distance;
        if (depth < -half || depth > GLOW_REACH)
          continue;
        const facing = at.y;
        if (facing <= 0)
          continue;
        const inside = Math.max(0, depth);
        const along = inside / RIM_WIDTH;
        const line = along < 1 ? 1 - along ** 1.5 : 0;
        const glow = GLOW * Math.exp(-inside / GLOW_FALL) * (1 - inside / GLOW_REACH);
        const alpha = shine * facing ** 3 * Math.max(line, glow) * clamp3((depth + half) * density, 0, 1);
        if (alpha <= 0)
          continue;
        const i = (row * columns + column) * 4;
        data[i] = data[i + 1] = data[i + 2] = 255;
        data[i + 3] = Math.round(255 * alpha);
      }
    }
    return { columns, rows, data };
  }
  var rims = new Map;
  var palette;
  function rimPicture(shape, shine, edge, density) {
    const key = [shape.width, shape.height, shape.radius, shape.exponent ?? 2, shine, edge ?? "along", density].join("|");
    let url = rims.get(key);
    if (!url) {
      const { columns, rows, data } = edge ? rimMap(shape, shine, density, edge) : alongRimMap(shape, shine, density);
      const canvas = document.createElement("canvas");
      canvas.width = columns;
      canvas.height = rows;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context)
        return;
      const image = context.createImageData(columns, rows);
      image.data.set(data);
      context.putImageData(image, 0, 0);
      url = canvas.toDataURL();
      rims.set(key, url);
    }
    return url;
  }
  var PAST = 3;
  var BETWEEN = 2;
  function slicedRim(shape, shine, edge, density) {
    const corner = clamp3(shape.radius, 0, Math.min(shape.width, shape.height) / 2);
    const past = edge ? PAST : GLOW_REACH;
    const most = 2 * (corner + past) + BETWEEN;
    const wide = shape.width > most;
    const tall = shape.height > most;
    if (!wide && !tall)
      return rimPicture(shape, shine, edge, density);
    const tile = { ...shape, width: wide ? Math.ceil(most) : shape.width, height: tall ? Math.ceil(most) : shape.height, radius: corner };
    const picture = rimPicture(tile, shine, edge, density);
    if (!picture)
      return;
    const along = (size, tiled, stretched) => {
      const end = stretched ? (tiled - BETWEEN) / 2 : size / 2;
      const pieces = [
        [0, end, 0, end],
        [size - end, end, tiled - end, end]
      ];
      if (stretched)
        pieces.push([end, size - 2 * end, end, BETWEEN]);
      return pieces;
    };
    let pieces = "";
    for (const [x, width, fromX, ofX] of along(shape.width, tile.width, wide)) {
      for (const [y, height, fromY, ofY] of along(shape.height, tile.height, tall)) {
        pieces += `<svg x='${x}' y='${y}' width='${width}' height='${height}' viewBox='${fromX} ${fromY} ${ofX} ${ofY}' preserveAspectRatio='none'><use href='#tile'/></svg>`;
      }
    }
    return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${shape.width}' height='${shape.height}'>` + `<defs><image id='tile' width='${tile.width}' height='${tile.height}' preserveAspectRatio='none' href='${picture}'/></defs>${pieces}</svg>`);
  }
  var loaded = new Map;
  var awaited = new WeakMap;
  var KEPT2 = 96;
  function swapRim(element, url) {
    const swap = () => {
      if (awaited.get(element) !== url)
        return;
      awaited.delete(element);
      if (element.hasAttribute("data-rim"))
        element.style.setProperty("--lg-rim", `url("${url}")`);
    };
    awaited.set(element, url);
    if (element.style.getPropertyValue("--lg-rim") === `url("${url}")`)
      return swap();
    let picture = loaded.get(url);
    loaded.delete(url);
    loaded.set(url, picture ??= Object.assign(new Image, { src: url }));
    if (loaded.size > KEPT2)
      loaded.delete(loaded.keys().next().value);
    if (picture.complete)
      return swap();
    (picture.decode?.() ?? Promise.reject()).then(swap, swap);
  }
  function paintRim(element, moving = false, kept = false) {
    const url = rimOf(element, moving);
    if (!url)
      return;
    if (kept && element.hasAttribute("data-rim") && !refractsBackdrop())
      return swapRim(element, url);
    putRim(element, url);
  }
  function rimOf(element, moving = false) {
    const style = getComputedStyle(element);
    const shape = shapeOf(element, style);
    palette ??= document.createElement("canvas").getContext("2d");
    if (!shape || !palette)
      return;
    const tuned = parseFloat(style.getPropertyValue("--lg-rim-shine"));
    const shine = Number.isFinite(tuned) ? clamp3(tuned, 0, 1) : 0.13;
    const edge = style.getPropertyValue("--lg-rim-lit").trim() === "along" ? null : parseColour(palette, style.getPropertyValue("--lg-edge").trim() || "transparent");
    const density = Math.min(devicePixelRatio || 1, 3);
    return (moving ? slicedRim : rimPicture)(shape, shine, edge, density);
  }
  function putRim(element, url) {
    awaited.delete(element);
    element.style.setProperty("--lg-rim", `url("${url}")`);
    element.setAttribute("data-rim", "");
  }
  var firstPaints = new Map;
  function paintFirst(element, laid) {
    if (!firstPaints.size)
      queueMicrotask(flushFirstPaints);
    firstPaints.set(element, laid);
  }
  function flushFirstPaints() {
    const all = [...firstPaints];
    firstPaints.clear();
    const read = all.map(([element, laid]) => (laid(element.getBoundingClientRect()), rimOf(element)));
    all.forEach(([element], i) => read[i] && putRim(element, read[i]));
  }
  function rimless(element) {
    if (!element.hasAttribute("data-rim"))
      paintRim(element);
  }
  var PAINTED = /color$|^fill$|^stroke$|shadow$/;
  var OURS = '[class^="lg-"], [class*=" lg-"]';
  function together() {
    for (const animation of document.getAnimations?.() ?? []) {
      const property = animation.transitionProperty;
      if (!property || !PAINTED.test(property))
        continue;
      const target = animation.effect?.target;
      if (target?.closest(OURS))
        animation.finish();
    }
  }
  var repaints = new Set;
  var unwatch;
  function onThemeChange(repaint) {
    repaints.add(repaint);
    if (!unwatch) {
      const run = () => {
        together();
        repaints.forEach((each) => each());
      };
      const observer = new MutationObserver(run);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"], subtree: true });
      const scheme = matchMedia("(prefers-color-scheme: dark)");
      scheme.addEventListener?.("change", run);
      unwatch = () => {
        observer.disconnect();
        scheme.removeEventListener?.("change", run);
      };
    }
    return () => {
      repaints.delete(repaint);
      if (repaints.size)
        return;
      unwatch?.();
      unwatch = undefined;
    };
  }
  var SPARE = 100;
  var BURST = 1000;
  var STILL = 120;
  var burst = -Infinity;
  var spent = 0;
  var arriving = (element) => !!element.closest("dialog, [popover], .lg-menu-card, .lg-combobox-card");
  function onScreen(element) {
    const box = element.getBoundingClientRect();
    return !(!box.width || !box.height || box.bottom <= 0 || box.right <= 0 || box.top >= innerHeight || box.left >= innerWidth);
  }
  function refitting(element, fit, properties, sized, resized, patient = false, early = false) {
    let cancel;
    let fitted = false;
    let seen = false;
    const first = () => {
      fitted = true;
      fit();
    };
    const onceStill = (then) => {
      const still = setTimeout(() => {
        cancel = whenIdle(then);
      }, STILL);
      cancel = () => clearTimeout(still);
    };
    const observer = new ResizeObserver(() => {
      sized?.();
      if (!fitted && seen && !patient)
        return;
      cancel?.();
      if (fitted && resized) {
        resized();
        return onceStill(fit);
      }
      const now = performance.now();
      if (now - burst > BURST) {
        burst = now;
        spent = 0;
      }
      const opening = !fitted && arriving(element);
      if (!fitted && (early || !opening && spent < SPARE) && onScreen(element)) {
        cancel = undefined;
        fitted = true;
        fit();
        spent += performance.now() - now;
        return;
      }
      if (!fitted && patient && (seen || opening))
        return onceStill(first);
      seen = true;
      cancel = whenIdle(first);
    });
    observer.observe(element);
    return {
      refit: () => {
        if (fitted)
          fit();
      },
      stop: () => {
        cancel?.();
        observer.disconnect();
        for (const name of properties)
          element.style.removeProperty(name);
      }
    };
  }
  var NONE = { refit() {}, stop() {} };
  var refractsBackdrop = () => /Chrom(?:e|ium)\//.test(navigator.userAgent);
  var MARK = "data-liquidglass-backdrop";
  var reads = null;
  function cached(pick, key, read) {
    const map = reads && pick(reads);
    if (!map)
      return read();
    let value = map.get(key);
    if (value === undefined)
      map.set(key, value = read());
    return value;
  }
  var rectOf = (element) => cached((all) => all.rects, element, () => element.getBoundingClientRect());
  var styleOf = (element) => cached((all) => all.styles, element, () => getComputedStyle(element));
  var offsetOf = (element) => cached((all) => all.offsets, element, () => [element.offsetWidth, element.offsetHeight]);
  var marksWithin = (node) => cached((all) => all.marks, node, () => [...node.querySelectorAll(`[${MARK}]`)]);
  function parts(text, at) {
    const found = [];
    let depth = 0;
    let from = 0;
    for (let to = 0;to <= text.length; to++) {
      const next = text[to] ?? "";
      if (next === "(")
        depth++;
      else if (next === ")")
        depth--;
      else if (to < text.length && (depth || !at.test(next)))
        continue;
      else {
        if (to > from)
          found.push(text.slice(from, to));
        from = to + 1;
      }
    }
    return found;
  }
  function measured2(length = "", whole) {
    const terms = parts(length, /\s/);
    if (terms.length > 1) {
      let sum = 0;
      let sign = 1;
      for (const term of terms) {
        if (term === "+" || term === "-")
          sign = term === "-" ? -1 : 1;
        else
          sum += sign * measured2(term, whole);
      }
      return sum;
    }
    const [, pick, among] = /^(calc|min|max|clamp|)\((.*)\)$/.exec(length) ?? [];
    if (among === undefined) {
      const [, value, unit] = /^(-?[\d.]+(?:e[+-]?\d+)?)(px|%)$/.exec(length) ?? [];
      return unit ? +value * (unit === "%" ? whole / 100 : 1) : NaN;
    }
    if (!pick || pick === "calc")
      return measured2(among, whole);
    const [first = NaN, ...rest] = parts(among, /,/).map((each) => measured2(each.trim(), whole));
    return pick === "clamp" ? Math.max(first, Math.min(rest[0] ?? NaN, rest[1] ?? NaN)) : Math[pick](first, ...rest);
  }
  var lengths = (shape) => parts(shape, /[\s,]/);
  function insets(path, wide, tall) {
    const [, shape, within = ""] = /^(inset|circle|ellipse|polygon)\((.*)\)/.exec(path) ?? [];
    let cut = [];
    if (shape === "inset") {
      const [top = "0px", right = top, bottom = top, left = right] = lengths(within.split(/\s+round\s/)[0]);
      cut = [measured2(top, tall), measured2(right, wide), measured2(bottom, tall), measured2(left, wide)];
    } else if (shape === "polygon") {
      const points = lengths(within.replace(/^(?:nonzero|evenodd),/, ""));
      const xs = points.filter((_, index) => index % 2 === 0).map((x) => measured2(x, wide));
      const ys = points.filter((_, index) => index % 2).map((y) => measured2(y, tall));
      cut = [Math.min(...ys), wide - Math.max(...xs), tall - Math.max(...ys), Math.min(...xs)];
    } else if (shape) {
      const [radii = "", at = "50% 50%"] = within.split(/\s*\bat\s+/);
      const [x = NaN, y = NaN] = lengths(at).map((length, index) => measured2(length, index ? tall : wide));
      const [rx = NaN, ry = rx] = shape === "circle" ? [measured2(lengths(radii)[0], Math.hypot(wide, tall) / Math.SQRT2)] : lengths(radii).map((length, index) => measured2(length, index ? tall : wide));
      cut = [y - ry, wide - x - rx, tall - y - ry, x - rx];
    }
    return [0, 1, 2, 3].map((side) => Math.max(0, cut[side]) || 0);
  }
  function upright(node) {
    let [a, b, c, d] = [1, 0, 0, 1];
    for (;node; node = node.parentElement) {
      const { transform = "", rotate = "", scale = "" } = styleOf(node);
      const matrix = transform.slice(transform.indexOf("(") + 1).split(",").map(parseFloat);
      let [p = 1, q = 0, r = 0, s = 1] = transform.startsWith("matrix3d") ? [matrix[0], matrix[1], matrix[4], matrix[5]] : transform.startsWith("matrix") ? matrix : [];
      const [wide = 1, tall = wide] = scale.split(" ").map(parseFloat).filter(isFinite);
      [p, q, r, s] = [p * wide, q * tall, r * wide, s * tall];
      const [, by, unit] = /^(?:z |0 0 1 )?(-?[\d.]+(?:e[+-]?\d+)?)(deg|grad|rad|turn)$/.exec(rotate) ?? [];
      if (!unit && /\d*[1-9]/.test(rotate))
        return false;
      const angle = +(by ?? 0) * Math.PI / { deg: 180, grad: 200, rad: Math.PI, turn: 0.5 }[unit ?? "deg"];
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      [p, q, r, s] = [cos * p - sin * q, sin * p + cos * q, cos * r - sin * s, sin * r + cos * s];
      [a, b, c, d] = [p * a + r * b, q * a + s * b, p * c + r * d, q * c + s * d];
    }
    return a > Math.abs(b) && d > Math.abs(c);
  }
  var REPLACED = /^(img|video|canvas|svg)$/i;
  function visibleBox(element) {
    const kept = reads?.boxes.get(element);
    if (kept)
      return kept;
    let { left, top, right, bottom } = rectOf(element);
    for (let node = element;node && node !== document.documentElement; node = node.parentElement) {
      const style = styleOf(node);
      const cut = style.clipPath && style.clipPath !== "none" ? style.clipPath : "";
      const kept = node === element ? "" : `${style.overflow} ${style.overflowX} ${style.overflowY} ${style.contain} ${style.contentVisibility}`;
      const undrawn = style.contentVisibility === "hidden" && (node !== element || REPLACED.test(node.tagName));
      if (!cut && !undrawn && !/hidden|clip|auto|scroll|paint|strict|content/.test(kept))
        continue;
      if (undrawn)
        right = left;
      const clip = rectOf(node);
      const [offsetWide, offsetTall] = offsetOf(node);
      const wide = offsetWide || clip.width;
      const tall = offsetTall || clip.height;
      let sides = insets(cut, wide, tall);
      if (sides.some(Boolean) && !upright(node))
        sides = [0, 0, 0, 0];
      const [above, after, below, before] = sides.map((side, index) => side * ((index % 2 ? clip.width / wide : clip.height / tall) || 1));
      left = Math.max(left, clip.left + before);
      top = Math.max(top, clip.top + above);
      right = Math.min(right, clip.right - after);
      bottom = Math.min(bottom, clip.bottom - below);
    }
    const box = new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
    reads?.boxes.set(element, box);
    return box;
  }
  function standsWithin(box, candidate) {
    const other = visibleBox(candidate);
    const overlaps = other.left < box.right && other.right > box.left && other.top < box.bottom && other.bottom > box.top;
    return overlaps && other.left <= box.left + 1 && other.right >= box.right - 1 && other.top <= box.top + 1 && other.bottom >= box.bottom - 1;
  }
  var extent = (element) => {
    const held = element.parentElement;
    return held?.hasAttribute("data-lg-extent") ? held : null;
  };
  function reach(element, box = rectOf(element)) {
    const held = extent(element);
    if (!held)
      return box;
    const to = rectOf(held);
    const left = Math.min(box.left, to.left);
    const top = Math.min(box.top, to.top);
    return new DOMRect(left, top, Math.max(box.right, to.right) - left, Math.max(box.bottom, to.bottom) - top);
  }
  function findBackdrop(element) {
    const box = reach(element);
    const behind = (candidate) => !candidate.contains(element) && !element.contains(candidate) && !(candidate instanceof SVGElement && candidate.ownerSVGElement) && standsWithin(box, candidate);
    for (let node = element.parentElement;node && node !== document.documentElement; node = node.parentElement) {
      const found = marksWithin(node).find(behind);
      if (found)
        return found;
    }
    return null;
  }
  var standing = new Set;
  var asking = 0;
  var writes = null;
  function later2(write) {
    if (writes)
      writes.add(write);
    else
      write();
  }
  function ask() {
    asking = 0;
    reads = { rects: new Map, styles: new Map, offsets: new Map, marks: new Map, boxes: new Map };
    writes = new Set;
    for (const watch of [...standing]) {
      if (!watch.visible || !standing.has(watch))
        continue;
      const stale = watch.stale;
      watch.stale = false;
      watch.still(stale);
    }
    const due = writes;
    reads = writes = null;
    for (const write of due)
      write();
    cancelAnimationFrame(asking);
    asking = [...standing].some((watch) => watch.visible) ? requestAnimationFrame(ask) : 0;
  }
  var viewer;
  var viewed = new Map;
  function shown(element) {
    const watched = viewed.get(element);
    return !watched || [...watched].some((watch) => watch.visible);
  }
  function view(watch) {
    if (typeof IntersectionObserver === "undefined")
      return;
    viewer ??= new IntersectionObserver((entries) => {
      let entered = false;
      for (const { target, isIntersecting } of entries) {
        for (const each of viewed.get(target) ?? []) {
          if (each.visible === isIntersecting)
            continue;
          each.visible = isIntersecting;
          if (isIntersecting)
            each.stale = entered = true;
        }
      }
      if (!entered)
        return;
      asking ||= requestAnimationFrame(ask);
      if (followed.size)
        following ||= requestAnimationFrame(follow);
    }, { rootMargin: "100%" });
    const watched = viewed.get(watch.element);
    if (watched)
      return void watched.add(watch);
    viewed.set(watch.element, new Set([watch]));
    viewer.observe(watch.element);
  }
  function unview(watch) {
    const watched = viewed.get(watch.element);
    if (!watched)
      return;
    watched.delete(watch);
    if (watched.size)
      return;
    viewed.delete(watch.element);
    viewer?.unobserve(watch.element);
  }
  function onMoved(element, still) {
    const watch = { element, still, visible: true, stale: false };
    standing.add(watch);
    view(watch);
    asking ||= requestAnimationFrame(ask);
    return () => {
      standing.delete(watch);
      unview(watch);
      if (standing.size)
        return;
      cancelAnimationFrame(asking);
      asking = 0;
    };
  }
  var finders = new Set;
  var watcher;
  var sizes;
  var sized = new Map;
  var finding = 0;
  var settling;
  var marked = (nodes) => [...nodes].some((node) => node instanceof Element && (node.hasAttribute(MARK) || !!node.querySelector(`[${MARK}]`)));
  var sizeOf = (content) => {
    if (content.offsetWidth !== undefined)
      return `${content.offsetWidth} ${content.offsetHeight}`;
    const { width, height } = content.getBoundingClientRect();
    return `${width} ${height}`;
  };
  var tell = () => {
    for (const find of [...finders])
      find();
  };
  function watchSizes() {
    for (const content of [...sized.keys()]) {
      if (content.isConnected && content.hasAttribute(MARK))
        continue;
      sizes.unobserve(content);
      sized.delete(content);
    }
    for (const content of document.querySelectorAll(`[${MARK}]`)) {
      if (sized.has(content) || content instanceof SVGElement && content.ownerSVGElement)
        continue;
      sized.set(content, sizeOf(content));
      sizes.observe(content);
    }
  }
  function onBackdropChange(found) {
    if (!watcher) {
      watcher = new MutationObserver((records) => {
        if (finding || !records.some((record) => record.type === "attributes" || marked(record.addedNodes) || marked(record.removedNodes)))
          return;
        finding = requestAnimationFrame(() => {
          finding = 0;
          watchSizes();
          tell();
        });
      });
      watcher.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: [MARK, REFRACTION] });
      sizes = new ResizeObserver(() => {
        let changed = false;
        for (const [content, was] of sized) {
          const now = sizeOf(content);
          if (now === was)
            continue;
          sized.set(content, now);
          changed = true;
        }
        if (!changed)
          return;
        clearTimeout(settling);
        settling = setTimeout(tell, STILL);
      });
      watchSizes();
    }
    finders.add(found);
    return () => {
      finders.delete(found);
      if (finders.size)
        return;
      watcher?.disconnect();
      watcher = undefined;
      sizes?.disconnect();
      sizes = undefined;
      sized.clear();
      cancelAnimationFrame(finding);
      clearTimeout(settling);
      finding = 0;
    };
  }
  var followed = new Map;
  var following = 0;
  function follow() {
    let live = false;
    for (const lenses of followed.values()) {
      const first = [...lenses].find(({ glass }) => shown(glass));
      if (!first)
        continue;
      live = true;
      first.lens.update();
    }
    following = live ? requestAnimationFrame(follow) : 0;
  }
  function bend(element, source) {
    const whole = drawsWhole(source);
    const draws = whole || drawsLens();
    const filter = () => {
      const made = createLens(element, source, GLASS);
      let lenses = followed.get(source);
      if (!lenses)
        followed.set(source, lenses = new Set);
      const entry = { lens: made, glass: element };
      lenses.add(entry);
      following ||= requestAnimationFrame(follow);
      return {
        setActive: made.setActive,
        update: made.update,
        refit: made.refit,
        destroy() {
          const lenses = followed.get(source);
          if (lenses) {
            for (const each of lenses)
              if (each.lens === made)
                lenses.delete(each);
          }
          if (lenses && !lenses.size)
            followed.delete(source);
          made.destroy();
        }
      };
    };
    const plain = () => drawsLens() ? createDrawnLens(element, source, GLASS) : filter();
    const lens = whole ? createOpticLens(element, source, GLASS, { instead: plain }) : plain();
    let started = false;
    if (whole && element.offsetWidth) {
      started = true;
      lens.setActive(true);
    }
    const fitting = refitting(element, () => {
      paintRim(element);
      if (started)
        return lens.refit();
      started = true;
      lens.setActive(true);
    }, ["--lg-rim"], () => rimless(element), () => paintRim(element, true));
    return {
      refit: fitting.refit,
      stop: () => {
        fitting.stop();
        lens.destroy();
      }
    };
  }
  var VAST = 80000;
  function glassUnder(element) {
    for (let at = element.parentElement;at; at = at.parentElement) {
      if (at.classList.contains("lg-glass"))
        return at;
      if (at.hasAttribute("popover") || at.matches("dialog, .lg-menu-card, .lg-combobox-card, .lg-context-menu-card"))
        return null;
    }
    return null;
  }
  function refract(element, { selection = false, bendsBackdrop = true } = {}) {
    const refit = { current: null };
    if (selection)
      fitSelection(element, bendsBackdrop && refractsBackdrop());
    else {
      element.toggleAttribute("data-within", !!glassUnder(element));
    }
    const cleanup = (() => {
      if (selection) {
        const stop = refractSelection(element, bendsBackdrop);
        refit.current = () => fitSelection(element, bendsBackdrop && refractsBackdrop());
        return () => {
          refit.current = null;
          stop();
        };
      }
      let across = 0;
      let down = 0;
      const whole = extent(element) ?? element;
      const over = (source) => source ? bend(element, source) : refitting(element, () => {
        paintRim(element);
        if (bendsBackdrop && !flat(element) && refractsBackdrop() && whole.offsetWidth * whole.offsetHeight <= VAST) {
          fitBackdropLens(element, GLASS, whole);
          across = whole.offsetWidth;
          down = whole.offsetHeight;
        } else {
          element.style.removeProperty("--lg-filter");
          across = down = 0;
        }
      }, ["--lg-filter", "--lg-rim"], () => rimless(element), () => {
        paintRim(element, true);
        if (across && (element.offsetWidth > across + 1 || element.offsetHeight > down + 1)) {
          element.style.removeProperty("--lg-filter");
          across = down = 0;
        }
      }, true, whole !== element);
      const behind = () => bendsBackdrop && !flat(element) && !element.hasAttribute("data-within") && !element.closest("dialog[data-over]") ? findBackdrop(element) : null;
      let source = null;
      let left = null;
      let fitting = NONE;
      let bare = false;
      let stopStanding;
      let stood = [];
      const still = (stale) => {
        if (stale)
          stood = [];
        const content = source ?? left;
        const box = reach(element);
        const from = visibleBox(content);
        const now = [box.x, box.y, box.width, box.height, from.x, from.y, from.width, from.height];
        if (now.every((value, index) => value === stood[index]))
          return;
        stood = now;
        if (!source && !content.getClientRects().length)
          return void (left = null, hold(null));
        if (standsWithin(box, content) !== !!source)
          later2(find);
      };
      const hold = (next) => {
        if (source)
          grown.unobserve(source);
        left = next ? null : source ?? left;
        if (!left?.isConnected || flat(element))
          left = null;
        source = next;
        if (source)
          grown.observe(source);
        stood = [];
        if (!(source ?? left))
          stopStanding = void stopStanding?.();
        else
          stopStanding ??= onMoved(element, still);
      };
      const find = () => {
        const found = behind();
        if (found === source && !bare)
          return void (left && !left.isConnected && hold(source));
        bare = false;
        fitting.stop();
        hold(found);
        fitting = over(found);
        paintRim(element);
      };
      let laid;
      paintFirst(element, (box) => laid = box);
      let placed = false;
      let looking = 0;
      const grown = new ResizeObserver(() => {
        const box = element.getBoundingClientRect();
        const moved = !placed && !source && (box.left !== laid.left || box.top !== laid.top || box.width !== laid.width || box.height !== laid.height);
        if (moved)
          placed = true;
        if (source && !standsWithin(reach(element, box), source)) {
          fitting.stop();
          fitting = NONE;
          hold(null);
          bare = true;
          paintRim(element);
        }
        if (moved || bare) {
          cancelAnimationFrame(looking);
          looking = requestAnimationFrame(find);
        }
      });
      hold(behind());
      fitting = over(source);
      refit.current = () => fitting.refit();
      grown.observe(element);
      const stopWatching = onThemeChange(() => paintRim(element, false, true));
      let level = flat(element);
      const stopFinding = onBackdropChange(() => {
        find();
        if (level === flat(element))
          return;
        level = !level;
        fitting.refit();
      });
      return () => {
        refit.current = null;
        grown.disconnect();
        cancelAnimationFrame(looking);
        stopWatching();
        stopFinding();
        stopStanding?.();
        fitting.stop();
        firstPaints.delete(element);
        element.removeAttribute("data-rim");
      };
    })();
    return { refit: () => refit.current?.(), stop: cleanup };
  }
  var SELECTION_PROPERTIES = ["--lg-filter", "--lg-rim", "--lg-rim-bright"];
  function refractSelection(element, bendsBackdrop) {
    const properties = bendsBackdrop ? SELECTION_PROPERTIES : SELECTION_PROPERTIES.filter((name) => name !== "--lg-filter");
    const fit = () => fitSelection(element, bendsBackdrop && refractsBackdrop());
    const fitting = refitting(element, fit, properties, () => element.style.getPropertyValue("--lg-rim") || fit());
    if (!bendsBackdrop)
      return fitting.stop;
    let level = flat(element);
    const stopWatching = onBackdropChange(() => {
      if (level === flat(element))
        return;
      level = !level;
      fitting.refit();
    });
    return () => {
      stopWatching();
      fitting.stop();
    };
  }
  var selections = new Map;
  function profile(bezel, thickness) {
    const samples = new Float32Array(128);
    let maximum = 0;
    for (let i = 0;i < samples.length; i++) {
      const t = Math.max(0.001, i / (samples.length - 1));
      const surface = (1 - (1 - t) ** 4) ** 0.25;
      const incident = Math.atan((1 - t) ** 3 / surface ** 3);
      const refracted = Math.asin(Math.sin(incident) / 1.5);
      samples[i] = Math.tan(incident - refracted) * (thickness + surface * bezel);
      maximum = Math.max(maximum, samples[i]);
    }
    return { samples, maximum };
  }
  function selectionMaps({ width, height, radius, exponent = 2 }) {
    const density = Math.min(devicePixelRatio || 1, 2);
    const bezel = clamp3(Math.min(width, height) * 0.12, 4, 10);
    const thickness = clamp3(Math.min(width, height) * 0.2, 8, 24);
    const { samples, maximum } = profile(bezel, thickness);
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * density);
    canvas.height = Math.ceil(height * density);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const field = context.createImageData(canvas.width, canvas.height);
    const shine = context.createImageData(canvas.width, canvas.height);
    const bright = context.createImageData(canvas.width, canvas.height);
    const at = { distance: 0, x: 0, y: 0 };
    for (let y = 0;y < canvas.height; y++) {
      for (let x = 0;x < canvas.width; x++) {
        const px = (x + 0.5) * width / canvas.width - width / 2;
        const py = (y + 0.5) * height / canvas.height - height / 2;
        edgeOf(px, py, width / 2, height / 2, radius, exponent, at);
        const distance = -at.distance;
        const nx = at.x * Math.sign(px);
        const ny = at.y * Math.sign(py);
        let shift = 0;
        if (distance >= 0 && distance < bezel) {
          const sample = distance / bezel * (samples.length - 1);
          const lower = Math.floor(sample);
          const a = samples[lower];
          const b = samples[Math.min(lower + 1, samples.length - 1)];
          shift = a + (b - a) * (sample - lower);
        }
        const i = (y * canvas.width + x) * 4;
        field.data[i] = Math.round(127.5 + nx * shift / maximum * 127.5);
        field.data[i + 1] = Math.round(127.5 + ny * shift / maximum * 127.5);
        field.data[i + 2] = 128;
        field.data[i + 3] = 255;
        const light = -(nx + ny) * Math.SQRT1_2;
        const glint = Math.max(light, 0) ** 3;
        const reflected = Math.max(-light, 0) ** 3;
        shine.data[i] = shine.data[i + 1] = shine.data[i + 2] = 255;
        let alpha = 0;
        if (distance >= 0) {
          const bands = [0.18, 0.42, 0.66].map((centre) => Math.exp(-(((distance - centre) / 0.22) ** 2)));
          const peak = Math.max(...bands);
          alpha = peak * (0.06 + 0.8 * glint + 0.35 * reflected) * 0.85;
          for (let channel = 0;channel < 3; channel++) {
            shine.data[i + channel] = Math.round(255 * (0.65 + 0.35 * (peak ? bands[channel] / peak : 0)));
          }
          const wide = [0.4, 0.5, 0.6].map((centre) => Math.exp(-(((distance - centre) / 0.4) ** 2)));
          const top = Math.max(...wide);
          for (let channel = 0;channel < 3; channel++) {
            bright.data[i + channel] = Math.round(255 * (0.85 + 0.15 * (top ? wide[channel] / top : 0)));
          }
          bright.data[i + 3] = Math.round(clamp3(top * (0.55 + 0.3 * glint + 0.15 * reflected), 0, 1) * 255);
        }
        shine.data[i + 3] = Math.round(clamp3(alpha, 0, 1) * 255);
      }
    }
    context.putImageData(field, 0, 0);
    const displacement = canvas.toDataURL();
    context.putImageData(shine, 0, 0);
    const highlight = canvas.toDataURL();
    context.putImageData(bright, 0, 0);
    const brightHighlight = canvas.toDataURL();
    return { displacement, highlight, brightHighlight, scale: maximum * 2 };
  }
  function selectionLens(shape) {
    const { width, height } = shape;
    const key = [width, height, shape.radius, shape.exponent ?? 2].join("-");
    const cached = selections.get(key);
    if (cached)
      return cached;
    const { displacement, highlight, brightHighlight, scale } = selectionMaps(shape);
    const id = `liquidglass-selection-${selections.size}`;
    const box = { x: 0, y: 0, width, height };
    const filter = svg("filter", {
      id,
      ...box,
      filterUnits: "userSpaceOnUse",
      primitiveUnits: "userSpaceOnUse",
      "color-interpolation-filters": "sRGB"
    });
    filter.append(svg("feImage", { href: displacement, ...box, preserveAspectRatio: "none", result: "field" }));
    const channels = [
      ["r", 1.035, "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"],
      ["g", 1, "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0"],
      ["b", 0.965, "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"]
    ];
    for (const [name, factor, values] of channels) {
      filter.append(svg("feDisplacementMap", {
        in: "SourceGraphic",
        in2: "field",
        scale: scale * factor,
        xChannelSelector: "R",
        yChannelSelector: "G",
        result: `${name}-ray`
      }), svg("feColorMatrix", { in: `${name}-ray`, type: "matrix", values, result: name }));
    }
    filter.append(svg("feComposite", { in: "r", in2: "g", operator: "arithmetic", k2: 1, k3: 1, result: "rg" }), svg("feComposite", { in: "rg", in2: "b", operator: "arithmetic", k2: 1, k3: 1 }));
    container().append(filter);
    const result = { filter: `url("#${id}")`, rim: `url("${highlight}")`, brightRim: `url("${brightHighlight}")` };
    selections.set(key, result);
    return result;
  }
  function fitSelection(element, filtered) {
    const shape = shapeOf(element);
    if (!shape)
      return;
    const { filter, rim, brightRim } = selectionLens(shape);
    if (filtered && flat(element))
      element.style.removeProperty("--lg-filter");
    else if (filtered)
      element.style.setProperty("--lg-filter", filter);
    element.style.setProperty("--lg-rim", rim);
    element.style.setProperty("--lg-rim-bright", brightRim);
  }
  var line = [];
  var turn = null;
  var pass = (from) => {
    if (turn !== from)
      return;
    turn = null;
    line.shift()?.();
  };
  var SETTLE = 300;
  var SETTLED = 2400;
  var rehearsed = new Map;
  var marks = new WeakMap;
  var marking = 0;
  function kindOf(control, lens = control) {
    const behind = findBackdrop(control);
    if (behind && !marks.has(behind))
      marks.set(behind, ++marking);
    const box = control.getBoundingClientRect();
    const scaled = (drawn, laid) => laid ? (drawn / laid).toFixed(1) : "1.0";
    return [
      control.className,
      control.dataset.variant ?? "",
      "destructive" in control.dataset ? "destructive" : "",
      "tint" in control.dataset ? control.style.getPropertyValue("--lg-tint") : "",
      control.closest("[data-theme]")?.dataset.theme ?? "",
      Math.round(lens.getBoundingClientRect().height),
      scaled(box.width, control.offsetWidth),
      scaled(box.height, control.offsetHeight),
      behind ? marks.get(behind) : 0
    ].join("|");
  }
  function rehearsing(run, end, kind, control) {
    let cancel = () => {};
    let wait = 0;
    let settle = SETTLE;
    let changed = -Infinity;
    let settling = false;
    let stood = null;
    let running = false;
    const stand = (of) => {
      stood = of;
      rehearsed.set(of, (rehearsed.get(of) ?? 0) + 1);
    };
    const leave = () => {
      if (stood === null)
        return;
      const left = rehearsed.get(stood) - 1;
      if (left)
        rehearsed.set(stood, left);
      else
        rehearsed.delete(stood);
      stood = null;
    };
    const go = () => {
      turn = go;
      cancel = whenCalm(() => {
        const of = kind();
        if (rehearsed.has(of)) {
          stand(of);
          return pass(go);
        }
        running = true;
        run((drew) => {
          running = false;
          if (drew)
            stand(of);
          pass(go);
        });
      });
    };
    const queue = () => {
      settling = false;
      if (turn)
        line.push(go);
      else
        go();
    };
    const off = () => {
      running = false;
      clearTimeout(wait);
      cancel();
      end();
      const at = line.indexOf(go);
      if (at >= 0)
        line.splice(at, 1);
      pass(go);
    };
    const again = () => {
      off();
      leave();
      const now = performance.now();
      if (!settling)
        settle = now - changed > 4 * SETTLED ? SETTLE : Math.min(settle * 2, SETTLED);
      changed = now;
      settling = true;
      wait = window.setTimeout(queue, settle);
    };
    const shown = () => document.hidden || again();
    document.addEventListener("visibilitychange", shown);
    const pressed = () => {
      if (!running)
        return;
      off();
      queue();
    };
    const stops = [onBackdropChange(again), onThemeChange(again), onPress(pressed)];
    queue();
    let stopped = false;
    const stop = () => {
      stopped = true;
      off();
      leave();
      document.removeEventListener("visibilitychange", shown);
      stops.forEach((stop) => stop());
    };
    const retry = () => {
      if (stopped || stood !== null || settling || turn === go || line.includes(go))
        return;
      queue();
    };
    if (control && typeof ResizeObserver !== "undefined") {
      let was = !unseen(control);
      const laid = new ResizeObserver(() => {
        const now = !unseen(control);
        if (now && !was)
          retry();
        was = now;
      });
      laid.observe(control);
      stops.push(() => laid.disconnect());
    }
    return Object.assign(stop, { retry });
  }

  // src/engine/press.ts
  var POINTER = { grow: 6, press: [417.6, 29.2], release: [230, 23.7] };
  var TOUCH = { grow: 15, press: [515, 27.3], release: [250, 11.8] };
  var STEPS = 20;
  var stretches = (el) => getComputedStyle(el).getPropertyValue("--lg-press-stretch").trim() !== "none";
  var HELD = 120;
  function press(el, active = true) {
    return (() => {
      if (!active)
        return () => {};
      const value = [1, 1, 0, 0];
      const paint = () => {
        el.style.scale = `${value[0]} ${value[1]}`;
        el.style.translate = `${value[2]}px ${value[3]}px`;
      };
      const springs = value.map((initial, i) => createSpring(initial, ...POINTER.release, (next) => {
        value[i] = next;
        paint();
      }));
      let pointer = null;
      const target = (next, [stiffness, damping]) => {
        springs.forEach((spring, i) => {
          spring.tune(stiffness, damping);
          spring.set(next[i] ?? 0);
        });
      };
      const track = (event) => {
        if (!pointer)
          return;
        const { box, feel } = pointer;
        el.style.setProperty("--lg-x", `${(event.clientX - box.left) / box.width * 100}%`);
        el.style.setProperty("--lg-y", `${(event.clientY - box.top) / box.height * 100}%`);
        const { width, height } = box;
        const base = 1 + feel.grow / Math.max(width, height);
        const aspect = width / height;
        const dx = (event.clientX - pointer.x) / aspect;
        const dy = event.clientY - pointer.y;
        const length = Math.hypot(dx, dy);
        if (!length || !pointer.stretches)
          return target([base, base, 0, 0], feel.press);
        const nx = dx / length;
        const ny = dy / length;
        const rubber = 1 - 1 / (1 + length / height / (5 * aspect));
        const stretch = 1 + 6 / height * rubber * Math.abs(Math.abs(nx) - Math.abs(ny));
        const horizontal = Math.abs(nx) > Math.abs(ny);
        target([
          base * (horizontal ? stretch : 1 / stretch),
          base * (horizontal ? 1 / stretch : stretch),
          nx * 8 * rubber,
          ny * 8 * rubber
        ], feel.press);
      };
      const move = (event) => {
        if (event.pointerId === pointer?.id)
          track(event);
      };
      const end = (event) => {
        if (event && event.pointerId !== pointer?.id)
          return;
        const feel = pointer?.feel ?? POINTER;
        pointer = null;
        delete el.dataset.pressed;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
        target([1, 1, 0, 0], feel.release);
      };
      const down = (event) => {
        if (!event.isPrimary || event.button !== 0 || pointer || el.matches(":disabled, [aria-disabled='true']"))
          return;
        lift();
        pointer = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          box: el.getBoundingClientRect(),
          feel: event.pointerType === "mouse" ? POINTER : TOUCH,
          stretches: stretches(el)
        };
        el.dataset.pressed = "";
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
        track(event);
      };
      let key = null;
      const lift = () => {
        if (!key)
          return;
        clearTimeout(key.timer);
        delete key.at.dataset.pressed;
        key = null;
        window.removeEventListener("keyup", keyUp);
        if (pointer)
          return;
        delete el.dataset.pressed;
        target([1, 1, 0, 0], POINTER.release);
      };
      const keyUp = (event) => {
        if (!key || event && event.key !== key.key)
          return;
        clearTimeout(key.timer);
        key.timer = window.setTimeout(lift, Math.max(0, HELD - (performance.now() - key.since)));
      };
      const keyDown = (event) => {
        if (event.repeat || key || pointer || event.metaKey || event.ctrlKey || event.altKey)
          return;
        if (event.key !== "Enter" && event.key !== " ")
          return;
        const at = event.target.closest("button, a[href], [role='button']");
        if (!at || !el.contains(at) || at.matches(":disabled, [aria-disabled='true']") || event.key === " " && at.tagName === "A")
          return;
        const box = el.getBoundingClientRect();
        const middle = at.getBoundingClientRect();
        el.style.setProperty("--lg-x", `${(middle.left + middle.width / 2 - box.left) / box.width * 100}%`);
        el.style.setProperty("--lg-y", `${(middle.top + middle.height / 2 - box.top) / box.height * 100}%`);
        el.dataset.pressed = "";
        at.dataset.pressed = "";
        const grown = 1 + POINTER.grow / Math.max(box.width, box.height, 1);
        target([grown, grown, 0, 0], POINTER.press);
        key = { key: event.key, at, since: performance.now(), timer: 0 };
        window.addEventListener("keyup", keyUp);
      };
      const reset = () => {
        end();
        lift();
      };
      let copy = null;
      let frame = 0;
      const call = () => {
        cancelAnimationFrame(frame);
        copy?.remove();
        copy = null;
      };
      const ready = rehearsing((done) => {
        if (quiet() || pointer || el.matches(":disabled") || unseen(el))
          return done();
        const { width, height } = el.getBoundingClientRect();
        const pulled = stretches(el);
        copy = understudy(el);
        copy.dataset.pressed = "";
        copy.style.setProperty("--lg-x", "50%");
        copy.style.setProperty("--lg-y", "50%");
        let step = 0;
        frame = requestAnimationFrame(function next() {
          if (!copy)
            return;
          if (step === STEPS) {
            call();
            return done(true);
          }
          const amount = ++step / STEPS;
          const grown = 1 + POINTER.grow / Math.max(width, height, 1) * Math.min(1, 2 * amount);
          const pull = pulled ? Math.max(0, 2 * amount - 1) : 0;
          const stretch = 1 + 3 / Math.max(height, 1) * pull;
          copy.style.scale = `${grown * stretch} ${grown / stretch}`;
          copy.style.translate = `${4.5 * pull}px 0px`;
          frame = requestAnimationFrame(next);
        });
      }, call, () => `press|${kindOf(el)}`, el);
      const enabled = new MutationObserver(() => el.matches(":disabled") || ready.retry());
      enabled.observe(el, { attributeFilter: ["disabled"] });
      for (let set = el.closest("fieldset");set; set = set.parentElement?.closest("fieldset") ?? null) {
        enabled.observe(set, { attributeFilter: ["disabled"] });
      }
      el.addEventListener("pointerdown", down);
      el.addEventListener("keydown", keyDown);
      el.addEventListener("focusout", keyUp);
      window.addEventListener("blur", reset);
      return () => {
        end();
        lift();
        ready();
        enabled.disconnect();
        springs.forEach((spring) => spring.stop());
        el.removeEventListener("pointerdown", down);
        el.removeEventListener("keydown", keyDown);
        el.removeEventListener("focusout", keyUp);
        window.removeEventListener("blur", reset);
        el.style.removeProperty("scale");
        el.style.removeProperty("translate");
      };
    })();
  }

  // src/components/menu-rows.ts
  function surface(card) {
    const el = document.createElement("span");
    el.className = "lg-glass lg-menu-surface";
    el.setAttribute("aria-hidden", "true");
    card.prepend(el);
    const r = refract(el);
    return { el, stop: r.stop };
  }
  var leading = (row) => {
    const first = [...row.childNodes].find((node) => !(node.nodeType === 3 && !node.textContent.trim()));
    return first instanceof Element && first.localName === "svg" ? first : null;
  };
  function rows(template, plate) {
    const entries = [...template?.content.children ?? []];
    const icons = entries.some((entry) => entry.localName === "button" && leading(entry));
    plate.className = "lg-menu-plate";
    plate.setAttribute("aria-hidden", "true");
    const out = document.createDocumentFragment();
    out.append(plate);
    entries.forEach((entry, index) => {
      if (entry.localName === "hr") {
        const separator = document.createElement("div");
        separator.setAttribute("role", "separator");
        separator.className = "lg-menu-separator";
        out.append(separator);
        return;
      }
      if (entry.localName !== "button")
        return;
      const row = document.createElement("button");
      row.type = "button";
      row.setAttribute("role", "menuitem");
      row.className = "lg-menu-item";
      row.dataset.index = String(index);
      if (entry.hasAttribute("data-value"))
        row.dataset.value = entry.getAttribute("data-value");
      if (entry.hasAttribute("data-destructive"))
        row.setAttribute("data-destructive", "");
      row.disabled = entry.hasAttribute("disabled");
      const icon = leading(entry);
      if (icons) {
        const column = document.createElement("span");
        column.className = "lg-menu-icon";
        column.setAttribute("aria-hidden", "true");
        if (icon)
          column.append(document.importNode(icon, true));
        row.append(column);
      }
      const label = [...entry.childNodes].filter((node) => node !== icon).map((node) => document.importNode(node, true));
      if (label[0]?.nodeType === 3)
        label[0].textContent = label[0].textContent.trimStart();
      const last = label[label.length - 1];
      if (last?.nodeType === 3)
        last.textContent = last.textContent.trimEnd();
      row.append(...label);
      out.append(row);
    });
    return out;
  }
  var valueOf = (row) => row.dataset.value ?? [...row.childNodes].filter((node) => !(node instanceof Element && node.classList.contains("lg-menu-icon"))).map((node) => node.textContent).join("").trim();
  var named = (row) => [...row.childNodes].filter((node) => !(node instanceof Element && node.classList.contains("lg-menu-icon"))).map((node) => node.textContent).join("").trim().toLowerCase();
  var TYPING = 1000;
  var resistance = (value) => Math.sign(value) * 7 * (1 - Math.exp(-Math.abs(value) * 0.12 / 7));
  function plateOf(card, plate) {
    let current = null;
    return (row) => {
      if (current === row)
        return;
      const first = !current;
      current = row;
      if (!row) {
        delete card.dataset.scrubbing;
        plate.style.opacity = "0";
        return;
      }
      card.dataset.scrubbing = "";
      plate.style.width = `${row.offsetWidth}px`;
      plate.style.height = `${row.offsetHeight}px`;
      if (first)
        plate.style.transition = "none";
      plate.style.transform = `translate(${row.offsetLeft}px, ${row.offsetTop}px)`;
      plate.style.opacity = "1";
      if (first) {
        plate.offsetWidth;
        plate.style.transition = "";
      }
    };
  }
  function listen2(card, highlight, on) {
    const rows = () => [...card.querySelectorAll(".lg-menu-item:not(:disabled)")];
    const offset = { scale: 1, x: 0, y: 0 };
    const paint = () => {
      card.style.scale = String(offset.scale);
      card.style.translate = `${offset.x}px ${offset.y}px`;
    };
    const scale = createSpring(1, 650, 36, (value) => {
      offset.scale = value;
      paint();
    });
    const x = createSpring(0, 600, 30, (value) => {
      offset.x = value;
      paint();
    });
    const y = createSpring(0, 600, 30, (value) => {
      offset.y = value;
      paint();
    });
    let gesture = null;
    let suppressClickUntil = 0;
    let typed = "";
    let typedAt = -Infinity;
    const rowAt = (clientX, clientY) => {
      const row = document.elementFromPoint(clientX, clientY)?.closest(".lg-menu-item");
      return row && !row.disabled && card.contains(row) ? row : null;
    };
    const down = (event) => {
      if (!event.isPrimary || event.button !== 0)
        return;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, stretches: stretches(card) };
      card.setPointerCapture(event.pointerId);
      card.dataset.pressed = "";
      scale.set(1 + 5 / Math.max(card.offsetWidth, card.offsetHeight, 200));
      highlight(rowAt(event.clientX, event.clientY));
    };
    const move = (event) => {
      if (!gesture) {
        const row = event.pointerType === "mouse" ? rowAt(event.clientX, event.clientY) : null;
        if (row)
          highlight(row);
        return;
      }
      if (event.pointerId !== gesture.id)
        return;
      highlight(rowAt(event.clientX, event.clientY));
      if (!gesture.stretches)
        return;
      x.set(resistance(event.clientX - gesture.x), true);
      y.set(resistance(event.clientY - gesture.y), true);
    };
    const end = (event) => {
      if (event.pointerId !== gesture?.id)
        return;
      const chosen = event.type === "pointerup" ? rowAt(event.clientX, event.clientY) : null;
      highlight(null);
      gesture = null;
      delete card.dataset.pressed;
      scale.set(1);
      x.set(0);
      y.set(0);
      suppressClickUntil = performance.now() + 500;
      chosen?.click();
    };
    const leave = (event) => {
      if (!gesture && event.pointerType === "mouse")
        highlight(null);
    };
    const click = (event) => {
      const row = event.target.closest(".lg-menu-item");
      if (!row || event.detail !== 0 && performance.now() < suppressClickUntil)
        return;
      on.choose(Number(row.dataset.index));
    };
    const key = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        on.close(true);
      } else if (event.key === "Tab") {
        on.close(false);
      } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        if (!gesture)
          highlight(null);
        const list = rows();
        const index = list.indexOf(document.activeElement);
        const next = event.key === "Home" || index < 0 && event.key === "ArrowDown" ? 0 : event.key === "End" || index < 0 ? list.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + list.length) % list.length;
        list[next]?.focus();
      } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const now = performance.now();
        if (now - typedAt > TYPING)
          typed = "";
        if (event.key === " " && !typed)
          return;
        event.preventDefault();
        typed += event.key.toLowerCase();
        typedAt = now;
        const again = [...typed].every((letter) => letter === typed[0]);
        const sought = again ? typed[0] : typed;
        const list = rows();
        const from = list.indexOf(document.activeElement) + (again ? 1 : 0);
        const found = list.map((_, index) => list[(from + index + list.length) % list.length]).find((row) => named(row).startsWith(sought));
        if (!found)
          return;
        if (!gesture)
          highlight(null);
        found.focus();
      }
    };
    card.addEventListener("pointerdown", down);
    card.addEventListener("pointermove", move);
    card.addEventListener("pointerleave", leave);
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
    card.addEventListener("lostpointercapture", end);
    card.addEventListener("click", click);
    card.addEventListener("keydown", key);
    return () => {
      [scale, x, y].forEach((spring) => spring.stop());
      card.removeEventListener("pointerdown", down);
      card.removeEventListener("pointermove", move);
      card.removeEventListener("pointerleave", leave);
      card.removeEventListener("pointerup", end);
      card.removeEventListener("pointercancel", end);
      card.removeEventListener("lostpointercapture", end);
      card.removeEventListener("click", click);
      card.removeEventListener("keydown", key);
    };
  }

  // src/components/combobox.ts
  var GAP = 6;
  var START = 0.5;
  var FADE = 0.5;
  var SPRING = [1296, 72];
  var THROW = 8;
  var GIVE = 0.2;
  var holds = (item, text) => item.label.toLowerCase().includes(text.trim().toLowerCase());
  var TOGGLE = '<button type="button" class="lg-combobox-toggle" tabindex="-1" aria-label="Show options" aria-expanded="false"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5"/></svg></button>';
  var CHECK = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg>';
  var counter = 0;
  var combobox = (el) => {
    const input = el.querySelector("input:not([type=hidden])");
    if (!input)
      return () => {};
    const id = `lg-combobox-${++counter}`;
    const template = el.querySelector(":scope > template");
    let field = el.querySelector(":scope > .lg-combobox-field");
    if (!field) {
      field = document.createElement("div");
      field.className = "lg-glass lg-input lg-combobox-field";
      input.before(field);
      field.append(input);
    }
    let toggle = el.querySelector(":scope > .lg-combobox-toggle");
    if (!toggle) {
      field.insertAdjacentHTML("afterend", TOGGLE);
      toggle = el.querySelector(":scope > .lg-combobox-toggle");
    }
    const name = input.getAttribute("name");
    let hidden = el.querySelector(':scope > input[type="hidden"]');
    if (name != null) {
      hidden = document.createElement("input");
      hidden.type = "hidden";
      hidden.name = name;
      toggle.after(hidden);
      input.removeAttribute("name");
    }
    const form = input.form;
    const attrs = { role: "combobox", "aria-haspopup": "listbox", "aria-autocomplete": "list", autocomplete: "off", autocorrect: "off", spellcheck: "false" };
    for (const [k, v] of Object.entries(attrs))
      input.setAttribute(k, v);
    input.setAttribute("aria-expanded", "false");
    const itemsNow = () => [...template?.content.querySelectorAll("option") ?? []].map((o) => ({
      value: o.getAttribute("value") ?? o.textContent.trim(),
      label: o.getAttribute("label") ?? o.textContent.trim(),
      disabled: o.hasAttribute("disabled")
    }));
    const attr = () => el.getAttribute("data-value");
    const labelOf = (v) => v == null ? null : itemsNow().find((item) => item.value === v)?.label ?? null;
    let value = attr();
    const defaultValue = value;
    let phase = "closed";
    let typed = false;
    let active = null;
    let read = { value, label: labelOf(value) };
    input.value = read.label ?? "";
    let card = null;
    let spring = null;
    let unmount = null;
    let relist = null;
    let lit = false;
    let litId;
    const rowOf = new Map;
    const chosen = () => itemsNow().find((item) => item.value === value);
    const text = () => input.value;
    const setText = (next) => {
      if (input.value !== next)
        input.value = next;
    };
    const listed = () => {
      const items = itemsNow();
      return typed && text().trim() ? items.filter((item) => holds(item, text())) : items;
    };
    const reachable = () => listed().filter((item) => !item.disabled);
    const activeItem = () => phase === "open" ? reachable().find((item) => item.value === active) : undefined;
    const optionId = (item) => `${id}-option-${itemsNow().findIndex((x) => x.value === item.value)}`;
    const setValue = (next) => {
      if (next === value)
        return;
      value = next;
      if (next === null)
        el.removeAttribute("data-value");
      else
        el.setAttribute("data-value", next);
      if (hidden)
        hidden.value = next ?? "";
      el.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: next }));
    };
    if (hidden)
      hidden.value = value ?? "";
    const sync = () => {
      const open = phase === "open";
      input.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-expanded", String(open));
      if (open && card)
        input.setAttribute("aria-controls", `${id}-list`);
      else
        input.removeAttribute("aria-controls");
      el.toggleAttribute("data-disabled", input.disabled);
      toggle.disabled = input.disabled;
      hidden && (hidden.disabled = input.disabled);
      if (el.hasAttribute("data-size"))
        field.setAttribute("data-size", el.getAttribute("data-size"));
      else
        field.removeAttribute("data-size");
    };
    const setPhase = (next) => {
      if (next === phase)
        return;
      const was = phase;
      phase = next;
      if (next === "closed") {
        unmount?.();
        unmount = null;
      } else if (was === "closed") {
        unmount = mount();
      } else if (card) {
        card.dataset.phase = next;
        if (next === "open")
          spring?.open();
        else
          spring?.close();
      }
      sync();
      if (was === "open" !== (next === "open"))
        el.dispatchEvent(new CustomEvent("lg:open-change", { bubbles: true, detail: next === "open" }));
      refresh();
    };
    const refresh = () => {
      if (!card)
        return;
      const list = card.querySelector(".lg-combobox-list");
      const plate = list.querySelector(".lg-menu-plate");
      const shown = listed();
      const now = activeItem();
      for (const child of [...list.children])
        if (child !== plate)
          child.remove();
      rowOf.clear();
      for (const item of shown) {
        const row = document.createElement("div");
        row.id = optionId(item);
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", String(item.value === value));
        if (item.disabled)
          row.setAttribute("aria-disabled", "true");
        row.className = "lg-combobox-option";
        if (now === item)
          row.setAttribute("data-active", "");
        const label = document.createElement("span");
        label.textContent = item.label;
        row.append(label);
        if (item.value === value)
          row.insertAdjacentHTML("beforeend", CHECK);
        rowOf.set(row, item);
        list.append(row);
      }
      if (!shown.length) {
        const empty = document.createElement("div");
        empty.className = "lg-combobox-empty";
        empty.textContent = el.getAttribute("data-empty") ?? "No results";
        list.append(empty);
      }
      light();
      relist?.();
    };
    const light = () => {
      if (!card)
        return;
      const plate = card.querySelector(".lg-menu-plate");
      const item = activeItem();
      const next = item ? optionId(item) : undefined;
      const row = next ? document.getElementById(next) : null;
      if (next)
        input.setAttribute("aria-activedescendant", next);
      else
        input.removeAttribute("aria-activedescendant");
      for (const option of card.querySelectorAll(".lg-combobox-option"))
        option.toggleAttribute("data-active", option === row);
      if (!row) {
        plate.style.opacity = "0";
        lit = false;
      } else {
        const first = !lit;
        lit = true;
        plate.style.height = `${row.offsetHeight}px`;
        if (first)
          plate.style.transition = "none";
        plate.style.transform = `translateY(${row.offsetTop}px)`;
        plate.style.opacity = "1";
        if (first) {
          plate.offsetWidth;
          plate.style.transition = "";
        }
      }
      if (next !== litId)
        row?.scrollIntoView?.({ block: "nearest" });
      litId = next;
    };
    const show = (at = chosen() && !chosen().disabled ? chosen().value : null) => {
      typed = false;
      active = at;
      setPhase("open");
      refresh();
    };
    const leave = () => {
      if (phase === "open")
        setPhase("leaving");
      typed = false;
      const label = labelOf(value);
      if (text().trim() === "") {
        if (value !== null) {
          read = { value: null, label: null };
          setValue(null);
        }
        setText("");
      } else if (text() !== (label ?? "")) {
        setText(label ?? "");
      }
      refresh();
    };
    const choose = (item) => {
      read = { value: item.value, label: item.label };
      setValue(item.value);
      setText(item.label);
      typed = false;
      setPhase("leaving");
      refresh();
    };
    const key = (event) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229)
        return;
      const open = phase === "open";
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const down = event.key === "ArrowDown";
        if (!open) {
          const all = itemsNow().filter((item) => !item.disabled);
          const now = chosen();
          return show(now && !now.disabled ? now.value : (down ? all[0] : all[all.length - 1])?.value ?? null);
        }
        const here = reachable();
        if (!here.length)
          return;
        const index = here.findIndex((item) => item.value === active);
        const next = index < 0 ? down ? 0 : here.length - 1 : (index + (down ? 1 : -1) + here.length) % here.length;
        active = here[next].value;
        light();
      } else if (event.key === "Enter") {
        const now = activeItem();
        if (!now)
          return;
        event.preventDefault();
        choose(now);
      } else if (event.key === "Escape") {
        if (!open)
          return;
        event.preventDefault();
        event.stopPropagation();
        leave();
      }
    };
    const typing = () => {
      typed = true;
      const next = text();
      const matches = next.trim() ? itemsNow().filter((item) => holds(item, next)) : itemsNow();
      active = next.trim() ? matches.find((item) => !item.disabled)?.value ?? null : null;
      setPhase("open");
      refresh();
    };
    const mount = () => {
      const own = document.createElement("div");
      own.className = "lg-combobox-card";
      own.dataset.phase = phase;
      own.setAttribute("data-lg-extent", "");
      const field0 = el.getBoundingClientRect();
      own.style.left = `${field0.left}px`;
      own.style.top = `${field0.bottom + GAP}px`;
      own.style.width = `${field0.width}px`;
      const theme = el.closest("[data-theme]")?.getAttribute("data-theme");
      if (theme)
        own.setAttribute("data-theme", theme);
      (el.closest("dialog") ?? document.body).append(own);
      card = own;
      const glass = surface(own);
      const surf = glass.el;
      const list = document.createElement("div");
      list.id = `${id}-list`;
      list.setAttribute("role", "listbox");
      const labelled = input.getAttribute("aria-label");
      const by = input.getAttribute("aria-labelledby");
      if (labelled)
        list.setAttribute("aria-label", labelled);
      if (by)
        list.setAttribute("aria-labelledby", by);
      list.className = "lg-combobox-list";
      const plate = document.createElement("span");
      plate.className = "lg-menu-plate";
      plate.setAttribute("aria-hidden", "true");
      list.append(plate);
      own.append(list);
      own.addEventListener("mousedown", (event) => event.preventDefault());
      own.addEventListener("pointermove", (event) => {
        const row = event.target.closest(".lg-combobox-option");
        const item = row && rowOf.get(row);
        if (item && !item.disabled && active !== item.value) {
          active = item.value;
          light();
        }
      });
      own.addEventListener("click", (event) => {
        const row = event.target.closest(".lg-combobox-option");
        const item = row && rowOf.get(row);
        if (item && !item.disabled)
          choose(item);
      });
      if (typeof own.showPopover === "function") {
        own.setAttribute("popover", "manual");
        try {
          own.showPopover();
        } catch {
          own.removeAttribute("popover");
        }
      }
      let over = null;
      const view = window.visualViewport;
      const place = () => {
        const box = el.getBoundingClientRect();
        const set = getComputedStyle(own);
        const found = own.getBoundingClientRect();
        const [dx, dy] = [found.left - parseFloat(set.left), found.top - parseFloat(set.top)].map((by) => Number.isFinite(by) ? by : 0);
        const [top, bottom] = view ? [view.offsetTop + dy, view.offsetTop + dy + view.height] : [0, innerHeight];
        const below = bottom - box.bottom - GAP - 8;
        const above = box.top - top - GAP - 8;
        over ??= own.offsetHeight > below && above > below;
        own.dataset.side = over ? "top" : "bottom";
        own.style.left = `${box.left - dx}px`;
        own.style.width = `${box.width}px`;
        own.style.top = over ? "auto" : `${box.bottom + GAP - dy}px`;
        own.style.bottom = over ? `${(document.documentElement.clientHeight || innerHeight) - box.top + GAP + dy}px` : "auto";
        own.style.setProperty("--lg-combobox-room", `${Math.max(80, over ? above : below)}px`);
      };
      const fit = () => {
        over = null;
        place();
      };
      let count = -1;
      relist = () => {
        const now = list.querySelectorAll(".lg-combobox-option").length;
        if (now !== count)
          place();
        count = now;
      };
      place();
      addEventListener("scroll", place, true);
      addEventListener("resize", place);
      view?.addEventListener("resize", fit);
      view?.addEventListener("scroll", place);
      const clamp = (at) => Math.min(1, Math.max(0, at));
      let at = 0;
      let gone = null;
      const shape = createSpring(0, ...SPRING, (now) => {
        at = now;
        const t = clamp(now);
        const settled = now === 1;
        const fade = gone === null ? 1 : clamp((now - gone) / GIVE);
        const scale = settled ? "" : `scale(${START + (1 - START) * t})`;
        surf.style.transform = scale;
        list.style.transform = scale;
        surf.style.opacity = String(clamp(t / FADE) * fade);
        list.style.opacity = String(clamp((t - 0.2) / 0.6) * fade * fade);
        list.style.filter = t === 1 ? "" : `blur(${4 * (1 - t)}px)`;
        if (own.dataset.phase === "leaving" && fade < 0.03)
          setPhase("closed");
      });
      const motion = {
        ...shape,
        open: () => (gone = null, shape.set(1, false, at < 0.05 ? THROW : undefined)),
        close() {
          gone = at - GIVE;
          shape.set(gone);
        }
      };
      spring = motion;
      motion.paint();
      motion.open();
      return () => {
        motion.stop();
        if (spring === motion)
          spring = null;
        relist = null;
        lit = false;
        litId = undefined;
        input.removeAttribute("aria-activedescendant");
        removeEventListener("scroll", place, true);
        removeEventListener("resize", place);
        view?.removeEventListener("resize", fit);
        view?.removeEventListener("scroll", place);
        glass.stop();
        if (own.hasAttribute("popover")) {
          try {
            own.hidePopover();
          } catch {}
        }
        own.remove();
        if (card === own)
          card = null;
      };
    };
    const on = (target, type, fn, capture = false) => {
      target.addEventListener(type, fn, capture);
      return () => target.removeEventListener(type, fn, capture);
    };
    let timer = 0;
    const reset = () => {
      timer = window.setTimeout(() => {
        const label = labelOf(defaultValue);
        read = { value: defaultValue, label };
        setValue(defaultValue);
        setText(label ?? "");
        typed = false;
        if (phase === "open")
          setPhase("leaving");
        refresh();
      });
    };
    const offs = [
      on(input, "input", typing),
      on(input, "keydown", key),
      on(input, "click", (event) => {
        if (phase !== "open" && !event.defaultPrevented)
          show();
      }),
      on(input, "blur", leave),
      on(toggle, "mousedown", (event) => event.preventDefault()),
      on(toggle, "click", () => {
        input.focus();
        if (phase === "open")
          leave();
        else
          show();
      }),
      ...form ? [on(form, "reset", reset)] : []
    ];
    const watch = new MutationObserver(() => {
      sync();
      const next = attr();
      if (next !== value) {
        value = next;
        if (hidden)
          hidden.value = next ?? "";
      }
      const label = labelOf(value);
      if (read.value === value && read.label === label)
        return;
      read = { value, label };
      if (phase !== "open" && text() !== (label ?? ""))
        setText(label ?? "");
      refresh();
    });
    watch.observe(el, { attributes: true, attributeFilter: ["data-value", "data-size"] });
    const disabled = new MutationObserver(sync);
    disabled.observe(input, { attributes: true, attributeFilter: ["disabled"] });
    sync();
    return () => {
      clearTimeout(timer);
      offs.forEach((off) => off());
      watch.disconnect();
      disabled.disconnect();
      unmount?.();
      unmount = null;
      phase = "closed";
    };
  };

  // src/components/context-menu.ts
  var EDGE = 8;
  var HOLD = 500;
  var STRAY = 10;
  var clamp4 = (value) => Math.min(1, Math.max(0, value));
  var contextMenu = (el) => {
    const label = el.getAttribute("aria-label") ?? "";
    el.removeAttribute("aria-label");
    const template = el.querySelector(":scope > template");
    let phase = "closed";
    let point = { x: 0, y: 0, keys: false };
    let before = null;
    let held = -Infinity;
    let pressed = null;
    let card = null;
    let spring = null;
    let unmount = null;
    const disabled = () => el.hasAttribute("data-disabled");
    const openAt = (x, y, keys = false) => {
      point = { x, y, keys };
      const had = !keys && pressed?.isConnected ? pressed : document.activeElement;
      if (phase !== "open")
        before = had;
      pressed = null;
      unmount?.();
      unmount = null;
      setPhase("open", true);
    };
    const setPhase = (next, fresh = false) => {
      const opened = phase === "open";
      const was = phase;
      phase = next;
      if (next === "closed") {
        unmount?.();
        unmount = null;
      } else if (fresh || was === "closed") {
        unmount = mount();
      } else {
        if (card)
          card.dataset.phase = next;
        if (next === "leaving")
          spring?.set(0);
      }
      if (opened !== (next === "open"))
        el.dispatchEvent(new CustomEvent("lg:open-change", { bubbles: true, detail: next === "open" }));
    };
    let timer = 0;
    let from = { x: 0, y: 0 };
    const cancel = () => clearTimeout(timer);
    const down = (event) => {
      cancel();
      pressed = document.activeElement;
      if (disabled() || event.pointerType !== "touch" || !event.isPrimary || card?.contains(event.target))
        return;
      from = { x: event.clientX, y: event.clientY };
      timer = window.setTimeout(() => {
        held = performance.now();
        openAt(from.x, from.y);
      }, HOLD);
    };
    const move = (event) => {
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > STRAY)
        cancel();
    };
    const click = (event) => {
      if (performance.now() - held > 1500 || card?.contains(event.target))
        return;
      held = -Infinity;
      event.preventDefault();
      event.stopPropagation();
    };
    const asked = (event) => {
      if (disabled() || event.defaultPrevented)
        return;
      event.preventDefault();
      if (card?.contains(event.target))
        return;
      if (performance.now() - held < 1000)
        return;
      const pointer = event.pointerType;
      const keys = event.button !== 2 && !event.ctrlKey && pointer !== "mouse" && pointer !== "touch" && pointer !== "pen";
      if (keys) {
        const focused = document.activeElement;
        const box = (focused && el.contains(focused) ? focused : el).getBoundingClientRect();
        openAt(box.left + Math.min(box.width / 2, 24), box.top + Math.min(box.height / 2, 24), true);
      } else {
        openAt(event.clientX, event.clientY);
      }
    };
    const mount = () => {
      const own = document.createElement("div");
      own.setAttribute("role", "menu");
      own.tabIndex = -1;
      own.setAttribute("aria-label", label);
      own.className = "lg-menu-card lg-context-menu-card";
      own.dataset.phase = phase;
      own.setAttribute("data-lg-extent", "");
      own.style.left = `${point.x}px`;
      own.style.top = `${point.y}px`;
      const theme = el.closest("[data-theme]")?.getAttribute("data-theme");
      if (theme)
        own.setAttribute("data-theme", theme);
      (el.closest("dialog") ?? document.body).append(own);
      card = own;
      const glass = surface(own);
      const surf = glass.el;
      const content = document.createElement("div");
      content.setAttribute("role", "none");
      content.className = "lg-menu-content";
      const plate = document.createElement("span");
      content.append(rows(template, plate));
      own.append(content);
      const highlight = plateOf(own, plate);
      const width = own.offsetWidth;
      const height = own.offsetHeight;
      const radius = parseFloat(getComputedStyle(own).borderTopLeftRadius) || 0;
      const seed = Math.min(2 * radius, width, height);
      let leaving = false;
      let kept = 1;
      let shown = 0;
      const base = createSpring(0, 600, 46, (value) => {
        const fade = leaving ? clamp4((value / kept - 0.1) / 0.9) : 1;
        const t = leaving ? kept : shown = clamp4(value);
        const settled = t === 1;
        const grown = t ** 1.45;
        const w = seed + (width - seed) * grown;
        const h = seed + (height - seed) * grown;
        const scale = Math.min(1, 0.85 + 0.195 * grown);
        own.style.transform = fade === 1 ? "" : `scale(${0.96 + 0.04 * fade})`;
        surf.style.width = settled ? "" : `${w}px`;
        surf.style.height = settled ? "" : `${h}px`;
        surf.style.opacity = String(clamp4(t / 0.08) * fade);
        content.style.opacity = String(clamp4((t - 0.3) / 0.4) * fade);
        content.style.transform = settled ? "" : `scale(${scale})`;
        content.style.filter = settled || t < 0.3 ? "" : `blur(${6 * (1 - grown)}px)`;
        const across = Math.max(0, width - w / scale);
        const down = Math.max(0, height - h / scale);
        const [top, bottom] = own.dataset.y === "end" ? [down, 0] : [0, down];
        const [left, right] = own.dataset.x === "end" ? [across, 0] : [0, across];
        content.style.clipPath = settled ? "" : `inset(${top}px ${right}px ${bottom}px ${left}px round ${radius / scale}px)`;
        if (leaving && !fade)
          setPhase("closed");
      });
      base.paint();
      if (typeof own.showPopover === "function") {
        own.setAttribute("popover", "manual");
        try {
          own.showPopover();
        } catch {
          own.removeAttribute("popover");
        }
      }
      const { x, y, keys } = point;
      const back = x + width > innerWidth - EDGE && x - width >= EDGE;
      const up = y + height > innerHeight - EDGE && y - height >= EDGE;
      own.dataset.x = back ? "end" : "start";
      own.dataset.y = up ? "end" : "start";
      own.style.transformOrigin = `${back ? "100%" : "0"} ${up ? "100%" : "0"}`;
      own.style.left = `${Math.max(EDGE, Math.min(back ? x - width : x, innerWidth - EDGE - width))}px`;
      own.style.top = `${Math.max(EDGE, Math.min(up ? y - height : y, innerHeight - EDGE - height))}px`;
      const mine = {
        ...base,
        set(target, instant) {
          if (target === 0 && !leaving)
            kept = Math.max(shown, 0.05);
          leaving = target === 0;
          if (leaving)
            base.tune(900, 60);
          else
            base.tune(600, 46);
          base.set(target, instant);
        }
      };
      spring = mine;
      mine.set(1);
      (keys && own.querySelector(".lg-menu-item:not(:disabled)") || own).focus({ preventScroll: true });
      const opened = performance.now();
      const close = (restoreFocus = true) => {
        if (phase === "open")
          setPhase("leaving");
        if (restoreFocus && before instanceof HTMLElement)
          before.focus({ preventScroll: true });
      };
      const choose = (index) => {
        const row = own.querySelector(`.lg-menu-item[data-index="${index}"]`);
        if (!row)
          return;
        close();
        el.dispatchEvent(new CustomEvent("lg:select", { bubbles: true, detail: valueOf(row) }));
      };
      const unlisten = listen2(own, highlight, { choose, close: () => close() });
      const released = (event) => {
        if (event.button !== 2 || performance.now() - opened < 350)
          return;
        const row = event.target.closest(".lg-menu-item");
        if (row && !row.disabled)
          choose(Number(row.dataset.index));
      };
      const outside = (event) => {
        if (!(event.target instanceof Node && own.contains(event.target)))
          close(false);
      };
      const away = () => close(false);
      own.addEventListener("pointerup", released);
      document.addEventListener("pointerdown", outside, true);
      addEventListener("scroll", outside, true);
      addEventListener("resize", away);
      addEventListener("blur", away);
      return () => {
        base.stop();
        unlisten();
        if (spring === mine)
          spring = null;
        own.removeEventListener("pointerup", released);
        document.removeEventListener("pointerdown", outside, true);
        removeEventListener("scroll", outside, true);
        removeEventListener("resize", away);
        removeEventListener("blur", away);
        glass.stop();
        if (own.hasAttribute("popover")) {
          try {
            own.hidePopover();
          } catch {}
        }
        own.remove();
        if (card === own)
          card = null;
      };
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", cancel);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("click", click, true);
    el.addEventListener("contextmenu", asked);
    return () => {
      cancel();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", cancel);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("click", click, true);
      el.removeEventListener("contextmenu", asked);
      unmount?.();
      unmount = null;
      phase = "closed";
      if (label)
        el.setAttribute("aria-label", label);
    };
  };

  // src/engine/modal.ts
  var locks = 0;
  var unlock = () => {};
  function lock() {
    if (!locks++) {
      const root = document.documentElement;
      const body = document.body;
      const { overflow, paddingRight } = root.style;
      const gutter = window.innerWidth - root.clientWidth;
      const [left, top] = [window.scrollX, window.scrollY];
      root.style.overflow = "hidden";
      if (gutter > 0)
        root.style.paddingRight = `${parseFloat(getComputedStyle(root).paddingRight) + gutter}px`;
      const jumped = window.scrollX !== left || window.scrollY !== top;
      if (jumped) {
        body.scrollLeft = left;
        body.scrollTop = top;
      }
      unlock = () => {
        root.style.overflow = overflow;
        root.style.paddingRight = paddingRight;
        if (jumped)
          window.scrollTo({ left, top, behavior: "instant" });
      };
    }
    return () => {
      if (!--locks)
        unlock();
    };
  }
  var AHEAD = 20;
  function hide(root) {
    root.dataset.ahead = "";
    root.inert = true;
    root.setAttribute("aria-hidden", "true");
    return () => {
      delete root.dataset.ahead;
      root.inert = false;
      root.removeAttribute("aria-hidden");
    };
  }
  function ahead(dialog, name, busy, mount) {
    let done = null;
    let unmount = null;
    const take = () => {
      unmount?.();
      unmount = null;
    };
    const stop = rehearsing((finish) => {
      const parent = dialog.parentElement;
      if (quiet() || busy() || !parent || unseen(parent))
        return finish();
      done = finish;
      unmount = mount();
    }, () => {
      done = null;
      take();
    }, () => `${name}|${dialog.className}|${dialog.closest("[data-theme]")?.dataset.theme ?? ""}`, dialog.parentElement);
    return {
      drawn() {
        take();
        done?.(true);
        done = null;
      },
      opened() {
        if (!done)
          return;
        done();
        done = null;
        take();
      },
      stop
    };
  }
  var KEPT3 = "SCRIPT, STYLE, TEMPLATE";
  function overlay(el, name, make) {
    const wasOpen = el.open;
    if (wasOpen)
      el.removeAttribute("open");
    const kids = document.createDocumentFragment();
    for (const node of [...el.childNodes])
      if (!(node instanceof Element && node.matches(KEPT3)))
        kids.append(node);
    let open = false;
    let surface = null;
    let rehearsal;
    const latest = {
      get open() {
        return open;
      },
      get dismissible() {
        return el.dataset.dismissible !== "false";
      },
      ask(next) {
        if (open === next)
          return;
        open = next;
        el.dispatchEvent(new CustomEvent("lg:open-change", { bubbles: true, detail: next }));
        if (surface)
          surface.set(next);
        else if (next) {
          rehearsal.opened();
          surface = make(latest, { ahead: false, kids });
        }
      },
      left() {
        surface?.stop();
        surface = null;
      },
      drawn: () => rehearsal.drawn()
    };
    rehearsal = ahead(el, name, () => surface !== null, () => {
      const copy = make(latest, { ahead: true, kids });
      return () => copy.stop();
    });
    el.showModal = () => latest.ask(true);
    el.close = (returnValue) => {
      if (!open)
        return;
      if (returnValue !== undefined)
        el.returnValue = returnValue;
      latest.ask(false);
    };
    const click = (e) => {
      const b = e.target.closest("[data-close]");
      if (b && el.contains(b))
        el.close(b.value || undefined);
    };
    el.addEventListener("click", click);
    if (wasOpen) {
      open = true;
      surface = make(latest, { ahead: false, kids });
    }
    return () => {
      rehearsal.stop();
      el.removeEventListener("click", click);
      surface?.stop();
      surface = null;
      delete el.showModal;
      delete el.close;
      el.append(kids);
    };
  }

  // src/components/dialog.ts
  function card(root, latest, { ahead, className = "", fill }) {
    const scrim = document.createElement("div");
    scrim.className = "lg-dialog-scrim";
    const el = document.createElement("div");
    el.className = `lg-glass lg-dialog-card ${className}`.trim();
    root.append(scrim, el);
    const unfill = fill?.(el);
    if (!ahead && !root.open)
      root.toggleAttribute("data-over", root.ownerDocument.querySelector("dialog.lg-dialog[open]") != null);
    const r = refract(el);
    const nativeShow = HTMLDialogElement.prototype.showModal;
    const nativeClose = HTMLDialogElement.prototype.close;
    let leaving = false;
    let gone = false;
    let release = null;
    let frame = 0;
    let off = () => {};
    const spring = createSpring(0, 520, 42, (value) => {
      const t = Math.min(1, Math.max(0, value));
      el.style.opacity = String(Math.min(1, t / 0.6));
      el.style.transform = value === 1 ? "" : `scale(${0.92 + 0.08 * value})`;
      scrim.style.opacity = String(t);
      if (leaving && value < 0.02 && !gone) {
        gone = true;
        if (root.open)
          nativeClose.call(root);
        latest.left();
      }
    });
    const set = (now) => {
      leaving = !now;
      if (leaving)
        spring.tune(900, 60);
      else
        spring.tune(520, 42);
      spring.set(now ? 1 : 0);
    };
    if (ahead) {
      const show = hide(root);
      let step = 0;
      frame = requestAnimationFrame(function next() {
        if (step === AHEAD)
          return latest.drawn();
        spring.set(++step / AHEAD, true);
        frame = requestAnimationFrame(next);
      });
      off = () => {
        cancelAnimationFrame(frame);
        spring.stop();
        show();
      };
    } else {
      if (!root.open)
        nativeShow.call(root);
      release = lock();
      spring.paint();
      set(latest.open);
      const cancel = (event) => {
        event.preventDefault();
        if (latest.dismissible && latest.open)
          latest.ask(false);
      };
      const shut = () => {
        if (gone || root.open)
          return;
        gone = true;
        if (latest.open)
          latest.ask(false);
        latest.left();
      };
      const outside = () => latest.dismissible && latest.open && latest.ask(false);
      root.addEventListener("cancel", cancel);
      root.addEventListener("close", shut);
      scrim.addEventListener("click", outside);
      off = () => {
        gone = true;
        spring.stop();
        root.removeEventListener("cancel", cancel);
        root.removeEventListener("close", shut);
        scrim.removeEventListener("click", outside);
        release?.();
        if (root.open)
          nativeClose.call(root);
      };
    }
    return {
      set: (now) => set(now),
      stop() {
        off();
        r.stop();
        unfill?.();
        scrim.remove();
        el.remove();
      }
    };
  }
  var seq = 0;
  var dialog = (root) => {
    const el = root;
    const id = `lg-dialog-${++seq}`;
    if (el.dataset.dismissible === "false")
      el.setAttribute("role", "alertdialog");
    return overlay(el, "dialog", (latest, { ahead, kids }) => card(el, latest, {
      ahead,
      fill: ahead ? undefined : (c) => {
        c.append(kids);
        const title = c.querySelector(".lg-dialog-title");
        const desc = c.querySelector(".lg-dialog-description");
        if (title)
          title.id ||= `${id}-title`, el.setAttribute("aria-labelledby", title.id);
        if (desc)
          desc.id ||= `${id}-desc`, el.setAttribute("aria-describedby", desc.id);
        return () => kids.append(...c.childNodes);
      }
    }));
  };

  // src/components/menu.ts
  var clamp5 = (value) => Math.min(1, Math.max(0, value));
  var FALL = [0, 0.02, 0.07, 0.13, 0.21, 0.3, 0.38, 0.47, 0.56, 0.65, 0.73, 0.82, 0.89, 0.95, 0.99, 1, 0.98, 0.92, 0.78, 0.5, 0];
  var INSET = [0, 0.07, 0.24, 0.46, 0.69, 0.88, 1, 0.98, 0.89, 0.8, 0.72, 0.64, 0.57, 0.52, 0.42, 0.31, 0.21, 0.1, 0, 0, 0];
  var TILT = [0, 0.4, 0.8, 4.5, 9.5, 11.1, 10.1, 8.4, 6.8, 4.9, 2.9, 1.9, 1.1, 0.2, 0, 0, 0, 0, 0, 0, 0];
  var LEAN = Math.max(...TILT);
  var curve = (points, at) => {
    const index = Math.min(points.length - 2, Math.floor(at * (points.length - 1)));
    return points[index] + (points[index + 1] - points[index]) * (at * (points.length - 1) - index);
  };
  var ELLIPSIS = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="13" cy="8" r="1.4"/></svg>';
  var menu = (el) => {
    const label = el.getAttribute("aria-label") ?? "";
    el.removeAttribute("aria-label");
    const icon = el.querySelector(":scope > svg");
    const copy = icon?.cloneNode(true);
    copy?.removeAttribute("id");
    const iconHTML = copy ? copy.outerHTML : ELLIPSIS;
    const template = el.querySelector(":scope > template");
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "lg-glass lg-button";
    trigger.setAttribute("data-icon", "only");
    trigger.setAttribute("aria-label", label);
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML = iconHTML;
    icon?.remove();
    el.prepend(trigger);
    let phase = "closed";
    let morph = null;
    let unmount = null;
    const setPhase = (next) => {
      if (next === phase)
        return;
      const was = phase;
      const opened = phase === "open";
      phase = next;
      const now = next === "open";
      trigger.setAttribute("aria-expanded", String(now));
      if (next === "closed") {
        unmount?.();
        unmount = null;
        return;
      }
      if (was === "closed")
        unmount = mount();
      else {
        const card = el.querySelector(":scope > .lg-menu-card");
        if (card)
          card.dataset.phase = next;
        if (next === "open")
          morph?.set(1);
        if (next === "leaving")
          morph?.set(0);
      }
      if (opened !== now)
        el.dispatchEvent(new CustomEvent("lg:open-change", { bubbles: true, detail: now }));
    };
    const mount = () => {
      const card = document.createElement("div");
      card.setAttribute("role", "menu");
      card.setAttribute("aria-label", label);
      card.className = "lg-menu-card";
      card.dataset.phase = phase;
      card.setAttribute("data-lg-extent", "");
      card.dataset.align = el.dataset.align === "start" ? "start" : "end";
      el.append(card);
      const glass = surface(card);
      const glyph = document.createElement("span");
      glyph.className = "lg-menu-glyph";
      glyph.setAttribute("aria-hidden", "true");
      glyph.innerHTML = iconHTML;
      const content = document.createElement("div");
      content.setAttribute("role", "none");
      content.className = "lg-menu-content";
      const plate = document.createElement("span");
      content.append(rows(template, plate));
      card.append(glyph, content);
      const surf = glass.el;
      const from = { width: trigger.offsetWidth, height: trigger.offsetHeight };
      const to = { width: card.offsetWidth, height: card.offsetHeight };
      const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius);
      const trailing = card.dataset.align !== "start" !== (getComputedStyle(card).direction === "rtl");
      card.dataset.held = trailing ? "end" : "start";
      const up = rises(trigger, to.height);
      card.dataset.side = up ? "top" : "bottom";
      const side = (trailing ? 1 : -1) * (up ? -1 : 1);
      const drop = Math.min(1.85 * from.height, 0.3 * Math.max(0, to.height - from.height));
      content.style.transformOrigin = "0 0";
      glyph.style.width = `${from.width}px`;
      glyph.style.height = `${from.height}px`;
      let leaving = false;
      const shape = createSpring(0, 600, 46, (value) => {
        const t = clamp5(value);
        const settled = t === 1;
        const dip = t < 0.4 ? Math.sin(Math.PI * t / 0.4) ** 2 : 0;
        const grown = clamp5((t - 0.27) / 0.73) ** 1.45;
        const width = from.width * (1 - 0.32 * dip) + (to.width - from.width) * grown;
        const fall = drop * curve(FALL, t);
        const tall = Math.min(width * (1 + 0.45 * clamp5(t / 0.18) * clamp5((0.9 - t) / 0.4)), to.height - fall);
        const height = Math.max(from.height * (1 - 0.2 * dip) + (to.height - from.height) * grown, tall);
        const left = trailing ? to.width - width - 0.41 * from.width * curve(INSET, t) : 0.41 * from.width * curve(INSET, t);
        const top = up ? to.height - fall - height : fall;
        const lean = side * curve(TILT, t);
        const round = Math.min(width, height) / 2;
        const corner = round + (radius - round) * clamp5((t - 0.9) / 0.09) ** 2;
        const egg = curve(TILT, t) / LEAN;
        const head = corner + ((up ? 0.38 : 0.62) * height - corner) * egg;
        const foot = corner + ((up ? 0.62 : 0.38) * height - corner) * egg;
        const corners = (by) => `${corner / by}px / ${head / by}px ${head / by}px ${foot / by}px ${foot / by}px`;
        const x = left + width / 2;
        const y = top + height / 2;
        if (settled || t === 0)
          delete card.dataset.morphing;
        else
          card.dataset.morphing = "";
        surf.style.width = settled ? "" : `${width}px`;
        surf.style.height = settled ? "" : `${height}px`;
        surf.style.transform = settled ? "" : `translate(${left - (trailing ? to.width - width : 0)}px, ${top}px) rotate(${lean}deg)`;
        surf.style.borderRadius = settled ? "" : corners(1);
        surf.style.setProperty("--lg-landed", settled ? "" : String(clamp5((t - 0.9) / 0.09) ** 2));
        surf.style.opacity = String(clamp5(t / 0.08));
        trigger.style.opacity = t === 0 ? "" : String(1 - clamp5(t / 0.08));
        glyph.style.opacity = String(1 - clamp5((t - 0.06) / 0.16));
        glyph.style.transform = `translate(${x - (trailing ? to.width - from.width / 2 : from.width / 2)}px, ${y - from.height / 2}px) rotate(${lean}deg) scale(${width / from.width})`;
        glyph.style.filter = t === 0 ? "" : `blur(${5 * clamp5(t / 0.2)}px)`;
        const scale = to.width ? Math.min(1, 1.3 * width / to.width) : 1;
        const across = left + (width - to.width * scale) / 2;
        content.style.opacity = String(leaving ? clamp5((t - 0.55) / 0.45) : clamp5((t - 0.3) / 0.4));
        const start = up ? top + height - to.height * scale : top;
        const hidden = Math.max(0, to.height - height / scale);
        content.style.transform = settled ? "" : `translate(${x}px, ${y}px) rotate(${lean}deg) translate(${across - x}px, ${start - y}px) scale(${scale})`;
        content.style.filter = settled || t < 0.3 ? "" : `blur(${6 * (1 - grown)}px)`;
        content.style.clipPath = settled ? "" : `inset(${up ? hidden : 0}px ${to.width - (left + width - across) / scale}px ${up ? 0 : hidden}px ${(left - across) / scale}px round ${corners(scale)})`;
        if (leaving && value <= 0)
          setPhase("closed");
      });
      morph = {
        ...shape,
        set(target, instant) {
          leaving = target === 0;
          if (leaving)
            shape.tune(121, 15.4);
          else
            shape.tune(600, 46);
          shape.set(target, instant);
        }
      };
      shape.paint();
      const highlight = plateOf(card, plate);
      morph.set(1);
      card.querySelector(".lg-menu-item:not(:disabled)")?.focus({ preventScroll: true });
      const close = (restoreFocus = true) => {
        setPhase("leaving");
        if (restoreFocus)
          trigger.focus({ preventScroll: true });
      };
      const unlisten = listen2(card, highlight, {
        choose(index) {
          const row = card.querySelector(`.lg-menu-item[data-index="${index}"]`);
          if (!row)
            return;
          close();
          el.dispatchEvent(new CustomEvent("lg:select", { bubbles: true, detail: valueOf(row) }));
        },
        close
      });
      const outside = (event) => {
        const target = event.target;
        if (!card.contains(target) && !trigger.contains(target))
          close(false);
      };
      document.addEventListener("pointerdown", outside, true);
      return () => {
        shape.stop();
        unlisten();
        morph = null;
        trigger.style.opacity = "";
        document.removeEventListener("pointerdown", outside, true);
        glass.stop();
        card.remove();
      };
    };
    const click = () => setPhase(phase === "open" ? "leaving" : "open");
    trigger.addEventListener("click", click);
    return () => {
      trigger.removeEventListener("click", click);
      unmount?.();
      unmount = null;
      phase = "closed";
      trigger.remove();
      if (icon)
        el.prepend(icon);
      if (label)
        el.setAttribute("aria-label", label);
    };
  };
  function rises(trigger, height) {
    const at = trigger.getBoundingClientRect();
    let top = 0;
    let bottom = innerHeight;
    for (let around = trigger.parentElement;around; around = around.parentElement) {
      const flow = getComputedStyle(around).overflowY;
      if (!flow || flow === "visible")
        continue;
      const rect = around.getBoundingClientRect();
      top = Math.max(top, rect.top);
      bottom = Math.min(bottom, rect.bottom);
    }
    const below = bottom - at.top - height;
    const above = at.bottom - height - top;
    return below < 8 && above > below;
  }

  // src/engine/scroll.ts
  var REACH = 24;
  var PER = 0.25;
  var MOST = 12;
  var STAGES = [
    [0.15, 1],
    [0.34, 0.8],
    [0.6, 0.6],
    [1, 0.4]
  ];
  var ramps = new Map;
  function ramp(end, up = false) {
    const key = up ? -end : end;
    let url = ramps.get(key);
    if (url === undefined) {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 64;
      const context = canvas.getContext("2d");
      if (!context)
        return "";
      const fade = up ? context.createLinearGradient(0, canvas.height, 0, 0) : context.createLinearGradient(0, 0, 0, canvas.height);
      fade.addColorStop(Math.max(0, end - 0.4), "#000");
      fade.addColorStop(end, "transparent");
      context.fillStyle = fade;
      context.fillRect(0, 0, 1, canvas.height);
      url = canvas.toDataURL();
      ramps.set(key, url);
    }
    return url;
  }
  var made3 = 0;
  function soften(id, foot = false) {
    const filter = svg("filter", { id, x: 0, y: 0, width: "100%", height: "100%", "color-interpolation-filters": "sRGB" });
    const band = (from, up) => {
      const name = up ? "foot" : "";
      const parts = [];
      const blurs = [];
      const boxed = (kind, attributes) => {
        const part = svg(kind, { x: 0, y: 0, ...attributes });
        parts.push(part);
        return part;
      };
      let last = "SourceGraphic";
      STAGES.forEach(([, end], at) => {
        const blur = boxed("feGaussianBlur", { in: "SourceGraphic", stdDeviation: 0, result: `${name}blurred${at}` });
        blurs.push(blur);
        filter.append(boxed("feImage", { href: ramp(end, up), preserveAspectRatio: "none", result: `${name}ramp${at}` }), blur, boxed("feComposite", { in: `${name}blurred${at}`, in2: `${name}ramp${at}`, operator: "in", result: `${name}more${at}` }), boxed("feComposite", { in: last, in2: `${name}ramp${at}`, operator: "out", result: `${name}less${at}` }), boxed("feComposite", { in: `${name}more${at}`, in2: `${name}less${at}`, operator: "arithmetic", k1: 0, k2: 1, k3: 1, k4: 0, result: `${name}soft${at}` }));
        last = `${name}soft${at}`;
      });
      filter.append(boxed("feFlood", { "flood-color": "#000", result: `${name}band` }), svg("feComposite", { in: from, in2: `${name}band`, operator: "out", result: `${name}sharp` }), svg("feComposite", { in: last, in2: `${name}sharp`, operator: "arithmetic", k1: 0, k2: 1, k3: 1, k4: 0, result: `${name}done` }));
      return (depth, width, y) => {
        for (const part of parts) {
          part.setAttribute("y", String(y));
          part.setAttribute("width", String(width));
          part.setAttribute("height", String(depth));
        }
        const most = Math.min(MOST, depth * PER);
        blurs.forEach((blur, at) => blur.setAttribute("stdDeviation", String(Math.round(most * STAGES[at][0] * 100) / 100)));
      };
    };
    const top = band("SourceGraphic", false);
    const bottom = foot ? band("done", true) : undefined;
    return {
      filter,
      fit(depth, width, under = 0, height = 0) {
        top(depth, width, 0);
        bottom?.(under, width, Math.max(0, height - under));
      }
    };
  }
  var edgeOf2 = (bar, foot) => {
    const edge = document.createElement("div");
    edge.className = "lg-scroll-edge";
    if (bar)
      edge.setAttribute("data-bar", "");
    if (foot)
      edge.setAttribute("data-foot", "");
    edge.setAttribute("aria-hidden", "true");
    edge.innerHTML = "<i></i><i></i><i></i><i></i>";
    return edge;
  };
  function scrollEdges(view, { bar = false, foot = false } = {}) {
    const element = view;
    const around = element.parentElement;
    if (!around)
      return () => {};
    const edge = edgeOf2(bar, false);
    const below = foot ? edgeOf2(false, true) : null;
    const scroller = document.createElement("div");
    scroller.className = "lg-scroller";
    scroller.setAttribute("aria-hidden", "true");
    scroller.tabIndex = -1;
    const length = document.createElement("i");
    scroller.append(length);
    element.after(...below ? [edge, below, scroller] : [edge, scroller]);
    const within = boxUnits() ? undefined : soften(`lg-scroll-${++made3}`, foot);
    if (within)
      container().append(within.filter);
    let state = "";
    let under = "";
    let over = "";
    let most = 0;
    let by = 1;
    const follow = () => {
      const to = element.scrollTop / by;
      if (Math.abs(scroller.scrollTop - to) >= 1)
        scroller.scrollTop = to;
    };
    const lead = () => {
      const to = scroller.scrollTop * by;
      if (Math.abs(element.scrollTop - to) > by + 0.5)
        element.scrollTop = to;
    };
    const scrolled = () => {
      const top = element.scrollTop;
      const next = within ? String(top >= 1) : String(Math.round(Math.min(1, Math.max(0, top / REACH)) * 100) / 100);
      if (next !== under) {
        under = next;
        if (!within)
          around.style.setProperty("--lg-edge-top", next);
        if (top >= 1 || !within && top > 0)
          around.dataset.under = "";
        else
          delete around.dataset.under;
      }
      if (below && !within) {
        const left = most - top;
        const rest = String(Math.round(Math.min(1, Math.max(0, left / REACH)) * 100) / 100);
        if (rest !== over) {
          over = rest;
          around.style.setProperty("--lg-edge-bottom", rest);
          if (left > 0)
            around.dataset.over = "";
          else
            delete around.dataset.over;
        }
      }
      follow();
    };
    const read = () => {
      const scrolls = element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY);
      const band = scrolls ? parseFloat(getComputedStyle(edge).height) || 0 : 0;
      const beneath = scrolls && below ? parseFloat(getComputedStyle(below).height) || 0 : 0;
      const width = around.clientWidth;
      const next = scrolls ? `${band} ${beneath} ${width} ${element.scrollHeight} ${element.clientHeight}` : "";
      if (next === state)
        return;
      state = next;
      if (scrolls) {
        const soften = within ? "filter" : "backdrop";
        if (around.dataset.soften !== soften)
          around.dataset.soften = soften;
        const gutter = `${scroller.offsetWidth - scroller.clientWidth}px`;
        if (around.style.getPropertyValue("--lg-scroll-gutter") !== gutter)
          around.style.setProperty("--lg-scroll-gutter", gutter);
        const tall = `${scroller.clientHeight * element.scrollHeight / element.clientHeight}px`;
        if (length.style.height !== tall)
          length.style.height = tall;
        by = (element.scrollHeight - element.clientHeight) / (scroller.scrollHeight - scroller.clientHeight || 1) || 1;
        most = element.scrollHeight - element.clientHeight;
        over = "";
        scrolled();
      } else {
        delete around.dataset.soften;
      }
      if (!within)
        return;
      if (band > 0) {
        within.fit(band, width, beneath, around.clientHeight);
        around.style.filter = `url(#${within.filter.id})`;
      } else {
        around.style.removeProperty("filter");
      }
    };
    read();
    scrolled();
    element.addEventListener("scroll", scrolled, { passive: true });
    scroller.addEventListener("scroll", lead, { passive: true });
    const sized = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(read);
    const watch = () => {
      if (!sized)
        return;
      sized.disconnect();
      sized.observe(element);
      for (const child of element.children)
        sized.observe(child);
    };
    watch();
    const changed = sized && typeof MutationObserver !== "undefined" ? new MutationObserver(watch) : undefined;
    changed?.observe(element, { childList: true });
    const freed = typeof MutationObserver !== "undefined" ? new MutationObserver(read) : undefined;
    if (around.parentElement)
      freed?.observe(around.parentElement, { attributes: true, attributeFilter: ["data-top"] });
    return () => {
      element.removeEventListener("scroll", scrolled);
      scroller.removeEventListener("scroll", lead);
      sized?.disconnect();
      changed?.disconnect();
      freed?.disconnect();
      within?.filter.remove();
      around.style.removeProperty("--lg-edge-top");
      around.style.removeProperty("--lg-edge-bottom");
      around.style.removeProperty("--lg-scroll-gutter");
      around.style.removeProperty("filter");
      delete around.dataset.soften;
      delete around.dataset.under;
      delete around.dataset.over;
      edge.remove();
      below?.remove();
      scroller.remove();
    };
  }

  // src/components/modal.ts
  var CROSS = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>';
  var seq2 = 0;
  var modal = (root) => {
    const el = root;
    const id = `lg-modal-${++seq2}`;
    const added = !el.classList.contains("lg-dialog");
    if (added)
      el.classList.add("lg-dialog");
    const stop = overlay(el, "modal", (latest, { ahead, kids }) => card(el, latest, {
      ahead,
      className: "lg-modal-card",
      fill: (c) => {
        if (ahead) {
          c.insertAdjacentHTML("beforeend", '<span class="lg-ahead-thumb" aria-hidden="true"></span>');
          return () => {};
        }
        const held = [...kids.childNodes];
        const part = (selector) => held.find((n) => n instanceof HTMLElement && n.matches(selector));
        const bar = part(".lg-modal-bar");
        const foot = part(".lg-modal-footer");
        const action = bar ? undefined : part(".lg-sheet-action");
        let body = part(".lg-modal-body");
        const wrapped = !body;
        if (!body) {
          body = document.createElement("div");
          body.className = "lg-modal-body";
          body.append(...held.filter((n) => n !== bar && n !== foot && n !== action));
        }
        const scroll = document.createElement("div");
        scroll.className = "lg-scroll lg-modal-scroll";
        scroll.append(body);
        let header = bar;
        const title = el.dataset.title;
        const closeButton = el.dataset.closeButton !== "false";
        if (!header && (title != null || closeButton || action)) {
          header = document.createElement("div");
          header.className = "lg-sheet-bar lg-modal-bar";
          if (title != null) {
            const h = document.createElement("h2");
            h.className = "lg-sheet-title";
            h.textContent = title;
            header.append(h);
          }
          if (closeButton) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "lg-glass lg-button lg-sheet-close";
            b.setAttribute("aria-label", "Close");
            b.dataset.side = action ? "near" : "far";
            b.innerHTML = CROSS;
            b.addEventListener("click", () => latest.open && latest.ask(false));
            header.append(b);
          }
          if (action)
            header.append(action);
        }
        const heading = header?.querySelector(".lg-sheet-title");
        if (heading)
          heading.id ||= `${id}-title`, el.hasAttribute("aria-label") || el.setAttribute("aria-labelledby", heading.id);
        c.append(scroll, ...foot ? [foot] : [], ...header ? [header] : []);
        const edges = scrollEdges(body, { bar: header != null });
        return () => {
          edges();
          if (wrapped)
            kids.append(...body.childNodes);
          else
            kids.append(body);
          if (foot)
            kids.append(foot);
          if (bar)
            kids.append(bar);
          if (action)
            kids.append(action);
        };
      }
    }));
    return () => {
      stop();
      if (added)
        el.classList.remove("lg-dialog");
    };
  };

  // src/components/scroll-area.ts
  var KEPT4 = "SCRIPT, STYLE, TEMPLATE";
  var length = (value) => /^\d+(\.\d+)?$/.test(value.trim()) ? `${value.trim()}px` : value.trim();
  var scrollArea = (el) => {
    el.classList.add("lg-scroll");
    const view = document.createElement("div");
    view.className = "lg-scroll-view";
    const held = [...el.childNodes].filter((n) => !(n instanceof Element && n.matches(KEPT4)));
    el.prepend(view);
    view.append(...held);
    let stop = () => {};
    const depth = (attribute, property) => {
      const value = el.getAttribute(attribute);
      if (value == null || value.trim() === "")
        el.style.removeProperty(property);
      else
        el.style.setProperty(property, length(value));
      return value != null;
    };
    const start = () => {
      stop();
      const bar = depth("data-bar", "--lg-edge-top-size");
      const foot = depth("data-foot", "--lg-edge-bottom-size");
      stop = scrollEdges(view, { bar, foot });
    };
    start();
    const mo = new MutationObserver(start);
    mo.observe(el, { attributes: true, attributeFilter: ["data-bar", "data-foot"] });
    return () => {
      mo.disconnect();
      stop();
      el.style.removeProperty("--lg-edge-top-size");
      el.style.removeProperty("--lg-edge-bottom-size");
      el.classList.remove("lg-scroll");
      el.prepend(...view.childNodes);
      view.remove();
    };
  };

  // src/components/sheet.ts
  var CLOSE = 0.25;
  var FLICK = 0.4;
  var SLOP = 4;
  var SCROLL_LOCK = 100;
  var SETTLE2 = [380, 39];
  var THROWN = [380, 31];
  var clamp6 = (value) => Math.min(1, Math.max(0, value));
  var band = (past, room) => (1 - 1 / (past * 0.55 / room + 1)) * room;
  var parse3 = (value) => {
    const list = value?.split(/[\s,]+/).filter(Boolean).map((token) => /^[+-]?(\d+\.?\d*|\.\d+)$/.test(token) ? Number(token) : token);
    return list?.length ? list : undefined;
  };
  var same = (point, text) => text != null && (typeof point === "number" ? Number(text) === point : point === text);
  var seq3 = 0;
  var sheet = (root) => {
    const el = root;
    const id = `lg-sheet-${++seq3}`;
    const points = () => parse3(el.getAttribute("data-snap-points"));
    const active = () => el.getAttribute("data-snap");
    const first = () => {
      const list = points();
      if (list && !list.some((point) => same(point, active())))
        el.setAttribute("data-snap", String(list[0]));
    };
    first();
    const observer = new MutationObserver(() => first());
    observer.observe(el, { attributes: true, attributeFilter: ["data-snap-points", "data-snap"] });
    const stop = overlay(el, "sheet", (latest, { ahead, kids }) => panel(el, id, latest, ahead, kids, points, active));
    return () => {
      observer.disconnect();
      stop();
    };
  };
  function panel(root, id, latest, ahead, kids, snapPoints, activeSnapPoint) {
    const title = root.dataset.title;
    const closeButton = root.hasAttribute("data-close-button") && root.dataset.closeButton !== "false";
    const handle = root.dataset.handle !== "false";
    const fadeFromIndex = () => {
      const value = root.dataset.fadeFromIndex;
      return value == null || value === "" || isNaN(Number(value)) ? undefined : Number(value);
    };
    const contents = ahead ? [] : [...kids.childNodes];
    const action = ahead ? undefined : contents.find((n) => n instanceof HTMLElement && n.matches(".lg-sheet-action"));
    const bar = !ahead && (title != null || closeButton || action != null);
    const resizes = !ahead && (snapPoints()?.length ?? 0) > 1;
    const scrim = document.createElement("div");
    scrim.className = "lg-sheet-scrim";
    const panel = document.createElement("div");
    panel.className = "lg-glass lg-sheet-panel";
    panel.toggleAttribute("data-full-width", root.hasAttribute("data-full-width"));
    const body = document.createElement("div");
    body.className = "lg-sheet-body";
    const scroll = document.createElement("div");
    scroll.className = "lg-scroll lg-sheet-scroll";
    scroll.append(body);
    let grabber = null;
    if (handle && !resizes)
      panel.insertAdjacentHTML("afterbegin", '<div class="lg-sheet-handle" aria-hidden="true"></div>');
    panel.append(scroll);
    if (handle && resizes) {
      grabber = document.createElement("button");
      grabber.type = "button";
      grabber.className = "lg-sheet-handle";
      grabber.setAttribute("aria-label", "Resize");
      panel.append(grabber);
    }
    let barEl = null;
    if (bar) {
      barEl = document.createElement("div");
      barEl.className = "lg-sheet-bar";
      if (title != null) {
        const h = document.createElement("h2");
        h.id = `${id}-title`;
        h.className = "lg-sheet-title";
        h.textContent = title;
        barEl.append(h);
        if (!root.hasAttribute("aria-label"))
          root.setAttribute("aria-labelledby", h.id);
      }
      if (closeButton) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "lg-glass lg-button lg-sheet-close";
        b.dataset.side = action ? "near" : "far";
        b.setAttribute("aria-label", "Close");
        b.innerHTML = CROSS;
        b.addEventListener("click", () => latest.open && latest.ask(false));
        barEl.append(b);
      }
      if (action)
        barEl.append(action);
      panel.append(barEl);
    }
    if (!ahead)
      body.append(...contents.filter((n) => n !== action));
    root.append(scrim, panel);
    const r = refract(panel, { selection: false, bendsBackdrop: false });
    const edges = ahead ? () => {} : scrollEdges(body, { bar });
    const sheet = { settle() {}, next() {} };
    let teardown = () => {};
    let wrote = null;
    const setActiveSnapPoint = (point) => {
      if (point == null)
        return;
      wrote = String(point);
      root.setAttribute("data-snap", wrote);
      root.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: point }));
    };
    const nativeShow = HTMLDialogElement.prototype.showModal;
    const nativeClose = HTMLDialogElement.prototype.close;
    let rests = [0];
    let closed = 0;
    let at = 0;
    let y = 0;
    let leaving = false;
    let gone = false;
    const measure = () => {
      const list = snapPoints();
      const heights = list?.length ? list.map((point) => typeof point === "number" ? point * window.innerHeight : parseFloat(point)) : null;
      panel.style.height = "";
      const below = Math.max(0, panel.offsetTop + panel.offsetHeight - root.clientHeight);
      panel.style.height = heights ? `${Math.max(...heights) + below}px` : "";
      const height = panel.offsetHeight - below;
      rests = heights ? heights.map((visible) => Math.max(0, height - visible)) : [0];
      closed = root.clientHeight - panel.offsetTop + 48;
      const chosen = list ? list.findIndex((point) => same(point, activeSnapPoint())) : -1;
      if (chosen >= 0)
        at = chosen;
      at = Math.min(at, rests.length - 1);
    };
    const paint = (value) => {
      y = value;
      panel.style.transform = `translateY(${value}px)`;
      const from = Math.min(fadeFromIndex() ?? rests.length - 1, rests.length - 1);
      const [clear, dim] = from > 0 ? [rests[from - 1], rests[from]] : [closed, rests[0]];
      scrim.style.opacity = String(clamp6((clear - value) / Math.max(1, clear - dim)));
      if (leaving && value >= closed - 8 && !gone) {
        gone = true;
        if (root.open)
          nativeClose.call(root);
        latest.left();
      }
    };
    if (ahead) {
      const show = hide(root);
      measure();
      let step = 0;
      let frame = requestAnimationFrame(function next() {
        if (step === AHEAD)
          return latest.drawn();
        paint(closed + (rests[at] - closed) * (++step / AHEAD));
        frame = requestAnimationFrame(next);
      });
      teardown = () => {
        cancelAnimationFrame(frame);
        show();
      };
    } else {
      if (!root.open) {
        if (grabber)
          grabber.disabled = true;
        nativeShow.call(root);
        if (grabber)
          grabber.disabled = false;
      }
      const release = lock();
      const spring = createSpring(0, ...SETTLE2, paint);
      const rest = (velocity) => {
        const top = at === rests.length - 1;
        if (top)
          panel.dataset.top = "";
        else
          delete panel.dataset.top;
        const [stiffness, damping] = velocity === undefined ? SETTLE2 : THROWN;
        spring.tune(stiffness, damping);
        spring.set(rests[at], false, velocity);
      };
      let drag = null;
      let scrolledAt = -Infinity;
      const settle = (velocity) => {
        leaving = !latest.open;
        if (drag?.held)
          return;
        if (!leaving)
          return rest(velocity);
        spring.tune(...SETTLE2);
        spring.set(closed, false, velocity);
      };
      sheet.settle = () => (measure(), settle());
      sheet.next = () => {
        if (leaving || rests.length < 2)
          return;
        at = (at + 1) % rests.length;
        rest();
        setActiveSnapPoint(snapPoints()?.[at] ?? null);
      };
      grabber?.addEventListener("click", sheet.next);
      measure();
      spring.set(closed, true);
      settle();
      let size = panel.offsetHeight;
      const fit = () => {
        const resting = y === (leaving ? closed : rests[at]);
        measure();
        if (!drag?.held)
          spring.set(leaving ? closed : rests[at], resting);
      };
      window.addEventListener("resize", fit);
      const sized = new ResizeObserver(() => {
        if (panel.offsetHeight === size)
          return;
        size = panel.offsetHeight;
        fit();
      });
      sized.observe(panel);
      const down = (event) => {
        if (!event.isPrimary || event.button !== 0 || gone)
          return;
        const target = event.target;
        if (target.closest("input, textarea, select, [contenteditable], [data-lg-no-drag]"))
          return;
        const under = [];
        if (event.pointerType !== "mouse") {
          for (let box = target;box && box !== panel; box = box.parentElement) {
            if (box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))
              under.push(box);
          }
        }
        drag = { id: event.pointerId, from: y, start: event.clientY, held: false, trail: [], under };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
      };
      const held = (event) => {
        if (drag)
          event.preventDefault();
      };
      const unfollow = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
      };
      const claim = (clientY, time) => {
        if (!drag)
          return false;
        if (drag.held)
          return true;
        const by = clientY - drag.start;
        if (Math.abs(by) < SLOP)
          return false;
        if (drag.under.length) {
          const down = by > 0 && drag.under.every((box) => box.scrollTop <= 0) && time - scrolledAt > SCROLL_LOCK;
          if (!down) {
            drag = null;
            unfollow();
            return false;
          }
        }
        drag.held = true;
        drag.start += Math.sign(by) * SLOP;
        drag.from = y;
        spring.stop();
        if (leaving) {
          leaving = false;
          latest.ask(true);
        }
        panel.setPointerCapture(drag.id);
        panel.dataset.dragging = "";
        getSelection()?.removeAllRanges();
        return true;
      };
      const move = (event) => {
        if (!drag || event.pointerId !== drag.id)
          return;
        if (!claim(event.clientY, event.timeStamp) || !drag)
          return;
        const top = rests[rests.length - 1];
        const low = rests[0];
        const room = Math.max(1, panel.offsetHeight);
        let next = drag.from + event.clientY - drag.start;
        if (next < top)
          next = top - band(top - next, room);
        else if (!latest.dismissible && next > low)
          next = low + band(next - low, room);
        drag.trail.push([event.timeStamp, event.clientY]);
        if (drag.trail.length > 6)
          drag.trail.shift();
        spring.set(next, true);
      };
      const end = (event) => {
        if (!drag || event.pointerId !== drag.id)
          return;
        const { held, trail } = drag;
        drag = null;
        unfollow();
        if (!held)
          return;
        delete panel.dataset.dragging;
        if (panel.hasPointerCapture(event.pointerId))
          panel.releasePointerCapture(event.pointerId);
        const swallow = (click) => click.stopPropagation();
        panel.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => panel.removeEventListener("click", swallow, { capture: true }));
        const recent = trail.filter(([time]) => event.timeStamp - time <= 100);
        const [first, last] = [recent[0], recent[recent.length - 1]];
        const speed = first && last && last[0] > first[0] ? (last[1] - first[1]) / (last[0] - first[0]) : 0;
        const dismissible = latest.dismissible;
        if (!latest.open)
          return settle(speed * 1000);
        const low = rests[0];
        let to;
        if (Math.abs(speed) > FLICK) {
          const places = rests.map((_, index) => index);
          const next = speed > 0 ? places.filter((index) => rests[index] > y + 1).pop() : places.find((index) => rests[index] < y - 1);
          to = next ?? (speed < 0 ? rests.length - 1 : dismissible ? "closed" : 0);
        } else {
          to = rests.reduce((nearest, place, index) => Math.abs(place - y) < Math.abs(rests[nearest] - y) ? index : nearest, 0);
          if (dismissible && y - low > CLOSE * (closed - low))
            to = "closed";
        }
        if (to === "closed") {
          rest(speed * 1000);
          return latest.ask(false);
        }
        const moved = to !== at;
        at = to;
        rest(speed * 1000);
        if (moved)
          setActiveSnapPoint(snapPoints()?.[at] ?? null);
      };
      const touch = (event) => {
        const finger = event.changedTouches[0];
        if (finger && claim(finger.clientY, event.timeStamp) && event.cancelable)
          event.preventDefault();
      };
      const scrolled = (event) => {
        scrolledAt = event.timeStamp;
      };
      const cancel = (event) => {
        event.preventDefault();
        if (latest.dismissible && latest.open)
          latest.ask(false);
      };
      const shut = () => {
        if (gone || root.open)
          return;
        gone = true;
        if (latest.open)
          latest.ask(false);
        latest.left();
      };
      const outside = () => latest.dismissible && latest.open && latest.ask(false);
      const changed = new MutationObserver(() => {
        panel.toggleAttribute("data-full-width", root.hasAttribute("data-full-width"));
        if (wrote !== null && activeSnapPoint() === wrote)
          return void (wrote = null);
        wrote = null;
        sheet.settle();
      });
      changed.observe(root, { attributes: true, attributeFilter: ["data-snap", "data-snap-points", "data-full-width"] });
      panel.addEventListener("pointerdown", down);
      panel.addEventListener("touchmove", touch, { passive: false });
      panel.addEventListener("scroll", scrolled, { capture: true, passive: true });
      panel.addEventListener("dragstart", held);
      root.addEventListener("cancel", cancel);
      root.addEventListener("close", shut);
      scrim.addEventListener("click", outside);
      teardown = () => {
        sheet.settle = () => {};
        sheet.next = () => {};
        gone = true;
        spring.stop();
        sized.disconnect();
        changed.disconnect();
        window.removeEventListener("resize", fit);
        panel.removeEventListener("pointerdown", down);
        panel.removeEventListener("touchmove", touch);
        panel.removeEventListener("scroll", scrolled, { capture: true });
        panel.removeEventListener("dragstart", held);
        unfollow();
        root.removeEventListener("cancel", cancel);
        root.removeEventListener("close", shut);
        scrim.removeEventListener("click", outside);
        release();
        if (root.open)
          nativeClose.call(root);
      };
    }
    return {
      set: () => sheet.settle(),
      stop() {
        teardown();
        edges();
        r.stop();
        kids.append(...body.childNodes);
        if (action)
          kids.append(action);
        scrim.remove();
        panel.remove();
        if (title != null)
          root.removeAttribute("aria-labelledby");
      }
    };
  }

  // src/components/slider.ts
  var LENS = {
    strength: 0.75,
    strengthProperty: "--lg-slider-bend",
    dispersion: 0.65,
    depth: 2,
    dome: 5,
    splay: 0.5
  };
  var OPTIC = { depth: 0.3, bend: 2.6, dispersion: -0.4, blur: 0.3, zoom: 1.08, rim: 0.9 };
  function lensOf({ thumb, bed, magnified, track, fill }, behind) {
    const filtered = () => createLens(thumb, magnified, LENS, bed);
    if (!drawsGlass())
      return filtered();
    return createOpticLens(thumb, behind && drawsWhole(behind) ? behind : null, LENS, {
      layers: () => [track, fill],
      replaces: bed,
      tune: OPTIC,
      instead: filtered
    });
  }
  var STEPS2 = 20;
  function rehearse(root, busy) {
    let copy = null;
    let lens = null;
    let frame = 0;
    const end = () => {
      cancelAnimationFrame(frame);
      lens?.destroy();
      copy?.remove();
      lens = copy = null;
    };
    const run = (done) => {
      if (quiet() || busy() || unseen(root))
        return done();
      copy = understudy(root);
      for (const drawn of copy.querySelectorAll(".lg-drawn"))
        drawn.remove();
      const part = (selector) => copy.querySelector(selector);
      const thumb = part(".lg-slider-thumb");
      const face = part(".lg-thumb-face");
      lens = lensOf({
        thumb,
        bed: part(".lg-slider-bed:not(.lg-slider-magnified)"),
        magnified: part(".lg-slider-magnified"),
        track: part(".lg-slider-magnified .lg-slider-track"),
        fill: part(".lg-slider-magnified .lg-slider-fill")
      }, findBackdrop(root));
      const clear = drawsGlass() ? 0.95 : 0.85;
      let step = 0;
      frame = requestAnimationFrame(function next() {
        if (step === STEPS2) {
          end();
          return done(true);
        }
        const amount = ++step / STEPS2;
        thumb.style.scale = String(0.6 + 0.4 * amount);
        copy.style.setProperty("--lg-lift", String(amount));
        face.style.opacity = String(1 - clear * amount);
        lens.setActive(true);
        lens.update();
        frame = requestAnimationFrame(next);
      });
    };
    return rehearsing(run, end, () => kindOf(root, root.querySelector(".lg-slider-thumb")), root);
  }
  var PARTS = '<span class="lg-slider-bed" aria-hidden="true"><span class="lg-slider-track"><span class="lg-slider-fill"></span></span></span>' + '<span class="lg-slider-bed lg-slider-magnified" aria-hidden="true"><span class="lg-slider-track"><span class="lg-slider-fill"></span></span></span>' + '<span class="lg-slider-thumb" aria-hidden="true"><span class="lg-thumb-face"></span></span>';
  var slider = (root) => {
    const input = root.querySelector('input[type="range"]');
    input.insertAdjacentHTML("beforebegin", PARTS);
    const q = (sel) => root.querySelector(sel);
    const thumb = q(".lg-slider-thumb");
    const face = q(".lg-thumb-face");
    const parts = {
      thumb,
      bed: q(".lg-slider-bed:not(.lg-slider-magnified)"),
      magnified: q(".lg-slider-magnified"),
      track: q(".lg-slider-magnified .lg-slider-track"),
      fill: q(".lg-slider-magnified .lg-slider-fill")
    };
    const drawn = drawsGlass();
    let behind = findBackdrop(root);
    let lens = lensOf(parts, behind);
    let active = false;
    const stopFinding = onBackdropChange(() => {
      const found = findBackdrop(root);
      if (!drawn || found === behind)
        return;
      behind = found;
      lens.destroy();
      lens = lensOf(parts, behind);
      lens.setActive(active);
      lens.update();
    });
    const lift = createSpring(0, 2000, 80, (amount) => {
      const lifted = Math.min(1, Math.max(0, amount));
      thumb.style.scale = String(0.6 + 0.4 * amount);
      root.style.setProperty("--lg-lift", String(lifted));
      face.style.opacity = String(1 - (drawn ? 0.95 : 0.85) * lifted);
      lens.setActive(active = amount > 0.01);
      lens.update();
    });
    const progress = () => {
      const min = parseFloat(input.min || "0");
      const max = parseFloat(input.max || "100");
      const v = max > min ? Math.min(1, Math.max(0, (input.valueAsNumber - min) / (max - min))) : 0;
      root.style.setProperty("--lg-progress", String(v));
      lens.update();
    };
    progress();
    let held = false;
    const hold = () => {
      if (input.disabled)
        return;
      held = true;
      lift.set(1);
    };
    const release = () => {
      held = false;
      lift.set(0);
    };
    const ready = rehearse(root, () => held || input.disabled);
    const ends = ["pointerup", "pointercancel", "lostpointercapture", "blur"];
    input.addEventListener("pointerdown", hold);
    ends.forEach((type) => input.addEventListener(type, release));
    window.addEventListener("pointerup", release);
    input.addEventListener("input", progress);
    input.addEventListener("change", progress);
    const mo = new MutationObserver(() => (progress(), input.disabled || ready.retry()));
    mo.observe(input, { attributes: true, attributeFilter: ["value", "min", "max", "disabled"] });
    return () => {
      mo.disconnect();
      lift.stop();
      ready();
      stopFinding();
      lens.destroy();
      input.removeEventListener("pointerdown", hold);
      ends.forEach((type) => input.removeEventListener(type, release));
      window.removeEventListener("pointerup", release);
      input.removeEventListener("input", progress);
      input.removeEventListener("change", progress);
      root.querySelectorAll(".lg-slider-bed, .lg-slider-thumb").forEach((n) => n.remove());
    };
  };

  // src/engine/hold.ts
  var HOLD2 = 150;
  var held2 = (at, moved) => moved || performance.now() - at >= HOLD2;

  // src/components/segments.ts
  var clamp7 = (value, min, max) => Math.min(max, Math.max(min, value));
  var keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
  var REST = [1024, 58.9, 676, 47.8];
  var UNDER = 0.5;
  var DRAG = [2500, 94, 576, 44.2];
  var LENS2 = {
    strength: 0.2,
    strengthProperty: "--lg-tab-bend",
    dispersion: 4,
    dispersionProperty: "--lg-tab-dispersion",
    depth: 4,
    dome: 0,
    splay: 1,
    ink: true,
    blur: 3,
    lightLifts: true
  };
  var SEGMENT_LENS = {
    strength: 0.3,
    strengthProperty: "--lg-segment-bend",
    dispersion: 0.1,
    depth: 2.5,
    dome: 0,
    splay: 1,
    lightLifts: true
  };
  function attach({ bar, glass, thumb, labels, lensed, lens, tint, row }, options, bendsBackdrop, select, ahead = true) {
    const tabs = [...labels.querySelectorAll(".lg-tab")];
    let slot = 0;
    let width = 0;
    let height = 0;
    let inset = 0;
    let padding = 0;
    let growX = 16;
    let growY = 12;
    let active = -1;
    let shown = false;
    let settleFrame = 0;
    let gesture = null;
    const state = { x: 0, lift: 0 };
    const refraction = createLens(lens, lensed, options, labels);
    const backdrop = bendsBackdrop && refractsBackdrop() ? createBackdropLens(lens, options) : null;
    let lensing = false;
    const mark = () => bar.toggleAttribute("data-away", active < 0 || Math.abs(state.x - active * slot) > 0.5);
    const measure = () => {
      const style = getComputedStyle(bar);
      padding = parseFloat(style.paddingLeft) || 0;
      slot = (bar.clientWidth - padding - (parseFloat(style.paddingRight) || 0)) / tabs.length;
      inset = parseFloat(style.getPropertyValue("--lg-thumb-inset")) || 0;
      width = slot - 2 * inset;
      height = lens.offsetHeight;
      growX = parseFloat(style.getPropertyValue("--lg-lens-grow-x")) || 0;
      growY = parseFloat(style.getPropertyValue("--lg-lens-grow-y")) || 0;
    };
    const paint = () => {
      const { x, lift } = state;
      const sx = 1 + growX / width * lift;
      const sy = 1 + growY / height * lift;
      const transform = `translateX(${x}px) scale(${sx}, ${sy})`;
      lens.style.transform = tint.style.transform = transform;
      if (thumb)
        thumb.style.transform = transform;
      lens.style.setProperty("--lg-lift", String(clamp7(lift, 0, 1)));
      lens.style.setProperty("--lg-lift-y", String(sy));
      row.style.transform = `scale(${1 / sx}, ${1 / sy}) translate(${-x + (sx - 1) * (inset + width / 2)}px, ${(sy - 1) * (inset + height / 2)}px)`;
      if (!gesture && lift < 0.01)
        delete bar.dataset.refracting;
      mark();
      if (lift > 0.01 !== lensing) {
        lensing = lift > 0.01;
        bar.toggleAttribute("data-lensing", lensing);
        refraction.setActive(lensing);
      }
      const amount = clamp7(lift, 0, 1);
      const under = clamp7((lift - UNDER) / (1 - UNDER), 0, 1);
      lens.style.setProperty("--lg-rest", String(clamp7(1 - lift / UNDER, 0, 1)));
      lens.style.setProperty("--lg-under", String(under));
      bar.toggleAttribute("data-under", lift > UNDER);
      refraction.update(amount);
      backdrop?.update(under);
    };
    const x = createSpring(0, REST[0], REST[1], (value) => {
      state.x = value;
      paint();
    });
    const lift = createSpring(0, REST[2], REST[3], (value) => {
      state.lift = value;
      paint();
    });
    const move = (target, lifted, instant = false) => {
      const [slideStiffness, slideDamping, liftStiffness, liftDamping] = gesture ? DRAG : REST;
      x.tune(slideStiffness, slideDamping);
      lift.tune(liftStiffness, liftDamping);
      x.set(target, instant);
      lift.set(lifted ? 1 : 0, instant);
    };
    const settle = (instant = false) => {
      mark();
      if (gesture)
        return;
      const show = active >= 0;
      if (show)
        delete bar.dataset.hidden;
      else
        bar.dataset.hidden = "";
      if (show)
        move(active * slot, false, instant || !shown);
      shown = show;
    };
    const position = (event) => clamp7(gesture.anchor + (event.clientX - gesture.x) / gesture.scale, 0, slot * (tabs.length - 1));
    const light = (event, box, scale) => {
      const x = (event.clientX - box.left) / scale;
      glass.style.setProperty("--lg-x", `${clamp7(x / (box.width / scale) * 100, 0, 100)}%`);
      lens.style.setProperty("--lg-x", `${clamp7((x - padding - inset - state.x) / width * 100, 0, 100)}%`);
    };
    const release = () => {
      const old = gesture;
      gesture = null;
      delete bar.dataset.lifted;
      delete lens.dataset.pressed;
      if (old && bar.hasPointerCapture(old.id))
        bar.releasePointerCapture(old.id);
      return old;
    };
    let suppressClick = false;
    const fit = () => {
      measure();
      bar.toggleAttribute("data-light", parseFloat(getComputedStyle(lens).getPropertyValue("--lg-lens-shine")) < 0);
      backdrop?.refit();
    };
    const onPointerDown = (event) => {
      const tab = event.target.closest(".lg-tab");
      if (!event.isPrimary || event.button !== 0 || gesture || !tab)
        return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      cancelAnimationFrame(settleFrame);
      settleFrame = 0;
      fit();
      const box = bar.getBoundingClientRect();
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        anchor: tabs.indexOf(tab) * slot,
        moved: false,
        box,
        scale: bar.offsetWidth && box.width ? box.width / bar.offsetWidth : 1,
        at: performance.now()
      };
      suppressClick = false;
      bar.dataset.lifted = "";
      bar.dataset.refracting = "";
      delete bar.dataset.hidden;
      lens.dataset.pressed = "";
      light(event, box, gesture.scale);
      move(gesture.anchor, true, !shown);
      shown = true;
    };
    const onPointerMove = (event) => {
      if (event.pointerId !== gesture?.id)
        return;
      if (!gesture.moved && Math.abs(event.clientX - gesture.x) > 6) {
        gesture.moved = true;
        bar.setPointerCapture(event.pointerId);
      }
      if (gesture.moved)
        move(position(event), true);
      light(event, gesture.box, gesture.scale);
    };
    const onPointerEnd = (event) => {
      if (event.pointerId !== gesture?.id)
        return;
      if (event.type === "lostpointercapture" && event.target !== bar)
        return;
      const index = Math.round(position(event) / slot);
      const { moved, box } = release();
      const near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;
      if (event.type === "pointerup" && (moved || near)) {
        suppressClick = true;
        settleFrame = requestAnimationFrame(() => {
          settleFrame = 0;
          settle();
        });
        tabs[index]?.click();
      } else {
        suppressClick = moved;
        settle();
      }
    };
    const onTouchMove = (event) => {
      if (gesture && event.cancelable && held2(gesture.at, gesture.moved))
        event.preventDefault();
    };
    const onClick = (event) => {
      if (event.isTrusted && suppressClick && event.detail !== 0) {
        suppressClick = false;
        event.preventDefault();
        return;
      }
      const tab = event.target.closest(".lg-tab");
      if (!tab || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const index = tabs.indexOf(tab);
      if (tab instanceof HTMLAnchorElement) {
        active = index;
        settle();
      }
      select(index);
    };
    const onKeyDown = (event) => {
      const tab = event.target.closest(".lg-tab");
      if (!tab || tab instanceof HTMLAnchorElement || !keys.includes(event.key))
        return;
      event.preventDefault();
      const current = tabs.indexOf(tab);
      const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (current + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
      select(index);
      tabs[index]?.focus();
    };
    const reset = () => {
      cancelAnimationFrame(settleFrame);
      settleFrame = 0;
      release();
      settle(true);
    };
    const onVisibilityChange = () => {
      if (document.hidden)
        reset();
    };
    const observer = new ResizeObserver(() => {
      measure();
      if (!gesture)
        settle(true);
    });
    measure();
    bar.dataset.ready = "";
    bar.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    bar.addEventListener("lostpointercapture", onPointerEnd);
    bar.addEventListener("touchmove", onTouchMove, { passive: false });
    bar.addEventListener("click", onClick, true);
    bar.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", reset);
    observer.observe(bar);
    const ready = ahead ? rehearse2(bar, options, bendsBackdrop, () => gesture ? -1 : active) : () => {};
    return {
      setActive(index) {
        cancelAnimationFrame(settleFrame);
        settleFrame = 0;
        active = index;
        settle();
      },
      hold(amount) {
        fit();
        bar.dataset.lifted = bar.dataset.refracting = lens.dataset.pressed = "";
        x.set((active + (active ? -amount : amount) / 2) * slot, true);
        lift.set(amount, true);
      },
      destroy() {
        ready();
        cancelAnimationFrame(settleFrame);
        x.stop();
        lift.stop();
        refraction.destroy();
        backdrop?.destroy();
        observer.disconnect();
        for (const key of ["ready", "hidden", "lifted", "refracting", "lensing", "away", "light", "under"])
          delete bar.dataset[key];
        bar.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerEnd);
        window.removeEventListener("pointercancel", onPointerEnd);
        bar.removeEventListener("lostpointercapture", onPointerEnd);
        bar.removeEventListener("touchmove", onTouchMove);
        bar.removeEventListener("click", onClick, true);
        bar.removeEventListener("keydown", onKeyDown);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        window.removeEventListener("blur", reset);
      }
    };
  }
  var STEPS3 = 20;
  function rehearse2(bar, options, bendsBackdrop, selected) {
    let copy = null;
    let instance = null;
    let unfit = () => {};
    let frame = 0;
    const end = () => {
      cancelAnimationFrame(frame);
      unfit();
      instance?.destroy();
      copy?.remove();
      instance = copy = null;
    };
    const run = (done) => {
      const index = selected();
      if (quiet() || index < 0 || unseen(bar))
        return done();
      copy = understudy(bar);
      const part = (selector) => copy.querySelector(selector);
      unfit = refractSelection(part(".lg-tab-lens"), bendsBackdrop === false);
      instance = attach({
        bar: copy,
        glass: part(".lg-tab-bar-glass"),
        thumb: part(".lg-segmented-thumb"),
        labels: part(".lg-tab-labels"),
        lensed: part(".lg-tab-lensed"),
        lens: part(".lg-tab-lens"),
        tint: part(".lg-tab-tint"),
        row: part(".lg-tab-row")
      }, options, bendsBackdrop, () => {}, false);
      instance.setActive(index);
      let step = 0;
      frame = requestAnimationFrame(function next() {
        if (step === STEPS3) {
          end();
          return done(true);
        }
        instance.hold(++step / STEPS3);
        frame = requestAnimationFrame(next);
      });
    };
    return rehearsing(run, end, () => kindOf(bar, bar.querySelector(".lg-tab-lens") ?? bar), bar);
  }
  var CARRIED = ["aria-label", "title", "target", "rel"];
  var attr = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  function read(child, tabBarKind) {
    const copy = child.cloneNode(true);
    let icon;
    const first = copy.firstElementChild;
    if (tabBarKind && first?.matches("svg, .lg-tab-icon")) {
      const svg = first.matches("svg") ? first : first.querySelector("svg");
      svg?.setAttribute("aria-hidden", "true");
      icon = first.matches("svg") ? first.outerHTML : first.innerHTML;
      first.remove();
    }
    const href = child.getAttribute("href") ?? undefined;
    return {
      value: child.dataset.value ?? (href && tabBarKind ? href : copy.textContent.trim()),
      label: copy.innerHTML.trim(),
      icon,
      href,
      attrs: CARRIED.flatMap((name) => child.hasAttribute(name) ? [[name, child.getAttribute(name)]] : [])
    };
  }
  var content = (item) => item.icon === undefined ? `<span class="lg-tab-text">${item.label}</span>` : `<span class="lg-tab-icon" aria-hidden="true">${item.icon}</span><span class="lg-tab-label">${item.label}</span>`;
  function segments(kind) {
    const isSegmented = kind === "segmented";
    return (bar) => {
      const items = [...bar.children].filter((c) => c instanceof HTMLElement).map((c) => read(c, !isSegmented));
      const navigation = !isSegmented && items.length > 0 && items.every((i) => i.href !== undefined);
      const icons = !isSegmented && items.some((i) => i.icon !== undefined);
      const index = () => items.findIndex((i) => i.value === bar.dataset.value);
      bar.setAttribute("role", isSegmented ? "radiogroup" : navigation ? "navigation" : "tablist");
      bar.toggleAttribute("data-icons", icons);
      const copies = (cls = "") => items.map((i) => `<span class="lg-tab-copy${cls}">${content(i)}</span>`).join("");
      const tab = (i) => {
        const extra = i.attrs.map(([k, v]) => ` ${k}="${attr(v)}"`).join("");
        const face = `<span class="lg-tab-face">${content(i)}</span>`;
        return i.href !== undefined ? `<a href="${attr(i.href)}" class="lg-tab" draggable="false"${extra}>${face}</a>` : `<button type="button" role="${isSegmented ? "radio" : "tab"}" class="lg-tab"${extra}>${face}</button>`;
      };
      bar.innerHTML = '<span class="lg-glass lg-tab-bar-glass" aria-hidden="true"></span>' + (isSegmented ? '<span class="lg-segmented-thumb" aria-hidden="true"></span>' : "") + `<span class="lg-tab-labels" role="none">${items.map(tab).join("")}</span>` + `<span class="lg-tab-labels lg-tab-lensed" aria-hidden="true">${copies()}</span>` + `<span class="lg-tab-tint" aria-hidden="true"><span class="lg-tab-row">${copies()}</span></span>` + '<span class="lg-glass lg-tab-lens" aria-hidden="true"><span class="lg-tab-rim"></span></span>';
      const q = (sel) => bar.querySelector(sel);
      const tabs = [...bar.querySelectorAll(".lg-tab")];
      const marks = [...q(".lg-tab-lensed").children];
      const mark = () => {
        const sel = index();
        tabs.forEach((t, i) => {
          const on = i === sel;
          t.toggleAttribute("data-selected", on);
          if (isSegmented)
            t.setAttribute("aria-checked", String(on));
          else if (items[i].href !== undefined)
            on ? t.setAttribute("aria-current", "page") : t.removeAttribute("aria-current");
          else
            t.setAttribute("aria-selected", String(on));
          if (items[i].href === undefined)
            t.tabIndex = on || sel < 0 && i === 0 ? 0 : -1;
          marks[i].toggleAttribute("data-selected", on);
        });
        bar.style.setProperty("--lg-index", String(Math.max(sel, 0)));
        bar.style.setProperty("--lg-tabs", String(items.length));
      };
      mark();
      const glassR = refract(q(".lg-tab-bar-glass"));
      const lensR = refract(q(".lg-tab-lens"), { selection: true, bendsBackdrop: isSegmented });
      const instance = attach({
        bar,
        glass: q(".lg-tab-bar-glass"),
        thumb: isSegmented ? q(".lg-segmented-thumb") : null,
        labels: q(".lg-tab-labels"),
        lensed: q(".lg-tab-lensed"),
        lens: q(".lg-tab-lens"),
        tint: q(".lg-tab-tint"),
        row: q(".lg-tab-row")
      }, isSegmented ? SEGMENT_LENS : LENS2, !isSegmented, (i) => {
        const item = items[i];
        if (!item || item.value === bar.dataset.value)
          return;
        bar.dataset.value = item.value;
        bar.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: item.value }));
      });
      instance.setActive(index());
      const mo = new MutationObserver(() => (mark(), instance.setActive(index()), lensR.refit()));
      mo.observe(bar, { attributes: true, attributeFilter: ["data-value"] });
      return () => {
        mo.disconnect();
        instance.destroy();
        lensR.stop();
        glassR.stop();
      };
    };
  }
  var segmented = segments("segmented");
  var tabBar = segments("tab-bar");

  // src/components/simple.ts
  var refits = new WeakMap;
  var glass = (el) => {
    const r = refract(el);
    refits.set(el, r.refit);
    const p = press(el, el.hasAttribute("data-interactive"));
    return () => (p(), r.stop(), refits.delete(el));
  };
  var SPOKES = '<span aria-hidden="true"></span>'.repeat(8);
  var spinner = (el) => {
    if (!el.firstElementChild)
      el.innerHTML = SPOKES;
    el.setAttribute("role", "progressbar");
    if (!el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby"))
      el.setAttribute("aria-label", "Loading");
    return () => {};
  };
  var progress = (el) => {
    el.setAttribute("role", "progressbar");
    if (!el.querySelector(".lg-progress-fill"))
      el.insertAdjacentHTML("beforeend", '<span class="lg-progress-fill"></span>');
    const sync = () => {
      const now = el.getAttribute("aria-valuenow");
      const max = parseFloat(el.getAttribute("aria-valuemax") ?? "1") || 1;
      el.setAttribute("aria-valuemin", "0");
      el.setAttribute("aria-valuemax", String(max));
      if (now == null) {
        el.setAttribute("data-indeterminate", "");
        el.style.removeProperty("--lg-progress");
      } else {
        el.removeAttribute("data-indeterminate");
        el.style.setProperty("--lg-progress", String(Math.min(1, Math.max(0, parseFloat(now) / max))));
      }
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(el, { attributes: true, attributeFilter: ["aria-valuenow", "aria-valuemax"] });
    return () => mo.disconnect();
  };
  var checkbox = (el) => {
    const input = el;
    const sync = () => input.indeterminate = input.hasAttribute("indeterminate");
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(el, { attributes: true, attributeFilter: ["indeterminate"] });
    return () => mo.disconnect();
  };
  var SPIN = '<span class="lg-spinner lg-button-spinner" data-size="sm" aria-hidden="true">' + SPOKES + "</span>";
  var button = (el) => {
    const p = press(el);
    const r = refract(el);
    refits.set(el, r.refit);
    const sync = () => {
      const on = el.hasAttribute("data-loading");
      const has = el.querySelector(":scope > .lg-button-spinner");
      el.toggleAttribute("aria-busy", on);
      if (on)
        el.setAttribute("aria-busy", "true");
      on ? el.setAttribute("aria-disabled", "true") : el.removeAttribute("aria-disabled");
      if (on && !has)
        el.insertAdjacentHTML("afterbegin", SPIN);
      if (!on && has)
        has.remove();
      const label = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!el.hasAttribute("data-icon-manual")) {
        const icon = el.querySelector(":scope > svg, :scope > .lg-button-spinner");
        icon ? el.setAttribute("data-icon", label ? "" : "only") : el.removeAttribute("data-icon");
      }
      r.refit();
    };
    const block = (e) => el.hasAttribute("data-loading") && (e.preventDefault(), e.stopImmediatePropagation());
    el.addEventListener("click", block, true);
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(el, { attributes: true, attributeFilter: ["data-loading"] });
    return () => (mo.disconnect(), el.removeEventListener("click", block, true), p(), r.stop());
  };
  var CLEAR = '<button type="button" class="lg-input-clear" aria-label="Clear"><svg viewBox="0 0 16 16" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1ZM8.00 8.99 9.80 10.79 10.79 9.80 8.99 8.00 10.79 6.20 9.80 5.21 8.00 7.01 6.20 5.21 5.21 6.20 7.01 8.00 5.21 9.80 6.20 10.79Z"/></svg></button>';
  var MAGNIFIER = '<span class="lg-input-icon"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7.25" r="4.6"/><path d="m10.4 10.65 3.1 3.1"/></svg></span>';
  var input = (el) => {
    const field = el.querySelector("input");
    if (el.classList.contains("lg-search")) {
      field.type = "search";
      field.placeholder ||= "Search";
      if (!el.querySelector(".lg-input-icon"))
        el.insertAdjacentHTML("afterbegin", MAGNIFIER);
    }
    const clearable = el.getAttribute("data-clearable") ?? (field.type === "search" ? "" : null);
    const r = refract(el);
    refits.set(el, r.refit);
    let pressed = false;
    const sync = () => {
      const has = el.querySelector(".lg-input-clear");
      const want = clearable !== null && clearable !== "false" && field.value && !field.disabled;
      if (want && !has) {
        el.insertAdjacentHTML("beforeend", CLEAR);
        const b = el.querySelector(".lg-input-clear");
        b.addEventListener("pointerdown", (e) => e.preventDefault());
        b.addEventListener("click", () => {
          field.value = "";
          field.dispatchEvent(new Event("input", { bubbles: true }));
          field.focus();
        });
      } else if (!want && has)
        has.remove();
    };
    const on = (t, k, f, c = false) => (t.addEventListener(k, f, c), () => t.removeEventListener(k, f, c));
    const offs = [
      on(el, "pointerdown", () => pressed = true, true),
      on(field, "focus", () => (el.toggleAttribute("data-focus-ring", !pressed), pressed = false)),
      on(field, "blur", () => (el.removeAttribute("data-focus-ring"), pressed = false)),
      on(el, "mousedown", (e) => {
        const t = e.target;
        if (t === field || t.closest("button"))
          return;
        e.preventDefault();
        field.focus();
      }),
      on(field, "input", sync)
    ];
    sync();
    return () => (offs.forEach((f) => f()), r.stop());
  };

  // src/components/sidebar.ts
  var counter2 = 0;
  var uid = () => `lg-sb${++counter2}`;
  var emit = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
  var ROW = "[data-lg-sidebar-row]";
  var KEPT5 = "SCRIPT, STYLE, TEMPLATE";
  var CHEVRON = '<svg class="lg-sidebar-chevron" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 1.5 3.5 3.5-3.5 3.5"/></svg>';
  var ICON = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><rect x="2.25" y="3.75" width="13.5" height="10.5" rx="2.75"/><path d="M6.75 3.75v10.5"/></svg>';
  var chevron = () => {
    const t = document.createElement("template");
    t.innerHTML = CHEVRON;
    return t.content.firstElementChild;
  };
  var on = (t, k, f) => (t.addEventListener(k, f), () => t.removeEventListener(k, f));
  var controllers = new WeakMap;
  var sidebarProvider = (el) => {
    const narrow = () => {
      const at = parseFloat(el.getAttribute("data-breakpoint") ?? "");
      return el.offsetWidth > 0 && el.offsetWidth < (Number.isNaN(at) ? 768 : at);
    };
    const ctl = {
      open: el.getAttribute("data-state") !== "collapsed",
      openMobile: false,
      mobile: narrow(),
      subs: new Set,
      setOpen(open) {
        el.setAttribute("data-state", open ? "expanded" : "collapsed");
        apply();
      },
      setOpenMobile(open) {
        if (open === ctl.openMobile)
          return;
        ctl.openMobile = open;
        ctl.subs.forEach((f) => f());
        emit(el, "lg:open-change", open);
      },
      toggle() {
        if (ctl.mobile)
          ctl.setOpenMobile(!ctl.openMobile);
        else
          ctl.setOpen(!ctl.open);
      }
    };
    controllers.set(el, ctl);
    function apply() {
      const open = el.getAttribute("data-state") !== "collapsed";
      const want = open ? "expanded" : "collapsed";
      if (el.getAttribute("data-state") !== want)
        el.setAttribute("data-state", want);
      const changed = open !== ctl.open;
      ctl.open = open;
      ctl.subs.forEach((f) => f());
      if (changed)
        emit(el, "lg:open-change", open);
    }
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(el, { attributes: true, attributeFilter: ["data-state"] });
    let was = ctl.mobile;
    let settled = 0;
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      const now = narrow();
      if (now === was)
        return;
      was = now;
      el.setAttribute("data-resizing", "");
      ctl.mobile = now;
      ctl.subs.forEach((f) => f());
      cancelAnimationFrame(settled);
      settled = requestAnimationFrame(() => {
        settled = requestAnimationFrame(() => el.removeAttribute("data-resizing"));
      });
    });
    ro?.observe(el);
    const pressed = (event) => {
      const key = el.getAttribute("data-shortcut") || "b";
      if (key === "false")
        return;
      if (event.key.toLowerCase() !== key.toLowerCase() || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey)
        return;
      event.preventDefault();
      ctl.toggle();
    };
    window.addEventListener("keydown", pressed);
    return () => {
      window.removeEventListener("keydown", pressed);
      mo.disconnect();
      ro?.disconnect();
      cancelAnimationFrame(settled);
      el.removeAttribute("data-resizing");
      controllers.delete(el);
    };
  };
  var panels = new WeakMap;
  var tips = new Set;
  var iconsOf = (el) => {
    const bar = el.closest(".lg-sidebar");
    return !!bar && bar.getAttribute("data-state") === "collapsed" && bar.getAttribute("data-collapsible") === "icon" && !bar.hasAttribute("data-mobile");
  };
  var syncRow = (row, value) => {
    const active = row.hasAttribute("data-value") ? value !== null && row.getAttribute("data-value") === value : row.hasAttribute("data-active");
    row.toggleAttribute("data-active", active);
    if (active)
      row.setAttribute("aria-current", "page");
    else
      row.removeAttribute("aria-current");
  };
  var sidebar = (el) => {
    const wrapper = el.closest(".lg-sidebar-wrapper");
    const ctl = wrapper ? controllers.get(wrapper) : undefined;
    const authored = { collapsible: el.getAttribute("data-collapsible"), side: el.getAttribute("data-side") };
    const asked = authored.collapsible === "icon" || authored.collapsible === "none" ? authored.collapsible : "offcanvas";
    const collapsible = ctl ? asked : "none";
    el.setAttribute("data-collapsible", collapsible);
    el.setAttribute("data-side", authored.side === "end" ? "end" : "start");
    const nav = document.createElement("nav");
    nav.className = "lg-glass lg-sidebar-panel";
    const moved = ["id", "aria-label", "aria-labelledby", "style"].flatMap((name) => {
      const value = el.getAttribute(name);
      if (value === null)
        return [];
      nav.setAttribute(name, value);
      el.removeAttribute(name);
      return [[name, value]];
    });
    nav.id ||= uid();
    const bar = document.createElement("div");
    bar.className = "lg-sidebar-bar";
    nav.append(...[...el.childNodes].filter((n) => !(n instanceof Element && n.matches(KEPT5))));
    el.prepend(bar, nav);
    const r = refract(nav);
    refits.set(nav, r.refit);
    let triggers = 0;
    let scrim = null;
    let was = { open: collapsible === "none" || !ctl || ctl.open, over: false };
    let before = null;
    const escape = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented)
        ctl.setOpenMobile(false);
    };
    let dead = false;
    const apply = () => {
      if (dead)
        return;
      const mobile = !!ctl && ctl.mobile && collapsible !== "none";
      const open = mobile ? ctl.openMobile : collapsible === "none" || !ctl || ctl.open;
      const icons = !open && collapsible === "icon" && !mobile;
      el.setAttribute("data-state", open ? "expanded" : "collapsed");
      el.toggleAttribute("data-mobile", mobile);
      el.toggleAttribute("data-trigger", triggers > 0);
      if (mobile)
        nav.tabIndex = -1;
      else
        nav.removeAttribute("tabindex");
      if (mobile && !scrim) {
        scrim = document.createElement("div");
        scrim.className = "lg-sidebar-scrim";
        scrim.setAttribute("aria-hidden", "true");
        scrim.addEventListener("click", () => ctl.setOpenMobile(false));
        el.prepend(scrim);
      } else if (!mobile && scrim) {
        scrim.remove();
        scrim = null;
      }
      for (const c of el.querySelectorAll(".lg-sidebar-collapse"))
        c.toggleAttribute("data-lg-collapsed", !(c.parentElement?.hasAttribute("data-open") || icons));
      if (!icons) {
        for (const t of [...tips])
          if (el.contains(t.row))
            t.hide();
      }
      const over = mobile && open;
      if (over && !was.over) {
        before = document.activeElement;
        if (!nav.contains(before))
          (nav.querySelector(`${ROW}[aria-current]`) ?? nav).focus({ preventScroll: true });
        document.addEventListener("keydown", escape);
      } else if (!over && was.over) {
        document.removeEventListener("keydown", escape);
        if (nav.contains(document.activeElement))
          before?.focus?.({ preventScroll: true });
      }
      if (!open && was.open && collapsible === "offcanvas" && nav.contains(document.activeElement)) {
        const trigger = [...document.querySelectorAll("[aria-controls]")].find((b) => b.getAttribute("aria-controls") === nav.id);
        if (trigger)
          trigger.focus({ preventScroll: true });
        else
          document.activeElement.blur();
      }
      was = { open, over };
    };
    const syncRows = () => {
      const value = el.getAttribute("data-value");
      for (const row of el.querySelectorAll(".lg-sidebar-menu-button, .lg-sidebar-menu-sub-button"))
        syncRow(row, value);
    };
    const select = (next) => {
      if (next !== el.getAttribute("data-value")) {
        el.setAttribute("data-value", next);
        syncRows();
        emit(el, "lg:change", next);
      }
      if (el.hasAttribute("data-mobile"))
        ctl.setOpenMobile(false);
    };
    const mo = new MutationObserver(syncRows);
    mo.observe(el, { attributes: true, attributeFilter: ["data-value"] });
    panels.set(el, {
      nav,
      bar,
      own: !!ctl && collapsible !== "none",
      claim: () => {
        triggers++;
        apply();
        return () => (triggers--, apply());
      },
      select
    });
    const step = (event) => {
      if (event.defaultPrevented)
        return;
      const at = event.target.closest(ROW);
      if (!at)
        return;
      const by = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      const edge = event.key === "Home" ? 0 : event.key === "End" ? -1 : null;
      const back = event.key === (getComputedStyle(at).direction === "rtl" ? "ArrowRight" : "ArrowLeft");
      let to;
      if (by || edge !== null) {
        const rows = [...nav.querySelectorAll(ROW)].filter((row) => !row.closest("[data-lg-collapsed]"));
        to = edge === null ? rows[rows.indexOf(at) + by] : rows.at(edge);
      } else if (back) {
        to = at.closest(".lg-sidebar-menu-sub")?.closest(".lg-sidebar-menu-item")?.querySelector(ROW);
      }
      if (!to)
        return;
      event.preventDefault();
      to.focus();
    };
    const off = on(nav, "keydown", step);
    ctl?.subs.add(apply);
    apply();
    syncRows();
    return () => {
      dead = true;
      off();
      mo.disconnect();
      ctl?.subs.delete(apply);
      document.removeEventListener("keydown", escape);
      for (const t of [...tips])
        if (el.contains(t.row))
          t.hide();
      r.stop();
      refits.delete(nav);
      panels.delete(el);
      scrim?.remove();
      for (const a of ["data-state", "data-mobile", "data-trigger"])
        el.removeAttribute(a);
      for (const [name, value] of [["data-collapsible", authored.collapsible], ["data-side", authored.side]])
        value === null ? el.removeAttribute(name) : el.setAttribute(name, value);
      for (const [name, value] of moved)
        el.setAttribute(name, value);
      el.prepend(...nav.childNodes);
      nav.remove();
      bar.remove();
    };
  };
  var sidebarTrigger = (el) => {
    el.classList.add("lg-glass", "lg-button");
    if (el instanceof HTMLButtonElement && !el.hasAttribute("type"))
      el.type = "button";
    if (!el.querySelector(":scope > svg"))
      el.insertAdjacentHTML("afterbegin", ICON);
    if (!el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby"))
      el.setAttribute("aria-label", "Toggle Sidebar");
    const wrapper = el.closest(".lg-sidebar-wrapper");
    const ctl = wrapper ? controllers.get(wrapper) : undefined;
    const within = el.closest(".lg-sidebar");
    const panel = within ? panels.get(within) : undefined;
    const offs = [];
    if (panel?.own) {
      const slot = document.createElement("span");
      slot.className = "lg-sidebar-trigger-slot";
      slot.setAttribute("aria-hidden", "true");
      el.replaceWith(slot);
      panel.bar.append(el);
      const release = panel.claim();
      offs.push(() => (release(), slot.isConnected && slot.replaceWith(el), slot.remove()));
    }
    offs.push(button(el));
    if (ctl) {
      const sync = () => {
        el.setAttribute("aria-controls", (within ? panel?.nav : wrapper.querySelector(".lg-sidebar-panel"))?.id ?? "");
        if (!el.getAttribute("aria-controls"))
          el.removeAttribute("aria-controls");
        el.setAttribute("aria-expanded", String(ctl.mobile ? ctl.openMobile : ctl.open));
      };
      ctl.subs.add(sync);
      sync();
      offs.push(on(el, "click", (event) => !event.defaultPrevented && ctl.toggle()), () => ctl.subs.delete(sync));
    }
    return () => offs.reverse().forEach((f) => f());
  };
  var disclosures = new WeakMap;
  var wrap = (inner) => {
    const collapse = document.createElement("div");
    collapse.className = "lg-sidebar-collapse";
    inner.replaceWith(collapse);
    collapse.append(inner);
    return collapse;
  };
  var unwrap = (collapse) => collapse.firstElementChild ? collapse.replaceWith(...collapse.childNodes) : collapse.remove();
  var sidebarGroup = (el) => {
    const id = uid();
    let label = el.querySelector(":scope > .lg-sidebar-group-label");
    const content = el.querySelector(":scope > .lg-sidebar-group-content");
    for (const action of el.querySelectorAll(":scope > .lg-sidebar-group-action"))
      if (action instanceof HTMLButtonElement && !action.hasAttribute("type"))
        action.type = "button";
    if (label)
      label.id ||= `${id}label`;
    if (content)
      content.id ||= `${id}content`;
    if (!el.hasAttribute("data-collapsible")) {
      el.setAttribute("data-open", "");
      return () => {};
    }
    if (label && !(label instanceof HTMLButtonElement)) {
      const b = document.createElement("button");
      for (const a of label.attributes)
        b.setAttribute(a.name, a.value);
      b.append(...label.childNodes);
      label.replaceWith(b);
      label = b;
    }
    if (label) {
      label.type = "button";
      label.setAttribute("data-lg-sidebar-row", "");
      if (content)
        label.setAttribute("aria-controls", content.id);
    }
    if (el.getAttribute("data-default-open") !== "false")
      el.setAttribute("data-open", "");
    const span = document.createElement("span");
    const arrow = chevron();
    if (label) {
      span.append(...label.childNodes);
      label.append(span, arrow);
    }
    const collapse = content ? wrap(content) : null;
    let last = el.hasAttribute("data-open");
    const apply = () => {
      const open = el.hasAttribute("data-open");
      label?.setAttribute("aria-expanded", String(open));
      collapse?.toggleAttribute("data-lg-collapsed", !(open || iconsOf(el)));
      if (open !== last)
        emit(el, "lg:open-change", last = open);
    };
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(el, { attributes: true, attributeFilter: ["data-open"] });
    disclosures.set(el, { isOpen: () => el.hasAttribute("data-open"), toggle: (to = !el.hasAttribute("data-open")) => (el.toggleAttribute("data-open", to), apply()) });
    const off = label ? on(label, "click", (event) => !event.defaultPrevented && disclosures.get(el).toggle()) : () => {};
    return () => {
      off();
      mo.disconnect();
      disclosures.delete(el);
      if (collapse)
        unwrap(collapse);
      if (label) {
        label.removeAttribute("aria-expanded");
        span.replaceWith(...span.childNodes);
        arrow.remove();
      }
    };
  };
  var sidebarItem = (el) => {
    for (const action of el.querySelectorAll(":scope > .lg-sidebar-menu-action"))
      if (action instanceof HTMLButtonElement && !action.hasAttribute("type"))
        action.type = "button";
    const row = el.querySelector(":scope > .lg-sidebar-menu-button");
    const sub = el.querySelector(":scope > .lg-sidebar-menu-sub");
    if (!el.hasAttribute("data-collapsible") || !row || !sub)
      return () => {};
    const id = uid();
    row.id ||= `${id}label`;
    sub.id ||= `${id}content`;
    if (el.getAttribute("data-default-open") !== "false")
      el.setAttribute("data-open", "");
    const collapse = wrap(sub);
    const disclosure = document.createElement("button");
    disclosure.type = "button";
    disclosure.className = "lg-sidebar-menu-disclosure";
    disclosure.tabIndex = -1;
    disclosure.setAttribute("aria-labelledby", row.id);
    disclosure.setAttribute("aria-controls", sub.id);
    disclosure.append(chevron());
    el.append(disclosure);
    let last = el.hasAttribute("data-open");
    const apply = () => {
      const open = el.hasAttribute("data-open");
      row.setAttribute("aria-expanded", String(open));
      disclosure.setAttribute("aria-expanded", String(open));
      collapse.toggleAttribute("data-lg-collapsed", !(open || iconsOf(el)));
      if (open !== last)
        emit(el, "lg:open-change", last = open);
    };
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(el, { attributes: true, attributeFilter: ["data-open"] });
    const toggle = (to = !el.hasAttribute("data-open")) => (el.toggleAttribute("data-open", to), apply());
    disclosures.set(el, { isOpen: () => el.hasAttribute("data-open"), toggle });
    const off = on(disclosure, "click", () => toggle());
    return () => {
      off();
      mo.disconnect();
      disclosures.delete(el);
      unwrap(collapse);
      disclosure.remove();
      row.removeAttribute("aria-expanded");
    };
  };
  var row = (el, main) => {
    el.setAttribute("data-lg-sidebar-row", "");
    if (el instanceof HTMLButtonElement && !el.hasAttribute("type"))
      el.type = "button";
    const within = el.closest(".lg-sidebar");
    const panel = within ? panels.get(within) : undefined;
    syncRow(el, within?.getAttribute("data-value") ?? null);
    const item = () => main ? disclosures.get(el.closest(".lg-sidebar-menu-item")) : undefined;
    const offs = [];
    const mo = new MutationObserver(() => !el.hasAttribute("data-value") && syncRow(el, null));
    mo.observe(el, { attributes: true, attributeFilter: ["data-active"] });
    offs.push(on(el, "click", (event) => {
      if (event.defaultPrevented)
        return;
      const value = el.getAttribute("data-value");
      if (value === null && el.tagName !== "A" && !iconsOf(el))
        item()?.toggle();
      if (value !== null)
        panel?.select(value);
    }));
    if (main) {
      offs.push(on(el, "keydown", (event) => {
        const it = item();
        if (event.defaultPrevented || !it || iconsOf(el))
          return;
        const rtl = getComputedStyle(el).direction === "rtl";
        const opens = event.key === (rtl ? "ArrowLeft" : "ArrowRight");
        const closes = event.key === (rtl ? "ArrowRight" : "ArrowLeft");
        if (opens && !it.isOpen() || closes && it.isOpen()) {
          event.preventDefault();
          it.toggle(opens);
        }
      }));
      let tip = null;
      const entry = { row: el, hide: () => {} };
      const hide = entry.hide = () => {
        if (!tip)
          return;
        tip.stop();
        tip.node.remove();
        tip = null;
        tips.delete(entry);
      };
      const show = () => {
        const text = el.getAttribute("data-tooltip");
        if (tip || !text || !iconsOf(el))
          return;
        const node = document.createElement("div");
        node.setAttribute("role", "tooltip");
        node.className = "lg-glass lg-sidebar-tooltip";
        node.textContent = text;
        const box = el.getBoundingClientRect();
        const rtl = getComputedStyle(el).direction === "rtl";
        const end = el.closest(".lg-sidebar")?.getAttribute("data-side") === "end";
        node.style.top = `${box.top + box.height / 2}px`;
        if (rtl !== end)
          node.style.right = `${window.innerWidth - box.left + 10}px`;
        else
          node.style.left = `${box.right + 10}px`;
        document.body.append(node);
        tip = { node, stop: refract(node).stop };
        tips.add(entry);
      };
      offs.push(on(el, "pointerenter", show), on(el, "pointerleave", hide), on(el, "focus", show), on(el, "blur", hide), hide);
    }
    return () => (mo.disconnect(), offs.forEach((f) => f()));
  };
  var sidebarMenuButton = (el) => row(el, true);
  var sidebarSubButton = (el) => row(el, false);

  // src/components/select.ts
  var CHEVRON2 = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5 6.5 3-3 3 3M5 9.5l3 3 3-3"/></svg>';
  var select = (el) => {
    const field = el.querySelector("select");
    if (!field)
      return () => {};
    if (!el.querySelector(":scope > svg"))
      el.insertAdjacentHTML("beforeend", CHEVRON2);
    const r = refract(el);
    refits.set(el, r.refit);
    const sync = () => el.toggleAttribute("data-disabled", field.disabled);
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(field, { attributes: true, attributeFilter: ["disabled"] });
    const initial = field.value;
    let value = field.value;
    const say = () => {
      value = field.value;
      el.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: value }));
    };
    const onChange = () => field.value !== value && say();
    field.addEventListener("change", onChange);
    const form = field.form;
    let timer = 0;
    const reset = () => {
      timer = window.setTimeout(() => {
        field.value = initial;
        if (field.value !== value)
          say();
      });
    };
    form?.addEventListener("reset", reset);
    return () => {
      clearTimeout(timer);
      form?.removeEventListener("reset", reset);
      field.removeEventListener("change", onChange);
      mo.disconnect();
      r.stop();
      refits.delete(el);
    };
  };

  // src/components/stepper.ts
  var BUTTONS = [
    [-1, "Decrease", "M3.5 8h9"],
    [1, "Increase", "M3.5 8h9M8 3.5v9"]
  ];
  var stepper = (el) => {
    const num = (name, fallback) => {
      const n = parseFloat(el.getAttribute(name) ?? "");
      return Number.isNaN(n) ? fallback : n;
    };
    const value = () => num("data-value", 0);
    const range = () => [num("data-min", -Infinity), num("data-max", Infinity)];
    const disabled = () => el.hasAttribute("data-disabled");
    const initial = value();
    el.setAttribute("role", "group");
    el.dataset.value = String(initial);
    el.innerHTML = BUTTONS.map(([, label, path]) => `<button type="button" aria-label="${label}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg></button>`).join("") + `<output class="lg-stepper-value" aria-live="polite"></output>`;
    const buttons = [...el.querySelectorAll("button")];
    const output = el.querySelector("output");
    let hidden = null;
    const render = () => {
      const [min, max] = range();
      const now = value();
      output.textContent = String(now);
      [now <= min, now >= max].forEach((spent, i) => {
        if (spent)
          buttons[i].setAttribute("aria-disabled", "true");
        else
          buttons[i].removeAttribute("aria-disabled");
        buttons[i].disabled = disabled();
      });
      const name = el.getAttribute("data-name");
      if (name == null)
        hidden?.remove(), hidden = null;
      else {
        if (!hidden)
          el.append(hidden = Object.assign(document.createElement("input"), { type: "hidden" }));
        hidden.name = name;
        hidden.value = String(now);
        hidden.disabled = disabled();
      }
    };
    render();
    const setValue = (next) => {
      el.dataset.value = String(next);
      render();
      el.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: next }));
    };
    const by = (direction) => {
      const step = num("data-step", 1);
      const places = (String(step).split(".")[1] ?? "").length;
      const [min, max] = range();
      const now = value();
      const next = Math.min(max, Math.max(min, Number((now + direction * step).toFixed(places))));
      if (next !== now)
        setValue(next);
    };
    let held = 0;
    const release = () => {
      clearTimeout(held);
      clearInterval(held);
    };
    const hold = (direction) => {
      release();
      held = window.setTimeout(() => {
        held = window.setInterval(() => by(direction), 100);
      }, 450);
    };
    const stop = [];
    BUTTONS.forEach(([direction], i) => {
      const button = buttons[i];
      const onClick = (event) => event.detail === 0 && by(direction);
      const onPointerDown = (event) => {
        if (event.button !== 0 || button.getAttribute("aria-disabled") === "true")
          return;
        by(direction);
        hold(direction);
      };
      button.addEventListener("click", onClick);
      button.addEventListener("pointerdown", onPointerDown);
      for (const type of ["pointerup", "pointerleave", "pointercancel"])
        button.addEventListener(type, release);
      stop.push(() => {
        button.removeEventListener("click", onClick);
        button.removeEventListener("pointerdown", onPointerDown);
        for (const type of ["pointerup", "pointerleave", "pointercancel"])
          button.removeEventListener(type, release);
      });
    });
    const form = el.closest("form");
    const reset = () => {
      if (el.getAttribute("data-name") != null && value() !== initial)
        setValue(initial);
    };
    form?.addEventListener("reset", reset);
    const mo = new MutationObserver(render);
    mo.observe(el, { attributes: true, attributeFilter: ["data-value", "data-min", "data-max", "data-step", "data-name", "data-disabled"] });
    const p = press(el);
    const r = refract(el);
    refits.set(el, r.refit);
    return () => {
      release();
      mo.disconnect();
      form?.removeEventListener("reset", reset);
      stop.forEach((off) => off());
      p();
      r.stop();
      refits.delete(el);
    };
  };

  // src/components/toolbar.ts
  var toolbar = (el) => {
    el.setAttribute("role", "toolbar");
    for (const child of [...el.children]) {
      if (child.matches(".lg-toolbar-group, .lg-toolbar-slot, .lg-toolbar-spacer, script, style, template"))
        continue;
      const slot = document.createElement("div");
      slot.className = "lg-toolbar-slot";
      child.replaceWith(slot);
      slot.append(child);
    }
    const step = (event) => {
      if (event.defaultPrevented || !event.target.matches(".lg-toolbar-item"))
        return;
      const forward = getComputedStyle(el).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
      const back = forward === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
      const by = event.key === forward ? 1 : event.key === back ? -1 : 0;
      const edge = event.key === "Home" ? 0 : event.key === "End" ? -1 : null;
      if (!by && edge === null)
        return;
      const buttons = [...el.querySelectorAll(".lg-toolbar-item:not(:disabled)")];
      const to = edge === null ? buttons[buttons.indexOf(event.target) + by] : buttons.at(edge);
      if (!to)
        return;
      event.preventDefault();
      to.focus();
    };
    el.addEventListener("keydown", step);
    return () => el.removeEventListener("keydown", step);
  };
  var toolbarGroup = (el) => {
    el.classList.add("lg-glass");
    el.setAttribute("role", "group");
    for (const item of el.querySelectorAll(".lg-toolbar-item")) {
      if (item instanceof HTMLButtonElement) {
        if (!item.hasAttribute("type"))
          item.type = "button";
      } else {
        item.draggable = false;
        if (item.getAttribute("target") === "_blank" && !item.hasAttribute("rel"))
          item.setAttribute("rel", "noopener");
      }
      const label = item.getAttribute("aria-label");
      if (label && !item.hasAttribute("title") && !item.textContent.trim())
        item.title = label;
    }
    const p = press(el);
    const r = refract(el);
    refits.set(el, r.refit);
    return () => (p(), r.stop(), refits.delete(el));
  };

  // src/components/switch.ts
  var TRAVEL = 57.9 * (26 / 67);
  var unit = (value) => Math.min(1, Math.max(0, value));
  var LENS3 = {
    strength: 0.45,
    strengthProperty: "--lg-switch-bend",
    dispersion: 1,
    depth: 2,
    dome: 6,
    splay: 0.4
  };
  var OPTIC2 = { depth: 0.35, bend: 0.6, dispersion: 0.5, blur: 1, zoom: 0.8, saturate: 1.45, rim: 0.9 };
  var STEPS4 = 20;
  function rehearse3(el, travel, busy) {
    let copy = null;
    let lens = null;
    let frame = 0;
    const end = () => {
      cancelAnimationFrame(frame);
      lens?.destroy();
      copy?.remove();
      lens = copy = null;
    };
    const run = (done) => {
      if (quiet() || busy() || unseen(el))
        return done();
      copy = understudy(el);
      const part = (selector) => copy.querySelector(selector);
      const thumb = part(".lg-switch-thumb");
      const face = part(".lg-thumb-face");
      lens = createLens(thumb, part(".lg-switch-inset"), LENS3, part(".lg-switch-bed"));
      let step = 0;
      frame = requestAnimationFrame(function next() {
        if (step === STEPS4) {
          end();
          return done(true);
        }
        const amount = ++step / STEPS4;
        thumb.style.transform = `translate(${amount * travel()}px, -50%) scale(${0.65 + 0.25 * amount})`;
        face.style.opacity = String(1 - 0.85 * amount);
        copy.style.setProperty("--lg-lift", String(amount));
        lens.setActive(true);
        lens.update();
        frame = requestAnimationFrame(next);
      });
    };
    return rehearsing(run, end, () => kindOf(el, el.querySelector(".lg-switch-thumb")), el);
  }
  var PARTS2 = '<span class="lg-switch-bed" aria-hidden="true"><span class="lg-switch-track"><span class="lg-switch-fill"></span></span></span>' + '<span class="lg-switch-bed lg-switch-inset" aria-hidden="true"><span class="lg-switch-track"><span class="lg-switch-fill"></span></span></span>' + '<span class="lg-switch-thumb" aria-hidden="true"><span class="lg-thumb-face"></span></span>';
  var lgSwitch = (root) => {
    const el = root;
    el.type = "button";
    el.setAttribute("role", "switch");
    if (!el.hasAttribute("aria-checked"))
      el.setAttribute("aria-checked", "false");
    el.innerHTML = PARTS2;
    const q = (sel) => el.querySelector(sel);
    const bed = q(".lg-switch-bed");
    const track = q(".lg-switch-track");
    const inset = q(".lg-switch-inset");
    const fills = [...el.querySelectorAll(".lg-switch-fill")];
    const thumb = q(".lg-switch-thumb");
    const face = q(".lg-thumb-face");
    const isOn = () => el.getAttribute("aria-checked") === "true";
    const setChecked = (v) => {
      el.setAttribute("aria-checked", String(v));
      el.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: v }));
    };
    const filtered = () => createLens(thumb, inset, LENS3, bed);
    const drawn = boxUnits() && drawsGlass();
    const lens = drawn ? createOpticLens(thumb, null, LENS3, { layers: () => [track, fills[0]], replaces: bed, tune: OPTIC2, instead: filtered }) : filtered();
    let x = 0;
    let scale = 0.65;
    const paint = () => {
      thumb.style.transform = `translate(${x}px, -50%) scale(${scale})`;
      lens.update();
    };
    const initial = isOn() ? 1 : 0;
    const position = createSpring(initial, 1000, 80, (value) => {
      x = value * TRAVEL;
      paint();
    });
    const color = createSpring(initial, 1000, 80, (value) => {
      for (const fill of fills)
        fill.style.opacity = String(unit(value));
    });
    const lift = createSpring(0, 2000, 80, (value) => {
      scale = 0.65 + 0.25 * value;
      face.style.opacity = String(1 - 0.85 * unit(value));
      el.style.setProperty("--lg-lift", String(unit(value)));
      lens.setActive(value > 0.01);
      paint();
    });
    position.paint();
    color.paint();
    lift.paint();
    let gesture = null;
    let ignoreClick = false;
    const busy = () => !!gesture || el.disabled;
    let rehearsal = null;
    const ready = drawn ? liftAhead((amount) => lift.set(amount, true), busy) : rehearsal = rehearse3(el, () => TRAVEL, busy);
    const sync = () => {
      position.set(isOn() ? 1 : 0);
      color.set(isOn() ? 1 : 0);
    };
    const settle = (next) => {
      const old = gesture;
      gesture = null;
      lift.set(0);
      if (old && el.hasPointerCapture(old.id))
        el.releasePointerCapture(old.id);
      if (next === undefined || next === isOn())
        return sync();
      setChecked(next);
      requestAnimationFrame(sync);
    };
    const down = (event) => {
      if (!event.isPrimary || event.button !== 0 || el.disabled)
        return;
      event.preventDefault();
      ignoreClick = false;
      const box = el.getBoundingClientRect();
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        from: isOn() ? 1 : 0,
        moved: false,
        at: performance.now(),
        box,
        scale: el.offsetWidth && box.width ? box.width / el.offsetWidth : 1
      };
      el.setPointerCapture(event.pointerId);
      lift.set(1);
    };
    const move = (event) => {
      if (event.pointerId !== gesture?.id)
        return;
      const dx = (event.clientX - gesture.x) / gesture.scale;
      const dy = Math.abs(event.clientY - gesture.y);
      if (!held2(gesture.at, gesture.moved) && dy > 10 && dy > Math.abs(dx) + 4) {
        ignoreClick = true;
        return settle();
      }
      if (!gesture.moved && Math.abs(dx) < 4)
        return;
      gesture.moved = true;
      const value = gesture.from + dx / TRAVEL;
      const overshoot = value < 0 ? value : value > 1 ? value - 1 : 0;
      position.set(unit(value) + overshoot / 22);
      color.set(value > 0.5 ? 1 : 0);
    };
    const up = (event) => {
      if (event.pointerId !== gesture?.id)
        return;
      ignoreClick = true;
      const { from, x, moved, box, scale } = gesture;
      const value = from + (event.clientX - x) / scale / TRAVEL;
      const near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;
      settle(moved ? value > 0.5 : near ? !isOn() : undefined);
    };
    const keep = (event) => {
      if (gesture && event.cancelable && held2(gesture.at, gesture.moved))
        event.preventDefault();
    };
    const cancel = () => {
      if (!gesture)
        return;
      ignoreClick = true;
      settle();
    };
    const click = () => {
      if (ignoreClick)
        ignoreClick = false;
      else if (!el.disabled)
        setChecked(!isOn());
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("lostpointercapture", cancel);
    el.addEventListener("touchmove", keep, { passive: false });
    el.addEventListener("click", click);
    const mo = new MutationObserver(() => {
      sync();
      if (!el.disabled)
        rehearsal?.retry();
    });
    mo.observe(el, { attributes: true, attributeFilter: ["aria-checked", "disabled"] });
    return () => {
      mo.disconnect();
      ready();
      [position, color, lift].forEach((spring) => spring.stop());
      lens.destroy();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("lostpointercapture", cancel);
      el.removeEventListener("touchmove", keep);
      el.removeEventListener("click", click);
    };
  };

  // src/auto.ts
  function install(REGISTRY) {
    const ALL = REGISTRY.map(([s]) => s).join(",");
    const parked = (el) => {
      const top = el.getRootNode();
      return top instanceof DocumentFragment && !(top instanceof ShadowRoot);
    };
    const live = new WeakMap;
    function enhance(root = document) {
      const els = [...root instanceof Element && root.matches(ALL) ? [root] : [], ...root.querySelectorAll(ALL)];
      let ran = false;
      for (const el of els) {
        if (live.has(el) || el.closest("[inert]") || parked(el))
          continue;
        const fn = REGISTRY.find(([s]) => el.matches(s))[1];
        live.set(el, () => {});
        el.setAttribute("data-lg-ready", "");
        live.set(el, fn(el));
        ran = true;
      }
      if (ran)
        enhance(root);
    }
    function destroy(el) {
      for (const n of [el, ...el.querySelectorAll("[data-lg-ready]")]) {
        live.get(n)?.();
        live.delete(n);
        n.removeAttribute("data-lg-ready");
      }
    }
    function refit(el) {
      refits.get(el)?.();
    }
    if (typeof window !== "undefined")
      window.Liquidglass = { enhance, destroy, refit };
    if (typeof document !== "undefined") {
      const start = () => {
        enhance();
        new MutationObserver((records) => {
          for (const r of records) {
            r.removedNodes.forEach((n) => n instanceof Element && !n.isConnected && destroy(n));
            r.addedNodes.forEach((n) => n instanceof Element && n.isConnected && enhance(n));
          }
        }).observe(document.documentElement, { childList: true, subtree: true });
      };
      document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
    }
    return { enhance, destroy, refit };
  }

  // src/index.ts
  var REGISTRY = [
    ["dialog.lg-modal", modal],
    ["dialog.lg-sheet", sheet],
    ["dialog.lg-dialog", dialog],
    [".lg-segmented", segmented],
    [".lg-tab-bar", tabBar],
    [".lg-select", select],
    [".lg-stepper", stepper],
    [".lg-toolbar", toolbar],
    [".lg-toolbar-group", toolbarGroup],
    [".lg-scroll-area", scrollArea],
    [".lg-menu", menu],
    [".lg-context-menu", contextMenu],
    [".lg-sidebar-wrapper", sidebarProvider],
    [".lg-sidebar", sidebar],
    [".lg-sidebar-trigger", sidebarTrigger],
    [".lg-sidebar-group", sidebarGroup],
    [".lg-sidebar-menu-item", sidebarItem],
    [".lg-sidebar-menu-button", sidebarMenuButton],
    [".lg-sidebar-menu-sub-button", sidebarSubButton],
    [".lg-slider", slider],
    [".lg-switch", lgSwitch],
    [".lg-button", button],
    [".lg-combobox", combobox],
    [".lg-input", input],
    [".lg-spinner", spinner],
    [".lg-progress", progress],
    ["input.lg-checkbox", checkbox],
    [".lg-glass:not(.lg-tab-bar-glass):not(.lg-tab-lens):not(.lg-dialog-card):not(.lg-sheet-panel):not(.lg-menu-surface):not(.lg-sidebar-panel):not(.lg-sidebar-tooltip)", glass]
  ];
  var { enhance, destroy, refit } = install(REGISTRY);
})();
