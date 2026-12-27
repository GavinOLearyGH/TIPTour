// One activation, one persisted resume. Explicitly complete a stationary
// touch on the result button; suppress its synthetic click. Native click
// remains available for mouse, keyboard and assistive technology.
export function bindResultActivation(button,activate){
 if(!button)return;
 let pressed=null;
 button.addEventListener('touchstart',event=>{
  const t=event.changedTouches[0];
  pressed=event.touches.length===1&&t?{id:t.identifier,x:t.clientX,y:t.clientY}:null;
 },{passive:true});
 button.addEventListener('touchcancel',()=>{pressed=null},{passive:true});
 button.addEventListener('touchend',event=>{
  const t=Array.from(event.changedTouches).find(t=>t.identifier===pressed?.id),p=pressed;pressed=null;
  if(!t||!p||event.touches.length||Math.hypot(t.clientX-p.x,t.clientY-p.y)>24)return;
  const b=button.getBoundingClientRect();
  if(t.clientX<b.left||t.clientX>b.right||t.clientY<b.top||t.clientY>b.bottom)return;
  event.preventDefault();event.stopPropagation();activate(button);
 },{passive:false});
 button.addEventListener('click',event=>{
  event.preventDefault();event.stopPropagation();activate(button);
 });
}
