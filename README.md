# InvoluteGearLab

**Exact Involute Epicyclic Planetary Gear-Ratio CAD Kit** — a zero-dependency, local-only parametric CAD and interactive mathematics project.

The default demonstrator uses:

- Sun teeth `Z_s = 12`
- Planet teeth `Z_p = 12`
- Ring teeth `Z_r = 36`
- Planets `N = 3`
- Module `m = 4 mm`
- Pressure angle `20°`
- FDM tooth backlash/clearance `0.40 mm` (minimum target `0.35 mm`)

It satisfies the exact assembly constraints:

```text
Z_ring = Z_sun + 2 * Z_planet
36     = 12    + 2 * 12

(Z_sun + Z_ring) mod N_planets = 0
(12    + 36)     mod 3         = 0
```

## Contents

- `src/gear-core.js` — exact involute geometry, assembly validation, undercut/contact-ratio checks, and Willis planetary kinematics.
- `src/stl.js` — deterministic binary STL writer and mesh validator.
- `src/svg.js` — deterministic SVG template writer.
- `bin/generate.js` — generates committed STL/SVG artifacts and `manifest.json`.
- `openscad/` — parametric OpenSCAD source for the sun gear, planet gear, internal ring gear, three-pin carrier, and a non-printing assembly preview.
- `web/index.html` — offline Canvas studio for all three planetary operating modes, with STL/SVG export.
- `test/` — deterministic `node --test` suite.
- `stl/` — generated watertight binary STL artifacts.
- `svg/` — generated SVG gear templates.
- `INSTRUCTABLES_GUIDE.md` — CAD-honest draft guide for the Made with Math contest.

## Quick start

Requires Node.js 18 or newer. There are no npm dependencies.

```sh
node bin/generate.js
node --test
```

or:

```sh
npm run verify
```

No install step is needed because `dependencies` and `devDependencies` are empty.

## Interactive studio

Open `web/index.html` directly in a browser. The page is intentionally local-only: it uses no CDN, network service, account, or runtime package. It animates:

1. **Ring fixed:** sun input, carrier output; speed ratio `+1/4`, ideal torque ratio `4`.
2. **Carrier fixed:** sun input, ring output; speed ratio `-1/3` for the default tooth counts.
3. **Sun fixed:** ring input, carrier output; speed ratio `+3/4`, ideal torque ratio `4/3`.

## Willis equation

The core verifies the exact epicyclic constraint:

```text
omega_s * Z_s + omega_r * Z_r = omega_c * (Z_s + Z_r)
```

Planet spin is derived in the carrier-relative frame:

```text
omega_p = omega_c - (Z_s / Z_p) * (omega_s - omega_c)
```

## Geometry and manufacturing bounds

- Involute base circle: `r_b = r_p cos(20°)`.
- Default sun/planet pitch radius: `4 * 12 / 2 = 24 mm`.
- Default base radius: `24 cos(20°) = 22.552622898861802 mm`.
- External sun/planet contact ratio: approximately `1.42034`, exceeding `1.2`.
- Internal planet/ring contact ratio: approximately `2.21864`, also exceeding `1.2`.
- Internal ring flanks use the reversed-sign internal-involute half-angle relation and are inverted deterministically to form the polar tooth envelope.
- The gears use zero profile shift so the sun/planet and planet/ring center distances remain mutually consistent in the printed planetary assembly. A classical 12-tooth cutter-undercut warning is still reported as reference information, but it is not an FDM manufacturability constraint because these exact involute solids are printed rather than gear-cut.
- Ring outer diameter: `172 mm`, fitting within a `180 x 180 mm` bed.
- Carrier diameter: `116 mm`.
- Ring radial wall: `9 mm`; carrier rim wall: `5 mm`; both exceed `2.4 mm`.
- Sun and planet center bores: `10.8 mm` diameter. The planet/pin radial fit clearance is `0.40 mm` against the `5 mm` pin radius. The carrier plate has a matching central clearance bore so a separate nominal `10 mm` sun shaft can pass through it and rotate independently.

## STL validation

Generated binary STLs are checked for:

- exactly correct binary STL byte count;
- deterministic output;
- watertight edge pairing;
- positive signed volume;
- no degenerate triangles;
- bed dimensions within `180 x 180 mm`.

The carrier is represented as closed overlapping solid components (base disc plus three pins), a common slicer-friendly CAD export style. The edge-pairing validation treats the output as a closed binary STL, but it is not a claim of a boolean-perfect union in every external CAD kernel.

## OpenSCAD

The `.scad` files are parametric. If OpenSCAD is installed, open the files in `openscad/` and adjust the variables at the top of `involute_gear_lib.scad`. The JavaScript generator is the reference implementation used for the committed binary STL artifacts and tests.

## Contest documentation

See `INSTRUCTABLES_GUIDE.md`. That draft deliberately uses CAD-render-only language and does not claim that a physical object was printed or tested.
