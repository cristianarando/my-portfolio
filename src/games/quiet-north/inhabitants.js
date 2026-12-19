import { QN } from "./world.js";
import { NightShift } from "./hotel.js";
import { unpack } from "./assets.js";

// Hotel Boreal. Surface deformation in metres, with the artists' local -Y
// facing the player. Update the welded cage BEFORE UV splits. Shadow pass,
// shading and bullet rays all read these same deformed triangles.
const Inhabitants = (() => {
  const { sin, cos, abs, sqrt, PI, min, max, exp } = Math,
    tau = 2 * PI;
  const sat = (x) => max(0, min(1, x)),
    ease = (t) => sat(t) ** 2 * (3 - 2 * sat(t)),
    ramp = (x, a, b) => ease((x - a) / (b - a));
  const frac = (x) => x - Math.floor(x),
    lerp = (a, b, t) => a + t * (b - a);
  async function read(T, assets) {
    const [data, ...skins] = await Promise.all([
      unpack(assets.mesh),
      ...assets.maps.map((s) => new T.TextureLoader().loadAsync(s)),
    ]);
    for (const t of skins) {
      t.wrapT = t.wrapS = T.RepeatWrapping;
      t.anisotropy = 4;
      t.name = "Hotel • source colour " + skins.indexOf(t);
    }
    const len = new DataView(data).getUint32(0, true);
    const records = JSON.parse(
      new TextDecoder().decode(new Uint8Array(data, 4, len)),
    );
    const stream = ([o, n], type = Uint16Array) =>
      new type(data, len + 4 + o, n);
    function decodeActor(r) {
      return {
        name: r.name,
        rest: Float32Array.from(stream(r.verts, Int16Array), (x) => x / 11500),
        ptr: stream(r.ptr),
        ids: stream(r.ids, Uint8Array),
        weights: Float32Array.from(stream(r.weights), (x) => x / 65535),
        map: stream(r.map),
        tri: stream(r.index),
        st: Float32Array.from(stream(r.uv, Int16Array), (x) => x / 32767),
        metal: stream(r.metal, Uint8Array),
        bones: r.bones,
        details: r.details,
      };
    }
    return { data: records.map(decodeActor), skins };
  }

  function rig(T, record) {
    const { rest, bones, weights, ptr, ids } = record;
    const V = (...args) => new T.Vector3(...args),
      X = V(1, 0, 0);
    const M = bones.map(() => new T.Matrix4()),
      links = M.map((m) => m.elements);
    const anchor = bones.map(([name, p]) => V(...p));
    const q = new T.Quaternion(),
      euler = new T.Euler();
    const cur = V(),
      shift = V();
    // Each matrix maps rest space to local posed space. Translation takes the
    // pivot with its parent, even when the blade itself counter-rotates.
    function joint(j, rx, ry, rz, x = 0, y = 0, z = 0) {
      const m = M[j],
        p = anchor[j],
        parent = bones[j][2];
      q.setFromEuler(euler.set(rx, ry, rz));
      shift.copy(p).sub(cur.copy(p).applyQuaternion(q));
      shift.x += x;
      shift.y += y;
      shift.z += z;
      m.makeRotationFromQuaternion(q).setPosition(shift);
      if (parent >= 0) m.premultiply(M[parent]);
    }
    const hip = V(),
      foot = V(),
      knee = V(),
      axis = V(),
      pole = V(),
      toe = V(),
      a = V(),
      b = V();
    function bone(j, from, to) {
      q.setFromUnitVectors(
        a.subVectors(anchor[j + 1], anchor[j]).normalize(),
        b.subVectors(to, from).normalize(),
      );
      M[j]
        .makeRotationFromQuaternion(q)
        .setPosition(
          shift.copy(from).sub(cur.copy(anchor[j]).applyQuaternion(q)),
        );
    }
    // A planted foot moves backwards in local space by the same distance as
    // the root advances. The lifted foot clears the ground on the return arc.
    function leg(
      g,
      j,
      s,
      stride,
      fall,
      brace,
      travel = 0.708,
      inset = 0.067,
      kneeOut = -0.18,
    ) {
      const p = frac(g.walk / tau + (s > 0 ? 0.5 : 0)),
        swing = sat((p - 0.59) / 0.41);
      const arc = sin(PI * swing);
      const f = p < 0.59 ? p / 0.59 : 1 - ease(swing);
      hip.copy(anchor[j]).applyMatrix4(M[0]);
      foot.copy(anchor[j + 2]);
      foot.x -= s * (stride * inset + 0.022 * brace);
      foot.y += (f - 0.5) * travel * stride + s * 0.099 * brace + 0.53 * fall;
      foot.z += stride * arc * (0.133 + 0.033 * cos(swing * PI)) + 0.011 * fall;
      axis.subVectors(foot, hip);
      const upper = anchor[j + 1].distanceTo(anchor[j]),
        lower = anchor[j + 2].distanceTo(anchor[j + 1]);
      const d = min(upper + lower - 0.0001, max(0.04, axis.length()));
      axis.normalize();
      pole.set(kneeOut * s, -1, 0);
      pole.addScaledVector(axis, -axis.dot(pole)).normalize();
      const t = (d * d + upper * upper - lower * lower) / (2 * d);
      knee
        .copy(hip)
        .addScaledVector(axis, t)
        .addScaledVector(pole, sqrt(max(0.0001, upper * upper - t * t)));
      bone(j, hip, knee);
      bone(j + 1, knee, foot);
      const pitch = 0.95 * fall + arc * stride * (0.56 - 0.89 * swing);
      q.setFromAxisAngle(X, pitch);
      toe.copy(foot).sub(cur.copy(anchor[j + 2]).applyQuaternion(q));
      M[j + 2].makeRotationFromQuaternion(q).setPosition(toe);
    }
    function bound(g) {
      const f = g.clock,
        s = g.stride,
        v = g.walk,
        flinch = g.hit,
        side = g.side || 1;
      const breath = sin(f * 2.57 + 0.22 * sin(f * 3)),
        stir = ramp(g.alert, 0.07, 1.14);
      const phase = g.attack / g.wind,
        arch = ramp(phase, 0, 0.69) * (1 - ramp(phase, 0.71, 0.92));
      const strike =
        ramp(phase, 0.69, 0.99) * (1 - ramp(g.attack - g.wind, 0.06, 0.43));
      const fall = ramp(g.death, 0.04, 0.94),
        stun = ramp(g.stagger, 0, 0.47);
      const buck = 0.14 * stun + 0.085 * flinch,
        rock = sin(v + 0.43) * s;
      const fold = 0.54 * (1 - stir) + 0.18 * stun + 0.17 * arch;
      const drag =
        0.018 * s * cos(v * 2) -
        0.058 * s -
        0.144 * fold -
        0.047 * stun -
        0.036 * strike -
        0.739 * fall;
      joint(
        0,
        0.11 * fold - 0.122 * arch,
        0.035 * rock,
        -0.082 * rock,
        0.055 * rock,
        0.062 * arch - 0.118 * strike,
        drag,
      );
      joint(
        1,
        0.055 +
          0.26 * fold +
          0.48 * strike -
          0.43 * arch +
          0.091 * s -
          buck +
          0.25 * fall,
        -0.042 + 0.052 * rock + 0.086 * breath + 0.183 * flinch * side,
        0.084 * sin(f * 1.42) + 0.19 * rock + 0.38 * arch - 0.27 * strike,
      );
      joint(
        2,
        0.042 +
          fold * 0.36 +
          0.212 * strike -
          0.214 * arch -
          0.155 * flinch +
          0.037 * breath +
          0.198 * fall,
        0.071 * sin(f * 2) - 0.094 * rock + 0.13 * side * flinch,
        0.23 * arch - 0.15 * strike + 0.021 * breath + 0.087 * rock,
      );
      const tic = 0.24 * exp(-24 * (1 - cos(f * 2.25 + 0.64))) * (1 - stun);
      joint(
        3,
        -0.28 * fold +
          0.15 * stun +
          0.33 * strike -
          0.196 * arch +
          0.041 * cos(1.32 * f),
        -0.063 * rock + 0.044 * breath - 0.46 * tic,
        0.116 * cos(f * 1.37),
      );
      joint(
        4,
        -0.24 * strike -
          0.072 * breath +
          0.36 * fold -
          0.213 * stir -
          0.36 * flinch +
          0.58 * fall,
        0.092 * cos(f * 2.7) + 0.22 * arch + 0.435 * side * flinch,
        -0.129 * cos(f * 1.36) - 0.136 * rock + 0.339 * tic,
      );
      leg(g, 5, -1, s, fall, arch);
      leg(g, 8, 1, s, fall, arch);
    }
    // Missionary is a standing guard. The hood reacts first, then the spine
    // uncurls and the wrists release. Each attack leads with the opposite hand.
    function missionary(g, clearance) {
      const t = g.clock,
        v = g.walk,
        strikeSide = g.sting || 1,
        shock = (g.side || 1) * g.hit,
        stun = ramp(g.stagger, 0, 0.46),
        fall = ramp(g.death, 0.06, 0.92),
        kneel = ramp(g.death, 0.03, 0.54);
      // The lift starts with the scrape. A short head jerk follows the bellow.
      // Yield the raised wrist to the strike if an early attack overlaps the reveal.
      const reveal =
          ramp(g.alert, 0.09, 0.55) *
          (1 - stun) *
          (1 - kneel) *
          (1 - ramp(max(g.attack, g.charge), 0, 0.18)),
        draw = reveal * ramp(t, 0.19, 1.21) * (1 - ramp(t, 1.69, 2.19)),
        startle = reveal * ramp(t, 1.51, 1.675) * (1 - ramp(t, 1.694, 2.057));
      const folded = 1 - ramp(g.alert, 0.2, 1.17),
        listen = ramp(g.alert, 0.03, 0.38) * (1 - ramp(g.alert, 0.42, 1.29)),
        breath = sin(2.51 * t + 0.27 * sin(1.42 * t)) * (1 - fall);
      const phase = g.attack / g.wind,
        wind = ramp(phase, 0.025, 0.66) * (1 - ramp(phase, 0.7, 0.97)),
        cut = ramp(phase, 0.7, 1) * (1 - ramp(g.attack - g.wind, 0.043, 0.42)),
        follow =
          ramp(phase, 0.97, 1.12) * (1 - ramp(g.attack - g.wind, 0.13, 0.41)),
        ram = ramp(g.charge, 0, 0.64);
      const stride = g.stride * (1 - kneel),
        step = -stride * cos(v - 0.17),
        lift = 0.019 * stride * cos(2 * v - 0.12),
        brace = wind + ram,
        twist = strikeSide * (0.47 * wind - 0.3 * cut - 0.47 * follow);
      joint(
        0,
        0.037 + 0.119 * folded + 0.099 * ram + 0.18 * fall,
        0.034 * step + 0.18 * fall,
        -0.075 * step + 0.33 * twist,
        0.031 * step + 0.056 * fall,
        0.046 * brace - 0.202 * cut - 0.067 * follow,
        lift -
          0.044 * stride -
          0.123 * folded -
          0.075 * brace -
          0.077 * cut -
          0.069 * stun -
          0.42 * kneel -
          0.323 * fall,
      );
      joint(
        1,
        0.071 +
          0.327 * folded +
          0.09 * stride +
          0.222 * ram +
          0.33 * cut -
          0.12 * wind -
          0.182 * g.hit +
          0.132 * stun +
          0.48 * fall,
        0.093 * shock - 0.031 * step + 0.075 * wind * strikeSide,
        0.123 * step + 0.39 * twist,
      );
      joint(
        2,
        -0.009 +
          0.135 * folded +
          0.018 * breath +
          0.112 * cut -
          0.092 * g.hit +
          0.247 * fall,
        0.063 * shock + 0.028 * breath - 0.04 * step,
        0.064 * step + 0.28 * twist + 0.031 * breath + 0.116 * draw,
      );
      joint(
        3,
        -0.082 +
          0.112 * folded -
          0.308 * listen -
          0.2 * ram +
          0.111 * stun -
          0.135 * cut,
        0.03 * breath + 0.213 * listen,
        -0.28 * listen - 0.38 * twist,
      );
      joint(
        4,
        -0.043 -
          0.074 * stride +
          0.111 * folded -
          0.38 * g.hit +
          0.25 * stun +
          0.301 * fall -
          0.184 * startle,
        0.065 * cos(1.77 * t) + 0.28 * shock - 0.22 * draw + 0.187 * startle,
        0.097 * sin(t * 1.94) - 0.072 * step - 0.32 * twist,
      );
      const travel = 0.835 + 0.13 * ram;
      // The boots are wider and closer together than the first guard’s feet.
      leg(g, 5, -1, stride, kneel, brace, travel, 0.007, 0.095);
      leg(g, 8, 1, stride, kneel, brace, travel, 0.007, 0.095);
      for (let k = 0; k < 2; k++) {
        const j = 11 + k * 4,
          sign = k ? 1 : -1,
          lead = strikeSide === sign,
          raise = lead ? wind : 0,
          reach = lead ? cut : 0,
          guard = k ? draw : 0,
          tucked = 1 - clearance[k];
        // The handle and blade share a pivot inside the clenched hand.
        // Opposing swing balances the step and keeps steel clear of door frames.
        joint(
          j,
          -0.142 -
            0.486 * folded +
            sign * 0.283 * step +
            0.47 * raise -
            1.64 * reach +
            (lead ? 0 : 0.25 * cut) -
            0.368 * ram +
            0.206 * stun -
            0.131 * tucked -
            0.58 * kneel -
            0.43 * fall -
            0.69 * guard,
          sign *
            (0.19 +
              0.113 * tucked -
              0.46 * raise * clearance[k] +
              0.164 * reach -
              0.08 * fall),
          sign * (0.18 * raise - 0.091 * reach + 0.12 * follow),
        );
        joint(
          j + 1,
          -0.226 -
            0.68 * raise -
            0.19 * ram +
            0.08 * reach -
            0.06 * sin(2.3 * t + sign) -
            0.093 * tucked -
            0.59 * kneel -
            0.56 * fall -
            1.61 * guard,
          0,
          -sign * 0.092 * raise,
        );
        joint(
          j + 2,
          0.114 +
            0.13 * raise -
            0.085 * reach -
            0.27 * ram -
            0.054 * breath -
            0.61 * kneel -
            0.38 * fall -
            0.521 * guard,
          sign * (0.11 - 0.18 * reach + 0.065 * tucked),
          sign * (-0.095 * step + 0.23 * raise),
        );
        joint(
          j + 3,
          0.028 * sin(3.33 * t + sign) - 0.046 * reach,
          0,
          sign * 0.072 * follow,
        );
      }
    }
    function pendulum(g, clearance) {
      const f = g.clock,
        fly = ramp(g.alert, 0.04, 1.19),
        v = g.stride;
      const phase = g.attack / g.wind,
        side = g.sting || 1;
      const draw = ramp(phase, 0.04, 0.7) * (1 - ramp(phase, 0.71, 0.96));
      const scythe =
        ramp(phase, 0.66, 1.01) * (1 - ramp(g.attack - g.wind, 0.034, 0.425));
      const bank = sin((g.dodge / 0.415) * PI) * -g.flank;
      const hit = g.hit,
        drop = ramp(g.death, 0.04, 1.12),
        stun = ramp(g.stagger, 0.04, 0.57);
      const swing = 0.117 * sin(f * 2.04) + 0.039 * sin(f * 3.51 + 0.7);
      const spin = drop * 1.57 + 0.24 * hit * (g.side || 1) + 0.33 * bank;
      joint(
        0,
        0.054 * cos(f * 1.83) +
          0.152 * scythe -
          0.141 * draw +
          0.093 * v -
          0.398 * drop,
        swing * 0.77 + spin * 0.34,
        0.283 * side * (draw - scythe) + 0.058 * sin(f * 2.17) + 0.55 * drop,
        -0.075 * sin(f * 2.01) + 0.068 * bank,
        -0.236 * scythe,
        0.188 +
          0.062 * sin(f * 2.3) +
          0.157 * fly +
          0.135 * draw -
          0.126 * stun -
          0.91 * drop,
      );
      joint(
        1,
        0.067 + 0.3 * scythe - 0.119 * hit,
        0.181 * bank + 0.32 * drop,
        0.392 * sin(f * 1.04) + 0.51 * spin - 0.067 * v,
      );
      joint(
        2,
        0.126 * fly - 0.13 * hit + 0.06 * sin(f * 2.19),
        0.31 * cos(f * 2.66) + 0.31 * stun,
        -0.36 * sin(f * 1.04) + 0.088 * cos(4.15 * f),
      );
      joint(
        3,
        -0.064 - 0.076 * stun,
        0.09 * bank - 0.5 * drop,
        -0.29 * sin(f * 1.04 + 0.134) - 0.69 * spin,
      );
      joint(
        4,
        0.064 * cos(3.02 * f),
        -0.24 * cos(f * 2.71),
        0.31 * sin(f * 1.19),
      );
      for (let j = 5; j <= 7; j += 2) {
        const s = j === 5 ? -1 : 1,
          lead = s === side ? 1 : 0.23;
        const spread = clearance[s < 0 ? 0 : 1];
        const drawBack = draw * lead,
          cut = scythe * lead;
        // Shoulder yoke, elbow pin and the two opposed blades.
        joint(
          j,
          0.042 +
            0.092 * sin(2.5 * f + s) +
            0.26 * cut -
            0.34 * drawBack -
            0.141 * drop,
          s *
            (0.034 * fly +
              0.097 * draw +
              0.058 * v +
              0.041 * sin(f * 3.48 + s) -
              0.104 * (1 - spread) +
              0.37 * drop),
          s * (0.073 * cos(f * 2.85 + s) - 0.037 * fly),
        );
        joint(
          j + 1,
          -0.13 -
            0.108 * sin(f * 2.5 + s) -
            0.29 * v -
            1.27 * cut +
            0.88 * drawBack +
            0.095 * stun -
            1.29 * drop,
          s *
            (0.084 +
              0.165 * (1 - spread) +
              0.48 * cut -
              0.176 * drawBack * spread +
              0.038 * sin(f * 3.91 + s) +
              0.042 * bank),
          s * (0.073 * cos(f * 3.15 + s) + 0.36 * cut + 0.12 * drawBack),
        );
      }
    }
    function deform(out) {
      for (let i = 0, v = 0; v < ptr.length - 1; i += 3, v++) {
        const x = rest[i],
          y = rest[i + 1],
          z = rest[i + 2];
        let a = 0,
          b = 0,
          c = 0;
        for (let k = ptr[v], end = ptr[v + 1]; k < end; k++) {
          const m = links[ids[k]],
            w = weights[k];
          a += (x * m[0] + y * m[4] + z * m[8] + m[12]) * w;
          b += (x * m[1] + y * m[5] + z * m[9] + m[13]) * w;
          c += (x * m[2] + y * m[6] + z * m[10] + m[14]) * w;
        }
        out[i] = a;
        out[i + 1] = b;
        out[i + 2] = c;
      }
    }
    return { bound, missionary, pendulum, deform };
  }

  // The detail pass shares the actor's mesh. Three points from the welded
  // skin define a rigid local frame, preserving the thickness of metal even
  // while the torso bends. Only the original control points carry weights.
  function fittings(T, r) {
    const vector = () => new T.Vector3();
    const x = vector(),
      y = vector(),
      z = vector(),
      o = vector(),
      p = vector();
    const frame = new T.Matrix4();
    function tripod(a, b, c, v) {
      o.fromArray(v, 3 * a);
      x.fromArray(v, 3 * b)
        .sub(o)
        .normalize();
      y.fromArray(v, 3 * c).sub(o);
      z.crossVectors(x, y).normalize();
      y.crossVectors(z, x);
      return frame.makeBasis(x, y, z).setPosition(o);
    }
    const hinge = new T.Matrix4();
    const bind = r.details.map(([start, count, a, b, c, type, px, py, pz]) => {
      const local = tripod(a, b, c, r.rest).clone().invert();
      return {
        start: 3 * start,
        end: 3 * (start + count),
        a,
        b,
        c,
        type,
        local,
        px,
        py,
        pz,
      };
    });
    return function fit(v, g) {
      for (const { start, end, a, b, c, type, local, px, py, pz } of bind) {
        const m = tripod(a, b, c, v).multiply(local);
        if (type === 2) {
          // Rotate the entire key about the fixed rivet. The fast changes
          // follow the recoil and the slow changes follow the gait.
          const t = g.clock + g.death;
          const turn =
            0.053 * sin(5.8 * t + g.i) +
            0.128 * g.stride * sin(g.walk - 0.67) +
            0.239 * g.hit * (g.side || 1) +
            0.123 * sin(6.7 * g.attack) * ramp(g.attack, 0, 0.21) +
            0.248 * sin(7.41 * g.death);
          hinge.makeRotationY(turn);
          p.set(px, py, pz).applyMatrix4(hinge);
          m.multiply(hinge.setPosition(px - p.x, py - p.y, pz - p.z));
        }
        const e = m.elements,
          rest = r.rest;
        const e0 = e[0],
          e1 = e[1],
          e2 = e[2],
          e4 = e[4],
          e5 = e[5],
          e6 = e[6],
          e8 = e[8],
          e9 = e[9],
          e10 = e[10],
          e12 = e[12],
          e13 = e[13],
          e14 = e[14];
        for (let k = start; k < end; k += 3) {
          const x = rest[k],
            y = rest[k + 1],
            z = rest[k + 2];
          v[k] = e0 * x + e4 * y + e8 * z + e12;
          v[k + 1] = e1 * x + e5 * y + e9 * z + e13;
          v[k + 2] = e2 * x + e6 * y + e10 * z + e14;
        }
      }
    };
  }

  // Expand the static seam map after computing area-weighted welded normals.
  function surface(T, r) {
    const { map, tri, rest, metal } = r,
      n = map.length;
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(n * 3),
      norm = new Float32Array(n * 3),
      skin = new Float32Array(n * 3);
    const v = new Float32Array(rest.length),
      normal = new Float32Array(rest.length);
    const points = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage);
    const normals = new T.BufferAttribute(norm, 3).setUsage(T.DynamicDrawUsage);
    const flat = Uint16Array.from(tri, (i) => map[i] * 3);
    const seam = Uint16Array.from(map, (i) => 3 * i);
    for (let i = 0; i < n; i++) {
      const j = seam[i];
      skin[3 * i] = rest[j];
      skin[3 * i + 1] = rest[j + 1];
      skin[3 * i + 2] = rest[j + 2];
    }
    geo.setAttribute("position", points);
    geo.setAttribute("normal", normals);
    geo.setAttribute("uv", new T.BufferAttribute(r.st, 2));
    geo.setAttribute("sourceP", new T.BufferAttribute(skin, 3));
    geo.setAttribute("blade", new T.BufferAttribute(metal, 1));
    geo.setIndex(new T.BufferAttribute(tri, 1));
    // Covers the largest attacking pose. A broad phase for frustum and shot tests.
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 1.13), 2.61);
    function publish() {
      normal.fill(0);
      for (let i = 0; i < flat.length; i += 3) {
        const a = flat[i],
          b = flat[i + 1],
          c = flat[i + 2];
        const x = v[b] - v[a],
          y = v[b + 1] - v[a + 1],
          z = v[b + 2] - v[a + 2];
        const l = v[c] - v[a],
          m = v[c + 1] - v[a + 1],
          p = v[c + 2] - v[a + 2];
        const nx = y * p - z * m,
          ny = z * l - x * p,
          nz = x * m - y * l;
        normal[a] += nx;
        normal[a + 1] += ny;
        normal[a + 2] += nz;
        normal[b] += nx;
        normal[b + 1] += ny;
        normal[b + 2] += nz;
        normal[c] += nx;
        normal[c + 1] += ny;
        normal[c + 2] += nz;
      }
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const j = seam[i];
        pos[k] = v[j];
        pos[k + 1] = v[j + 1];
        pos[k + 2] = v[j + 2];
        const x = normal[j],
          y = normal[j + 1],
          z = normal[j + 2],
          q = 1 / sqrt(max(1e-18, x * x + y * y + z * z));
        norm[k] = x * q;
        norm[k + 1] = y * q;
        norm[k + 2] = z * q;
      }
      points.needsUpdate = true;
      normals.needsUpdate = true;
    }
    return { geo, pos, v, skin, publish };
  }

  const vertex = `
 attribute vec3 sourceP;
 attribute float blade;
 varying vec3 W,N,P;
 varying vec2 st;
 varying float part;
 void main(){
    st=uv;P=sourceP;part=blade;
    W=(modelMatrix*vec4(position,1.)).xyz;
    N=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }`;
  const fragment = `
 uniform sampler2D colorMap,ironMap,bark,slate,lampDepth;
 uniform float t,lit,heat,wound,dissolve,bleach,awake,siren,shadowOn,shadowMode,shadowTexel;
 uniform vec3 bo,bd,spark,scar,pulse;
 uniform mat4 lampView;
 varying vec3 W,N,P;
 varying vec2 st;
 varying float part;
 float visibility(vec3 n,float d){
   if(shadowOn<.5)return 1.;
   vec4 a=lampView*vec4(W+n*(.0047+.0019*d),1.);
   vec3 q=.5+.5*a.xyz/max(.01,a.w);
   if(q.z>=1.||min(q.x,q.y)<.001||max(q.x,q.y)>.999)return 1.;
   float ref=q.z-.000038-.00012/(1.+d*d);
   float v=0.;
   if(shadowMode<1.5){
     v+=step(ref,textureLod(lampDepth,q.xy,0.).r);
     v+=step(ref,textureLod(lampDepth,q.xy+vec2(shadowTexel,0.),0.).r);
     v+=step(ref,textureLod(lampDepth,q.xy-vec2(shadowTexel,0.),0.).r);
     v+=step(ref,textureLod(lampDepth,q.xy+vec2(0.,shadowTexel),0.).r);
     v+=step(ref,textureLod(lampDepth,q.xy-vec2(0.,shadowTexel),0.).r);
     return .067+v*(.933/5.);
   }
   for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
     float z=textureLod(lampDepth,q.xy+vec2(float(x),float(y))*shadowTexel,0.).r;
     v+=step(ref,z);
   }
   return .067+v*(.933/9.);
 }
 float spec(vec3 n,vec3 l,vec3 v,float r){
   float h=max(0.,dot(n,normalize(l+v)));
   return pow(h,r);
 }
 void main(){
   vec3 n=normalize(N),v=normalize(cameraPosition-W);
   if(dot(n,v)<0.)n=-n;
   vec3 lamp=bo-W;
   float d=max(.025,length(lamp));
   vec3 L=lamp/d;
   float litCone=-dot(L,bd);
   float beam=lit*(smoothstep(.935,.995,litCone)+1.52*smoothstep(.981,.999,litCone))/(.67+.024*d*d);
   if(beam>.002)beam*=visibility(n,d);
   float metal=part>.5&&part<1.5?1.:0.;
   vec3 raw=texture2D(colorMap,st).rgb;
   #if GUEST == 2
     raw=mix(raw,texture2D(ironMap,st).rgb,metal);
   #endif
   vec2 q=P.xz+P.yy*vec2(.456,.224);
   q+=vec2(.026,.031)*sin(16.4*P.zy+P.xx*1.1);
   vec3 pores=texture2D(slate,q*vec2(3.5,1.81)).rgb;
   float scuff=texture2D(bark,q*vec2(2.14,.88)).g;
   float dust=texture2D(slate,q*vec2(8.31,5.2)).b;
   float grain=.52*scuff+.23*pores.r+.25*dust;
   float edge=.80+.39*grain+.046*P.z-dissolve*1.46;
   if(edge<.001)discard;
   float grey=dot(raw,vec3(.25,.54,.21));
   float pits=smoothstep(.24,.81,grain);
   float ridge=sin(164.*P.z+59.*P.y+22.*scuff+8.*P.x);
   vec3 base;
   float gloss,wet,relief=0.;
   #if GUEST == 0
     // Its colour map contains baked turquoise reflections. Separate those
     // from the much smaller, moving glints of the lamp.
     vec3 dye=mix(raw,vec3(grey),.72);
     base=(.072+pow(dye,vec3(1.39))*.71)*vec3(1.,.786,.644);
     base*=mix(vec3(.62,.425,.327),vec3(1.12,1.07,1.01),pits);
     float stitches=smoothstep(.73,.86,scuff+.12*ridge);
     base*=vec3(1.)-stitches*vec3(.218,.377,.433);
     // The hood and the folded restraint are wet woven fabric. Bias
     // tension lines towards the sewn join and the two trapped elbows.
     float jacket=smoothstep(1.01,1.13,P.z);
     float hood=smoothstep(1.64,1.695,P.z);
     float seam=P.x-.001-.364*(P.z-1.804)-.007*sin(48.*P.z);
     float line=abs(seam)*hood+(1.-hood)*abs(P.x+.09-.237*(P.z-1.45));
     float stitchPull=exp(-line*21.)*smoothstep(.0,.052,-P.y);
     float taper=.32+.68*smoothstep(.13,.65,pores.g);
     float turn=P.z+.029*sin(P.x*14.+1.6*P.z+4.*P.y)+.021*cos(P.y*23.-7.*P.z);
     float fold=.5+.5*sin(131.*turn+1.79*sin(turn*56.)+.71*sin(31.2*P.x+5.*P.y)+1.33*scuff);
     float welt=pow(fold,5.)*taper*mix(1.,.45,hood);
     float thread=stitchPull*sin(445.*P.z+86.*line+.5*ridge);
     float weave=sin(1545.*(P.z-.236*P.x))*sin(1459.*(P.x+.22*P.z))*(1.-smoothstep(.0004,.002,length(fwidth(P))));
     relief=jacket*(.0029*welt+.0012*thread+.0002*weave-.0026*stitchPull);
     base*=mix(vec3(1.),vec3(1.16,1.09,.97)*(.97+.082*thread+.051*weave+.393*welt-.52*stitchPull),jacket);
     base=mix(base,vec3(.39,.31,.263)*(.51+.47*pits+.71*welt-.45*stitchPull),.38*hood);
     wet=.027+.052*(1.-grey)+.035*pits+.053*welt;
     gloss=49.+95.*scuff;
   #elif GUEST == 1
     // Both original maps share one atlas. Keep the seams in bind space:
     // coarse wrappings on the hood, finer worn cloth below, honed steel.
     float hood=smoothstep(1.49,1.65,P.z);
     float grainLine=P.z+.018*sin(P.x*21.+P.y*12.)+.012*scuff;
     float linen=pow(.5+.5*cos(182.*grainLine+2.5*P.x+2.1*pores.g),4.);
     float patina=smoothstep(.19,.83,.33*scuff+.27*grey+.4*pores.r);
     vec3 dye=mix(raw,vec3(grey),.21);
     base=pow(dye,vec3(1.36))*(.88+.39*pits)+vec3(.051,.036,.029);
     float leather=smoothstep(.189,.306,abs(P.x))*(1.-metal);
     base+=vec3(.074,.061,.054)*leather*(.47+.8*pits);
     base*=1.+.085*linen*hood;
     base=mix(base,mix(vec3(.059,.045,.032)+raw*.38,vec3(.27,.314,.33),patina),metal);
     relief=(1.-metal)*(.0016*linen*hood+.0012*grey+.00031*ridge);
     wet=mix(.024+.047*pits+.015*hood,.25,metal);
     gloss=mix(39.+47.*pits,109.+41.*patina,metal);
   #else
     base=pow(raw,vec3(1.48))*vec3(.93,1.07,1.24)+vec3(.056,.036,.029);
     base=mix(base,vec3(.098,.092,.087)+.36*raw,metal*.68);
     wet=mix(.038+.048*pits,.217,metal);
     gloss=mix(48.,92.+86.*pits,metal);
   #endif
   // Local fixtures modelled in Blender. Palette indices are constant
   // per triangle, even at UV seams. No second material or draw call.
   float gold=0.,edgeLight=0.;
   #if GUEST == 1
     edgeLight=metal*(.36+.33*pits);
   #endif
   if(part>1.5){
      float k=floor(part+.5);relief=0.;
      float patina=smoothstep(.21,.83,.51*grain+.49*pores.g);
      if(k<2.5){base=vec3(.109,.064,.042)*(.44+.65*pits);wet=.02;gloss=24.;}
      else if(k<3.5){
        gold=1.;metal=.85;
        base=mix(vec3(.174,.096,.032),vec3(.78,.478,.133),.48+.52*patina);
        base*=.81+.24*pits;wet=.33;gloss=77.;
      }else if(k<4.5){base=vec3(.009,.045,.033);metal=.22;wet=.073;gloss=132.;}
      else if(k<5.5){base=vec3(.498,.351,.218)*(.55+.57*pits+.126*ridge);wet=.071;gloss=91.;}
      else if(k<6.5){base=vec3(.028,.008,.007)*(.39+1.12*pits);wet=.027;gloss=84.;}
      else if(k<7.5){base=vec3(.249,.115,.082)*(.25+1.19*pits)*(.71+.43*patina+.13*ridge);wet=.042+.058*pits;gloss=69.;}
      else if(k<8.5){base=vec3(.048,.027,.022)*(.77+.64*pits);wet=.157;gloss=92.;}
      else if(k<9.5){
        base=vec3(.246,.335,.349)*(.38+.94*pits);metal=1.;edgeLight=.68+.22*pits;wet=.385;gloss=127.;
      }else if(k<10.5){base=vec3(.079,.058,.044)*(.56+.73*pits);metal=.91;wet=.161;gloss=122.;}
      else if(k<11.5){base=vec3(.185,.051,.029)*(.44+.89*pits);wet=.095;gloss=84.;}
      else {base=vec3(.42,.284,.148)*(.59+.67*grain);wet=.021;gloss=19.;}
      grey=dot(base,vec3(.25,.54,.21));
   }
   vec3 dx=dFdx(W),dy=dFdy(W);
   vec3 mx=cross(dy,n),my=cross(n,dx);
   float det=dot(dx,mx);
   float h=relief+(.4*pores.r+.3*scuff+.25*dust+.24*grey)*mix(.0027,.00072,metal);
   vec3 g=(dFdx(h)*mx+dFdy(h)*my)*sign(det)/max(abs(det),.0000001);
   n=normalize(n-g/(1.+length(g))*.69);
   vec3 side=normalize(vec3(.74,-.3,.66)),sky=normalize(vec3(-.4,.59,.83));
   float rim=pow(1.-max(.0,dot(n,v)),2.42);
   float up=.5+.5*n.z;
   float occlude=.56+.44*smoothstep(3.14,3.94,W.z);
   float above=.21+.79*max(.0,dot(n,sky));
   float raking=max(.0,dot(side,n));
   vec3 key=vec3(.395,.177,.076);
   vec3 blue=vec3(.145,.287,.462);
   float wrap=max(0.,(.14+dot(n,L))*.88);
   vec3 c=base*(vec3(.065,.074,.091)*(.41+.59*up)+.45*blue*above+key*raking*.53)*occlude;
   c+=blue*(.016+.127*above)*rim*(.5+.88*grain);
   c+=wet*spec(n,sky,v,27.)*blue*1.71;
   c+=wet*spec(n,side,v,gloss)*key*(1.65+metal);
   c*=.45*(.73+.27*awake);
   vec3 torch=vec3(.821,.838,.812)*beam;
   c+=torch*(base*(.75-.44*metal)*(.1+.9*wrap)+wet*spec(n,L,v,gloss)*(.41+1.3*pits));
   // Reflection of the high windows in sharpened steel and old brass.
   vec3 ray=reflect(-v,n);
   float win=pow(max(0.,.41+.59*dot(ray,sky)),9.)+pow(max(0.,.28+.72*dot(ray,side)),16.);
   c+=vec3(.64,.77,.94)*edgeLight*(.017+(.05+.27*win+.16*rim)*(.48+.32*beam));
   c+=vec3(1.,.616,.205)*gold*(.039+.21*win+.037*beam);
   c+=pulse*(.013+.044*rim)*siren*(.48+grain);
   c+=(base+.18)*vec3(1.,.42,.123)*heat*(.14+max(.0,dot(n,normalize(spark-W))))/(1.+.28*distance(W,spark));
   float tear=length(scar-W);
   float cut=1.-smoothstep(.014,.095,tear-.044*(grain-.46));
   c*=vec3(1.)-vec3(.53,.87,.93)*cut;
   c+=vec3(.84,.23,.052)*(wound*(.021+cut*.85)+1.-smoothstep(.0,.046,edge));
   c+=vec3(.063,.111,.175)*bleach*rim;
   gl_FragColor=vec4(c+.005*vec3(.31,.54,.81)*min(1.,d*d/147.),1.);
 }`;

  function make(ctx, cast, i) {
    const { T, root, V, uniforms } = ctx,
      r = cast.data[i];
    const s = surface(T, r),
      fit = fittings(T, r),
      bones = rig(T, r);
    const pulse = [
      V(0.74, 0.285, 0.096),
      V(0.72, 0.126, 0.039),
      V(0.272, 0.55, 0.79),
    ][i];
    const u = {
      ...uniforms,
      scar: { value: V(0, 0, -20) },
      wound: { value: 0 },
      dissolve: { value: 0 },
      bleach: { value: 0 },
      awake: { value: 0 },
      siren: { value: 0 },
      pulse: { value: pulse },
      colorMap: { value: cast.skins[[0, 1, 3][i]] },
      ironMap: { value: cast.skins[2] },
    };
    const mat = new T.ShaderMaterial({
      defines: { GUEST: i },
      uniforms: u,
      side: T.DoubleSide,
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    const actor = new T.Group(),
      mesh = new T.Mesh(s.geo, mat);
    actor.name = "Boreal • " + r.name;
    mesh.name = r.name;
    actor.add(mesh);
    root.add(actor);
    actor.visible = false;
    mesh.layers.enable(6);
    const shot = new T.Raycaster(),
      hits = [],
      ink = V();
    const head = [],
      heel = [[], []],
      used = new Uint8Array(r.rest.length / 3);
    // Use bind-space landmarks instead of height in the posed model: the
    // inverted face and the lowered hood remain critical while moving.
    const mark = new Uint8Array(r.map.length);
    for (let j = 0; j < mark.length; j++) {
      const x = abs(s.skin[j * 3]),
        z = s.skin[j * 3 + 2],
        m = r.metal[j];
      if (i === 0) mark[j] = z > 1.683 ? 1 : z < 1.005 ? 2 : 0;
      if (i === 1) {
        // Forearms cross the coat when the guard turns. Bind weights keep
        // each wound on the right part, even with a blade in front of a leg.
        const id = r.map[j];
        let arm = m === 1;
        if (id < r.ptr.length - 1)
          for (let n = r.ptr[id]; n < r.ptr[id + 1]; n++)
            arm ||= r.ids[n] >= 11;
        mark[j] = arm ? 3 : z > 1.586 ? 1 : z < 0.657 ? 2 : 0;
      }
      if (i === 2)
        mark[j] =
          m === 1 || m === 9 || m === 10
            ? 3
            : x < 0.145 && (z > 1.821 || z < 0.735)
              ? 1
              : 0;
      // Geometry is split at UV seams. Landmarks refer to the welded
      // deformation buffer and count each physical point only once.
      const idx = r.map[j];
      if (used[idx] || idx >= r.ptr.length - 1) continue;
      used[idx] = 1;
      if (mark[j] === 1 && (i !== 2 || z > 1.8)) head.push(idx * 3);
      if (i < 2 && z < 0.078) heel[s.skin[j * 3] > 0 ? 1 : 0].push(idx * 3);
    }
    const kinds = ["coat", "head", "legs", "arm"];
    function castRay(x, y, z, dx, dy, dz, limit) {
      if (!actor.visible || !mesh.visible) return;
      mesh.updateWorldMatrix(true, false);
      shot.ray.origin.set(QN.hallX + x, 190 + y, QN.hallZ + z);
      shot.ray.direction.set(dx, dy, dz);
      shot.far = limit;
      hits.length = 0;
      mesh.raycast(shot, hits);
      let best = null;
      for (let h of hits)
        if (h.distance > 0 && (!best || h.distance < best.distance)) best = h;
      if (!best) return;
      const { a, b, c } = best.face;
      const id = mark[b] === mark[c] ? b : a;
      return { range: best.distance, kind: kinds[mark[id]], vertex: id };
    }
    const local = V(),
      gap = [1, 1];
    const headAt = [0, 0, 0],
      feet = [0, 0, 0, 0, 0, 0];
    // Hold a pose only when the attack is interrupted. Normal strides and
    // blade arcs stay in phase with their sound and damage windows.
    let prev = null,
      charged = false,
      attacking = false,
      alive = false,
      flinched = false;
    let transition = -1,
      span = 0,
      prevClock = -1,
      published = false,
      prevX = NaN,
      prevY = NaN,
      prevYaw = NaN,
      prevHit = -1,
      prevAlert = -1,
      prevAttack = -1,
      prevCharge = -1,
      prevStagger = -1,
      from;
    function landmark(indices, out, base = 0) {
      let x = 0,
        y = 0,
        z = 0;
      for (let k of indices) {
        x += s.v[k];
        y += s.v[k + 1];
        z += s.v[k + 2];
      }
      local
        .set(x, y, z)
        .multiplyScalar(1 / indices.length)
        .applyMatrix4(actor.matrix);
      out[base] = local.x;
      out[base + 1] = local.y;
      out[base + 2] = local.z;
    }
    // A doorway is narrower than the unfolded weapon. Measure the wall on
    // each side and tuck the strut as it clears a jamb.
    function protect(g) {
      const u = cos(g.yaw),
        v = sin(g.yaw);
      for (let k = 0; k < 2; k++) {
        const q = k === 0 ? 1 : -1;
        const a = NightShift.trace(
          g.x,
          g.y,
          0.61,
          q * u,
          -q * v,
          0,
          0,
          1.32,
        ).dist;
        const b = NightShift.trace(
          g.x + 0.25 * v,
          g.y + 0.25 * u,
          1.1,
          q * u,
          -q * v,
          0,
          0,
          1.32,
        ).dist;
        gap[k] = ramp(min(a, b), 0.29, 1.05);
      }
    }
    // The solver runs at 60 Hz. Never advance an animation from the draw
    // clock, which may be paused or replaying the same frame.
    function update(g, w, near) {
      actor.visible = near && g.death < 2.25;
      if (!actor.visible) {
        g.cast = null;
        g.focus = null;
        exhale.visible = false;
        prev = null;
        published = false;
        return false;
      }
      const clock = g.clock + g.death;
      if (g.death >= 1.67) {
        mesh.visible = false;
        mesh.layers.disable(6);
        g.cast = null;
        g.focus = null;
        exhale.visible = false;
        u.dissolve.value = ramp(g.death, 0.17, 2.03);
        storm.visible = true;
        storm.material.uniforms.clock.value = clock;
        prev = g;
        prevClock = clock;
        return false;
      }
      if (prev !== g || clock < prevClock || clock - prevClock > 0.24)
        transition = -1;
      else if (
        (alive && g.death) ||
        (attacking && !g.attack) ||
        (charged && !g.charge) ||
        (!flinched && g.hit > 0.68)
      ) {
        transition = clock;
        span = g.death ? 0.19 : charged ? 0.129 : 0.088;
        from ??= new Float32Array(s.v.length);
        from.set(s.v);
      }
      const sleeping = !g.active && !g.death && !w.reel && published;
      const dirty =
        !published ||
        prev !== g ||
        (!sleeping && clock !== prevClock) ||
        g.x !== prevX ||
        g.y !== prevY ||
        g.yaw !== prevYaw ||
        g.hit !== prevHit ||
        g.alert !== prevAlert ||
        g.attack !== prevAttack ||
        g.charge !== prevCharge ||
        g.stagger !== prevStagger;
      prevClock = clock;
      prev = g;
      prevX = g.x;
      prevY = g.y;
      prevYaw = g.yaw;
      prevHit = g.hit;
      prevAlert = g.alert;
      prevAttack = g.attack;
      prevCharge = g.charge;
      prevStagger = g.stagger;
      charged = !!g.charge;
      attacking = !!g.attack;
      alive = !g.death;
      flinched = g.hit > 0.68;
      const rouse = ramp(g.alert, 0.04, 1.14),
        rage = g.attack
          ? ramp(g.attack, 0, 0.3) * (1 - ramp(g.attack - g.wind, 0, 0.28))
          : ramp(g.charge, 0, 0.92);
      const f = g.clock;
      if (dirty) {
        actor.rotation.z = PI - g.yaw;
        actor.scale.setScalar(i === 0 ? 1.038 : i === 2 ? 0.834 : 1);
        actor.position.set(g.x, g.y, 0.013);
        if (i === 0) bones.bound(g);
        else {
          protect(g);
          if (i === 1) bones.missionary(g, gap);
          else bones.pendulum(g, gap);
        }
        bones.deform(s.v);
        fit(s.v, g);
        if (transition >= 0) {
          const weight = ramp(clock - transition, 0, span);
          if (weight < 1)
            for (let k = 0; k < s.v.length; k++)
              s.v[k] = lerp(from[k], s.v[k], weight);
          else transition = -1;
        }
        let z = 3;
        for (let k = 2; k < s.v.length; k += 3) z = min(z, s.v[k]);
        if (i < 2) actor.position.z -= z * actor.scale.z;
        else if (z < 0.02) actor.position.z += (0.02 - z) * actor.scale.z;
        actor.updateMatrix();
        s.publish();
        published = true;
        landmark(head, headAt);
        if (i < 2) {
          landmark(heel[0], feet);
          landmark(heel[1], feet, 3);
        }
      }
      mesh.visible = true;
      if (g.death > 1.38) mesh.layers.disable(6);
      else mesh.layers.enable(6);
      if (g.impact) {
        if (g.contact != null) {
          ink
            .fromArray(s.pos, g.contact * 3)
            .applyMatrix4(actor.matrix)
            .add(root.position);
          u.scar.value.copy(ink);
        } else
          u.scar.value.set(
            QN.hallX + g.x + g.impact[0],
            190 + g.y + g.impact[1],
            QN.hallZ + g.impact[2],
          );
      } else u.scar.value.set(0, 0, -20);
      g.focus = headAt;
      g.cast = castRay;
      if (i < 2) g.feet = feet;
      u.awake.value = rouse;
      u.wound.value = g.hit * (w.flashes ? 0.21 : 1);
      u.dissolve.value = ramp(g.death, 0.17, 2.03);
      u.bleach.value = g.bleach + 0.53 * g.stagger;
      u.siren.value = rage;
      storm.visible = !!g.death;
      storm.material.uniforms.clock.value = f + g.death;
      exhale.visible = i === 0 && !g.death && g.attack > g.wind * 0.616;
      if (exhale.visible) {
        const [start, count] = r.details.at(-1);
        // Place the emission on the centre thread of the seam, after the
        // forward snap, instead of emitting it inside the head.
        exhale.position
          .fromArray(s.v, (start + count / 2) * 3)
          .applyMatrix4(actor.matrix);
        exhale.rotation.z = PI - g.yaw;
        spray.uniforms.elapsed.value = g.attack - g.wind * 0.616;
      }
      return dirty;
    }

    let seed = 817 + i * 211;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const particles = new T.BufferGeometry();
    particles.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Array.from({ length: 900 }, () => [
          random(),
          random(),
          random(),
        ]).flat(),
        3,
      ),
    );
    const storm = new T.Points(
      particles,
      new T.ShaderMaterial({
        uniforms: { ...u, clock: { value: 0 } },
        depthWrite: false,
        transparent: true,
        vertexShader: `uniform float t,dissolve,awake,clock;varying float a,b;
       void main(){
         float age=fract(position.z+.18*clock*(1.4+position.y));
         float angle=6.28*position.x+age*2.3+.91*position.y;
         float r=.113+position.y*.29+.084*sin(6.*age)+dissolve*(.16+position.y*.82);
         vec3 p=vec3(cos(angle)*r,sin(angle)*r*.76,age*2.19+dissolve*(1.95*position.y-.13));
         vec4 v=modelViewMatrix*vec4(p,1.);
         gl_Position=projectionMatrix*v;
         gl_PointSize=clamp((2.4+position.x*11.+dissolve*13.)/max(.11,-v.z),1.,16.);
         a=(.68+.27*position.y)*sin(3.14159*age)*(1.-smoothstep(.39,1.,dissolve))*(.13+awake*.56+dissolve);
         b=step(.875-.17*dissolve,position.y)*(.63+.31*sin(t*6.+angle));
       }`,
        fragmentShader: `uniform vec3 pulse;varying float a,b;void main(){
       vec2 q=gl_PointCoord-.5;
       gl_FragColor=vec4(mix(vec3(.003,.004,.006),pulse,b),a*(1.-smoothstep(.12,.51,length(q*vec2(1.52,1.)))));
     }`,
      }),
    );
    storm.frustumCulled = false;
    actor.add(storm);
    let exhale = { visible: false },
      spray;
    if (i === 0) {
      spray = new T.ShaderMaterial({
        uniforms: { elapsed: { value: 0 } },
        depthWrite: false,
        transparent: true,
        vertexShader: `uniform float elapsed; varying float a,b;
       void main(){
         // Short continuous emission. A veil of mist carries sparse, darker
         // droplets with more inertia and a steeper arc.
         b=step(.79,position.y);
         float u=elapsed-position.x*.348;
         float t=clamp(u*(2.04+.52*position.z+.31*b),0.,1.);
         float angle=position.z*6.283+u*(.25+position.x);
         float r=(.014+.21*t)*sqrt(fract(position.y*12.));
         vec3 mist=vec3(r*cos(angle),-.029-t*(1.76+.34*position.y),r*sin(angle)-t*t*(.19+.43*b));
         vec4 p=modelViewMatrix*vec4(mist,1.);
         gl_Position=projectionMatrix*p;
         float size=mix(5.+position.y*5.+35.*t,1.+4.8*position.z,b);
         gl_PointSize=clamp(size/max(.21,-p.z),1.,51.);
         a=smoothstep(.0,.048,t)*(1.-smoothstep(.31,1.,t))*mix(.074,.41,b)*(.72+.28*position.z);
       }`,
        fragmentShader: `varying float a,b;void main(){
         vec2 uv=gl_PointCoord-.5;
         float edge=length(uv*vec2(1.+b*.71,1.));
         gl_FragColor=vec4(mix(vec3(.19,.143,.091),vec3(.151,.059,.023),b),a*(1.-smoothstep(.025,.5,edge)));
       }`,
      });
      exhale = new T.Points(particles, spray);
      exhale.frustumCulled = false;
      exhale.visible = false;
      root.add(exhale);
    }
    return { update };
  }
  return { read, make };
})();
export { Inhabitants };
