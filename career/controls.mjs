// V0.3A direct ball gesture, over the verified V0.2D timing and V0.2F putt line.
import {momentSetup,momentInput,clampAim} from '../moment/putting.mjs';
import {CANCEL_DEPTH} from '../arena/controls.mjs';
export {CANCEL_DEPTH};
export function gesture(dx,dy,travel,putting,baseAim=0){
 if(![dx,dy,travel,baseAim].every(Number.isFinite)||travel<=0)throw Error('Invalid gesture');
 const depth=Math.max(0,Math.min(1,dy/travel));
 const aim=putting?clampAim(baseAim-Math.atan2(dx,Math.max(12,dy))*180/Math.PI):0;
 return {depth,aim};
}
export function shotInput(h,ball,p,depth,impact,aim=0){
 const prepared=momentSetup(h,ball,p,aim);
 return momentInput(prepared,depth,impact);
}
