// InvoluteGearLab parametric OpenSCAD library.
// Units: millimetres. Angles in OpenSCAD trigonometric functions are degrees.

// Planetary defaults satisfying Zr = Zs + 2Zp and (Zs+Zr) % N == 0.
zs = 12;
zp = 12;
zr = 36;
nplanets = 3;
gear_module = 4;
pressure_angle = 20;
profile_shift = 0;
backlash = 0.40;
gear_thickness = 8;
carrier_thickness = 6;
carrier_radius = 58;
pin_radius = 5;
sun_bore_radius = 5.4;
planet_bore_radius = 5.4;
pin_height = 18;
ring_outer_radius = 86;

function pitch_radius(z) = gear_module*z/2;
function base_radius(z) = pitch_radius(z)*cos(pressure_angle);
function root_radius(z) = pitch_radius(z)-gear_module*(1.25-profile_shift);
function tip_radius(z) = pitch_radius(z)+gear_module;
function invdeg(a) = (tan(a)-a*PI/180)*180/PI;
function polar(r,a) = [r*cos(a), r*sin(a)];
function smooth01(x) = x*x*(3-2*x);

// Exact involute half-thickness angle for a full-depth tooth.  The backlash
// term thins the tooth at the pitch circle by the selected FDM clearance.
function involute_half_angle(r,z) =
  let(rp=pitch_radius(z), rb=base_radius(z), start=max(rb,root_radius(z)), rr=max(r,start))
  90/z + 2*profile_shift*tan(pressure_angle)*180/(PI*z) + invdeg(pressure_angle) - (rr > rb ? invdeg(acos(rb/rr)) : 0) - backlash*90/(PI*rp);

function involute_flank(z,r0,r1,n,sgn) =
  [ for(i=[0:n]) let(r=r0+(r1-r0)*i/n) polar(r,sgn*involute_half_angle(r,z)) ];

function involute_tip_arc(z,n) =
  let(h=involute_half_angle(tip_radius(z),z))
  [ for(i=[1:n]) polar(tip_radius(z),-h+2*h*i/n) ];

function involute_flank_reverse(z,r0,r1,n) =
  [ for(i=[0:n-1]) let(j=n-1-i,r=r0+(r1-r0)*j/n) polar(r,involute_half_angle(r,z)) ];

function involute_tooth_points(z,flank_n=10,tip_n=4) =
  let(start=max(base_radius(z),root_radius(z)), root=root_radius(z), tip=tip_radius(z), rh=min(180/z-0.001,involute_half_angle(start,z)+0.004*180/PI))
  concat(
    [polar(root,-rh)],
    involute_flank(z,start,tip,flank_n,-1),
    involute_tip_arc(z,tip_n),
    involute_flank_reverse(z,start,tip,flank_n),
    [polar(root,rh)]
  );

module external_involute_gear(z,thickness=gear_thickness,bore_radius=5.4) {
  color("gold")
  difference() {
    union() {
      cylinder(h=thickness,r=root_radius(z),$fn=160);
      for(i=[0:z-1])
        rotate([0,0,360*i/z])
          linear_extrude(height=thickness)
            polygon(points=involute_tooth_points(z));
    }
    translate([0,0,-0.1])
      cylinder(h=thickness+0.2,r=bore_radius,$fn=96);
  }
}

// Internal involute teeth use reversed involute signs: ring teeth widen as
// radius increases outward.  The polar envelope is exact; recursion is only a
// deterministic bisection inversion of the monotonic half-angle equation.
function internal_half_angle(r,z) =
  let(rp=pitch_radius(z),rb=base_radius(z))
  90/z - invdeg(pressure_angle) + invdeg(acos(rb/r)) - backlash*90/(PI*rp);

function solve_internal_radius(z,u,lo,hi,n) =
  n <= 0 ? (lo+hi)/2 :
    let(mid=(lo+hi)/2)
    internal_half_angle(mid,z) < u ? solve_internal_radius(z,u,mid,hi,n-1) : solve_internal_radius(z,u,lo,mid,n-1);

function ring_envelope_points(z,tip_r,root_r,n=720) =
  [ for(i=[0:n-1])
    let(a=360*i/n,pitch=360/z,center=round(a/pitch)*pitch,u=abs(a-center),
        tip_half=internal_half_angle(tip_r,z),root_half=internal_half_angle(root_r,z),
        r=(u<=tip_half)?tip_r:((u>=root_half)?root_r:solve_internal_radius(z,u,tip_r,root_r,32)))
    polar(r,a)
  ];

module internal_ring_gear(z=zr,thickness=gear_thickness,outer_r=ring_outer_radius) {
  rp=pitch_radius(z);
  inner_tip=rp-gear_module;
  inner_root=rp+1.25*gear_module;
  color("steelblue")
  difference() {
    cylinder(h=thickness,r=outer_r,$fn=240);
    translate([0,0,-0.1])
      linear_extrude(height=thickness+0.2,center=false)
        polygon(points=ring_envelope_points(z,inner_tip,inner_root));
  }
}

module planet_carrier_3pin(zs_=zs,zp_=zp,n=nplanets) {
  center_distance=pitch_radius(zs_)+pitch_radius(zp_);
  color("seagreen")
  difference() {
    union() {
      cylinder(h=carrier_thickness,r=carrier_radius,$fn=180);
      for(i=[0:n-1])
        rotate([0,0,360*i/n])
          translate([center_distance,0,0])
            cylinder(h=pin_height,r=pin_radius,$fn=96);
    }
    translate([0,0,-0.1])
      cylinder(h=carrier_thickness+0.2,r=sun_bore_radius,$fn=96);
  }
}

module assembly_check() {
  assert(zr == zs + 2*zp, "Zr must equal Zs + 2Zp");
  assert((zs+zr) % nplanets == 0, "planet count divisibility failed");
}
