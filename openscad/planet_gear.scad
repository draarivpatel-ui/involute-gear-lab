include <involute_gear_lib.scad>

// Printable planet gear. Print one copy per planet (three by default).
assembly_check();
external_involute_gear(zp,gear_thickness,planet_bore_radius);
