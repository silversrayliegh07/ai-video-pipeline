// Post pipeline: MSAA HDR -> SSAO -> depth of field -> camera motion blur + bloom + tone map
import * as THREE from 'three';
let P = null;
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const COMMON = `precision highp float; varying vec2 u; uniform sampler2D tC,tD; uniform vec2 px; uniform float near,far; uniform mat4 iP;
float lin(float d){ return near*far/(far-d*(far-near)); }
vec3 vpos(vec2 q){ q=(floor(q/px+.25)+.5)*px; float d=texture2D(tD,q).x; vec4 c=iP*vec4(q*2.-1.,d*2.-1.,1.); return c.xyz/c.w; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;
function init(W, H) {
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  const main = rt(W, H, { samples: 4, depthBuffer: true }); main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  const mk = (fs, uni) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: COMMON + fs, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tC: { value: null }, tD: { value: main.depthTexture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, near: { value: .1 }, far: { value: 1 }, iP: { value: new THREE.Matrix4() }, ...uni } });
  P = {
    main, ao: rt(W / 2, H / 2), ao2: rt(W / 2, H / 2), dof: rt(W, H), b1: rt(W / 8, H / 8), b2: rt(W / 8, H / 8),
    mAO: mk(`uniform float rad; void main(){ float d0=texture2D(tD,u).x; if(d0>.99999){gl_FragColor=vec4(1.);return;}
      vec3 p=vpos(u); vec3 r=vpos(u+vec2(px.x,0.))-p,l=p-vpos(u-vec2(px.x,0.)),t=vpos(u+vec2(0.,px.y))-p,b=p-vpos(u-vec2(0.,px.y));
      vec3 dx=abs(r.z)<abs(l.z)?r:l, dy=abs(t.z)<abs(b.z)?t:b; vec3 n=normalize(cross(dx,dy)); float R=min(rad/-p.z*900.,140.); float a0=ign(gl_FragCoord.xy)*6.283,s=0.;
      for(int i=0;i<9;i++){ float f=(float(i)+.5)/9.; float a=a0+float(i)*2.39996; vec2 q=u+vec2(cos(a),sin(a))*R*sqrt(f)*px; vec3 v=vpos(q)-p; float vv=dot(v,v),vn=dot(v,n); float k=max(1.-vv/(rad*rad*2.2),0.); s+=k*max(vn-.02*-p.z*.05-.012,0.)/(vv+.004)*.56; }
      float ao=clamp(1.-s*rad*.27,0.,1.); gl_FragColor=vec4(mix(ao,1.,smoothstep(60.,140.,-p.z)),-p.z,0.,1.); }`, { rad: { value: .55 } }),
    mBl: mk(`void main(){ vec4 c=texture2D(tC,u); float s=0.,w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec4 q=texture2D(tC,u+vec2(float(x),float(y))*px*3.); float k=exp(-abs(q.y-c.y)*6./(1.+c.y*.15)); s+=q.x*k; w+=k; } gl_FragColor=vec4(s/w,c.y,0.,1.); }`, {}),
    mDOF: mk(`uniform sampler2D tA; uniform float foc,ap,mx; float coc(float z){ return clamp(ap*abs(1./foc-1./z)*foc,0.,mx); }
      vec3 col(vec2 q){ vec3 c=min(texture2D(tC,q).rgb,vec3(6.)); float a=texture2D(tA,q).x; return c*mix(vec3(.3,.25,.33),vec3(1.),a); }
      void main(){ vec3 c=col(u); if(ap<=0.){gl_FragColor=vec4(c,1.);return;} float z0=lin(texture2D(tD,u).x),c0=coc(z0); vec3 s=c; float w=1.; float a0=ign(gl_FragCoord.xy)*6.283;
      for(int i=0;i<20;i++){ float f=sqrt((float(i)+.5)/20.); float a=a0+float(i)*2.39996; float r=f*mx; vec2 q=u+vec2(cos(a),sin(a))*r*px; float z=lin(texture2D(tD,q).x),cz=coc(z); if(z>z0) cz=min(cz,c0*2.); float k=smoothstep(r-1.5,r+1.5,cz); s+=mix(s/w,col(q),k); w+=1.; }
      gl_FragColor=vec4(s/w,1.); }`, { tA: { value: null }, foc: { value: 5 }, ap: { value: 0 }, mx: { value: 14 } }),
    mBr: mk(`void main(){ vec3 s=vec3(0.); for(int y=0;y<2;y++)for(int x=0;x<2;x++) s+=min(texture2D(tC,u+(vec2(float(x),float(y))*2.-1.)*px).rgb,vec3(5.)); s*=.25; float l=max(s.r,max(s.g,s.b)); gl_FragColor=vec4(s*smoothstep(.95,1.9,l),1.); }`, {}),
    mG: mk(`uniform vec2 dir; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); s+=texture2D(tC,u+dir*float(i)*1.6).rgb*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`, { dir: { value: new THREE.Vector2() } }),
    mF: new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tB: { value: null }, tD: { value: main.depthTexture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, near: { value: .1 }, far: { value: 1 }, iP: { value: null }, iVP: { value: new THREE.Matrix4() }, pVP: { value: new THREE.Matrix4() }, mb: { value: 1 }, oP: { value: new THREE.Vector3() }, oV: { value: new THREE.Vector3() }, oR: { value: 0 } },
      fragmentShader: COMMON + `uniform sampler2D tB; uniform mat4 iVP,pVP; uniform float mb,oR; uniform vec3 oP,oV; void main(){ float d=min(texture2D(tD,u).x,.99999); vec4 w=iVP*vec4(u*2.-1.,d*2.-1.,1.); w/=w.w; if(oR>0.){ vec3 dd=w.xyz-oP; if(length(dd.xz)<oR&&dd.y>oR*.035&&dd.y<oR*1.3) w.xyz-=oV; } vec4 q=pVP*w; vec2 v=vec2(0.); if(q.w>0.) v=(u-(q.xy/q.w*.5+.5))*mb; float L=length(v/px); if(L>260.) v*=260./L; vec3 c;
        if(L<1.) c=texture2D(tC,u).rgb; else { c=vec3(0.); float j=ign(gl_FragCoord.xy); for(int i=0;i<10;i++) c+=texture2D(tC,clamp(u+v*((float(i)+j)/10.-.5),px,1.-px)).rgb; c/=10.; }
        c+=texture2D(tB,u).rgb*.55; vec2 e=u-.5; c*=1.-dot(e,e)*.42; gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        float g=dot(gl_FragColor.rgb,vec3(.3,.59,.11)); gl_FragColor.rgb=mix(vec3(g),gl_FragColor.rgb,1.03);
        #include <colorspace_fragment>
      }` }),
    cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene: new THREE.Scene(), quad: null,
  };
  P.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), P.mAO); P.quad.frustumCulled = false; P.scene.add(P.quad);
}
export const TI = {};
export function postRender(R, scene, cam, { focus = 0, aperture = 0, maxBlur = 14, prevVP = null, ao = .55, mb = 1, obj = null } = {}) {
  const W = R.domElement.width, H = R.domElement.height; if (!P) init(W, H);
  const pass = (m, tC, to) => { m.uniforms.tC.value = tC; if (m.uniforms.near) { m.uniforms.near.value = cam.near; m.uniforms.far.value = cam.far; if (m.uniforms.iP) m.uniforms.iP.value = cam.projectionMatrixInverse; } P.quad.material = m; R.setRenderTarget(to); R.render(P.scene, P.cam); if (window.PT) window.PT(m); };
  R.setRenderTarget(P.main); R.render(scene, cam); if (window.PT) window.PT('main');
  const sm = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
  P.mAO.uniforms.rad.value = ao; pass(P.mAO, null, P.ao); pass(P.mBl, P.ao.texture, P.ao2);
  const D = P.mDOF.uniforms; D.tA.value = P.ao2.texture; D.foc.value = focus || 5; D.ap.value = focus ? aperture : 0; D.mx.value = maxBlur; pass(P.mDOF, P.main.texture, P.dof);
  pass(P.mBr, P.dof.texture, P.b1); P.mG.uniforms.dir.value.set(8 / W, 0); pass(P.mG, P.b1.texture, P.b2); P.mG.uniforms.dir.value.set(0, 8 / H); pass(P.mG, P.b2.texture, P.b1);
  const F = P.mF.uniforms, vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.iVP.value.copy(vp).invert(); F.pVP.value.copy(prevVP || vp); F.tB.value = P.b1.texture; F.mb.value = mb; F.oR.value = obj ? obj.r : 0; if (obj) { F.oP.value.copy(obj.p); F.oV.value.copy(obj.v); } pass(P.mF, P.dof.texture, null);
  R.shadowMap.autoUpdate = sm;
}
