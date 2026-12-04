# Draft Instructables Guide: InvoluteGearLab

**Working title:** InvoluteGearLab — Exact Involute Epicyclic Planetary Gear-Ratio CAD Kit  
**Contest target:** Instructables “Made with Math” contest, deadline January 25, 2027  
**Documentation status:** Draft CAD/CAM instructions only. This text intentionally avoids fabricated physical-print claims.

> Honesty note for any future publication: the current project evidence is mathematical verification, generated CAD geometry, deterministic STL validation, and browser-based CAD-style animation. Do not state or imply that parts were physically printed, assembled, measured, photographed, or operated unless that actually happens later and real project-specific evidence is added.

## 1. Project summary

InvoluteGearLab is a parametric planetary gear demonstrator designed around exact integer tooth relationships and exact involute gear geometry. The default design uses a 12-tooth sun, three 12-tooth planets, and a 36-tooth internal ring. These values satisfy both planetary assembly rules:

```text
Z_ring = Z_sun + 2 Z_planet
36 = 12 + 2(12)

(Z_sun + Z_ring) mod N_planets = 0
(12 + 36) mod 3 = 0
```

The kit includes:

- a parametric exact-involute sun gear;
- a parametric exact-involute planet gear;
- an internal ring gear sized for a 180 mm-square printer bed;
- a three-pin planet carrier;
- a local interactive browser model that animates the three canonical planetary operating modes;
- deterministic binary STL and SVG generators;
- automated tests for the equations, geometry, clearances, mesh closure, and deterministic export.

## 2. Math first: the involute

For module `m`, tooth count `Z`, and pressure angle `alpha`, the pitch radius is:

```text
r_p = m Z / 2
```

For the default sun and planet:

```text
r_p = 4 mm * 12 / 2 = 24 mm
```

The involute is unwrapped from the base circle. With `alpha = 20°`:

```text
r_b = r_p cos(alpha)
r_b = 24 cos(20°) = 22.552622898861802 mm
```

A point on an involute parameterized by roll angle `t` is:

```text
x(t) = r_b (cos t + t sin t)
y(t) = r_b (sin t - t cos t)
```

Its radius satisfies the exact relation:

```text
|p(t)| = r_b sqrt(1 + t^2)
```

The automated tests check this identity numerically.

## 3. Math second: the Willis equation

For a simple planetary train, the sun speed `omega_s`, ring speed `omega_r`, and carrier speed `omega_c` obey:

```text
omega_s Z_s + omega_r Z_r = omega_c (Z_s + Z_r)
```

The project uses this equation rather than a visual approximation. It is tested in all three modes.

### Mode A — ring fixed

Set `omega_r = 0`:

```text
omega_c = omega_s Z_s / (Z_s + Z_r)
omega_c = omega_s * 12 / 48 = omega_s / 4
```

Speed ratio sun to carrier: `+1/4`. Ignoring losses, ideal torque multiplication is `4:1`.

### Mode B — carrier fixed

Set `omega_c = 0`:

```text
omega_r = -omega_s Z_s / Z_r
omega_r = -omega_s * 12 / 36 = -omega_s / 3
```

The ring rotates opposite the sun. Speed ratio sun to ring: `-1/3`.

### Mode C — sun fixed

Set `omega_s = 0`:

```text
omega_c = omega_r Z_r / (Z_s + Z_r)
omega_c = omega_r * 36 / 48 = 3 omega_r / 4
```

Speed ratio ring to carrier: `+3/4`. Ignoring losses, ideal torque multiplication is `4/3`.

## 4. Design constraints

The default CAD parameters are:

| Parameter | Value |
|---|---:|
| Module | 4 mm |
| Pressure angle | 20° |
| Sun teeth | 12 |
| Planet teeth | 12 |
| Ring teeth | 36 |
| Planet count | 3 |
| Gear thickness | 8 mm |
| Carrier plate thickness | 6 mm |
| Pin radius | 5 mm |
| Sun bore radius | 5.4 mm |
| Planet bore radius | 5.4 mm |
| Pin height | 18 mm |
| Ring outer radius | 86 mm |
| Ring outer diameter | 172 mm |
| Carrier radius | 58 mm |
| FDM backlash allowance | 0.40 mm |
| Minimum design clearance target | 0.35 mm |
| Minimum structural wall target | 2.4 mm |

The ring radial wall is `9 mm`, and the carrier rim wall is `5 mm`; both are greater than the `2.4 mm` structural target. The largest part is the ring at `172 mm` across, within a `180 x 180 mm` bed. Planet bores are sized with `0.40 mm` radial clearance around the carrier pins, matching the tooth-backlash allowance.

A standard unmodified 20° full-depth 12-tooth gear is below the classical cutter-undercut limit, and the software still reports that reference warning. This printed demonstrator nevertheless uses zero profile shift: positive profile shift thickens the sun and planet teeth while leaving the fixed planetary center distances inconsistent, producing rigid tooth overlap in the assembled pose. Additive manufacturing can reproduce the exact unshifted involute solid directly, so cutter undercut is informational here rather than a fabrication constraint.

The carrier plate has a `10.8 mm` central clearance bore. A separate nominal `10 mm` shaft can therefore pass through the carrier and drive the sun while the carrier rotates independently with approximately `0.40 mm` radial clearance.

## 5. Contact ratio

For the external sun/planet mesh, the transverse contact ratio is computed from the line of action:

```text
CR = (sqrt(r_a1^2 - r_b1^2) + sqrt(r_a2^2 - r_b2^2) - a sin(alpha)) / (pi m cos(alpha))
```

With the default geometry the external sun/planet value is approximately `1.42034`, above the `1.2` design threshold. The internal planet/ring mesh uses the corresponding internal-tangency line-of-action expression and evaluates to approximately `2.21864`. These are calculated CAD geometry results, not physical performance measurements.

For internal ring teeth, the involute terms reverse sign because the tooth widens outward. The generator solves that monotonic half-angle equation by deterministic bisection, producing an exact involute flank envelope rather than a sinusoidal or cosmetic tooth shape.

## 6. Generate the CAD artifacts

From the project root, run:

```sh
node bin/generate.js
```

This writes deterministic binary STLs for:

- `stl/sun_gear.stl`
- `stl/planet_gear.stl`
- `stl/internal_ring_gear.stl`
- `stl/planet_carrier_3pin.stl`

It also writes SVG templates and a machine-readable manifest. The binary STL validator checks exact file length, edge pairing, positive signed volume, degenerate triangle count, and bounding-box size.

## 7. Run the test suite

```sh
node --test
```

The tests verify:

1. `Z_ring = Z_sun + 2Z_planet`;
2. `(Z_sun + Z_ring) mod N_planets = 0`;
3. the Willis equation in all three operating modes;
4. exact mode ratios for the default tooth counts;
5. the involute base-circle equation;
6. the involute polar radius identity;
7. contact ratio greater than `1.2`;
8. the informational cutter-undercut calculation without treating it as an FDM gate;
9. zero assembled sun/planet and planet/ring XY interference with positive backlash clearance;
10. clearance, wall thickness, and bed bounds;
11. deterministic SVG output;
12. watertight, positive-volume binary STL output.

## 8. Use the offline studio

Open `web/index.html` in a browser. The page is local-only and does not use a CDN or network service. Select one of the three modes:

- ring fixed;
- carrier fixed;
- sun fixed.

The studio displays the exact speed and ideal torque ratios, shows the Willis residual, animates the gear members, and exports STL or SVG geometry.

## 9. OpenSCAD path

The `openscad/` directory contains parametric source files for each part. The JavaScript generator is the reference implementation for the committed STL artifacts; the OpenSCAD files are provided for CAD users who want an editable parametric path.

## 10. Print-preparation checklist, without physical claims

If a reader chooses to fabricate the design, they should treat these as print-preparation considerations rather than validated instructions:

- inspect mesh repair and orientation in a slicer;
- confirm that the printer bed is at least 180 mm square;
- preserve the designed backlash rather than scaling the parts;
- print one sun, three planets, one ring, and one carrier;
- supply a straight nominal `10 mm` shaft or dowel for the sun input if assembling the mechanism;
- inspect pin fit, center-shaft fit, and tooth engagement before attempting powered operation;
- use a manual demonstrator first rather than attaching a motor;
- do not use the mechanism for load-bearing or safety-critical work.

Because no physical print evidence currently exists in this project record, a published guide must use conditional language such as “inspect,” “if printing,” and “before assembly,” never retrospective completed-outcome claims.

## 11. Suggested Instructables structure

1. **Introduction:** planetary gears as three machines in one.
2. **The two assembly equations.**
3. **The involute curve and why constant pressure angle matters.**
4. **Willis equation derivation.**
5. **CAD generation and validation.**
6. **Offline interactive studio.**
7. **STL/SVG export workflow.**
8. **Optional fabrication checklist with honest evidence separation.**
9. **Ideas for extensions:** tooth-count sweeps, compound planets, laser-cut templates, classroom worksheets.

## 12. Publication honesty checklist

Before any future submission:

- [ ] Replace generic diagrams with genuinely generated project CAD renders.
- [ ] Add only real, project-specific images or measurements.
- [ ] Do not use stock photos as evidence.
- [ ] Do not invent print times, filament mass, tolerances, wear, torque, or noise measurements.
- [ ] If physical printing remains untested, say so plainly.
- [ ] Remove names, emails, usernames, machine paths, and other personal information.
- [ ] Keep all file references repository-relative.
- [ ] Confirm contest rules and deadline directly before submitting.
