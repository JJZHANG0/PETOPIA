import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const V=(...a)=>new T.Vector3(...a), tau=2*Math.PI, Y=V(0,1,0)
const add=(p,q)=>p.clone().add(q), polar=(a,r,h=0)=>V(Math.cos(a)*r,h,Math.sin(a)*r)
const names='樱花 黄杨 龙柏 青枫 薰衣草 玉兰 紫藤 榉树 绣球 垂柳 紫叶矾根 常绿阔叶树 落新妇 山茶 铁线蕨 美人蕉 银杏 紫叶小檗 杜鹃 马醉木 金焰绣线菊 花叶六道木 粉睡莲 白睡莲 浮叶组 草坪模块'.split(' ')
const heights=[5,1,5,4,.65,4,3,6,1.1,6,.48,5,.78,1.6,.48,1.3,6,.85,1.2,1.8,.9,1.4,.21,.2,.26,.115]
const greens=[0x477338,0x8aad35,0x275438,0x95ae32,0x749574,0x96aa42,0x80a338,0x608932,0x427837,0x86a936,0x732e48,0x446d28,0x598539,0x315f2c,0xa1c543,0x558327,0x9abd20,0x952844,0x678627,0x5c842b,0xb1c939,0xa0b547,0x568e36,0x658736,0x71963c,0x799932]
const pink=0xff96bf,cream=0xffefc5,wood=0x855334
function model(id,variant){
 let seed=id*157, pos=[],col=[],idx=[],green=greens[id-1]
 const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296), A=()=>tau*r()
 const tone=(c,k)=>new T.Color(c).multiplyScalar(k)
 function pt(p,c,k=1){pos.push(...p.toArray());col.push(...tone(c,k).toArray().map(v=>Math.min(1,v)));return pos.length/3-1}
 function quad(a,b,c,d){idx.push(a,b,c,a,c,d)}
 function stem(p,q,w,u=w*.65,c=wood,n=6){
 let dir=q.clone().sub(p).normalize(),x=dir.clone().cross(Math.abs(dir.y)>.95?V(1,0,0):Y).normalize(),z=dir.clone().cross(x),j=pos.length/3
 for(let i=0;i<n;i++){let a=i*tau/n,v=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z,Math.sin(a));pt(p.clone().addScaledVector(v,w),c,.69);pt(q.clone().addScaledVector(v,u),c,1.09)}
 for(let i=0;i<n;i++){let k=j+2*i,l=j+2*((i+1)%n);quad(k,l,l+1,k+1);if(i>0&&i<n-1)idx.push(j+1,k+1,l+1)}
 return q}
 function leaf(p,a,L,W,h,c=green,bend=.12,shape=0){
 if(shape===3)shape=4
 const vary=![2,23,24,25,26].includes(id),roll=vary?(r()-.5)*1.24:0
 if(vary){a+=(r()-.5)*.53;h+=L*(r()-.53)*.69;bend+=(r()-.5)*.28;L*=.84+.29*r()}
 let j=pos.length/3,tint=tone(c,.67+r()*.62),steps=shape===4?3:shape?5:2
 for(let i=0;i<=steps;i++){
 let t=i/steps,b=Math.sin(Math.PI*t),w=W*(shape===1?Math.pow(t,.8)*(1-.25*t):shape===2?Math.sin(Math.PI*t*.83)**.7:b**.75)
 let m=add(p,polar(a,L*t,h*t+L*bend*b))
 for(let s=-1;s<=1;s++)pt(add(m,polar(a+tau/4,w*s,((s?-.16:0)+s*roll)*w)),tint,.52+t*.6+(s===0?.22:0))
 if(i){let k=j+3*i;for(let f=k;f<k+2;f++)quad(f-3,f,f+1,f-2)}
 }}
 function bloom(p,size,color,count=5,up=.7,layers=1,angle=A()){
 let axis=add(polar(angle,1-up),V(0,up,0)).normalize(),x=axis.clone().cross(V(0,0,1)).normalize(),z=axis.clone().cross(x),start=A()
 for(let l=0;l<layers;l++)for(let i=0;i<count;i++){
 let a=start+tau*(i+.5*l)/count,d=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z,Math.sin(a)),s=axis.clone().cross(d),j=pos.length/3
 for(let k=0;k<3;k++){
 let t=k/2,m=p.clone().addScaledVector(d,size*t*(1-l*.19)).addScaledVector(axis,size*(t*t*(id===23||id===24?.15+l*.16:.26+l*.28)))
 let w=size*(k===0?.04:k===1?2.22/count:id===14?.21:layers>=3?.035:1.29/count)
 for(let f of [-1,1])pt(m.clone().addScaledVector(s,w*f),color,.49+.37*k)
 if(k)quad(j+2*k-2,j+2*k,j+2*k+1,j+2*k-1)
 }}
 stem(p,p.clone().addScaledVector(axis,size*.25),size*.14,size*.21,0xffb52d,6)}
 function spray(p,R,N,c=green){
 for(let i=0;i<N*.64;i++){let a=A(),t=r()*2-1,d=Math.sqrt(1-t*t),v=add(p,polar(a,R*d*.29,R*t*.17))
 leaf(v,a,R*(.56+.42*r())*d,R*.21,R*t*.34,c,.22,id===17?1:0)}
 }
 const O=V()
 if([1,4,6,8,12].includes(id)){
 let tall=id===17,willow=id===10,bare=id===6,cherry=id===1
 let p=O,trunk=[O]
 for(let i=0;i<7;i++){let q=V(.026*Math.sin(i*1.4),.114*(i+1),.012*Math.cos(i));p=stem(p,q,i===0?.062:.037-i*.004,.033-i*.004,wood,9);trunk.push(p)}
 for(let i=0;i<8;i++)stem(V(0,.085,0),polar(A(),.105),.026,.004)
 for(let i=0;i<13;i++){
 let a=i*2.4,k=(id===12?1:2)+Math.floor(i/3),base=trunk[k],D=(tall?.22:.34)*(1-.032*i)*(.78+r()*.42)
 if(id===12)D*=1.28-.044*i
 if(tall)D*=1.52-.065*i
 let mid=stem(base,add(base,polar(a,D*.49,.12+r()*.12)),.021,.012)
 for(let b=0;b<4;b++){
 let ang=a+(b-1.5)*.68,q=stem(mid,add(mid,polar(ang,D*.54,.045+r()*(id===4?.06:.17))),.011,.004)
 if(willow){spray(q,.095,36);for(let v=0;v<5;v++){
 let d=A(),last=q,len=.27+r()*.28
 for(let u=1;u<=10;u++){let m=add(q,polar(d,.09*Math.sqrt(u/10),-len*u/10));stem(last,m,.0019,.0013,green,3);leaf(m,d+u*2,.024,.009,-.054);last=m}
 }}else if(cherry||bare){
 for(let v=0;v<4;v++){let d=A(),m=stem(q,add(q,polar(d,.035+r()*.061,.035+r()*.078)),.0036,.0017)
 leaf(m,d,.042,.015,.026)
 if(bare)bloom(m,.035,cream,7,.94,2)
 else for(let j=0;j<5;j++)bloom(add(m,polar(A(),r()*.04,r()*.045)),.022,j%2?pink:0xffd0dc,5,r())
 }}else{
 let R=id===4?.113:tall?.124:.158
 for(let v=0;v<3;v++){let d=A(),m=stem(q,add(q,polar(d,R*.57,r()*.047)),.004,.0019)
 if(id===4){for(let j=0;j<8;j++){let a=A(),t=add(m,polar(a,.059,r()*.045));for(let f=-2;f<=2;f++)leaf(t,a+f*.61,.052-.007*Math.abs(f),.011,-.014)}}
 else spray(m,R*.78,tall?23:48)}
 }
 }}}

 if(id===3){stem(O,Y,.04,.001)
 for(let i=0;i<86;i++){let t=i/90,a=i*2.4,p=V(0,.1+.84*t,0),q=stem(p,add(p,polar(a,.117*(1-t**2),.125)),.009,.002,green)
 for(let j=0;j<15;j++)leaf(p.clone().lerp(q,r()),a+r()*2-1,.047*(1-t),.014,.08+r()*.049,j%3?green:0x52753a)}}
 // Modular clipped hedge, one metre pitch. Dark inner foliage closes the gaps.
 if(id===2){
 for(let side=0;side<5;side++){
 const a=side*tau/4,top=side===4
 const face=(u,v,d)=>top?V(u,.5+d,v):add(polar(a,d,v+.5),polar(a+tau/4,u))
 let j=pos.length/3
 for(let [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]])pt(face(u*.469,v*.469,.469),0x416524,.75+v*.25)
 quad(j,j+1,j+2,j+3)
 for(let i=0;i<18;i++)for(let k=0;k<18;k++){
 let u=(i+r())/18-.5,v=(k+r())/18-.5,p=face(u,v,.46+r()*.026)
 for(let f=0;f<2;f++){
 let c=top||v>.3?0x9dbf37:0x68932b
 leaf(p,top?A():a+(f?1:-1)*(.15+r()*1.55),.069,.032,top?.032:-.049+r()*.135,c,.14,2)
 }
 }}
 for(let i=1;i<pos.length;i+=3)pos[i]=(pos[i]-.03)*.97+.03
 for(let i=0;i<pos.length;i+=3){pos[i]*=.96;pos[i+2]*=.96}
 stem(O,V(0,.15,0),.042,.03)
 }
 // A single climbing stem around the column axis, then one trailing arm.
 if(id===7){
 let prev=V(.51,0,0)
 function sprig(p,a){
 let last=p
 for(let k=1;k<=5;k++){
 let m=stem(last,add(p,polar(a,k*.066,.08*Math.sin(k*.72)-.011*k)),.005,.003,green,4)
 for(let f of [-1,1])leaf(m,a+f*1.07,.143-k*.009,.04,-.053,green,.3,3)
 last=m}}
 for(let i=1;i<=84;i++){
 let t=i/84,a=t*tau*2.25,rad=.291+.22*Math.max(0,1-t*5,t*6-5)
 prev=stem(prev,polar(a,rad,2.94*t),.044-.022*t,.044-.022*t,wood,9)
 if(i%6===0){sprig(prev,a+.5);if(i>23)sprig(prev,a-.62)}
 if(i===39||i===52||i===69||i===80)vine(prev,a,.48,true)
 }
 function raceme(p,len){
 let prev=p,drift=A()
 for(let k=0;k<29;k++){
 let u=k/29,a=k*2.4,axis=add(p,polar(drift,.06*Math.sin(u*3),-len*u))
 if(k)stem(prev,axis,.004,.002,0x816d45,4)
 let L=.099*(1-u*.74),end=stem(axis,add(axis,polar(a,L*.8,-L*.36)),.003,.002,green,3)
 leaf(end,a,L,L*.69,-L*.43,k%3?0xc099f1:0xe0c2ff,.36,2)
 for(let side of [-1,1])leaf(end,a+side*.49,L*.76,L*.29,-L*.93,0x9557cb,.14,2)
 leaf(end,a,L*.45,L*.25,-L*.67,0xffedb4,.13,2)
 prev=axis
 }}
 function vine(p,a,L,low){
 let last=p
 for(let j=1;j<=5;j++){
 let u=j/5,m=stem(last,add(p,polar(a+.15*Math.sin(u*4),L*u,.15*Math.sin(3*u)-u*.083)),.013-.002*j,.012-.002*j)
 if(j%2)sprig(m,a+(j===3?-1:1)*.97)
 if(j===4||(!low&&j===2&&r()<.46))raceme(m,(low?.34:.52)+r()*.57)
 last=m}}
 let base=prev
 for(let i=1;i<=18;i++){
 let t=i/18
 prev=stem(prev,add(base,V(2*(1-Math.cos(t*1.31)),1.94*Math.sin(t*1.31),-.13*Math.sin(t*3))),.026-.018*t,.025-.018*t)
 sprig(prev,i*2.4); if([2,7,12,16].includes(i))vine(prev,2.85+r()*.48,.73+r()*.37,false); if([4,9,14].includes(i))vine(prev,.24,.76,false)
 if(i%2===0)vine(prev,1.23+r()*.97,.36+r()*.43,false)
 if(i%3===0)vine(prev,-.44-r()*1.27,.28+r()*.46,false)
 if(i%4===1)raceme(prev,.56+r()*.71)
 }}
 if(id===10||id===17){
 const willow=id===10
 let trunk=[O]
 for(let i=1;i<=10;i++)trunk.push(stem(trunk[i-1].clone().addScaledVector(Y,-.009),V(.025*Math.sin(i*1.42),i*.09,.013*Math.cos(i)),.054-i*.0047,.05-i*.0047,wood,10))
 for(let i=0;i<8;i++)stem(trunk[1],polar(i*.785,.115),.027,.005)
 for(let i=0;i<13;i++){
 let a=i*2.4,k=4+Math.floor(i/2.5),p=trunk[k],d=(willow?.573:.55)*(1-.055*i)*(.9+r()*.18)
 let m=stem(p,add(p,polar(a,d*.35,.115+r()*.061)),.024-i*.001,.012)
 for(let b=-1;b<=1;b++){
 let ang=a+b*.51,q=stem(m,add(m,polar(ang,d*.38,.045+r()*.098)),.012,.006)
 for(let j=-1;j<=1;j++){
 let dir=ang+j*.61,tip=stem(q,add(q,polar(dir,d*.29,.043+r()*.06)),.006,.002)
 if(willow){
 for(let h=0;h<(j===0?1:2);h++){
 let v=dir+(h?1:-1)*.71,prev=tip,len=Math.min(tip.y-(.29+r()*.19),.29+r()*.32)
 for(let f=1;f<=19;f++){
 let t=f/19,n=add(tip,polar(v,.108*(1-Math.exp(-6*t))+.011*Math.sin(9*t),.056*Math.sin(t*6)*Math.exp(-4*t)-len*t*t))
 stem(prev,n,.00165,.0012,0x727339,3)
 leaf(n,v+f*2.4,.033,.007,-.049,green,.18,3);prev=n}
 }}else{
 for(let h=0;h<6;h++){
 let l=A(),n=stem(tip,add(tip,polar(l,.056,r()*.061)),.002,.001,wood,3)
 for(let f=0;f<5;f++)leaf(n,f*2.4,.047,.025,.03-r()*.059,green,.21,1)
 }}
 }}}
 }
 // Pendant five-lobed tubular flowers and short urn-shaped bells.
 function bell(p,L,c,urn){
 let j=pos.length/3,n=15
 for(let k=0;k<=4;k++)for(let f=0;f<n;f++){
 let a=f*tau/n,edge=k===4&&f%3===1
 let radius=L*(urn?[.12,.28,.31,.22,.13]:[.045,.095,.13,.18,edge?.358:.23])[k]
 pt(add(p,polar(a,radius,-L*(k*.25+(edge?.054:0)))),c,.55+k*.18)
 if(k){let u=j+n*k+f,v=j+n*k+(f+1)%n;quad(u-n,u,v,v-n)}
 }
 if(!urn)for(let f=0;f<5;f++)leaf(p,f*tau/5,L*.18,L*.045,-L*.34,0xaa5258)
 }
 if([14,19,20,22].includes(id)){
 let ab=id===22,az=id===19,cam=id===14,woodC=ab?0xa05436:wood
 for(let i=0;i<(az?14:9);i++){
 let a=i*2.4,d=Math.sqrt((i+.45)/(az?14:9)),R=(az?.72:ab?.63:.48)*d
 const H0=.99-d*d*(az?.43:ab?.52:.44)+r()*.13
 const split=.32+r()*.18
 const m=stem(O,polar(a,R*split,H0*split),ab?.009:.014,.007,woodC)
 for(let f=-1;f<=1;f++){
 let b=a+f*.59,last=m,H=H0+(f===0?.045:-.04*r())
 for(let k=1;k<=7;k++){
 let t=k/7,q=stem(last,add(m,polar(b,R*t*(1-split)*1.21,(H-m.y)*t+(ab?.115:.023)*t*t*(1-t)*6)),.007-.0008*k,.0068-.0008*k,woodC,5)
 last=q
 if(k<2&&!ab)continue
 for(let side of [-1,1]){
 let ang=b+side*(.82+r()*.87),v=q
 if(ab){
 let ix=pos.length/3
 leaf(v,ang,.09,.026,-.035,0x799b38,.36,3)
 for(let l=ix;l<pos.length/3;l++)if((l-ix)%3!==1)col.splice(l*3,3,.94,.80,.34)
 }else if(k<7)leaf(v,ang,cam?.139:az?.117:.156,cam?.045:az?.033:.021,-.049,green,.42,3)
 }
 if(ab&&k>=5&&k%2&&r()<.76){
 for(let h=-1;h<=1;h++){
 let ped=stem(q,add(q,polar(b+h*.95,.034,-.024)),.002,.001,0xb15b52,3)
 bell(ped,.065+r()*.027,0xffb0c6,false)}
 }
 }
 if(cam||az){
 if(az)for(let h=0;h<4;h++)leaf(last,h*1.57,.096,.031,-.058,green,.23,3)
 let p=stem(last,add(last,polar(b,.041,.041)),.004,.002,green)
 if(az||f===0||r()<.38){

 bloom(p,cam?.094:.079,cam?0xe31632:0xff64ac,cam?8:5,.37+r()*.42,cam?3:1,b)
 }else leaf(p,b,.026,.024,.035,0xd82a49,.2,2)
 }else if(!ab){
 for(let h=0;h<6;h++)leaf(last,h*1.047,.103,.015,.014,h%3?0xc86336:green,.32,3)
 let prev=last
 for(let h=1;h<=9;h++){
 let p=stem(prev,add(last,polar(b,h*.022,.072*Math.sin(h*.36))),.002,.0015,woodC,3)
 bell(p,.035,cream,true);prev=p}
 }
 }}}

 if([5,11,13,15,16].includes(id)){
 for(let i=0;i<(id===16?11:25);i++){
 let a=i*2.4,d=r(),h=.22+r()*.31,p=stem(O,polar(a,d*.32,h*(1-d*.58)),.008,.004,id===15?0x473a26:green)
 if(id===11){for(let j=-3;j<=3;j++)leaf(p,a+j*.42,.23,.068,-.06+r()*.04,green,.31,2)}
 else if(id===16)leaf(p,a,.33,.107,.48-d*.56,green,.51,3)
 else for(let j=0;j<8;j++){
 let q=p.clone().multiplyScalar(.28+j*.1)
 for(let f of [-1,1])leaf(q,a+f*1.14,.14-j*.009,id===5?.013:.044,.037,green,.17,id===15?1:3)}
 }
 for(let i=0;i<({5:24,11:6,13:12,15:0,16:3}[id]);i++){
 let a=i*2.4,d=r()*.34,q=polar(a,d,.98-d*.7-r()*.17)
 stem(O,q,id===16?.014:.005,.003,id===11?0x87394a:green)
 if(id===16){for(let k=0;k<5;k++)bloom(add(q,polar(k*2.4,.052,k*.034)),.088,0xfa3926,4,.65,2);continue}
 for(let k=0;k<10;k++){
 let p=q.clone().multiplyScalar(.65+k*.035),b=k*2.4
 if(id===5){for(let j=0;j<4;j++)leaf(p,b+j*1.57,.038-k*.002,.014,.036,k%2?0x8650c0:0xbb91ed,.06,2)}
 else {let m=stem(p,add(p,polar(b,.14-k*.012,.057)),.002,.001,green,3)
 for(let j=0;j<(id===13?16:3);j++)bloom(add(p.clone().lerp(m,r()),polar(A(),.014)),.015,id===13?cream:pink,4,.7)}
 }}}
 if(id===9){
 const palette=[[0x7899ff,0xa9c3ff,0x829afb],[0xff8aba,0xffc4d9,0xf575aa],[0xb085ed,0xd4b5ff,0xbf8ce4]][variant]
 for(let i=0;i<9;i++){
 let a=i*2.4,d=Math.sqrt(i/9),R=.57*d,h=1-d*d*.48+r()*.09,rad=.224-.084*d*d
 let base=stem(O,polar(a,R*.47,h*.41),.015,.009,wood)
 let top=stem(base,polar(a,R,h),.009,.005,green)
 for(let k=0;k<4;k++){
 let m=base.clone().lerp(top,.05+k*.218)
 for(let side of [0,Math.PI])leaf(m,a+k*1.59+side,.22,.081,-.09,green,.38,3)}
 for(let k=0;k<47;k++){
 let u=k/47,b=k*2.4,p=add(top,polar(b,rad*Math.sqrt(1-u*u),rad*.68*u))
 stem(top,p,.003,.0015,0x97a05a,3)
 bloom(p,rad*.287,palette[k%3],4,u,1,b)
 }
 }}
 if([18,21].includes(id)){
 for(let i=0;i<21;i++){
 let a=i*2.4,d=Math.sqrt(r()),wide=id===18||id===21,R=wide?.83:id===20?.39:.52
 let foot=polar(a,d*R*(id===2?.62:.23)),base=stem(foot,polar(a,d*R*.48,(id===2?.025:.105)+r()*.145),.012,.008)
 if(id===2||id===18||id===9)for(let f=0;f<4;f++)spray(add(base,polar(a,.12,f*.07)),.16,24)
 for(let j=0;j<3;j++){
 let b=a+j*.42-.42,q=stem(base,polar(b,d*R,.88-d*d*(wide?.48:.32)+r()*.125),.009,.003)
 for(let k=0;k<9;k++){let p=base.clone().lerp(q,k/9),ang=k*2.4+b
 for(let f of [0,Math.PI])leaf(p,ang+f,id===9?.193:id===20?.18:.124,id===9?.086:id===20?.024:.045,.045,id===20&&k>10?0xe16541:green,.23,id===2||id===18?2:3)}
 if(id===9&&i%2===0&&j===1){for(let k=0;k<64;k++){let t=k/64;bloom(add(q,polar(k*2.4,Math.sqrt(1-t*t)*.195,t*.148)),.046,k%2?0x86a5ff:0x9b96fb,4,t)}}
 if(id===14&&i%2===0&&j===1)bloom(q,.096,0xdb1526,7,.24,3)
 if(id===19&&j!==1)bloom(q,.102,0xff54a4,5,.48)
 if(id===21)for(let k=0;k<8;k++)bloom(add(q,polar(A(),r()*.058,r()*.03)),.026,pink)
 if(id===22||id===20)for(let k=0;k<5;k++)bloom(add(q,polar(k*2.4,.042,-k*.018)),.024,id===20?cream:pink,5,.14)
 }}}
 if(id>=23&&id<=25){
 for(let i=0;i<(id===25?5:3);i++){
 let a=i*2.4,p=polar(a,i===0&&id===25?0:.32,i*.012),R=.28+r()*.14,j=pos.length/3
 pt(p,green,.5)
 for(let k=0;k<=40;k++){let b=a+.16+(tau-.32)*k/40
 pt(add(p,polar(b,R,.024+.009*Math.sin(b*5))),green,k%3?.95:1.35)
 if(k)idx.push(j,j+k+1,j+k)}
 if(id===25)stem(add(p,V(.027,-.29,0)),p,.009,.006,green)}
 if(id!==25){let c=id===23?pink:0xfff6d9
 bloom(V(0,.06,0),.315,c,11,1,4)
 for(let k=0;k<30;k++)stem(V(0,.09,0),polar(k*2.4,.07*r(),.18+r()*.039),.009,.012,0xffb720,4)
 let p=V(.43,.13,-.07);stem(V(.4,0,0),p,.016,.013,green);for(let i=0;i<8;i++)leaf(p,i*.785,.008,.03,.123,c,.2,2)
 }}
 if(id===26){for(let i=0;i<1024;i++){let p=V(i%32/32-.484,0,Math.floor(i/32)/32-.484)
 for(let j=0;j<5;j++)leaf(p,A(),r()*.024,.012,.047+r()*.053,j%3?green:0x9cb63d,-.34)}
 let j=pos.length/3;for(let k=0;k<4;k++)pt(polar(Math.PI/4+k*tau/4,Math.SQRT1_2),0x466624);quad(j,j+1,j+2,j+3)}
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx)
 geo.computeBoundingBox();const box=geo.boundingBox,s=id===7||id===2?1:heights[id-1]/(box.max.y-box.min.y)
 geo.translate(0,id===25?0:-box.min.y,0);geo.scale(s,s,s);geo.computeVertexNormals()
 let mesh=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.88}));mesh.name='PETOPIA_'+id
 return mesh
}

const ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true})
ren.setSize(800,800)
const scene=new T.Scene(),sun=new T.DirectionalLight(0xfff2df,2.04)
sun.position.set(-4,8,5);scene.add(sun,new T.HemisphereLight(0xfffaff,0xffebdb,1.88))
let board=document.createElement('canvas'),ctx=board.getContext('2d')
board.width=2100;board.height=2220
window.make=async num=>{
 const id=num>26?9:num,variant=num>26?num-26:0,name=id===9?["绣球-蓝","绣球-粉","绣球-紫"][variant]:names[id-1]
 const mesh=model(id,variant),bin=await new GLTFExporter().parseAsync(mesh,{binary:true})
 let root=(await new GLTFLoader().parseAsync(bin,'')).scene
 let box=new T.Box3().setFromObject(root),center=box.getCenter(V()),size=box.getSize(V()),R=Math.max(...size.toArray())*.555
 scene.add(root)
 let index=[7,14,19,20,22,17,9,27,28,1,4,6,3,8,12,5,11,13,15,16,18,21,10,2,23,24,25,26].indexOf(num),row=index%3,y=180+row*670
 if(!row){
 ctx.fillStyle='#f6f3eb';ctx.fillRect(0,0,2100,2220)
 ctx.fillStyle='#214f40';ctx.font='bold 46px Arial';ctx.fillText('PETOPIA    /    FLORA',56,78)
 ctx.font='28px Arial';ctx.fillText('BOTANICAL STUDIES      •      '+String(Math.ceil((index+1)/3)).padStart(2,'0')+'   /   10',1540,74)
 ctx.font='26px Microsoft YaHei';['正视    FRONT','右视    RIGHT','俯视    TOP'].forEach((v,i)=>ctx.fillText(v,340+680*i,150))}
 ctx.fillStyle='#d2d6c8';ctx.fillRect(56,y,1988,2)
 ctx.fillStyle='#254839';ctx.font='bold 34px Microsoft YaHei';ctx.fillText(String(id).padStart(2,'0')+'    '+name,60,y+50)
 ctx.font='25px Arial';ctx.fillText(size.toArray().map(v=>v.toFixed(2)).join('  ×  ')+' m    /    '+mesh.geometry.index.count/3+' tris',1470,y+47)
 for(let i=0;i<3;i++){
 let cam=new T.OrthographicCamera(-R,R,R,-R,.001,50)
 cam.position.copy(center).add([V(0,0,15),V(15,0,0),V(0,15,0)][i]);if(i===2)cam.up.set(0,0,-1)
 cam.lookAt(center);ren.render(scene,cam)
 ctx.drawImage(ren.domElement,74+680*i,y+54,604,604)}
 scene.remove(root)
 const data=await new Promise(resolve=>{let f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(new Blob([bin]))})
 let jpg
 if(row===2||id===26){let c=document.createElement('canvas');c.width=2100;c.height=y+684;c.getContext('2d').drawImage(board,0,0);jpg=c.toDataURL('image/jpeg',.95).split(',')[1]}
 return {data,jpg,name}
}
