import { createHash } from 'node:crypto';

// Picks the sky from the visitor's local hour before first paint, and places the sun on its arc.
export const skyScript = `(function(){try{var d=new Date(),h=d.getHours()+d.getMinutes()/60,s=h>=5.5&&h<8?'dawn':h>=8&&h<17.5?'day':h>=17.5&&h<20.5?'sunset':'night',t=s==='night'?((h+24-20.5)%24)/9:(h-5.5)/15,r=document.documentElement;r.dataset.sky=s;r.dataset.skyNow=s;r.style.setProperty('--sun-t',Math.min(.92,Math.max(.08,t)).toFixed(3))}catch(e){}})();`;

// Sky dial: lets the visitor try the other skies; marks the one matching their hour.
// Also keeps the hero's date and time current, ticking on each new minute.
export const dialScript = `(function(){var r=document.documentElement,b=document.querySelectorAll('[data-set-sky]'),m=document.querySelector('meta[name="theme-color"]'),c={dawn:'#f3a46f',day:'#4f97e8',sunset:'#e5704a',night:'#0c1838'};function sync(){b.forEach(function(x){x.setAttribute('aria-pressed',String(x.dataset.setSky===r.dataset.sky));var n=x.querySelector('.now');if(n)n.hidden=x.dataset.setSky!==r.dataset.skyNow});if(m)m.setAttribute('content',c[r.dataset.sky]||c.day)}b.forEach(function(x){x.addEventListener('click',function(){r.dataset.sky=x.dataset.setSky;sync()})});sync();var w=document.querySelector('[data-when]');function tick(){try{var d=new Date(),l=r.lang||'it';w.textContent=d.toLocaleDateString(l,{weekday:'long',day:'numeric',month:'long'})+' · '+d.toLocaleTimeString(l,{hour:'2-digit',minute:'2-digit'});setTimeout(tick,60000-d.getSeconds()*1000-d.getMilliseconds()+50)}catch(e){}}if(w)tick();})();`;

// 404 page: one file answers every missing address, so it reads the language from the URL
// before first paint, and later shows the visitor the address that was not found.
export const notFoundScript = `(function(){var r=document.documentElement,p=location.pathname,en=/^\\/en(\\/|$)/.test(p);if(en){r.lang='en';document.title='Page not found · DoWeather'}document.addEventListener('DOMContentLoaded',function(){var t=p;try{t=decodeURI(p)}catch(x){}t=t.length>40?t.slice(0,39)+'…':t;var e=document.querySelectorAll('[data-path]');for(var i=0;i<e.length;i++)e[i].textContent=t})})();`;

const hash = (src: string) => `'sha256-${createHash('sha256').update(src).digest('base64')}'`;
export const scriptHashes = [hash(skyScript), hash(dialScript), hash(notFoundScript)];
