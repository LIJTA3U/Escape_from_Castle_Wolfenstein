/** Canonical material properties shared by footsteps, stealth noise, friction and impact FX. */
export const SURFACE_MATERIALS = Object.freeze({
  stone: Object.freeze({ id:'stone', noise:1, friction:.82, attenuation:.72, footstep:'stone', debris:'dust', debrisColor:'#9a978b', impactColor:'#b9b5a7', hardness:1.15, debrisCount:16, sparks:false, conductive:false }),
  concrete: Object.freeze({ id:'concrete', noise:1.04, friction:.8, attenuation:.74, footstep:'stone', debris:'dust', debrisColor:'#8b9290', impactColor:'#c1c6c3', hardness:1.25, debrisCount:17, sparks:false, conductive:false }),
  wood: Object.freeze({ id:'wood', noise:1.12, friction:.76, attenuation:.68, footstep:'wood', debris:'splinters', debrisColor:'#a98558', impactColor:'#d1a96f', hardness:.55, debrisCount:19, sparks:false, conductive:false }),
  metal: Object.freeze({ id:'metal', noise:1.35, friction:.62, attenuation:.9, footstep:'metal', debris:'sparks', debrisColor:'#87999d', impactColor:'#ffd27a', hardness:1.35, debrisCount:18, sparks:true, conductive:true }),
  steel: Object.freeze({ id:'steel', noise:1.38, friction:.6, attenuation:.92, footstep:'metal', debris:'sparks', debrisColor:'#82939a', impactColor:'#ffe0a0', hardness:1.6, debrisCount:22, sparks:true, conductive:true }),
  glass: Object.freeze({ id:'glass', noise:1.48, friction:.48, attenuation:.82, footstep:'glass', debris:'shards', debrisColor:'#9bc9cc', impactColor:'#d5ffff', hardness:.32, debrisCount:23, sparks:false, conductive:false }),
  gravel: Object.freeze({ id:'gravel', noise:1.28, friction:.72, attenuation:.52, footstep:'gravel', debris:'grit', debrisColor:'#918873', impactColor:'#b6ad98', hardness:.65, debrisCount:16, sparks:false, conductive:false }),
  rubble: Object.freeze({ id:'rubble', noise:1.24, friction:.68, attenuation:.58, footstep:'gravel', debris:'stone-chips', debrisColor:'#827e72', impactColor:'#b0aa9b', hardness:.82, debrisCount:18, sparks:false, conductive:false }),
  dirt: Object.freeze({ id:'dirt', noise:.82, friction:.88, attenuation:.42, footstep:'dirt', debris:'dust', debrisColor:'#75654f', impactColor:'#ad9675', hardness:.38, debrisCount:13, sparks:false, conductive:false }),
  grass: Object.freeze({ id:'grass', noise:.72, friction:.9, attenuation:.38, footstep:'foliage', debris:'leaves', debrisColor:'#647553', impactColor:'#91a36b', hardness:.22, debrisCount:14, sparks:false, conductive:false }),
  mud: Object.freeze({ id:'mud', noise:.76, friction:.42, attenuation:.5, footstep:'mud', debris:'mud', debrisColor:'#62594d', impactColor:'#8a7961', hardness:.28, debrisCount:12, sparks:false, conductive:false }),
  water: Object.freeze({ id:'water', noise:.92, friction:.36, attenuation:.8, footstep:'water', debris:'splash', debrisColor:'#628e9b', impactColor:'#91eaff', hardness:.08, debrisCount:20, sparks:false, conductive:true })
});
const ALIASES = Object.freeze({
  tile:'stone', brick:'stone', masonry:'stone', grate:'metal', iron:'metal', steel_plate:'steel',
  foliage:'grass', sand:'dirt', debris:'rubble', tesla_generator:'metal', searchlight:'metal',
  searchlight_arc:'metal', spotlight:'metal', projector:'metal', signal_mast:'metal',
  halftrack:'steel', radio_control_center:'steel', field_emplacement:'steel',
  armoured_emplacement:'steel', armored_emplacement:'steel', cable_tray:'metal',
  steel_cabinet:'steel', iron_grille:'metal', electric:'metal'
});
export function resolveSurfaceMaterial(value = 'stone') {
  const key = String(value || 'stone').toLowerCase().replace(/[ -]/g, '_');
  const id = ALIASES[key] || (SURFACE_MATERIALS[key] ? key : Object.keys(SURFACE_MATERIALS).find(name => key.includes(name))) || 'stone';
  return SURFACE_MATERIALS[id];
}
