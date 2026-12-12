function resumen(datos, elegir) {
  const $ = id => document.getElementById(id);
  const dia = 86400000;
  const num = n => n.toLocaleString('es-EC',{minimumFractionDigits:2,maximumFractionDigits:2});
  const fecha = d => new Date(d).toLocaleDateString('es-EC',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const signo = v => (v>0?'+':'')+num(v);
  const ahora = Date.now();
  function curvas() {
    for(let n=0;n<34;n++){
      const y = 7*n-55;
      const p=document.createElementNS('http://www.w3.org/2000/svg','path');
      p.setAttribute('d','M0 '+(y+95)+' C180 '+(y+240)+' 180 '+(y-85)+' 340 '+y+
        ' S540 '+(y+120-n*3)+' 700 '+(y-42));
      p.setAttribute('fill','none');
      p.setAttribute('stroke',n%5?'#57c4b8':'#a5ebd5');
      $('relieve').append(p);
    }
  }
  curvas();
  function evaluar([nombre,info]) {
    const {serie,min,max,critica,futuro}=info;
    const [d,v]=serie.at(-1);
    const cambio=serie.find(([f])=>Date.parse(f)===Date.parse(d)-7*dia);
    const estado=x=>x<min?'Bajo mínimo':x>max?'Sobre máximo':
      critica!=null&&x<critica?'Bajo nivel crítico':'En rango';
    const situacion=estado(v);
    const limite=situacion==='Sobre máximo'?max:situacion==='Bajo nivel crítico'?critica:min;
    let racha=0;
    for(let i=serie.length-1;i>=0;i--){
      if(Date.parse(d)-Date.parse(serie[i][0])!==racha*dia||estado(serie[i][1])!==situacion)break;
      racha++;
    }
    return {nombre,d,v,cambio:cambio?v-cambio[1]:null,min,max,critica,situacion,limite,racha,serie,
      fuera:situacion!=='En rango',pronostico:futuro.at(-1)};
  }
  const filas=Object.entries(datos).map(evaluar);
  const fechas=filas.map(x=>x.d).sort();
  const alertas=filas.filter(x=>x.fuera).sort((a,b)=>b.racha-a.racha);
  const foco=alertas[0]||filas[0];
  const corte=fechas[0]===fechas.at(-1)?fecha(fechas[0]):fecha(fechas[0])+' a '+fecha(fechas.at(-1));
  $('corte').textContent='Lecturas del '+corte+' · Medianoche de Ecuador continental · Altitud en metros sobre el nivel del mar';
  const desactualizado=ahora-Date.parse(fechas[0]+'T00:00:00-05:00')>2*dia;
  if(desactualizado||fechas[0]!==fechas.at(-1)){
    $('aviso').hidden=false;
    $('aviso').textContent='Hay lecturas de más de 48 horas o con fechas distintas. Verifica el último dato de CELEC antes de usar las estimaciones.';
  }
  function tendencia(x){
    const fin=Date.parse(x.d), puntos=x.serie.filter(([d])=>fin-Date.parse(d)<30*dia);
    const vs=puntos.map(a=>a[1]), base=Math.min(...vs), rango=Math.max(...vs)-base;
    const trazo=puntos.map(([d,v],i)=>{
      const salto=!i||Date.parse(d)-Date.parse(puntos[i-1][0])!==dia;
      return (salto?'M':'L')+(2+186*(1-(fin-Date.parse(d))/(29*dia)))+' '+(rango?36-31*(v-base)/rango:20);
    }).join(' ');
    return '<svg viewBox="0 0 190 41" aria-hidden="true" preserveAspectRatio="none">'+
      '<path stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke" d="'+trazo+'"/></svg>';
  }
  function abrir(x){
    elegir(x.nombre);
    location.hash='niveles';
    $('niveles').scrollIntoView();
  }
  for(const x of filas){
    const card=document.createElement('button');
    card.className='ficha'+(x.fuera?' atencion':'');
    const cambio=x.cambio===null?'Sin lectura comparable':signo(x.cambio)+' m en 7 días';
    card.innerHTML='<span class="linea"><b>'+x.nombre+'</b><span class="badge">'+x.situacion+'</span></span>'+
      '<strong>'+num(x.v)+' <small>m</small></strong><span class="delta">'+cambio+'</span>'+
      tendencia(x)+'<span class="linea mini"><span>Últimos 30 días</span><span>'+fecha(x.d)+'</span></span>'+
      '<span class="banda">Rango '+num(x.min)+' – '+num(x.max)+' m'+
      (x.critica===null?'':' · Crítica '+num(x.critica)+' m')+'</span>';
    card.onclick=()=>abrir(x);
    $('tarjetas').append(card);
  }
  $('explorar').onclick=e=>{e.preventDefault();abrir(foco)};
  $('titular').textContent=alertas.length?foco.nombre+' lleva '+foco.racha+
    (foco.racha===1?' día ':' días ')+({'Bajo mínimo':'por debajo del mínimo','Sobre máximo':'por encima del máximo','Bajo nivel crítico':'por debajo de la cota crítica'})[foco.situacion]:'Los tres embalses están en rango';
  const p=foco.pronostico;
  $('lectura').textContent=(foco.fuera?'La última lectura quedó '+num(Math.abs(foco.v-foco.limite))+' m '+(foco.v>foco.limite?'por encima':'por debajo')+' del umbral de '+num(foco.limite)+' m. ':
    'La comparación se basa en los rangos declarados de cada embalse. ')+
    (p&&!desactualizado?'Para '+foco.nombre+', la estimación al '+fecha(p.fecha)+' es de '+num(p.valor)+
    ' m. El error absoluto medio a siete días fue de '+num(p.mae)+' m.'+
      (foco.fuera&&p.bajo<=foco.limite&&p.alto>=foco.limite?' El rango estimado incluye valores a ambos lados de ese umbral.':''):'')+
    (alertas.length>1?' También fuera de rango: '+alertas.slice(1).map(a=>a.nombre).join(', ')+'.':'');
  function rol(privado){
    $('publico').setAttribute('aria-pressed',!privado);
    $('privado').setAttribute('aria-pressed',privado);
    $('publicPanel').hidden=privado;
    $('businessPanel').hidden=!privado;
    $('enfoque').textContent=privado?'Sector privado · Operaciones':'Sector público · Seguimiento';
    $('accion').textContent=privado?
      'Operaciones puede contrastar el escenario con la carga medida y la autonomía comprobada. Antes de modificar turnos, consulta los avisos de tu distribuidora.':
      (alertas.length?'Solicita al operador la evolución de caudales y restricciones de generación. ':'Mantén la revisión diaria de cotas y caudales. ')+
      'Contrasta la lectura con el reporte de CENACE antes de emitir un aviso público.';
  }
  $('publico').onclick=()=>rol(false);
  $('privado').onclick=()=>rol(true);
  rol(false);
  const place=$('place');
  const zona=$('zona');
  function provincia(){
    if(!place.value)return;
    zona.value=place.value;
    const [mw,gwh]=regionesEC[place.value];
    const saldo=mw-gwh/8.76;
    $('saldoZona').textContent='En '+place.value+', la potencia efectiva instalada fue de '+num(mw)+' MW y el consumo medio de '+num(gwh/8.76)+' MW. Saldo local de '+signo(saldo)+' MW.';
    $('pasoZona').textContent=saldo<0?
      'Verifica la demanda máxima y la capacidad de transferencia desde otras provincias antes de priorizar obras. La red puede cubrir esa diferencia.':
      'Contrasta el pico local con la generación disponible y las restricciones de red. Un saldo positivo no garantiza autonomía.';
  }
  if(place.options.length){
    for(const o of place.options)zona.add(new Option(o.text,o.value));
    zona.onchange=()=>{place.value=zona.value;place.dispatchEvent(new Event('change'))};
    place.addEventListener('change',provincia);
    $('electricidad').addEventListener('click',provincia);
    $('mapLink').onclick=()=>$('byProvince').click();
    provincia();
  }else $('saldoZona').textContent='Datos territoriales no disponibles.';
  function simular(){
    const campos=['load','hours','backup','runtime'].map($);
    const [kw,h,res,a]=campos.map(c=>c.valueAsNumber);
    const out=$('resultado');
    if(campos.some(c=>!Number.isFinite(c.valueAsNumber)||!c.validity.valid)||kw<=0||h<=0){
      out.textContent='Ingresa carga y duración positivas. Usa 0 si no hay respaldo o autonomía.';
      return;
    }
    const total=kw*h, cubierto=Math.min(kw,res)*Math.min(h,a);
    out.textContent=Number.isFinite(total)?num(total-cubierto)+' kWh sin cubrir de '+num(total)+' kWh requeridos.':'Revisa los valores ingresados.';
  }
  $('params').oninput=simular;
  simular();
  window.addEventListener('beforeprint',()=>{
    $('printDate').textContent=new Date().toLocaleDateString('es-EC');
  });
  document.querySelector('a[href="#archivo"]').onclick=()=>{$('archivo').open=true};
  $('printBrief').onclick=()=>window.print();
  const links=[...document.querySelectorAll('nav a')];
  function ubicar(){
    const actual=links.filter(a=>$(a.hash.slice(1))?.getBoundingClientRect().top<110).at(-1)||links[0];
    for(const a of links)a.setAttribute('aria-current',a===actual?'location':'false');
  }
  window.addEventListener('scroll',ubicar,{passive:true});
  document.addEventListener("DOMContentLoaded",ubicar);
}
