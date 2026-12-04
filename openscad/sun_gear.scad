include <involute_gear_lib.scad>

// Printable sun gear: Z=12, module=4, 20 degree pressure angle.
assembly_check();
external_involute_gear(zs,gear_thickness,sun_bore_radius);
