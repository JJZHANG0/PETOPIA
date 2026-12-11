import { sitePath } from '../../site-path'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Workshop, type Point } from './workshop'
import { curve, plazaParts, shades, type PlazaParts } from './plazaDetails'
import { createPublicFountain } from './plazaFountain'
import { createPublicGate } from './plazaGate'

function timber(w:Workshop) {
  const c=document.createElement('canvas')
  c.width=256;c.height=64
  const ctx=c.getContext('2d')!
  const base=ctx.createLinearGradient(0,0,0,64)
  base.addColorStop(0,'#edb26f');base.addColorStop(.36,'#d39956');base.addColorStop(.64,'#e2a862');base.addColorStop(1,'#b37c44')
  ctx.fillStyle=base;ctx.fillRect(0,0,256,64)
  for(let i=0;i<140;i++){
    const y=w.rng()*64
    ctx.strokeStyle=w.rng()>.6?'rgba(255,227,167,.18)':'rgba(102,67,33,.15)'
    ctx.lineWidth=.35+w.rng()*.55;ctx.beginPath();ctx.moveTo(0,y)
    ctx.bezierCurveTo(60,y+(w.rng()-.5)*5,149,y+(w.rng()-.5)*5,256,y+1.5);ctx.stroke()
  }
  const map=w.texture(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace
  return w.material(new T.MeshStandardMaterial({map,roughness:.58}))
}

function benches(w:Workshop, g:T.Group, parts:PlazaParts) {
  const wood=timber(w)
  const seat=w.geometry(new RoundedBoxGeometry(2.4,.076,.14,2,.022))
  const back=w.geometry(new RoundedBoxGeometry(2.38,.120,.065,2,.021))
  const leg=curve(w,[[0,.04,-.34],[0,.22,-.28],[0,.47,-.22],[0,.54,-.13],[0,.55,.22],
    [0,.48,.27],[0,.23,.32],[0,.045,.37]],.044)
  const arm=curve(w,[[0,.51,.22],[0,.68,.28],[0,.77,.24],[0,.795,.04],
    [0,.784,-.21],[0,.72,-.25],[0,.54,-.22]],.030)
  const bracket=curve(w,[[0,.44,-.15],[0,.52,-.25],[0,.76,-.30],[0,1.13,-.39],[0,1.16,-.40]],.049)
  for(const [x,z,angle] of [[-6.0,12.7,.55],[6.0,12.7,-.55],[-8.0,-5.4,1.69],[8.0,-5.4,-1.69],
    [-6.85,25.4,.35],[6.85,25.4,-.35]]) {
    const co=Math.cos(angle),si=Math.sin(angle)
    const pt=(dx:number,y:number,dz:number):Point=>[x+co*dx+si*dz,y,z-si*dx+co*dz]
    const rotation:Point=[0,angle,0]
    for(const dx of [-.99,.99]){
      for(const frame of [leg,arm,bracket])w.put(g,frame,parts.alloy,shades.iron,pt(dx,0,0),[1,1,1],rotation)
      for(const fz of [-.34,.37])w.put(g,w.box,parts.alloy,shades.iron,pt(dx,.046,fz),[.114,.071,.13],rotation)
      w.put(g,w.orb,parts.alloy,shades.brass,pt(dx,1.11,-.362),[.056,.056,.045],rotation)
    }
    for(let j=0;j<4;j++) {
      w.put(g,seat,wood,'#fff1dd',pt(0,.589,-.223+j*.15),[1,1,1],rotation)
      const y=.695+j*.139, dz=-.253-j*.032
      w.put(g,back,wood,'#fff0d7',pt(0,y,dz),[1,1,1],[-.20,angle,0])
      for(const dx of [-.99,.99])w.put(g,w.orb,parts.alloy,shades.brass,pt(dx,y,dz+.036),[.025,.025,.012],rotation)
    }
  }
}

function pavingMedallion(w:Workshop,g:T.Group) {
  const z=27, x=0
  w.put(g,w.disc,w.stone,'#dcc5a4',[x,.024,z],[2.52,.058,2.52],[0,0,0],false)
  w.put(g,w.torus,w.stone,'#f5dfbd',[x,.065,z],[1.115,1.115,1.3],[-Math.PI/2,0,0],false)
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    w.put(g,w.box,w.rough,'#b99f7e',[Math.sin(a)*1.195,.057,z+Math.cos(a)*1.195],[.018,.006,.118],[0,a,0],false)
  }
  // Only the inlay's colour is sampled from the reference. The ring, mortar joints,
  // depth and surrounding paving are geometry viewed under the actual scene lighting.
  const texture=w.texture(new T.TextureLoader().load(sitePath('assets/plaza/paving-roundel.webp')))
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  const inlay=w.material(new T.MeshStandardMaterial({map:texture,roughness:.78,color:'#f8e2be'}))
  const disc=w.geometry(new T.CircleGeometry(1.103,64))
  w.put(g,disc,inlay,'#ffffff',[x,.060,z],[1,1,1],[-Math.PI/2,0,0],false)
}

export function buildPublicLandmarks(w:Workshop,group:T.Group) {
  const parts=plazaParts(w)
  const fixtures=w.group('公共设施 · 橙旗、廊椅与花坛',group)
  const fountain=createPublicFountain(w,group,parts)
  const entrance=createPublicGate(w,group,parts)
  benches(w,fixtures,parts);pavingMedallion(w,fixtures)
  for(const sign of [-1,1]){
    parts.lamp(fixtures,sign*5.38,11.1,1.32,-sign)
    parts.lamp(fixtures,sign*5.72,5.63,1.02,-sign)
    parts.lamp(fixtures,sign*5.72,-5.80,1.03,-sign)
    parts.lamp(fixtures,sign*4.92,18.20,1.08,-sign)
    for(const [x,z,s] of [[5.25,14.1,1.02],[5.96,10.5,.88],[4.72,8.7,.74],[4.62,6.6,.75],
      [4.1,25.1,.94],[7.13,21.1,.91],[4.88,-7.5,.77]])parts.bollard(fixtures,sign*x,z,s)
    for(const z of [-4.28,4.28]){
      const x=sign*4.32
      w.put(fixtures,w.disc,w.stone,shades.cut,[x,.18,z],[1.63,.32,1.38])
      w.put(fixtures,w.disc,w.stone,shades.edge,[x,.36,z],[1.70,.11,1.43])
      w.put(fixtures,w.disc,w.rough,'#726e49',[x,.42,z],[1.50,.04,1.24])
      parts.flowers(fixtures,x,.44,z,1.49,z>0?982+sign:671+sign)
    }
  }
  return {entrance,fountain:fountain.fountain,update:fountain.update}
}
