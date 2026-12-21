import {WebGLRenderer,Scene,OrthographicCamera,SphereGeometry,MeshBasicMaterial,TextureLoader,Mesh,SRGBColorSpace} from 'three'
// Project the original front photograph onto the hemisphere facing the camera.
export function mount(el:HTMLDivElement){
const gl=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
const scene=new Scene(),camera=new OrthographicCamera(-1.02,1.02,1.02,-1.02,.1,10)
camera.position.z=3
const geo=new SphereGeometry(1,96,64)
const {position,uv}=geo.attributes
for(let j=0;j<position.count;j++)uv.setXY(j,.5+.494*position.getX(j),.5+.494*position.getY(j))
const tex=new TextureLoader().load('/ball.webp',()=>{el.classList.add('ready')})
tex.colorSpace=SRGBColorSpace
const mat=new MeshBasicMaterial({map:tex})
const mesh=new Mesh(geo,mat);scene.add(mesh)
gl.setSize(740,740,false)
el.appendChild(gl.domElement)
let x=0,y=0,last=0,frame=0,visible=true
const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting})
observer.observe(el)
function move(e:PointerEvent){x=e.clientX/innerWidth-.5;y=e.clientY/innerHeight-.5}
window.addEventListener('pointermove',move)
function render(t:number){
 frame=requestAnimationFrame(render)
 if(!visible||t-last<40)return
 last=t
 mesh.rotation.z=.13*Math.sin(t*.00032)
 mesh.rotation.y+=((.075*Math.cos(t*.00041)+x*.12)-mesh.rotation.y)*.09
 mesh.rotation.x+=((.06*Math.sin(t*.00034)+y*.14)-mesh.rotation.x)*.09
 camera.position.x+=(x*.034-camera.position.x)*.08
 gl.render(scene,camera)
}
render(0)
return ()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('pointermove',move);mat.dispose();tex.dispose();geo.dispose();gl.dispose();gl.domElement.remove();el.classList.remove('ready')}
}
