/* Corre antes de pintar y también lo usa el selector. */
const tamanosLetra=Object.freeze({'1':'Normal','1.15':'Grande','1.3':'Más grande'});
let tamanoLetra='1';
try{
  const guardado=localStorage.getItem('tamano-letra');
  if(Object.prototype.hasOwnProperty.call(tamanosLetra,guardado))tamanoLetra=guardado;
}catch(e){}
function aplicarTamanoLetra(tamano){
  document.documentElement.style.setProperty('--escala-letra',tamano);
  document.documentElement.toggleAttribute('data-letra-grande',tamano!=='1');
}
aplicarTamanoLetra(tamanoLetra);

const temaMotor=(()=>{
  const parejas=[['vino','pastel'],['noche','minimal'],['galaxia','lavanda'],['atardecer','durazno'],
    ['oceano','oceano-claro'],['bosque','bosque-claro']];
  const claros=parejas.map(([,claro])=>claro);
  const sistema=matchMedia('(prefers-color-scheme: dark)');
  const color=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c.toLowerCase():'#e85d84';
  const valido=t=>t==='auto'||t==='propio'||parejas.some(p=>p.includes(t));
  const leer=()=>{
    try{
      const t=localStorage.getItem('tema');
      return {t:valido(t)?t:'vino',hora:localStorage.getItem('tema-hora')==='1',par:localStorage.getItem('tema-par')==='1',c:color(localStorage.getItem('tema-color'))};
    }catch(e){return {t:'vino',hora:false,par:false,c:color()}}
  };
  const oscuro=estado=>{
    const hora=new Date().getHours();
    return estado.hora?hora<7||hora>=19:sistema.matches;
  };
  function resolver(estado){
    const {t,par,hora}=estado;
    const noche=oscuro(estado);
    if(t==='auto')return noche?'vino':'minimal';
    const pareja=(par||hora)&&parejas.find(p=>p.includes(t));
    return pareja?pareja[noche?0:1]:t;
  }
  const rgbHex=c=>c.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
  function tono(c){
    const [r,g,b]=rgbHex(color(c)), max=Math.max(r,g,b), min=Math.min(r,g,b), d=max-min;
    if(!d)return [0,0];
    const h=max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4;
    return [(h*60+360)%360,100*d/(1-Math.abs(max+min-1))];
  }
  function rgbHsl([h,s,l]){
    const a=s/100*Math.min(l/100,1-l/100);
    return [0,8,4].map(n=>{
      const k=(n+h/30)%12;
      return l/100-a*Math.max(-1,Math.min(k-3,9-k,1));
    });
  }
  const luminancia=rgb=>rgb.reduce((sum,v,i)=>sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),0);
  const contraste=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const css=([h,s,l])=>`hsl(${h} ${s}% ${l}%)`;
  function paleta(c,claro){
    const [h,s]=tono(c);
    const muestra=(sMax,l)=>[h,Math.min(s,sMax),l];
    const fondo=muestra(34,claro?89:12), superficie=muestra(30,claro?98:22);
    const segunda=muestra(28,claro?93:26);
    const lum=x=>luminancia(rgbHsl(x));
    const sobre=(t, fondos, paso)=>{
      while(t[2]>0&&t[2]<100&&fondos.some(f=>contraste(lum(t),lum(f))<4.55))t[2]+=paso;
      return t;
    };
    const fondos=[fondo,superficie,segunda], paso=claro?-1:1;
    const texto=sobre(muestra(22,claro?23:95),fondos,paso);
    const suave=sobre(muestra(24,claro?44:68),fondos,paso);
    const acento=sobre(muestra(78,claro?36:66),fondos,paso);
    const acentoFondo=sobre(muestra(72,claro?42:34),[[0,0,98]],-1);
    const valores={fondo,superficie,'superficie-2':segunda,texto,'texto-suave':suave,acento,
      'acento-fondo':acentoFondo,'acento-texto':[0,0,98],borde:muestra(26,claro?62:42),
      dorado:sobre([40,55,claro?34:76],fondos,paso),
      'exito-texto':sobre([145,38,claro?32:72],fondos,paso),
      'peligro-texto':sobre([350,60,claro?38:74],fondos,paso)};
    const vars=Object.fromEntries(Object.entries(valores).map(([k,v])=>['--'+k,css(v)]));
    vars['--fondo-imagen']='none';
    const barra='#'+rgbHsl(fondo).map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
    return {vars,barra};
  }
  let estilosPropios=[];
  const esClaro=(t,estado={})=>claros.includes(t)||(t==='propio'&&(estado.par||estado.hora)&&!oscuro(estado));
  function aplicar(b,estado,t=resolver(estado)){
    const claro=esClaro(t,estado);
    const propio=t==='propio'?paleta(estado.c,claro):null;
    b.toggleAttribute('data-tema-auto',estado.t==='auto'||estado.hora);
    if(t==='vino')delete b.dataset.t;else b.dataset.t=t;
    b.classList.toggle('light',claro);
    if(propio){
      estilosPropios=Object.keys(propio.vars);
      for(const [k,v] of Object.entries(propio.vars))b.style.setProperty(k,v);
    }else if(estilosPropios.length){
      for(const k of estilosPropios)b.style.removeProperty(k);
      estilosPropios=[];
    }
    return propio;
  }
  const inicial=leer();
  const propio=aplicar(document.body,inicial);
  if(propio)document.querySelector('meta[name=theme-color]').content=propio.barra;
  return {color,valido,leer,resolver,paleta,aplicar,esClaro,sistema};
})();
