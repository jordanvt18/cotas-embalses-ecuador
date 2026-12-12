(() => {
  const $ = id => document.getElementById(id);
  const fmt = n => n.toLocaleString('es-EC',{minimumFractionDigits:2,maximumFractionDigits:2});
  const mw = n => fmt(n)+' MW';
  const diff = p => regionesEC[p][0]-regionesEC[p][1]/8.76;
  const ordered = Object.keys(regionesEC).sort((a,b)=>diff(a)-diff(b));
  const geo = $('geo');
  let detail = false;
  function bar(label,value,limit,orange=false){
    return '<div class="row"><span>'+label+'</span><b>'+mw(value)+'</b></div>'+
      '<div class="track"><div style="width:'+100*value/limit+'%;'+(orange?'background:#cf7222':'')+'"></div></div>';
  }
  function selectProvince(p){
    $('place').value=p;
    const cs=regionesEC[p][3];
    $('canton').replaceChildren(...cs.map(([name],i)=>new Option(name,i)));
    $('canton').value=cs.reduce((best,c,i)=>c[1]>cs[best][1]?i:best,0);
    render();
  }
  function layer(isCanton){
    detail=isCanton;
    $('byProvince').setAttribute('aria-pressed',!detail);
    $('byCanton').setAttribute('aria-pressed',detail);
    $('cantonLabel').hidden=!detail;
    $('negative').hidden=detail;
    render();
  }
  const palette = ['#b43b2e','#f5ad60','#73c6b8','#146665'];
  const heat = n => palette[n < -25 ? 0 : n < 0 ? 1 : n < 100 ? 2 : 3];
  const local = n => n===null?'#cfd9df':n<10?'#91cbe3':n<100?'#357ab2':'#243e77';
  const guide = () => detail?'Selecciona un cantón para consultar sus centrales.':'Selecciona una provincia para ver la comparación.';
  function render(){
    const p=$('place').value, [cap,gwh,,cs]=regionesEC[p], k=+$('canton').value;
    const selected=detail?cs[k][0]:p;
    $('regionTitle').textContent=selected;
    $('scope').textContent=detail?'Potencia registrada · Catastro de octubre de 2026':'Potencia local menos consumo medio · 2025';
    const val=detail?cs[k][1]:diff(p);
    $('balance').textContent=val===null?'Sin registro':(val>0&&!detail?'+':'')+mw(val);
    $('balance').style.color=detail?'#243e77':val<0?'#a43920':'#00675c';
    const average=gwh/8.76, max=Math.max(cap,average);
    $('territory').innerHTML=detail?'':bar('Potencia efectiva',cap,max)+bar('Consumo medio',average,max,true);
    $('context').textContent=detail?
      (val===null?'Sin centrales activas identificadas.':cs[k][2]+(cs[k][2]===1?' central activa registrada en ':' centrales activas registradas en ')+selected+'.')+
      ' Sin consumo cantonal comparable, no se puede calcular la brecha.':
      fmt(gwh)+' GWh consumidos en el año. '+(val<0?'El consumo medio superó la potencia local.':'La potencia local alcanzó o superó el consumo medio.');
    $('mapCaption').textContent=detail?'Capacidad por cantón · '+p+'. El color gris indica falta de registros.':
      'Saldo local en MW · ARCONEL 2025. En rojo y naranja, las provincias con saldo negativo.';
    const legend=detail?[['#cfd9df','Sin registro'],['#91cbe3','< 10'],['#357ab2','10 a < 100'],['#243e77','≥ 100 MW']]:
      palette.map((c,i)=>[c,['< −25','−25 a < 0','0 a < 100','≥ 100 MW'][i]]);
    $('keys').innerHTML=legend.map(([color,label])=>'<span><i style="background:'+color+'"></i>'+label+'</span>').join('');
    $('tip').textContent=guide();
    geo.setAttribute('aria-label',detail?'Potencia por cantón de '+p:'Saldo local de potencia por provincia');
    geo.replaceChildren();
    geo.setAttribute('viewBox','300 110 3350 3500');
    const make=(tag,attrs)=>{
      const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [a,b] of Object.entries(attrs))node.setAttribute(a,b);
      geo.append(node);return node;
    };
    if(!detail){
      make('rect',{x:2540,y:2600,width:1030,height:960,rx:80,fill:'#e4eef3'});
      make('text',{x:3050,y:2760}).textContent='Galápagos';
    }
    const rows=detail?cs:Object.entries(regionesEC).map(([name,r])=>[name,diff(name),0,r[2]]);
    const labels=[];
    for(const [i,[name,value,,d]] of rows.entries()){
      const desc=name+' · '+(value===null?'Sin registro':mw(value));
      const path=make('path',{d,fill:detail?local(value):heat(value),role:'button',tabindex:0,
        'aria-label':desc,'aria-pressed':name===selected,'fill-rule':'evenodd'});
      if(!detail&&name==='Galápagos')path.setAttribute('transform','translate(4980 2820) scale(.44)');
      if(name===selected)path.classList.add('active');
      path.onpointerenter=path.onfocus=()=>{$('tip').textContent=desc};
      path.onpointerleave=path.onblur=()=>{$('tip').textContent=guide()};
      path.onclick=()=>{
        if(detail){$('canton').value=i;render()}else selectProvince(name);
      };
      path.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){
          e.preventDefault();path.onclick();geo.querySelector('.active').focus({preventScroll:true});
        }
      };
      if(!detail&&value<0)labels.push([name,ordered.indexOf(name)+1]);
    }
    geo.append(geo.querySelector('.active'));
    if(detail){
      const b=geo.getBBox(), size=Math.max(b.width,b.height)*1.09;
      geo.setAttribute('viewBox',[b.x+(b.width-size)/2,b.y+(b.height-size)/2,size,size].join(' '));
    }else{
      const points={'Pichincha':[1760,1095],'Manabí':[970,1390],'Chimborazo':[1620,1990],
        'Cotopaxi':[1590,1385],'Carchi':[2000,610],'Bolívar':[1470,1830],'Los Ríos':[1230,1660]};
      for(const [name,rank] of labels){
        const [x,y]=points[name];
        make('text',{x,y:y+33}).textContent=rank;
      }
    }
    for(const b of $('ranking').children)b.setAttribute('aria-current',b.dataset.name===p);
  }
  for(const p of Object.keys(regionesEC))$('place').add(new Option(p,p));
  for(const [i,p] of ordered.filter(n=>diff(n)<0).entries()){
    const b=document.createElement('button');
    b.dataset.name=p;
    b.innerHTML='<span>'+(i+1)+'. '+p+'</span><b>'+mw(diff(p))+'</b>';
    b.onclick=()=>selectProvince(p);
    $('ranking').append(b);
  }
  $('byCanton').onclick=()=>layer(true);
  $('byProvince').onclick=()=>layer(false);
  $('place').onchange=()=>selectProvince($('place').value);
  $('canton').onchange=render;
  selectProvince(ordered[0]);

  // Tabla 1.8 de CENACE. Demanda máxima en MW y energía en GWh.
  const series=[[5110.08,32650.66],...[[4951.49,2757.24],[4922.9,2527.66],[5099.94,2839.76],[5104.01,2814.18],[5110.08,2842.15],[4759.59,2609.79],[4696.95,2647.27],[4680.25,2633.16],[4978.65,2679.86],[4853.01,2749.82],[4998.89,2681.53],[5059.94,2868.23]]];
  const months=['Todo el año','Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  months.slice(1).forEach((name,i)=>$('month').add(new Option(name,i+1)));
  function national(){
    const i=+$('month').value,[peak,energy]=series[i];
    $('power').innerHTML=bar('Potencia efectiva · diciembre',7707.31,7707.31)+bar('Demanda máxima · '+months[i],peak,7707.31,true);
    $('energyNote').textContent=(i?months[i]+' de 2025':'2025')+' · Demanda de energía de '+fmt(energy)+' GWh.';
  }
  $('month').onchange=national;
  national();
})();
