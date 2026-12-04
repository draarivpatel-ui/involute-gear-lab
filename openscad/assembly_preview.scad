include <involute_gear_lib.scad>

// Non-printing assembly preview. Individual part files remain print-oriented
// with their bases on z=0; this preview lifts the meshing gears onto the pins.
assembly_check();

color("steelblue") translate([0,0,carrier_thickness]) internal_ring_gear(zr,gear_thickness,ring_outer_radius);
color("gold") translate([0,0,carrier_thickness]) external_involute_gear(zs,gear_thickness,sun_bore_radius);
color("seagreen") planet_carrier_3pin(zs,zp,nplanets);

center_distance=pitch_radius(zs)+pitch_radius(zp);
for(i=[0:nplanets-1])
  rotate([0,0,360*i/nplanets])
    translate([center_distance,0,carrier_thickness])
      rotate([0,0,180/zp])
        color("plum") external_involute_gear(zp,gear_thickness,planet_bore_radius);
