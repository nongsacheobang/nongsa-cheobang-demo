/* Farm-wide local model for both mockup surfaces. Each order stores its own immutable line prices. */
(() => {
  'use strict';
  // v21: 상품·매장 목록은 mall-catalog.js(가상 매장 4곳·80개)에서 받는다.
  const {products,stores}=window.FarmCatalog;
  const price=n=>n.toLocaleString('ko-KR')+'원';
  const newId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const key=scope=>(window.FarmTrial?.ns||'damyang-public-v21-')+'mall/'+scope;
  const storage=scope=>scope.startsWith('preview-')?sessionStorage:localStorage;
  const validQty=n=>Number.isInteger(n)&&n>=1&&n<=99;
  const imageItems=()=>[{product:'hose',qty:2},{product:'gloves',qty:1}];
  const snapshot=cart=>cart.map(({product,qty})=>{const p=products[product];return {product,qty,name:p.name,unitPrice:p.price,virtual:!!p.virtual,store:p.store,storeName:stores[p.store].name};});
  const total=items=>items.reduce((n,row)=>n+row.unitPrice*row.qty,0);
  function initial(scope){
    const preview=scope.startsWith('preview-')?scope.slice(8).split(':')[0]:'';
    const cart=['cart','checkout'].includes(preview)?imageItems():[];
    const items=snapshot(preview.startsWith('legacy-')?[{product:'hose',qty:2}]:imageItems());
    const seed={id:'fixture',items,total:total(items),createdAt:'2026-11-23T01:00:00.000Z'};
    const drafts=preview==='checkout'?{fixture:{...seed,mode:'cart',revision:'initial'}}:{};
    const orders=['complete','receipt','orders','legacy-receipt','legacy-orders'].includes(preview)?{fixture:seed}:{};
    return {cart,revision:'initial',drafts,orders};
  }
  function read(scope='farm'){
    const raw=storage(scope).getItem(key(scope));
    const state=raw?JSON.parse(raw):initial(scope);
    state.cart=(Array.isArray(state.cart)?state.cart:[]).filter(row=>Object.hasOwn(products,row.product));   // 카탈로그에서 빠진 예전 상품은 장바구니에서 거른다
    return state;
  }
  function change(scope,mutate){
    const write=()=>{const state=read(scope);const result=mutate(state);storage(scope).setItem(key(scope),JSON.stringify(state));return result;};
    return navigator.locks?.request?navigator.locks.request(key(scope),write):Promise.resolve().then(write);
  }
  function add(id,qty,scope='farm'){
    return change(scope,state=>{
      if(!Object.hasOwn(products,id)||!validQty(qty))throw Error('상품과 수량을 확인해 주세요.');
      const current=state.cart.find(row=>row.product===id);
      if((current?.qty||0)+qty>99)throw Error('한 품목은 99개까지 담을 수 있어요.');
      if(current)current.qty+=qty;else state.cart.push({product:id,qty});
      state.revision=newId();
    });
  }
  function adjust(id,delta,scope='farm'){
    return change(scope,state=>{
      const row=state.cart.find(r=>r.product===id);if(!row)return;
      if(delta==='remove')state.cart=state.cart.filter(r=>r.product!==id);
      else if(validQty(row.qty+delta))row.qty+=delta;else return;
      state.revision=newId();
    });
  }
  function begin(mode,id,qty,scope='farm'){
    return change(scope,state=>{
      const cart=mode==='cart'?state.cart:[{product:id,qty}];
      if(!cart.length||cart.some(r=>!Object.hasOwn(products,r.product)||!validQty(r.qty)))throw Error('상품과 수량을 확인해 주세요.');
      const items=snapshot(cart),draft={id:newId(),items,total:total(items),mode,revision:state.revision};
      state.drafts[draft.id]=draft;return draft.id;
    });
  }
  function pay(id,scope='farm',method){
    return change(scope,state=>{
      if(Object.hasOwn(state.orders,id))return state.orders[id];
      const draft=Object.hasOwn(state.drafts,id)&&state.drafts[id];
      if(!draft)throw Error('주문서를 다시 열어 주세요.');
      if(draft.mode==='cart'&&draft.revision!==state.revision)throw Error('장바구니가 바뀌었어요. 장바구니에서 다시 주문해 주세요.');
      const order={id,items:draft.items,total:draft.total,createdAt:new Date().toISOString()};
      if(typeof method==='string'&&method)order.method=method;   // 261127 체험본: 등록한 가상 카드 이름
      state.orders[id]=order;delete state.drafts[id];
      if(draft.mode==='cart'){state.cart=[];state.revision=newId();}
      return order;
    });
  }
  // 261130: 체험판 지난 주문도 영수증을 열 수 있게(저장된 주문이 없으면 지난 주문에서 찾는다)
  function getOrder(id,scope='farm'){const items=read(scope).orders;if(Object.hasOwn(items,id))return items[id];return scope==='farm'?demoOrders().find(o=>o.id===id)||null:null;}
  function orders(scope='farm'){return Object.values(read(scope).orders).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));}
  // 261130 허간: 지출 보기에서 월별·연도별이 농가의 보통 달처럼 보이게 넣은 체험판 지난 주문(저장하지 않음, 오늘 이전 것만, 체험판만).
  //  - 한 달 주문 건수는 7~37건(허간 지정). 달마다 고정된 무작위라 새로고침해도 같은 값이 나온다.
  //  - 품목은 시설 딸기 농가의 철에 맞춘다(겨울 보온·봄 수확·초여름 육묘·늦여름 비닐·정식 준비).
  const SEASON={
    winter:['h-hook','h-clear-tape','k-winter','h-curtain','h-thermo','h-clip','k-headlamp','g-basket','g-harvest-snip','k-nitrile'],
    spring:['g-basket','g-harvest-snip','k-nitrile','g-sprayer','g-hand-spray','h-shade','k-sun-hat','k-sleeve','h-insect-net','g-pot','g-runner-pin'],
    early:['g-tray','g-soil','g-label','g-pot','g-runner-pin','k-scarf','k-raincoat','w-drain-net','w-pail','g-compost','k-hat'],
    late:['h-film-10m','h-spring','h-tie','g-perlite','w-drip','w-pe-pipe','w-tee','g-mulch','g-stake','w-nipple','h-po-5m'],
    fall:['h-curtain','h-band','h-clamp','k-knee','g-twine','h-hook','h-clear-tape','k-winter','h-thermo','g-clip','g-ring']
  };
  const seasonOf=m=>m<=2||m===12?'winter':m<=5?'spring':m<=7?'early':m<=9?'late':'fall';
  function seeded(seed){let x=Math.imul(seed,2654435761)>>>0||1;const next=()=>{x^=x<<13;x>>>=0;x^=x>>17;x^=x<<5;x>>>=0;return x/4294967296;};for(let i=0;i<8;i++)next();return next;}
  let PAST=null;
  function pastOrders(){
    if(PAST)return PAST;
    PAST=[];
    for(const y of [2025,2026])for(let m=1;m<=12;m++){
      const r=seeded(y*100+m),pool=SEASON[seasonOf(m)].filter(id=>Object.hasOwn(products,id)),days=new Date(Date.UTC(y,m,0)).getUTCDate();
      const n=7+Math.floor(r()*31);   // 7~37건
      for(let i=0;i<n;i++){
        const d=1+Math.floor(r()*days),h=6+Math.floor(r()*13),mi=Math.floor(r()*60),k=1+Math.floor(r()*3),lines=[];
        for(let j=0;j<k;j++){const id=pool[Math.floor(r()*pool.length)];if(!lines.some(l=>l[0]===id))lines.push([id,1+Math.floor(r()*3)]);}
        const at=new Date(Date.UTC(y,m-1,d,h-9,mi)).toISOString();   // 한국 시각 h시
        PAST.push(['past-'+String(y).slice(2)+String(m).padStart(2,'0')+String(d).padStart(2,'0')+'-'+i,at,lines]);
      }
    }
    return PAST;
  }
  const kstDay=s=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(s));
  function demoOrders(now=new Date()){
    if(!window.FarmTrial?.on)return [];
    return pastOrders().filter(([,at])=>new Date(at)<now).map(([id,createdAt,lines])=>{const items=snapshot(lines.filter(([p])=>Object.hasOwn(products,p)).map(([product,qty])=>({product,qty})));return {id,createdAt,items,total:total(items),method:'가상 농협카드 •••• 4821',demo:true};});
  }
  // 지출 계산용 주문 목록: 이 기기의 모의 주문 + (체험본·농장 구역일 때만) 체험판 지난 주문
  function spendOrders(scope='farm',now=new Date()){
    const list=[...orders(scope),...(scope==='farm'?demoOrders(now):[])];
    return list.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
  }
  window.FarmShop={products,stores,price,read,add,adjust,begin,pay,getOrder,orders,snapshot,total,spendOrders,kstDay};
})();
