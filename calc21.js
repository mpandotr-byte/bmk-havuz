(()=>{
'use strict';
const form=document.querySelector('form[data-kind]');
if (!form) return;
const kind=form.dataset.kind,en=document.documentElement.lang==='en',outputs=[...form.querySelectorAll('output')],msg=document.getElementById('note'),inputs=[...form.querySelectorAll('input')],fmt=new Intl.NumberFormat(en?'en-GB':'tr-TR',{maximumFractionDigits:2});
function calc(){
 const x=inputs.map(el=>el.value===''?null:el.valueAsNumber),[a,b,c,d]=x;
 let y=[],note='';
 const bad=inputs.find(el=>!el.validity.valid);
 const missing=x.some((n,i)=>n===null&&!((kind==='area'&&i===2)||(kind==='pool'&&i===3)));
 inputs.forEach(el=>el.setAttribute('aria-invalid',String(!el.validity.valid)));
 if(bad){
 const label=bad.getAttribute('aria-label').trim();
 note=label+' — '+(bad.validity.stepMismatch?(en?'Enter a whole number.':'Tam sayı girin.'):(en?'Enter a number between ':'Geçerli aralık ')+fmt.format(+bad.min)+' – '+fmt.format(+bad.max));
 }else if(missing){
 note=en?'Complete the empty fields.':kind==='quote'||kind==='rent'?'Eksik tutarları tamamlayın. Dahil olan giderlere 0 yazın.':'Boş alanları doldurun.';
 }else if(kind==='area'){
 if(a>b){note='Net alan brüt alanı aşamaz.';inputs[0].setAttribute('aria-invalid','true')}
 else y=[a/b*100,b-a,c===null?null:c/a];
 }else if(kind==='pool'){
 y=[a*b*30,a*b*c,d===null?null:a*b*30*d,d===null?null:a*b*c*d];
 if(d===null)note='TL hesabı için elektrik birim fiyatını ekleyin.';
 }else if(kind==='shop'){
 const total=a+b+c+d;
 if(!total)note='En az bir kullanım alanı sıfırdan büyük olmalı.';
 else y=[total,a/total*100];
 }else if(kind==='pack'){
 const q=a*b*(1+c/100),ratio=q/d;
 const packs=Math.max(1,Math.ceil(ratio-Number.EPSILON*ratio*3));
 if(Number.isSafeInteger(packs))y=[a*b,q,packs,packs*d];
 else note=en?'Split the order into smaller batches.':'Hesabı daha küçük partilere ayırın.';
 }else if(kind==='quote'||kind==='rent'){
 const rent=kind==='rent';
 let u=0,v=0;
 for(let i=0;i<(rent?8:10);i+=2){u+=Math.round(x[i]*100);v+=Math.round(x[i+1]*100)}
 const A=rent?u*12+Math.round(x[8]*100):u,B=rent?v*12+Math.round(x[9]*100):v;
 y=(rent?[u,v,A,B,Math.abs(A-B)]:[u,v,Math.abs(A-B)]).map(n=>n/100);
 note=A===B?'İki toplam eşit.':(A<B?'A':'B')+' seçeneğinin '+(rent?'ilk yıl ':'')+'toplamı daha düşük.';
 }
 msg.textContent=note;
 outputs.forEach((o,i)=>o.textContent=Number.isFinite(y[i])?fmt.format(y[i]):'—');
}
form.addEventListener('input',calc);
form.addEventListener('reset',()=>setTimeout(calc,0));
form.addEventListener('submit',e=>e.preventDefault());
document.querySelector('#print').onclick=()=>window.print();
calc();
})();
