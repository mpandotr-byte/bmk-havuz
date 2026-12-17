(()=>{
const form=document.querySelector('form'),kind=form.dataset.kind,english=document.documentElement.lang==='en',out=[...document.querySelectorAll('output')],msg=document.getElementById('note'),inputs=[...form.querySelectorAll('input')],fmt=new Intl.NumberFormat(english?'en-GB':'tr-TR',{maximumFractionDigits:2});
function calc(){
 const x=inputs.map(el=>el.value===''?null:el.valueAsNumber),[a,b,c,d]=x;
 const bad=inputs.some(el=>!el.validity.valid)||kind==='area'&&a>b&&b!=null;
 const missing=x.some((n,i)=>n===null&&!((kind==='area'&&i===2)||(kind==='pool'&&i===3)));
 let y=[];
 if(!bad&&!missing){
 if(kind==='area')y=[a/b*100,b-a,c===null?null:c/a];
 if(kind==='pool')y=[a*b*30,a*b*c,d===null?null:a*b*30*d,d===null?null:a*b*c*d];
 if(kind==='shop'){let total=a+b+c+d;y=[total,total?a/total*100:null]}
 if(kind==='pack'){let q=a*b*(1+c/100),packs=Math.max(1,Math.ceil(q/d-1e-10));y=[a*b,q,packs,packs*d]}
 if(kind==='quote'||kind==='rent'){
 let u=0,v=0;
 for(let i=0;i<(kind==='rent'?8:10);i+=2){u+=x[i];v+=x[i+1]}
 y=kind==='rent'?[u,v,u*12+x[8],v*12+x[9],Math.abs(u*12+x[8]-v*12-x[9])]:[u,v,Math.abs(u-v)];
 }
 }
 msg.textContent=bad?(english?'Check input ranges and use whole room counts.':kind==='area'?'Net alan brütü aşamaz. Alanlar sıfırdan büyük olmalı.':'Girişleri kontrol edin. Negatif değer kullanmayın. Adet ve gün alanlarına tam sayı girin.'):missing?(english?'Complete the empty fields.':'Boş alanları doldurun. Dahil olan giderlere 0 yazın.'):kind==='pool'&&d===null?'TL hesabı için elektrik birim fiyatını ekleyin.':'';
 out.forEach((o,i)=>o.textContent=Number.isFinite(y[i])?fmt.format(y[i]):'—');
}
form.addEventListener('input',calc);form.addEventListener('reset',()=>setTimeout(calc,0));form.addEventListener('submit',e=>e.preventDefault());document.querySelector('#print').onclick=()=>window.print();calc();
})();