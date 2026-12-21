import * as T from "three";
export const skyColor = `
uniform float time,weather;
vec3 dome(vec3 v){
 float a=max(.001,v.y);
 float h=smoothstep(-.025,.32,a);
 float k=max(dot(v,sunDir),0.);
 vec3 color=mix(horizon,zenith,pow(h,.64));
 float glow=exp(-8.*length(v-sunDir));
 float aureole=exp(-31.*length(v-sunDir));
 vec2 plane=v.xz/(.115+a);
 vec2 dir=vec2(.0019*time,0.);
 float ceiling=fb(plane*1.5+dir+vec2(14.4,-3.5));
 float wisps=fb(plane*vec2(2.1,6.3)+dir+vec2(-32.,.8));
 float shade=.83*ceiling+.17*wisps;
 float density=smoothstep(.465-weather*.22,.655,shade)*smoothstep(.005,.14,a);
 vec3 cloud=mix(mix(vec3(1.,.94,.86),vec3(.17,.23,.37),smoothstep(.44,.8,shade)),vec3(.023,.042,.10),night);
 float gold=smoothstep(.35,.92,1.-sunDir.y)*(1.-weather)*(1.-step(.98,night));
 cloud=mix(cloud,mix(vec3(1.,.55,.26),vec3(.24,.19,.29),smoothstep(.495,.68,shade)),gold*.82);
 color=mix(color,cloud,density*.88);
 color+=vec3(.18,.115,.066)*smoothstep(.545,.69,wisps)*smoothstep(.02,.16,a)*(1.-night);
 float power=(1.-weather)*(1.-smoothstep(.83,1.,night))*(1.-density*.66);
 color+=power*vec3(1.,.47,.145)*(glow*.98+aureole*2.2+pow(k,12.)*.16);
 color+=power*vec3(1.,.91,.67)*(1.-smoothstep(.011,.013,length(v-sunDir)))*3.;
 vec2 star=vec2(atan(v.z,v.x),asin(clamp(v.y,-1.,1.)))*450.;
 float light=hash(floor(star));
 color+=smoothstep(.86,1.,night)*smoothstep(.04,.36,a)*step(.995,light)*(1.-smoothstep(.06,.44,length(fract(star)-.5)))*.54;
 return color;
}`;
export const groundLight = `
 float dist=distance(cameraPosition,geo);
 vec3 eye=normalize(cameraPosition-geo);
 float lightCone=max(0.,dot(-eye,sunDir));
 float day=1.-night;
 float relief=clamp(geo.y/800.,0.,1.);
 float slope=1.-abs(normalize(cross(dFdx(geo),dFdy(geo))).y);
 float foliage=ns(geo.xz*.026)*.53+ns(geo.xz*.101)*.25+ns(geo.xz*.002)*.22;
 vec3 earth=mix(vec3(.07,.113,.042),vec3(.043,.078,.088),smoothstep(16.,445.,geo.y));
 earth*=.5+.83*foliage;
 earth=mix(earth,vec3(.23,.17,.11),smoothstep(.10,.42,slope)*.8);
 vec3 urban=mix(photo*vec3(.75,.74,.68),vec3(.062,.155,.029),veg*.76);
 float closeUp=1.-smoothstep(80.,720.,dist);
 urban=mix(urban, mix(vec3(.25,.226,.189),vec3(.07,.168,.038),veg),closeUp*.8);
 urban=mix(urban,vec3(.185,.163,.123),.44*(1.-veg)*(1.-smoothstep(1500.,4000.,dist)));
 float bank=texture2D(hydro,uvG,1.8).a;
 urban=mix(urban,vec3(.089,.143,.047),smoothstep(.018,.42,bank)*.90);
 urban*=.36+.86*foliage+.19*ns(geo.xz*.41);
 vec3 land=mix(earth,urban,inner);
 land=mix(land,vec3(.22,.14,.045),dry*veg*.78);
 land=mix(land,vec3(.085,.087,.096),st.a*inner*.98);
 if(display==1.)land=mix(earth,photo,inner);
 if(display==2.)land=mix(mix(vec3(.018,.036,.055),vec3(.026,.11,.079),veg),mix(vec3(.42,.53,.59),vec3(1.,.58,.17),step(.08,st.r-st.b)),min(1.,st.a*1.3)*inner);
 if(display==3.)land=mix(vec3(.072,.25,.22),vec3(.74,.54,.29),smoothstep(-50.,580.,geo.y))*(.81+.19*smoothstep(0.,.1,fract((geo.y+400.)/20.)));
 if(display==4.)land=mix(land*.64,vec3(.11,1.,.77),texture2D(plans,uvG).a*inner);
 if(display==5.)land=mix(vec3(.15,.19,.22),vec3(.026,.05,.072),st.a*inner*.9);
 diffuseColor.rgb=land;
 if(display==1.||display==2.){totalEmissiveRadiance=land*.77;diffuseColor.rgb*=.11;}
 if(display==0.||display==4.){
 float faded=smoothstep(1400.,4800.,dist);
 float lamp=st.a*inner*(.012+.75*max(st.r-st.b,0.))*night*night;
 totalEmissiveRadiance+=vec3(1.,.37,.064)*lamp*(.63+ns(geo.xz*.11))*1.8;
 vec3 haze=mix(vec3(.047,.093,.175),vec3(.008,.02,.052),night);
 totalEmissiveRadiance+=haze*faded*(.6+.36*relief);
 }
 if(water>.0&&display!=1.){
 float wave=ns(geo.xz*vec2(.13,.65)+time*vec2(.22,.31))-.5;
 float tiny=ns(geo.xz*vec2(.51,1.38)-vec2(.37,.25)*time)-.5;
 float swell=ns(geo.zx*vec2(.133,.046)+time*.18)-.5;
 float rip=wave+.55*tiny+.29*swell;
 vec3 n=normalize(vec3(.095*swell+.055*wave,1.,rip*.135));
 vec3 ray=reflect(-eye,n);
 float fresnel=.08+.79*pow(1.-max(dot(eye,n),0.),3.7);
 vec3 refl=mix(horizon,zenith,smoothstep(0.,.56,ray.y));
 vec3 lake=mix(vec3(.005,.04,.075),vec3(.014,.14,.154),.57+.42*swell);
 lake*=.64+.57*ns(geo.xz*.009);
 vec3 wc=mix(lake,refl,fresnel*.5)*(1.-night*.97);
 float shine=max(0.,dot(ray,sunDir));
 vec3 lobe=normalize(eye+sunDir);
 float alignment=length((lobe-n)*vec3(4.3,1.,1.92));
 float glints=exp(-alignment*alignment*18.)*(.07+2.8*pow(abs(rip)*1.23,4.));
 wc+=(pow(shine,2200.)*3.+glints)*vec3(1.,.61,.23)*day*day*(1.-weather);
 float streak=ns(vec2(atan(eye.x,eye.z)*128.+wave*.85,dist*.005+ns(geo.xz*.008)));
 float hits=smoothstep(.63,.96,streak)*smoothstep(-.22,.63,rip);
 wc+=night*night*(vec3(.006,.022,.05)*(.81+.85*swell+.54*rip)+hits*vec3(.18,.092,.04));
 if(mirrorOn>.5){
 vec4 projected=mirrorView*vec4(geo.x,mirrorLevel,geo.z,1.);
 vec2 uv=projected.xy/projected.w*.5+.5+vec2(wave*.004,rip*.032);
 if(projected.w>0.&&min(uv.x,uv.y)>0.&&max(uv.x,uv.y)<1.){
 vec4 mir=texture2D(mirrorMap,uv);
 wc=mix(wc,mir.rgb,clamp(mir.a*(.5+fresnel),0.,.94));
 }
 }
 if(display==2.)wc=vec3(.005,.099,.16);
 diffuseColor.rgb=mix(diffuseColor.rgb,wc*.23,water);totalEmissiveRadiance=mix(totalEmissiveRadiance,wc*.86,water);
 }
`;
export const landFog = `
 if(display==0.||display==4.){
 float mist=1.-exp(-.000069*dist*(1.+weather*.7));
 vec3 air=mix(vec3(.50,.64,.78),vec3(.074,.149,.28),night);
 float warm=(1.-weather)*(1.-smoothstep(.81,1.,night))*(1.-smoothstep(.13,.61,sunDir.y));
 air=mix(air,vec3(1.,.69,.46),warm*(.14+.83*pow(lightCone,16.)));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,air,mist*.88);
 gl_FragColor.rgb+=vec3(.96,.49,.151)*warm*pow(lightCone,49.)*.19*smoothstep(0.,5900.,dist);
 }else{
 #include <fog_fragment>
 }
`;
export function signs() {
  const can = document.createElement("canvas");
  can.width = 1024;
  can.height = 2048;
  const c = can.getContext("2d");
  const data = [
    ["கோவை", "KOVAI  TEXTILES", "#823832"],
    ["மலர்", "MALAR  STORES", "#197273"],
    ["புத்தகங்கள்", "BOOKS  &  PAPER", "#154979"],
    ["தேநீர்", "TEA  HOUSE", "#90572a"],
    ["வணக்கம்", "VANAKKAM", "#26584d"],
    ["உணவகம்", "KOVAI  FOODS", "#ac4127"],
    ["மருந்தகம்", "PHARMACY", "#086964"],
    ["கைவினை", "HANDLOOM", "#48365e"],
  ];
  data.forEach(([ta, en, color], i) => {
    const y = i * 256;
    c.fillStyle = color;
    c.fillRect(0, y, 1024, 256);
    c.fillStyle = "#f6cb83";
    c.fillRect(0, y + 12, 1024, 5);
    c.fillRect(0, y + 238, 1024, 5);
    c.textAlign = "center";
    c.font = 'bold 81px "Tamil Sangam MN","Noto Sans Tamil",sans-serif';
    c.fillStyle = "#fff9df";
    c.fillText(ta, 512, y + 116, 880);
    c.font = "bold 61px sans-serif";
    c.fillText(en, 512, y + 207, 885);
  });
  const atlas = new T.CanvasTexture(can);
  atlas.anisotropy = 4;
  atlas.colorSpace = T.SRGBColorSpace;
  return atlas;
}
export const facade = `
 vec3 face=normalize(cross(dFdx(wp),dFdy(wp)));
 vec3 I=normalize(wp-cameraPosition);
 float cameraD=distance(wp,cameraPosition);
 float extraH=max(0.,growth-detail.y)*detail.z;
 float near=1.-smoothstep(320.,1430.,cameraD);
 float small=1.-smoothstep(65.,390.,cameraD);
 float type=fract(detail.y*13.57);
 float branch=fract(detail.y*79.63);
 vec2 cell=vec2(abs(coords.x)/mix(2.45,3.54,type),coords.y+extraH*detail.x/3.2);
 vec2 tile=fract(cell);
 vec2 pix=fwidth(cell);
 float aa=min(.38,max(pix.x,pix.y)*.72);
 float id=hash(floor(cell)+detail.y*55.);
 float grain=ns(wp.xz*2.2+wp.y);
 float powered=night*night;
 if(abs(face.y)<.6){
 vec3 wall=diffuseColor.rgb;
 float old=ns(wp.xz*vec2(.61,.58)+.1*wp.y);
 wall*=.8+.24*grain+.08*old;
 wall*=.6+.4*smoothstep(.0,.7,cell.y);
 float edge=abs(tile.x-.5)*2.;
 bool shop=coords.x>=0.&&cell.y<1.&&type>.37&&cell.y>0.;
 bool business=type>.84;
 float band=step(.91,tile.y);
 if(branch<.25&&tile.y<.23)wall*=vec3(.62,.49,.37);
 if(branch>.78&&tile.x<.13)wall*=vec3(.44,.53,.58);
 if(business)wall*=vec3(.52,.63,.69);
 float margin=shop?.04:business?.056:.14+.13*branch;
 float lo=shop?.04:business?.12:.245;
 float hi=shop?.735:business?.914:.855;
 float inset=min(.5-edge*.5-margin,min(tile.y-lo,hi-tile.y));
 float inside=smoothstep(-.032-aa,-.022+aa,inset);
 float win=smoothstep(.004-aa,.02+aa,inset);
 vec3 refl=reflect(I,face);
 float sky=clamp(.53+refl.y*1.13,.0,1.);
 vec3 pane=mix(vec3(.009,.021,.032),vec3(.101,.234,.32),sky);
 float glare=pow(clamp(dot(refl,sunDir),0.,1.),85.);
 float shine=.4+.7*id+.27*ns(refl.xz*54.+wp.y*.3);
 pane*=shine;
 pane+=glare*vec3(1.,.64,.33)*1.36;
 float frame=step(.46,abs(fract(tile.x*(shop?4.:2.))-.5));
 frame=max(frame,1.-smoothstep(.006,.015,abs(tile.y-.695)));
 float curtain=step(.42,id)*step(.47,edge)*(.5+.22*cos(cell.x*97.));
 pane=mix(pane,wall*.62,curtain*small);
 pane=mix(pane,vec3(.01,.017,.026),frame*small);
 float recess=smoothstep(0.,.12,hi-tile.y);
 diffuseColor.rgb=mix(wall,vec3(.068,.065,.062),inside);
 diffuseColor.rgb=mix(diffuseColor.rgb,pane*(.54+.46*recess),win);
 diffuseColor.rgb*=1.-.34*small*smoothstep(.76,.91,tile.y);
 diffuseColor.rgb=mix(diffuseColor.rgb,wall*1.25,band*near);
 float lit=shop?.44+.56*id:smoothstep(.47,.55,id);
 vec3 glow=mix(vec3(1.,.42,.115),vec3(1.,.79,.455),fract(id*21.));
 if(id>.94)glow=vec3(.45,.79,1.);
 float opening=win*lit*(.35+.75*id)*(1.-.92*small*frame)*(1.-curtain);
 // A shallow second plane behind the glazing breaks up the flat emissive surface.
 if(shop&&win>.01&&small>.0){
  vec2 back=vec2(cell.x+dot(I.xz,vec2(-face.z,face.x))*.32,cell.y+I.y*.32);
  vec2 shelf=fract(back*vec2(9.,7.));
  float boxId=hash(floor(back*vec2(9.,7.))+branch);
  float cabinet=step(.14,back.y)*step(back.y,.52)*step(.13,fract(back.x));
  float stock=step(.14,shelf.x)*step(shelf.y,.5+boxId*.38)*cabinet;
  vec3 tint=mix(vec3(.33,.19,.12),vec3(.72,.62,.48),boxId)*stock+vec3(.07,.08,.084);
  vec3 interior=mix(glow*(.41+.47*back.y),tint,cabinet);
  interior*=.46+.54*smoothstep(.08,.52,back.y);
  interior+=glow*step(.596,back.y)*step(back.y,.617)*step(.4,fract(back.x*2.))*1.3;
  float width=small*(1.-smoothstep(.012,.089,aa));
  diffuseColor.rgb=mix(diffuseColor.rgb,interior*.58,width*win*(1.-frame)*.55);
  glow=mix(glow,interior,width);
  totalEmissiveRadiance+=interior*width*opening*.21;
 }
 totalEmissiveRadiance+=glow*powered*opening*(.86+.18*tile.y+.14*cos(tile.x*11.));
 totalEmissiveRadiance+=pane*win*(1.-night)*.33;
 if(shop&&tile.y>.747&&tile.y<.975&&small>.01){
 vec2 signUV=vec2(fract(coords.x/4.8),1.-(mod(floor(branch*8.)+3.*floor(coords.x/4.8),8.)+( .975-tile.y)/.228)/8.);
 vec3 name=texture2D(board,signUV).rgb;
 if(fract(branch*22.)<.32 && mod(floor(coords.x/4.8),2.)==1.) name*=.68;
 diffuseColor.rgb=mix(diffuseColor.rgb,name,small);
 totalEmissiveRadiance+=name*(.26+1.35*powered)*small;
 }
 float far=smoothstep(.14,.67,aa*2.);
 diffuseColor.rgb=mix(diffuseColor.rgb,wall*.64,far*.8);
 totalEmissiveRadiance*=1.-far*.79;
 }else{
 diffuseColor.rgb*=.74+.17*grain+.14*id;
 if(type<.075)diffuseColor.rgb*=vec3(.98,.39,.215);
 if(type>.94)diffuseColor.rgb*=vec3(.22,.53,.77);
 if(detail.y<solar*.43&&detail.z>0.&&fract(wp.x*.17)>.20&&fract(wp.z*.28)>.17)diffuseColor.rgb=vec3(.019,.064,.147);
 else if(1.-detail.y<planting*.3)diffuseColor.rgb=vec3(.14,.29,.043);
 }
 if(extraH>.02&&planning>.5)diffuseColor.rgb=vec3(.96,.51,.075);
 if(thermal>.0){
 vec3 color=texture2D(cellsHeat,wp.xz/20000.+.5).rgb;
 diffuseColor.rgb=mix(diffuseColor.rgb,.27*color,thermal);
 totalEmissiveRadiance=mix(totalEmissiveRadiance,.55*color,thermal);
 }
`;
// Render the city from the reflected camera in a small, linear colour buffer.
// One shared horizontal plane is an approximation across different lake elevations.
export function lakeMirror(renderer, scene, uniform, sky, land) {
  const target = new T.WebGLRenderTarget(576, 384, { depthBuffer: true });
  const mirror = new T.PerspectiveCamera(),
    focus = new T.Vector3();
  const last = new T.Matrix4();
  let frame = 0;
  const m = new T.Matrix4();
  Object.assign(uniform, {
    mirrorView: { value: m },
    mirrorMap: { value: null },
    mirrorOn: { value: 0 },
    mirrorLevel: { value: 0 },
  });
  return (cam, enabled, level, rebuild) => {
    uniform.mirrorOn.value = +enabled;
    if (!enabled) {
      frame = 0;
      return;
    }
    frame++;
    if (
      frame > 1 &&
      !rebuild &&
      (frame % 3 || (last.equals(cam.matrixWorld) && frame % 24))
    )
      return;
    last.copy(cam.matrixWorld);
    mirror.projectionMatrix.copy(cam.projectionMatrix);
    mirror.position.copy(cam.position);
    mirror.position.y = level * 2 - cam.position.y;
    cam.getWorldDirection(focus);
    focus.y *= -1;
    mirror.up.set(0, -1, 0);
    mirror.lookAt(focus.add(mirror.position));
    mirror.updateMatrixWorld();
    m.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    uniform.mirrorLevel.value = level;
    sky.visible = false;
    for (const mesh of land) mesh.visible = false;
    const saved = renderer.getClearAlpha(),
      needs = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(target);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(saved);
    renderer.shadowMap.needsUpdate = needs;
    sky.visible = true;
    for (const mesh of land) mesh.visible = true;
    uniform.mirrorMap.value = target.texture;
  };
}
