/*
 * Panel de tráfico de Edgar Fernández
 * Cloudflare Worker: sirve un panel privado y consulta la API de datos de GA4.
 *
 * Variables de entorno (Settings > Variables and Secrets):
 *   GA4_PROPERTY_ID   (texto)   p. ej. 531795568
 *   GA4_CLIENT_EMAIL  (secreto) client_email del JSON de la cuenta de servicio
 *   GA4_PRIVATE_KEY   (secreto) private_key del JSON (con BEGIN/END)
 *   DASH_USER         (secreto) usuario del panel
 *   DASH_PASS         (secreto) contraseña del panel
 */

const WORKER_VERSION = 'v45';
const LOGIN_MAX_INTENTOS = 5;
const LOGIN_VENTANA_MS = 15 * 60 * 1000;
const LOGIN_BLOQUEO_MS = 15 * 60 * 1000;
const intentosLogin = new Map();

// Panel UI minimal alineado con el portafolio
const PANEL_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tráfico web · Edgar Fernández</title>
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#050505">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
<style>
:root{
  --papel:#ffffff; --superficie:#ffffff; --tinta:#101010; --tinta-suave:#2e2e2e;
  --apagado:#6e6e6e; --linea:#e9e9e9; --linea-fuerte:#d6d6d6;
  --acento:#004d91; --acento-hover:#00397b; --acento-claro:#9ec6ea; --acento-suave:#edf4fd; --peligro:#b42318;
  --radio:12px; --lado:1.1rem;
  --fuente-titulo:'Outfit',system-ui,sans-serif; --fuente-texto:'DM Sans',system-ui,sans-serif;
}
:root[data-theme="dark"]{
  --papel:#0b0b0b; --superficie:#101010; --tinta:#f4f4f4; --tinta-suave:#d2d2d2;
  --apagado:#a3a3a3; --linea:#262626; --linea-fuerte:#343434;
  --acento:#4c8fd8; --acento-hover:#6aa3e2; --acento-claro:#1f3b56; --acento-suave:#172a3f; --peligro:#ff9a8f;
}
*{box-sizing:border-box;margin:0;padding:0}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
body{background:var(--papel);color:var(--tinta-suave);font-family:var(--fuente-texto);
  -webkit-font-smoothing:antialiased;padding:0 0 3rem}
.bar{position:sticky;top:0;z-index:20;background:var(--superficie);border-bottom:1px solid var(--linea)}
.top{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:1rem;
  max-width:1180px;margin:0 auto;padding:1.15rem var(--lado) .85rem}
.cabecera-centro{grid-column:2;text-align:center;min-width:0}
.cabecera-hueco{grid-column:3}
.report-meta{justify-self:start;align-self:start;margin:.1rem 0 0;max-width:100%;font-size:.66rem;
  color:var(--apagado);line-height:1.4}
.section-nav{display:flex;gap:.3rem;overflow-x:auto;max-width:1180px;margin:0 auto;padding:.35rem var(--lado) .65rem;scrollbar-width:none}
.section-nav::-webkit-scrollbar{display:none}
.section-nav a{flex:0 0 auto;text-decoration:none;font-size:.72rem;letter-spacing:.04em;color:var(--apagado);
  padding:.42rem .68rem;border:1px solid transparent;border-radius:8px;transition:background .18s,color .18s,border-color .18s}
.section-nav a:hover{color:var(--tinta);background:color-mix(in srgb,var(--tinta) 6%,transparent)}
.section-nav a.activo{color:var(--acento);background:var(--acento-suave);border-color:var(--acento)}
html{scroll-behavior:smooth}
[id^="sec-"]{scroll-margin-top:172px}
.eyebrow{font-size:.6rem;letter-spacing:.2em;text-transform:uppercase;color:var(--apagado);
  font-weight:600;margin:0 0 .35rem;text-align:center}
.top h1{font-family:var(--fuente-titulo);font-weight:400;font-size:clamp(1.45rem,3vw,2.05rem);
  color:var(--tinta);line-height:1.1;text-align:center;margin:0}
.rango-fila{margin-top:.4rem;width:100%;border-top:1px solid var(--linea);border-bottom:1px solid var(--linea);
  background:transparent}
.ranges{display:flex;width:100%;height:2.6rem;border:0;border-radius:0;box-shadow:none;background:transparent;overflow:hidden}
.ranges button{flex:1 1 0;width:auto;min-width:0;height:100%;border:0;border-right:1px solid var(--linea);
  background:transparent;color:var(--apagado);padding:0;font-family:inherit;font-size:.7rem;cursor:pointer;
  white-space:nowrap;transition:background .16s,color .16s}
.ranges button:last-child{border-right:0}
.ranges button:hover{background:var(--acento-suave);color:var(--acento)}
.ranges button.on{background:var(--tinta);color:var(--superficie)}
.rango-personalizado{display:flex;flex-wrap:wrap;align-items:flex-end;gap:.65rem;max-width:1180px;margin:0 auto;padding:.65rem var(--lado) .7rem}
.rango-personalizado[hidden]{display:none}
.rango-campo{display:flex;flex-direction:column;gap:.25rem;font-size:.6rem;letter-spacing:.1em;text-transform:uppercase;color:var(--apagado);font-weight:600}
.rango-campo input{font-family:var(--fuente-texto);font-size:.8rem;padding:.45rem .55rem;min-height:38px;border:1px solid var(--linea-fuerte);border-radius:8px;background:var(--superficie);color:var(--tinta)}
.rango-campo input:focus-visible{outline:2px solid var(--acento);outline-offset:1px}
.rango-aplicar,.rango-limpiar{min-height:38px;padding:.5rem .85rem;border-radius:8px;font-family:var(--fuente-texto);font-size:.75rem;font-weight:600;cursor:pointer;white-space:nowrap}
.rango-aplicar{border:1px solid var(--acento);background:var(--acento);color:var(--superficie)}
.rango-aplicar:hover{background:var(--acento-hover)}
.rango-limpiar{border:1px solid var(--linea-fuerte);background:transparent;color:var(--apagado)}
.rango-limpiar:hover{border-color:var(--acento);color:var(--acento)}
.rango-error{flex:1 0 100%;margin:0;font-size:.72rem;color:var(--peligro)}
.rango-error[hidden]{display:none}
.compare-line{margin:0 0 .7rem;font-size:.68rem;letter-spacing:.04em;color:var(--apagado)}
.compare-line[hidden]{display:none}
.flotantes{position:fixed;left:50%;bottom:1.1rem;transform:translateX(-50%);z-index:30;display:flex;align-items:center;gap:.4rem;
  padding:.4rem .5rem;border-radius:999px;background:var(--superficie);
  border:1px solid var(--linea);box-shadow:0 6px 18px rgba(0,0,0,.16)}
.flotantes > *{width:2.5rem;height:2.5rem;border-radius:50%;border:1px solid var(--linea);background:var(--superficie);
  color:var(--tinta);display:inline-flex;align-items:center;justify-content:center;font-family:inherit;font-size:1.05rem;
  cursor:pointer;text-decoration:none;flex:0 0 auto;transition:border-color .16s,color .16s,transform .16s}
.flotantes > * svg{width:1.05rem;height:1.05rem;display:block}
.flotantes > *:hover{border-color:var(--acento);color:var(--acento);transform:translateY(-1px)}
.flotantes > *:disabled{opacity:.35;cursor:default;transform:none}
.flotantes .ajustes-app[hidden]{display:none}
.flotantes[hidden]{display:none}
main{max-width:1180px;margin:0 auto;padding:1.2rem var(--lado) 0}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:.7rem;margin-bottom:.9rem}
.realtime{display:grid;grid-template-columns:minmax(140px,0.75fr) minmax(0,2fr);gap:1.1rem;align-items:center;background:var(--superficie);border:1px solid var(--linea);border-radius:var(--radio);padding:1rem 1.1rem;margin-bottom:.9rem;box-shadow:none}
.rt-users{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;padding:.2rem 1rem;border-right:1px solid var(--linea);min-width:0}
.rt-users span{font-family:var(--fuente-titulo);font-size:2.8rem;line-height:1;color:var(--acento);font-variant-numeric:tabular-nums}
.rt-users small{font-size:.6rem;letter-spacing:.14em;text-transform:uppercase;color:var(--apagado);text-align:center}
.rt-head{display:flex;align-items:baseline;justify-content:space-between;gap:.8rem;flex-wrap:wrap;margin-bottom:.45rem}
.rt-head h2{font-family:var(--fuente-titulo);font-weight:400;font-size:1.05rem;color:var(--tinta)}
.rt-head span{font-size:.68rem;color:var(--apagado)}
.rt-list{display:flex;flex-direction:column;min-width:0}
.rt-events{display:flex;flex-wrap:wrap;gap:.3rem;margin-top:.45rem}
.rt-event{font-size:.66rem;color:var(--apagado);border:1px solid var(--linea);border-radius:6px;padding:.12rem .4rem}
.rt-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:.8rem;font-size:.82rem;padding:.35rem 0;border-bottom:1px solid var(--linea)}
.rt-row:last-child{border-bottom:0}
.rt-row span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.rt-row span:last-child{color:var(--tinta);font-weight:600;font-variant-numeric:tabular-nums}
@media (max-width:560px){.realtime{grid-template-columns:1fr;gap:.55rem}.rt-users{border-right:0;border-bottom:1px solid var(--linea);padding:.1rem 0 .6rem}.rt-users span{font-size:2.3rem}}
.kpi{position:relative;overflow:hidden;background:var(--superficie);border:1px solid var(--linea);border-radius:var(--radio);
  padding:.9rem 1rem;display:flex;flex-direction:column;gap:.15rem;box-shadow:none;
  transition:transform .18s ease, box-shadow .18s ease, border-color .18s ease}
.kpi::before{content:'';position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,var(--acento),transparent);opacity:0;transition:opacity .2s ease}
.kpi:hover{transform:none;border-color:var(--linea-fuerte);box-shadow:none}
.kpi:hover::before{opacity:1}
.kpi-label{font-size:.64rem;letter-spacing:.12em;text-transform:uppercase;color:var(--apagado);font-weight:600}
.kpi-value{font-family:var(--fuente-titulo);font-size:clamp(1.3rem,2.6vw,1.8rem);color:var(--tinta);line-height:1.1}
.kpi-sub{font-size:.72rem;color:var(--apagado)}
.kpi-sub.good{color:#177245}
.kpi-sub.bad{color:#b3261e}
.kpi-delta{font-size:.64rem;color:var(--apagado);line-height:1.3}
.kpi-error{grid-column:1/-1;background:var(--superficie);border:1px solid #f3b6b6;color:#8a1f1f;border-radius:var(--radio);padding:1rem;font-size:.8rem;line-height:1.5}
.card{background:var(--superficie);border:1px solid var(--linea);border-radius:var(--radio);
  padding:1rem;margin-bottom:.9rem;min-width:0;box-shadow:none;
  transition:border-color .2s ease, box-shadow .2s ease}
.card:hover{border-color:var(--linea-fuerte);box-shadow:none}
.card-head{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;margin-bottom:.7rem}
.card-head h2{font-family:var(--fuente-titulo);font-weight:400;font-size:1.05rem;color:var(--tinta)}
.card-head span{font-size:.72rem;color:var(--apagado)}
.card-desc{margin:-.35rem 0 .7rem;font-size:.74rem;color:var(--apagado);line-height:1.45}
.canvas-wrap{position:relative;height:260px;min-width:0}
.canvas-wrap.small{height:210px}
.chart-empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  color:var(--apagado);font-size:.85rem;text-align:center;padding:1rem}
.chart-empty[hidden]{display:none}
.section-title{display:flex;align-items:center;gap:.5rem;font-family:var(--fuente-titulo);font-weight:400;font-size:1.15rem;color:var(--tinta);
  max-width:1180px;margin:1.3rem auto .6rem;padding:0 .1rem}
.section-title::before{content:'';display:inline-block;width:1.4rem;height:2px;background:var(--acento);border-radius:2px}
.section-title:first-of-type{margin-top:.4rem}
/* Pestañas del panel */
.panel-seccion[hidden]{display:none}
.panel-seccion{margin:0 0 1rem}
.panel-titulo{display:flex;align-items:center;gap:.55rem;padding:.9rem .1rem;margin:0;
  font-family:var(--fuente-titulo);font-weight:400;font-size:1.12rem;color:var(--tinta)}
.panel-titulo::before{content:'';display:inline-block;width:1.4rem;height:2px;background:var(--acento);border-radius:2px;flex:0 0 auto}
.panel-seccion .seccion-cuerpo{padding:0 0 .5rem}
.panel-seccion .seccion-cuerpo .card:last-child{margin-bottom:0}
.acordeon-seccion{border-top:1px solid var(--linea);margin:0 0 .7rem}
.acordeon-seccion:first-of-type{border-top:0}
.acordeon-seccion > summary.acordeon-titulo{list-style:none;cursor:pointer;display:flex;align-items:center;gap:.55rem;padding:.95rem .1rem;
  font-family:var(--fuente-titulo);font-weight:400;font-size:1.12rem;color:var(--tinta)}
.acordeon-seccion > summary.acordeon-titulo::-webkit-details-marker{display:none}
.acordeon-seccion > summary.acordeon-titulo::before{content:'';display:inline-block;width:1.4rem;height:2px;background:var(--acento);border-radius:2px;flex:0 0 auto}
.acordeon-seccion > summary.acordeon-titulo::after{content:'+';margin-left:auto;font-size:1.15rem;line-height:1;color:var(--apagado);font-family:var(--fuente-texto)}
.acordeon-seccion[open] > summary.acordeon-titulo::after{content:'–'}
.acordeon-seccion > summary.acordeon-titulo:hover{color:var(--acento)}
.acordeon-seccion .seccion-cuerpo{padding:0 0 .5rem}
.acordeon-seccion .seccion-cuerpo .card:last-child{margin-bottom:0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:.9rem}
.grid .card{margin-bottom:0}
.list{display:flex;flex-direction:column;min-height:40px}
.row{position:relative;display:flex;align-items:center;justify-content:space-between;
  gap:1rem;padding:.5rem 0;border-bottom:1px solid var(--linea);font-size:.84rem}
.row:last-child{border-bottom:0}
.row-name{color:var(--tinta-suave);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:72%;min-width:0}
.row-val{color:var(--tinta);font-variant-numeric:tabular-nums;font-weight:600}
.row-bar{position:absolute;left:0;bottom:-1px;height:2px;background:var(--acento);opacity:.45}
.empty{font-size:.84rem;color:var(--apagado);padding:.5rem 0}
.foot{text-align:center;font-size:.72rem;color:var(--apagado);margin:1.2rem 0}
.velo{position:fixed;inset:0;z-index:55;background:rgba(0,0,0,.55);backdrop-filter:blur(2px);
  clip-path:circle(0 at 50% 50%);animation:veloExpand .5s cubic-bezier(.16,1,.3,1) forwards;pointer-events:auto}
.velo[hidden]{display:none}
@keyframes veloExpand{from{clip-path:circle(0 at 50% 50%);opacity:0}to{clip-path:circle(150vmax at 50% 50%);opacity:1}}
.loading{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;display:flex;align-items:center;gap:.7rem;
  padding:.8rem 1.15rem;border-radius:999px;background:var(--superficie);background:color-mix(in srgb,var(--superficie) 88%,transparent);
  border:1px solid var(--linea);box-shadow:0 6px 18px rgba(0,0,0,.16);font-family:var(--fuente-texto);font-size:.8rem;color:var(--tinta);
  backdrop-filter:blur(14px);animation:loadingIn .22s ease}
.loading-spinner{position:relative;width:1.25rem;height:1.25rem;flex:0 0 auto}
.loading-spinner::before,.loading-spinner::after{content:'';position:absolute;inset:0;border-radius:50%;border:2px solid transparent;border-top-color:var(--acento);animation:girar .8s linear infinite}
.loading-spinner::after{inset:3px;border-top-color:var(--acento-claro);animation-duration:1.15s;animation-direction:reverse}
.loading::after{content:'';position:absolute;inset:0;border-radius:999px;background:linear-gradient(110deg,transparent 25%,rgba(255,255,255,.18) 45%,transparent 65%);
  background-size:220% 100%;animation:barrido 1.6s ease-in-out infinite;pointer-events:none}
@keyframes girar{to{transform:rotate(360deg)}}
@keyframes barrido{from{background-position:180% 0}to{background-position:-80% 0}}
@keyframes loadingIn{from{opacity:0;transform:translate(-50%,-46%) scale(.96)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
.loading[hidden],.error[hidden],.notice[hidden]{display:none}
.error{margin:1rem auto;max-width:1158px;width:calc(100% - var(--lado) * 2);background:#ffe9e9;color:#8a1f1f;border:1px solid #f3b6b6;
  padding:.8rem 1rem;border-radius:var(--radio);font-size:.85rem}
.notice{margin:1rem auto;max-width:1158px;width:calc(100% - var(--lado) * 2);background:#fff7e6;color:#7a4b00;border:1px solid #f0d59b;
  padding:.8rem 1rem;border-radius:var(--radio);font-size:.82rem;line-height:1.5}
:root[data-theme="dark"] .error{background:#2a1414;color:#f3b6b6;border-color:#4a2020}
:root[data-theme="dark"] .kpi-error{background:#2a1414;color:#f3b6b6;border-color:#4a2020}
:root[data-theme="dark"] .notice{background:#2a2114;color:#f0d59b;border-color:#4a3a20}
:root[data-theme="dark"] .kpi-sub.good{color:#6fcf97}
:root[data-theme="dark"] .kpi-sub.bad{color:#ff8a80}
.insights{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:.7rem;max-width:1180px;margin:0 auto .9rem}
.insight{background:var(--superficie);border:1px solid var(--linea);border-radius:var(--radio);padding:.9rem 1rem;box-shadow:none;transition:border-color .2s,box-shadow .2s}
.insight:hover{border-color:var(--linea-fuerte);box-shadow:none}
.insight-kicker{display:block;font-size:.62rem;letter-spacing:.12em;text-transform:uppercase;color:var(--apagado)}
.insight strong{display:block;font-family:var(--fuente-titulo);font-weight:400;font-size:1.15rem;color:var(--tinta);margin:.15rem 0;overflow-wrap:anywhere}
.insight-sub{font-size:.72rem;color:var(--apagado)}
.csv{border:1px solid var(--linea-fuerte);background:var(--superficie);color:var(--tinta);padding:.5rem .65rem;border-radius:var(--radio);font-family:inherit;font-size:.72rem;cursor:pointer;white-space:nowrap}
.csv:hover{border-color:var(--acento);color:var(--acento)}
.datos-pro{max-width:1180px;margin:0 auto;display:flex;flex-direction:column;gap:.7rem}
.datos-cabecera{display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex-wrap:wrap;margin-bottom:0}
.acordeon-datos{border:1px solid var(--linea);border-radius:var(--radio);background:var(--superficie);overflow:hidden}
.acordeon-guia{order:2}
.acordeon-eventos{order:1}
.acordeon-privacidad{order:3}
.acordeon-datos summary{cursor:pointer;list-style:none;padding:.85rem 1rem;display:flex;align-items:center;justify-content:space-between;gap:.8rem;
  font-family:var(--fuente-titulo);font-size:.98rem;color:var(--tinta)}
.acordeon-datos summary::-webkit-details-marker{display:none}
.acordeon-datos summary::after{content:'+';font-size:1.1rem;line-height:1;color:var(--apagado);font-family:var(--fuente-texto)}
.acordeon-datos[open] summary::after{content:'–'}
.acordeon-datos[open] summary{border-bottom:1px solid var(--linea)}
.acordeon-datos .datos-panel{padding:1rem}
.acordeon-datos .datos-lista{border:0;border-radius:0;padding:0;background:transparent}
.acordeon-datos .tabla-wrap{border:0;border-radius:0;margin:0}
.acordeon-datos .datos-privacidad{border:0;border-left:3px solid var(--acento);border-radius:0;padding:.1rem 0 .1rem 1rem;background:transparent}
.datos-intro{margin:0;font-size:.8rem;color:var(--apagado);line-height:1.5;max-width:520px}
.datos-panel{animation:aparecer .25s ease}
.datos-filtros{display:flex;gap:.35rem;flex-wrap:wrap;margin:.2rem 0 .7rem}
.filtro{border:1px solid var(--linea);background:var(--superficie);color:var(--apagado);font-family:inherit;font-size:.7rem;padding:.3rem .55rem;border-radius:999px;cursor:pointer}
.filtro:hover{color:var(--tinta);border-color:var(--linea-fuerte)}
.filtro.on{border-color:var(--acento);color:var(--acento);background:transparent}
.datos-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:.9rem;max-width:1180px;margin:0 auto}
.datos-card{display:flex;flex-direction:column;gap:.3rem;background:var(--superficie);border:1px solid var(--linea);border-radius:var(--radio);padding:1rem}
.datos-card-cabecera{display:flex;align-items:center;gap:.6rem;margin-bottom:.2rem}
.datos-card-cabecera h3{margin:0}
.datos-icono{width:34px;height:34px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;background:var(--papel);color:var(--acento);border:1px solid var(--linea);flex:0 0 auto}
.datos-card-ancha{grid-column:1/-1}
.datos-lista{background:var(--superficie);border:1px solid var(--linea);border-radius:var(--radio);padding:0 1.1rem}
.dato-fila{display:flex;align-items:flex-start;gap:.8rem;padding:.95rem 0;border-bottom:1px solid var(--linea)}
.dato-fila:last-child{border-bottom:0}
.dato-icono{color:var(--acento);margin-top:.1rem;flex:0 0 auto;display:inline-flex}
.dato-texto h3{font-family:var(--fuente-titulo);font-weight:400;font-size:.98rem;color:var(--tinta);margin:0 0 .15rem}
.dato-texto p{margin:0;font-size:.78rem;color:var(--apagado);line-height:1.5}
.datos-pie{margin:.8rem 0 0;font-size:.72rem;color:var(--apagado)}
.datos-pie a{color:var(--acento)}
.datos-privacidad{background:var(--superficie);border:1px solid var(--linea);border-left:3px solid var(--acento);border-radius:var(--radio);padding:1.1rem 1.2rem}
.datos-privacidad h3{font-family:var(--fuente-titulo);font-weight:400;font-size:1rem;color:var(--tinta);margin:0 0 .5rem}
.datos-privacidad p{margin:0 0 .5rem;font-size:.8rem;color:var(--tinta-suave);line-height:1.6}
.datos-privacidad p:last-child{margin-bottom:0}
.datos-privacidad code{font-size:.72rem;color:var(--tinta);background:var(--papel);padding:.08rem .28rem;border-radius:4px}
.tabla-min td,.tabla-min th{padding:.75rem .8rem}
.tabla-min td small{display:block;font-size:.66rem;color:var(--apagado);margin-top:.15rem}
.tabla-min tbody tr:nth-child(even){background:color-mix(in srgb, var(--papel) 40%, transparent)}
.tabla-min .badge{font-size:.55rem}
.datos-card h3{font-family:var(--fuente-titulo);font-weight:400;font-size:1rem;color:var(--tinta);margin:0 0 .5rem}
.datos-card p,.datos-card li{font-size:.78rem;color:var(--tinta-suave);line-height:1.5}
.datos-card ul{margin:.3rem 0 0;padding-left:1.1rem}
.datos-card li{margin-bottom:.25rem}
.datos-card strong{color:var(--tinta)}
.datos-card code{font-size:.72rem;color:var(--tinta);background:var(--papel);padding:.08rem .28rem;border-radius:4px}
.datos-acciones{max-width:1180px;margin:.6rem auto 0;display:flex;justify-content:flex-end}
.tabla-wrap{max-width:1180px;margin:.9rem auto 0;overflow-x:auto;border:1px solid var(--linea);border-radius:var(--radio);background:var(--superficie)}
.tabla{width:100%;border-collapse:collapse;font-size:.74rem}
.tabla th{text-align:left;padding:.6rem .7rem;color:var(--apagado);font-weight:600;border-bottom:1px solid var(--linea);white-space:nowrap}
.tabla td{padding:.55rem .7rem;border-bottom:1px solid var(--linea);color:var(--tinta-suave);vertical-align:top}
.tabla tr:last-child td{border-bottom:0}
.tabla tbody tr:hover{background:color-mix(in srgb, var(--papel) 65%, transparent)}
.tabla tbody tr[hidden]{display:none}
.tabla code{font-size:.72rem;color:var(--tinta);background:var(--papel);padding:.1rem .3rem;border-radius:4px}
.badge{display:inline-block;font-size:.58rem;letter-spacing:.06em;text-transform:uppercase;padding:.12rem .35rem;border-radius:4px;white-space:nowrap}
.badge-auto{background:#e8f0f8;color:#004d91}
.badge-custom{background:#fdeee8;color:#b3401e}
.badge-mejora{background:#eaf6ef;color:#1f6b45}
.datos-nota{max-width:1180px;margin:.9rem auto 0;font-size:.74rem;color:var(--apagado);line-height:1.55}
.datos-nota a{color:var(--acento)}
@keyframes aparecer{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.kpi-value{animation:aparecer .35s ease}
.spark{display:block;width:100%;height:26px;color:var(--acento);opacity:.75;margin-top:.3rem}
.kpi-con-spark{padding-bottom:.65rem}
:root[data-theme="dark"] .badge-auto{background:#12283d;color:#8fc3f0}
:root[data-theme="dark"] .badge-custom{background:#3a1f14;color:#f0a58a}
:root[data-theme="dark"] .badge-mejora{background:#123024;color:#8fd8b0}
:root[data-theme="dark"] .tabla tbody tr:hover{background:rgba(255,255,255,.03)}
.esqueleto{pointer-events:none}
.sk{display:block;border-radius:5px;background:linear-gradient(90deg,var(--linea) 25%,var(--superficie) 50%,var(--linea) 75%);background-size:200% 100%;animation:brillo 1.2s ease-in-out infinite}
.sk-label{width:55%;height:8px;margin-bottom:9px}
.sk-value{width:70%;height:22px;margin-bottom:7px}
.sk-sub{width:40%;height:7px}
@keyframes brillo{from{background-position:200% 0}to{background-position:-200% 0}}
  border:1px solid var(--linea-fuerte);background:var(--superficie);color:var(--tinta);cursor:pointer;
  box-shadow:0 8px 24px -12px rgba(0,0,0,.4);font-size:1rem;display:inline-flex;align-items:center;justify-content:center}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
}
@media (max-width:720px){
  :root{--lado:.8rem}
  body{padding:0 0 2.4rem}
  .bar{position:static}
  .top{display:flex;flex-direction:column;align-items:center;gap:.3rem;padding:1rem var(--lado) .7rem}
  .report-meta{order:0;align-self:flex-start;margin:0 0 .1rem;font-size:.6rem}
  .cabecera-centro{order:1;width:100%;text-align:center}
  .cabecera-hueco{display:none}
  .eyebrow{font-size:.54rem;letter-spacing:.16em;margin-bottom:.25rem}
  .top h1{font-size:1.22rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ranges{height:2.3rem;overflow-x:auto;scrollbar-width:none}
  .ranges button{font-size:.58rem;flex:1 0 auto;padding:0 .35rem}
  .rango-personalizado{padding-top:.5rem;padding-bottom:.6rem;gap:.5rem}
  .rango-campo{flex:1 1 130px}
  .rango-campo input{width:100%}
  .flotantes{bottom:1rem;gap:.3rem;padding:.35rem .4rem}
  .flotantes > *{width:2.35rem;height:2.35rem;font-size:.95rem}
  .flotantes > * svg{width:.95rem;height:.95rem}
  .section-nav{padding:.35rem var(--lado) .5rem;gap:.2rem}
  .section-nav a{font-size:.66rem;padding:.32rem .5rem}
  main{padding:1rem var(--lado) 0}
  .acordeon-seccion > summary.acordeon-titulo,.panel-titulo{font-size:1.02rem;padding:.8rem .1rem}
  [id^="sec-"]{scroll-margin-top:12px}
  .insights{grid-template-columns:1fr 1fr}
  .datos-grid{grid-template-columns:1fr}
}
@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important;scroll-behavior:auto !important}
}
</style>
<script>
(function(){
  try {
    var guardado = localStorage.getItem('panel-tema');
    var tema = guardado === 'light' || guardado === 'dark'
      ? guardado
      : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', tema);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', '#050505');
  } catch (e) {}
})();
</script>
</head>
<body>
<div class="bar">
<header class="top">
  <p class="report-meta" id="reportMeta">Cargando…</p>
  <div class="cabecera-centro">
    <p class="eyebrow">Tráfico web</p>
    <h1>Edgar Fernández - Portafolio</h1>
  </div>
  <div class="cabecera-hueco" aria-hidden="true"></div>
</header>
<div class="rango-fila">
  <div class="ranges" id="ranges">
    <button type="button" data-preset="hoy">Hoy</button>
    <button type="button" data-preset="ayer">Ayer</button>
    <button type="button" data-days="3">3 días</button>
    <button type="button" data-days="7">7 días</button>
    <button type="button" data-days="28" class="on">28 días</button>
    <button type="button" data-days="90">90 días</button>
    <button type="button" data-start="2026-04-01">Todo</button>
    <button type="button" id="btnFechas" data-custom aria-expanded="false" aria-controls="rangoPersonalizado">Fechas</button>
  </div>
  <div class="rango-personalizado" id="rangoPersonalizado" hidden>
    <label class="rango-campo">Desde
      <input type="date" id="fechaStart" autocomplete="off">
    </label>
    <label class="rango-campo">Hasta
      <input type="date" id="fechaEnd" autocomplete="off">
    </label>
    <button type="button" class="rango-aplicar" id="aplicarFechas">Aplicar</button>
    <button type="button" class="rango-limpiar" id="limpiarFechas">Usar presets</button>
    <p class="rango-error" id="rangoError" role="alert" hidden></p>
  </div>
</div>
<nav class="section-nav" role="tablist" aria-label="Secciones del panel">
  <a href="#sec-resumen" id="tab-resumen" role="tab" aria-controls="sec-resumen">Resumen</a>
  <a href="#sec-audiencia" id="tab-audiencia" role="tab" aria-controls="sec-audiencia">Audiencia</a>
  <a href="#sec-tecnologia" id="tab-tecnologia" role="tab" aria-controls="sec-tecnologia">Tecnología</a>
  <a href="#sec-adquisicion" id="tab-adquisicion" role="tab" aria-controls="sec-adquisicion">Adquisición</a>
  <a href="#sec-contenido" id="tab-contenido" role="tab" aria-controls="sec-contenido">Contenido</a>
  <a href="#sec-actividad" id="tab-actividad" role="tab" aria-controls="sec-actividad">Actividad</a>
  <a href="#sec-datos" id="tab-datos" role="tab" aria-controls="sec-datos">Datos</a>
</nav>
</div>

<main>
  <section class="panel-seccion" id="sec-resumen" role="tabpanel">
    <h2 class="panel-titulo">Resumen</h2>
    <div class="seccion-cuerpo">
  <p class="compare-line" id="compareLine" hidden></p>

  <section class="realtime">
    <div class="rt-users"><span id="rtUsers">0</span><small>usuarios ahora</small></div>
    <div class="rt-panel">
      <div class="rt-head"><h2>Ahora mismo</h2><span id="realtimeLabel">—</span></div>
      <div class="rt-list" id="rtPages"></div>
      <div class="rt-events" id="rtEvents"></div>
    </div>
  </section>

  <section class="kpis" id="kpis"></section>
  <section class="insights" id="insights" aria-label="Resumen automático"></section>

  <section class="card">
    <div class="card-head"><h2>Evolución</h2><span id="rangeLabel"></span></div>
    <div class="canvas-wrap"><canvas id="trend"></canvas><p class="chart-empty" id="trendEmpty" hidden>Sin datos en este periodo.</p></div>
  </section>

    </div>
  </section>

  <section class="panel-seccion" id="sec-audiencia" role="tabpanel">
    <h2 class="panel-titulo">Audiencia</h2>
    <div class="seccion-cuerpo">
  <section class="grid">
    <div class="card">
      <div class="card-head"><h2>Países</h2></div>
      <div class="list" id="countries"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Ciudades</h2></div>
      <div class="list" id="cities"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Regiones</h2></div>
      <div class="list" id="regions"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Idiomas</h2></div>
      <div class="list" id="languages"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Nuevos vs recurrentes</h2></div>
      <div class="list" id="returning"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Edad</h2></div>
      <div class="list" id="ages"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Género</h2></div>
      <div class="list" id="genders"></div>
    </div>
  </section>

    </div>
  </section>

  <section class="panel-seccion" id="sec-tecnologia" role="tabpanel">
    <h2 class="panel-titulo">Tecnología</h2>
    <div class="seccion-cuerpo">
  <section class="grid">
    <div class="card">
      <div class="card-head"><h2>Dispositivos</h2></div>
      <div class="canvas-wrap small"><canvas id="devices"></canvas></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Modelos de dispositivo</h2></div>
      <div class="list" id="models"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Sistemas operativos</h2></div>
      <div class="list" id="systems"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Navegadores</h2></div>
      <div class="list" id="browsers"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Resolución de pantalla</h2></div>
      <div class="list" id="resolutions"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Plataforma</h2></div>
      <div class="list" id="platforms"></div>
    </div>
  </section>

    </div>
  </section>

  <section class="panel-seccion" id="sec-adquisicion" role="tabpanel">
    <h2 class="panel-titulo">Adquisición</h2>
    <div class="seccion-cuerpo">
  <section class="grid">
    <div class="card">
      <div class="card-head"><h2>Canales</h2></div>
      <div class="list" id="channels"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Fuentes de tráfico</h2></div>
      <div class="list" id="sources"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Campañas</h2></div>
      <div class="list" id="campaigns"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Search Console</h2></div>
      <p class="card-desc">Las búsquedas de Google que traen visitas están en GA4, en Informes → Search Console.</p>
      <a class="ga-link" href="https://analytics.google.com/analytics/web/#/a390381588p531795568/reports/intelligenthome" target="_blank" rel="noopener">Abrir GA4 ↗</a>
    </div>
  </section>

    </div>
  </section>

  <section class="panel-seccion" id="sec-contenido" role="tabpanel">
    <h2 class="panel-titulo">Contenido</h2>
    <div class="seccion-cuerpo">
  <section class="grid">
    <div class="card">
      <div class="card-head"><h2>Páginas más vistas</h2></div>
      <div class="list" id="pages"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Páginas de entrada</h2></div>
      <div class="list" id="landing"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Obras más abiertas</h2></div>
      <div class="list" id="obras"></div>
    </div>
  </section>

    </div>
  </section>

  <section class="panel-seccion" id="sec-actividad" role="tabpanel">
    <h2 class="panel-titulo">Actividad</h2>
    <div class="seccion-cuerpo">
  <section class="grid">
    <div class="card">
      <div class="card-head"><h2>Eventos</h2></div>
      <div class="list" id="events"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Horas del día</h2></div>
      <div class="canvas-wrap small"><canvas id="hours"></canvas></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Días de la semana</h2></div>
      <div class="canvas-wrap small"><canvas id="weekdays"></canvas></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Meses</h2></div>
      <div class="list" id="months"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Enlaces salientes</h2></div>
      <div class="list" id="outbound"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Descargas</h2></div>
      <div class="list" id="downloads"></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Búsquedas internas</h2></div>
      <div class="list" id="searches"></div>
    </div>
  </section>

    </div>
  </section>

  <section class="panel-seccion" id="sec-datos" role="tabpanel">
  <h2 class="panel-titulo">Datos y eventos</h2>
  <section class="datos-pro">
    <div class="datos-cabecera">
      <p class="datos-intro">Todo lo que se mide en tu web, explicado de forma clara. Abre cada apartado.</p>
      <button type="button" class="csv" id="exportar">Descargar CSV</button>
    </div>

    <details class="acordeon-datos acordeon-guia" open>
      <summary>Guía rápida</summary>
      <div class="datos-panel" id="tab-guia">
      <div class="datos-lista">
        <div class="dato-fila">
          <span class="dato-icono" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg></span>
          <div class="dato-texto">
            <h3>Visitas y navegación</h3>
            <p>Páginas vistas, sesiones, scroll y clics hacia fuera.</p>
          </div>
        </div>
        <div class="dato-fila">
          <span class="dato-icono" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 11V6a2 2 0 0 1 4 0v5"/><path d="M13 11V8a2 2 0 0 1 4 0v3"/><path d="M17 11v-1a2 2 0 0 1 4 0v5a7 7 0 0 1-7 7h-2a7 7 0 0 1-6-3l-3-4a2 2 0 0 1 3-2l2 2"/></svg></span>
          <div class="dato-texto">
            <h3>Interacción con tu obra</h3>
            <p>Obras abiertas, WhatsApp, correo y teléfono.</p>
          </div>
        </div>
        <div class="dato-fila">
          <span class="dato-icono" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M14 20a5 5 0 0 1 8 0"/></svg></span>
          <div class="dato-texto">
            <h3>Audiencia y tecnología</h3>
            <p>País, idioma, dispositivo, navegador y resolución.</p>
          </div>
        </div>
        <div class="dato-fila">
          <span class="dato-icono" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 4h18l-7 8v6l-4 2v-8L3 4Z"/></svg></span>
          <div class="dato-texto">
            <h3>Adquisición</h3>
            <p>Canal, fuente, campaña y página de entrada.</p>
          </div>
        </div>
      </div>
      <p class="datos-pie">Los detalles técnicos de cada evento están en el acordeón <strong>Eventos</strong>.</p>
      </div>
    </details>

    <details class="acordeon-datos acordeon-eventos" open>
      <summary>Eventos</summary>
      <div class="datos-panel" id="tab-eventos">
      <div class="datos-filtros" id="filtrosEventos">
        <button type="button" class="filtro on" data-filtro="todos">Todos</button>
        <button type="button" class="filtro" data-filtro="auto">Automáticos</button>
        <button type="button" class="filtro" data-filtro="mejora">Medición mejorada</button>
        <button type="button" class="filtro" data-filtro="custom">Personalizados</button>
      </div>
      <div class="tabla-wrap">
        <table class="tabla tabla-min">
          <thead>
            <tr><th>Evento</th><th>Qué mide</th><th>Tipo</th></tr>
          </thead>
          <tbody>
            <tr data-tipo="auto"><td><code>page_view</code></td><td>Cada página que se carga</td><td><span class="badge badge-auto">Automático</span></td></tr>
            <tr data-tipo="auto"><td><code>session_start</code></td><td>Inicio de una sesión</td><td><span class="badge badge-auto">Automático</span></td></tr>
            <tr data-tipo="auto"><td><code>first_visit</code></td><td>Primera visita de un usuario</td><td><span class="badge badge-auto">Automático</span></td></tr>
            <tr data-tipo="mejora"><td><code>scroll</code></td><td>Llegó al 90% de la página</td><td><span class="badge badge-mejora">Medición mejorada</span></td></tr>
            <tr data-tipo="mejora"><td><code>click</code><small>link_url</small></td><td>Clic en un enlace saliente</td><td><span class="badge badge-mejora">Medición mejorada</span></td></tr>
            <tr data-tipo="mejora"><td><code>file_download</code><small>file_name</small></td><td>Descarga de un archivo</td><td><span class="badge badge-mejora">Medición mejorada</span></td></tr>
            <tr data-tipo="mejora"><td><code>view_search_results</code><small>search_term</small></td><td>Búsqueda interna</td><td><span class="badge badge-mejora">Medición mejorada</span></td></tr>
            <tr data-tipo="custom"><td><code>obra_abierta</code><small>obra · tecnica · medidas</small></td><td>Abren una obra en el visor</td><td><span class="badge badge-custom">Personalizado</span></td></tr>
            <tr data-tipo="custom"><td><code>whatsapp_click</code><small>pagina · texto</small></td><td>Pulsan WhatsApp</td><td><span class="badge badge-custom">Personalizado</span></td></tr>
            <tr data-tipo="custom"><td><code>email_click</code><small>pagina</small></td><td>Pulsan el correo</td><td><span class="badge badge-custom">Personalizado</span></td></tr>
            <tr data-tipo="custom"><td><code>telefono_click</code><small>pagina</small></td><td>Pulsan el teléfono</td><td><span class="badge badge-custom">Personalizado</span></td></tr>
          </tbody>
        </table>
      </div>
    </div>
    </details>

    <details class="acordeon-datos acordeon-privacidad" open>
      <summary>Privacidad</summary>
      <div class="datos-panel" id="tab-privacidad">
      <div class="datos-privacidad">
        <h3>Privacidad y transparencia</h3>
        <p>Los datos se envían a <strong>Google Analytics 4</strong> (propiedad 531795568) mediante <code>gtag.js</code>. El panel solo los lee con una cuenta de servicio.</p>
        <p>No se recopilan nombres, correos, teléfonos ni el contenido de los mensajes. Los clics solo registran que ocurrieron.</p>
        <p class="datos-pie">Más información en la <a href="https://artedgarfernandez.github.io/privacidad.html" target="_blank" rel="noopener">política de privacidad</a>.</p>
      </div>
      </div>
    </details>
  </section>

  </section>

  <p class="foot" id="foot"></p>
</main>

<div class="velo" id="velo" aria-hidden="true" hidden></div>
<div class="loading" id="loading" role="status" aria-live="polite" hidden>
  <span class="loading-spinner" aria-hidden="true"></span>
  <span>Cargando datos</span>
</div>
<div class="error" id="error" hidden></div>
<div class="notice" id="notice" hidden></div>
<div class="flotantes" aria-label="Acciones del panel">
  <button type="button" class="ajustes-app" id="abrirAjustes" title="Ajustes" aria-label="Ajustes" hidden>⚙</button>
  <button type="button" class="tema" id="tema" title="Cambiar tema" aria-label="Cambiar tema">☾</button>
  <button type="button" class="refresh" id="refresh" title="Actualizar" aria-label="Actualizar">↻</button>
  <a class="ga-link" href="https://analytics.google.com/analytics/web/#/a390381588p531795568/reports/intelligenthome" title="Abrir GA4" aria-label="Abrir GA4" target="_blank" rel="noopener">↗</a>
  <a class="cerrar" href="/logout" title="Cerrar sesión" aria-label="Cerrar sesión"><svg viewBox="2 2 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg></a>
  <button type="button" class="subir" id="arriba" title="Volver arriba" aria-label="Volver arriba" disabled>↑</button>
</div>

<script>
(function () {
  var PANEL_VERSION = 'v45';
  var TOKEN_APP = 'app_e20d3230cf29621f572d4c5bd8cc93671dacad1885438a44';
  var ultimoData = null;
  var state = { days: 28, start: null, end: null };
  var trendChart = null;
  var deviceChart = null;
  var nf = new Intl.NumberFormat('es-VE');

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function yesterdayISO() {
    var d = new Date();
    d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function fechaCorta(iso) {
    var p = String(iso).split('-');
    if (p.length !== 3) return iso;
    var meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    var m = parseInt(p[1], 10) - 1;
    return parseInt(p[2], 10) + ' ' + (meses[m] || p[1]) + ' ' + p[0];
  }

  function fmt(n) { return nf.format(Math.round(n || 0)); }
  function dec2(n) { return nf.format(Math.round((n || 0) * 100) / 100); }
  function pct(x) { return (Math.round((x || 0) * 1000) / 10) + '%'; }
  function deltaInfo(actual, prev, invert) {
    if (prev === undefined || prev === null || !isFinite(prev) || prev === 0) return { text: '', cls: '' };
    var d = ((actual - prev) / prev) * 100;
    if (!isFinite(d)) return { text: '', cls: '' };
    var up = d >= 0;
    var good = invert ? !up : up;
    return {
      text: (up ? '▲ ' : '▼ ') + Math.abs(Math.round(d)) + '% vs. anterior',
      cls: good ? 'good' : 'bad'
    };
  }
  function dur(sec) {
    sec = Math.round(sec || 0);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + 'm ' + (s < 10 ? '0' : '') + s + 's';
  }
  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function setLoading(on) {
    var el = document.getElementById('loading');
    var velo = document.getElementById('velo');
    if (el) el.hidden = !on;
    if (velo) velo.hidden = !on;
  }
  function showError(msg) {
    var el = document.getElementById('error');
    if (!el) return;
    el.hidden = false;
    el.textContent = msg;
  }
  function hideError() {
    var el = document.getElementById('error');
    if (el) el.hidden = true;
  }

  var DESCRIPCIONES = {
    countries: 'De dónde vienen tus visitantes.',
    cities: 'Ciudades con más actividad.',
    regions: 'Regiones o provincias de origen.',
    languages: 'Idioma configurado en el navegador.',
    returning: 'Si es su primera visita o si vuelven.',
    ages: 'Edad (requiere Google Signals).',
    genders: 'Género (requiere Google Signals).',
    models: 'Modelo del teléfono o tablet.',
    systems: 'Sistema operativo del dispositivo.',
    browsers: 'Navegador usado.',
    resolutions: 'Tamaño de pantalla.',
    platforms: 'Web, iOS o Android.',
    channels: 'Cómo llegaron: orgánico, social, directo…',
    sources: 'Origen concreto de la visita.',
    campaigns: 'Campañas con utm_campaign.',
    pages: 'Páginas con más vistas.',
    landing: 'Primera página de la sesión.',
    obras: 'Obras que más se abren en el visor.',
    events: 'Acciones registradas en el sitio.',
    hours: 'Franja horaria con más actividad.',
    weekdays: 'Día de la semana con más actividad.',
    months: 'Evolución mes a mes.',
    outbound: 'Enlaces externos que se pulsan.',
    downloads: 'Archivos que se descargan.',
    searches: 'Búsquedas dentro del sitio.'
  };

  function agregarDescripciones() {
    Array.prototype.forEach.call(document.querySelectorAll('.list[id], canvas[id]'), function (list) {
      var texto = DESCRIPCIONES[list.id];
      if (!texto) return;
      var card = list.closest ? list.closest('.card') : null;
      if (!card) return;
      var head = card.querySelector('.card-head');
      if (!head) return;
      if (head.nextElementSibling && head.nextElementSibling.className === 'card-desc') return;
      var p = document.createElement('p');
      p.className = 'card-desc';
      p.textContent = texto;
      head.insertAdjacentElement('afterend', p);
    });
  }

  var AYUDAS = {
    'Usuarios únicos': 'Personas únicas que visitaron el sitio en el periodo.',
    'Nuevos': 'Usuarios que llegaron por primera vez.',
    'Sesiones': 'Visitas activas; una misma persona puede abrir varias.',
    'Con interacción': 'Sesiones de más de 10 s, con conversión o con 2+ páginas.',
    'Páginas vistas': 'Total de páginas cargadas.',
    'Páginas/sesión': 'Promedio de páginas vistas por sesión.',
    'Duración media': 'Tiempo medio que dura una sesión.',
    'Interacción': 'Porcentaje de sesiones con interacción.',
    'Eventos clave': 'Acciones marcadas como clave en GA4.',
    'Rebote': 'Sesiones sin interacción.'
  };

  function kpi(label, value, sub, subClass) {
    var ayuda = AYUDAS[label] || '';
    return '<div class="kpi"' + (ayuda ? ' title="' + esc(ayuda) + '"' : '') + '><span class="kpi-label">' + esc(label) + '</span>' +
      '<span class="kpi-value">' + esc(value) + '</span>' +
      (sub ? '<span class="kpi-sub ' + (subClass || '') + '">' + esc(sub) + '</span>' : '') + '</div>';
  }

  function renderList(elId, items, labelKey, valueKey, formatter, emptyMsg) {
    var el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = '';
    items = (items || []).filter(function (x) {
      var v = x[labelKey];
      return v && v !== '(not set)' && v !== '(other)' && v !== 'unknown';
    });
    if (!items.length) {
      el.innerHTML = '<p class="empty">' + (emptyMsg || 'Sin datos para este periodo.') + '</p>';
      return;
    }
    var max = 1;
    items.forEach(function (x) { if ((x[valueKey] || 0) > max) max = x[valueKey]; });
    items.forEach(function (x) {
      var row = document.createElement('div');
      row.className = 'row';
      var name = document.createElement('span');
      name.className = 'row-name';
      name.textContent = x[labelKey] || '(directo)';
      var val = document.createElement('span');
      val.className = 'row-val';
      val.textContent = formatter ? formatter(x[valueKey]) : fmt(x[valueKey]);
      var bar = document.createElement('span');
      bar.className = 'row-bar';
      bar.style.width = Math.max(2, Math.round((x[valueKey] || 0) / max * 100)) + '%';
      row.appendChild(name);
      row.appendChild(val);
      row.appendChild(bar);
      el.appendChild(row);
    });
  }

  function renderTrend(trend) {
    var canvas = document.getElementById('trend');
    if (!canvas || typeof Chart === 'undefined') return;
    var vacio = document.getElementById('trendEmpty');
    if (!trend || !trend.length) {
      if (vacio) vacio.hidden = false;
      canvas.style.display = 'none';
      if (trendChart) { trendChart.destroy(); trendChart = null; }
      return;
    }
    if (vacio) vacio.hidden = true;
    canvas.style.display = '';
    var labels = trend.map(function (x) {
      var d = x.date || '';
      return d.length >= 8 ? d.slice(6, 8) + '/' + d.slice(4, 6) : '';
    });
    var users = trend.map(function (x) { return x.users; });
    var sessions = trend.map(function (x) { return x.sessions; });
    if (trendChart) trendChart.destroy();
    var grad = canvas.getContext('2d').createLinearGradient(0, 0, 0, 240);
    grad.addColorStop(0, 'rgba(0,77,145,0.28)');
    grad.addColorStop(1, 'rgba(0,77,145,0)');
    trendChart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Usuarios únicos',
            data: users,
            borderColor: '#004d91',
            backgroundColor: grad,
            fill: true,
            tension: 0.32,
            pointRadius: 0,
            pointHoverRadius: 4,
            pointHoverBackgroundColor: '#004d91',
            borderWidth: 2.5
          },
          {
            label: 'Sesiones',
            data: sessions,
            borderColor: '#9aa4ae',
            borderDash: [4, 4],
            fill: false,
            tension: 0.32,
            pointRadius: 0,
            borderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 10, font: { family: 'DM Sans', size: 11 } }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: 8, font: { size: 10 } } },
          y: { beginAtZero: true, grid: { color: 'rgba(128,128,128,0.14)' }, ticks: { precision: 0, font: { size: 10 } } }
        }
      }
    });
  }

  function renderDevices(devices) {
    var canvas = document.getElementById('devices');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = devices.map(function (d) {
      return d.device === 'desktop' ? 'Escritorio' : d.device === 'mobile' ? 'Móvil' : d.device === 'tablet' ? 'Tablet' : d.device;
    });
    if (deviceChart) deviceChart.destroy();
    deviceChart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: devices.map(function (d) { return d.users; }),
          backgroundColor: ['#004d91', '#6f9dc4', '#c9d6e3', '#e2e8ee'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 10, font: { family: 'DM Sans', size: 11 } }
          }
        }
      }
    });
  }

  var barCharts = {};

  function renderBars(canvasId, items, labelKey, valueKey) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return;
    items = (items || []).filter(function (x) {
      return x[labelKey] && x[labelKey] !== '(not set)' && x[labelKey] !== '(other)';
    });
    if (barCharts[canvasId]) { barCharts[canvasId].destroy(); barCharts[canvasId] = null; }
    if (!items.length) { canvas.style.display = 'none'; return; }
    canvas.style.display = '';
    barCharts[canvasId] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: items.map(function (x) { return x[labelKey]; }),
        datasets: [{
          data: items.map(function (x) { return x[valueKey]; }),
          backgroundColor: '#004d91',
          borderRadius: 3,
          maxBarThickness: 18
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 9 }, maxRotation: 0, autoSkip: true } },
          y: { beginAtZero: true, grid: { color: 'rgba(128,128,128,.14)' }, ticks: { precision: 0, font: { size: 9 } } }
        }
      }
    });
  }

  function nombreDispositivo(d) {
    if (d === 'desktop') return 'Escritorio';
    if (d === 'mobile') return 'Móvil';
    if (d === 'tablet') return 'Tablet';
    return d || '—';
  }

  function renderInsights(data) {
    var el = document.getElementById('insights');
    if (!el) return;
    var items = [];

    var mejor = null;
    (data.trend || []).forEach(function (x) {
      if (!mejor || (x.users || 0) > (mejor.users || 0)) mejor = x;
    });
    if (mejor && mejor.date) {
      var fechaMejor = String(mejor.date);
      var fechaBonita = fechaMejor.length === 8
        ? fechaMejor.slice(6, 8) + '/' + fechaMejor.slice(4, 6)
        : fechaMejor;
      items.push({ kicker: 'Mejor día', valor: fechaBonita, sub: fmt(mejor.users) + ' usuarios' });
    }

    var paises = data.countries || [];
    if (paises.length && paises[0].name && paises[0].name !== '(not set)') {
      items.push({ kicker: 'País principal', valor: paises[0].name, sub: fmt(paises[0].users) + ' usuarios' });
    }

    var paginas = data.pages || [];
    if (paginas.length && paginas[0].path) {
      items.push({ kicker: 'Página top', valor: paginas[0].path, sub: fmt(paginas[0].views) + ' vistas' });
    }

    var canales = data.channels || [];
    if (canales.length && canales[0].name) {
      items.push({ kicker: 'Canal top', valor: canales[0].name, sub: fmt(canales[0].sessions) + ' sesiones' });
    }

    var dispositivos = data.devices || [];
    if (dispositivos.length && dispositivos[0].device) {
      var total = 0;
      for (var i = 0; i < dispositivos.length; i++) total += dispositivos[i].users || 0;
      var pct = total ? Math.round((dispositivos[0].users / total) * 100) : 0;
      items.push({ kicker: 'Dispositivo', valor: nombreDispositivo(dispositivos[0].device), sub: pct + '% de usuarios' });
    }

    var eventos = data.events || [];
    if (eventos.length && eventos[0].name) {
      items.push({ kicker: 'Evento top', valor: eventos[0].name, sub: fmt(eventos[0].count) + ' veces' });
    }

    el.innerHTML = items.map(function (x) {
      return '<article class="insight">' +
        '<span class="insight-kicker">' + esc(x.kicker) + '</span>' +
        '<strong title="' + esc(x.valor) + '">' + esc(x.valor) + '</strong>' +
        '<span class="insight-sub">' + esc(x.sub) + '</span>' +
        '</article>';
    }).join('');
  }

  function descargarCSV() {
    if (!ultimoData) return;
    var lineas = [];

    function csv(v) {
      var s = String(v == null ? '' : v);
      if (/[",\\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
      return s;
    }

    function linea(a) {
      lineas.push(a.map(csv).join(','));
    }

    var s = ultimoData.summary || {};
    linea(['Métrica', 'Valor']);
    linea(['Usuarios únicos', s.activeUsers]);
    linea(['Nuevos', s.newUsers]);
    linea(['Sesiones', s.sessions]);
    linea(['Con interacción', s.engagedSessions]);
    linea(['Páginas vistas', s.screenPageViews]);
    linea(['Páginas por sesión', s.screenPageViewsPerSession]);
    linea(['Duración media', s.averageSessionDuration]);
    linea(['Interacción', s.engagementRate]);
    linea(['Eventos clave', s.keyEvents]);
    linea(['Rebote', s.bounceRate]);

    lineas.push('');
    linea(['País', 'Usuarios']);
    (ultimoData.countries || []).forEach(function (x) { linea([x.name, x.users]); });

    lineas.push('');
    linea(['Página', 'Vistas']);
    (ultimoData.pages || []).forEach(function (x) { linea([x.path, x.views]); });

    lineas.push('');
    linea(['Canal', 'Sesiones']);
    (ultimoData.channels || []).forEach(function (x) { linea([x.name, x.sessions]); });

    lineas.push('');
    linea(['Evento', 'Veces']);
    (ultimoData.events || []).forEach(function (x) { linea([x.name, x.count]); });

    var blob = new Blob(['\\uFEFF' + lineas.join('\\n')], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'panel-trafico-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  }

  function renderSparklines(trend) {
    var tarjetas = document.querySelectorAll('#kpis .kpi');
    var claves = { 'Usuarios únicos': 'users', 'Sesiones': 'sessions', 'Páginas vistas': 'views' };
    Array.prototype.forEach.call(tarjetas, function (card) {
      var etiqueta = card.querySelector('.kpi-label');
      if (!etiqueta) return;
      var clave = claves[etiqueta.textContent];
      if (!clave) return;
      var serie = (trend || []).map(function (x) { return x[clave] || 0; });
      if (serie.length < 2) return;
      var max = Math.max.apply(null, serie);
      var min = Math.min.apply(null, serie);
      var w = 120, h = 26;
      var puntos = [];
      for (var j = 0; j < serie.length; j++) {
        var x = (j / (serie.length - 1)) * w;
        var y = h - ((serie[j] - min) / (max - min || 1)) * (h - 4) - 2;
        puntos.push(x.toFixed(1) + ',' + y.toFixed(1));
      }
      var svg = '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + puntos.join(' ') + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      card.insertAdjacentHTML('beforeend', svg);
      card.classList.add('kpi-con-spark');
    });
  }

  function render(data) {
    ultimoData = data;
    var horaMeta = new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
    var metaEl = document.getElementById('reportMeta');
    if (metaEl) metaEl.textContent = 'Actualizado ' + horaMeta + ' · GA4 en vivo';
    if (data.range && data.range.startDate && /^\\d{4}-\\d{2}-\\d{2}$/.test(data.range.startDate)) {
      var fin = data.range.endDate === 'today' ? todayISO() : data.range.endDate;
      document.getElementById('rangeLabel').textContent =
        'Del ' + fechaCorta(data.range.startDate) + ' al ' + fechaCorta(fin);
    } else {
      document.getElementById('rangeLabel').textContent = 'Últimos ' + data.days + ' días';
    }
    var compareLine = document.getElementById('compareLine');
    if (compareLine) {
      var pr = data.previousRange || {};
      if (/^\\d{4}-\\d{2}-\\d{2}$/.test(pr.startDate || '') && /^\\d{4}-\\d{2}-\\d{2}$/.test(pr.endDate || '')) {
        compareLine.hidden = false;
        compareLine.textContent = 'Comparado con el periodo anterior: ' + fechaCorta(pr.startDate) + ' – ' + fechaCorta(pr.endDate);
      } else if (data.days) {
        compareLine.hidden = false;
        compareLine.textContent = 'Comparado con los ' + data.days + ' días anteriores';
      } else {
        compareLine.hidden = true;
      }
    }
    var m = data.meta || {};
    var filas = m.rows || {};
    var totalFilas = (filas.trend || 0) + (filas.pages || 0) + (filas.sources || 0) +
      (filas.countries || 0) + (filas.devices || 0) + (filas.events || 0);
    var aviso = document.getElementById('notice');
    if (totalFilas === 0) {
      aviso.hidden = false;
      aviso.textContent = 'GA4 no devolvió datos históricos para este rango. El tiempo real sí funciona; GA4 puede tardar hasta 48 h en procesar los informes.';
    } else {
      aviso.hidden = true;
    }
    var s = data.summary || {};
    var p = data.previous || {};
    var k = function (label, key, fmtFn, invert) {
      var d = deltaInfo(s[key], p[key], invert);
      return kpi(label, fmtFn(s[key]), d.text, d.cls);
    };
    document.getElementById('kpis').innerHTML =
      k('Usuarios únicos', 'activeUsers', fmt) +
      k('Nuevos', 'newUsers', fmt) +
      k('Sesiones', 'sessions', fmt) +
      k('Con interacción', 'engagedSessions', fmt) +
      k('Páginas vistas', 'screenPageViews', fmt) +
      k('Páginas/sesión', 'screenPageViewsPerSession', dec2) +
      k('Duración media', 'averageSessionDuration', dur) +
      k('Interacción', 'engagementRate', pct) +
      k('Eventos clave', 'keyEvents', fmt) +
      k('Rebote', 'bounceRate', pct, true);

    try { renderInsights(data); } catch (e) { if (window.console) console.error(e); }
    renderSparklines(data.trend || []);
    renderTrend(data.trend || []);
    renderList('pages', data.pages, 'path', 'views');
    renderList('sources', data.sources, 'source', 'sessions');
    renderList('countries', data.countries, 'country', 'users');
    renderDevices(data.devices || []);
    renderList('events', data.events, 'name', 'count');
    renderList('cities', data.cities, 'city', 'users', null, 'Sin datos. Activa «Datos granulares de ubicación y dispositivo» en GA4.');
    renderList('regions', data.regions, 'region', 'users', null, 'Sin datos. Activa «Datos granulares de ubicación y dispositivo» en GA4.');
    renderList('languages', data.languages, 'name', 'users');
    renderList('returning', data.returning, 'name', 'users');
    renderList('ages', data.ages, 'name', 'users', null, 'GA4 no reporta edad con pocos usuarios o sin Google Signals.');
    renderList('genders', data.genders, 'name', 'users', null, 'GA4 no reporta género con pocos usuarios o sin Google Signals.');
    renderList('models', data.models, 'name', 'users', null, 'Sin datos. Activa «Datos granulares de ubicación y dispositivo» en GA4.');
    renderList('systems', data.systems, 'name', 'users');
    renderList('browsers', data.browsers, 'name', 'users');
    renderList('resolutions', data.resolutions, 'name', 'users');
    renderList('platforms', data.platforms, 'name', 'users');
    renderList('channels', data.channels, 'name', 'sessions');
    renderList('campaigns', data.campaigns, 'name', 'sessions');
    renderList('landing', data.landing, 'path', 'sessions');
    renderBars('hours', data.hours, 'hour', 'users');
    renderBars('weekdays', data.weekdays, 'name', 'users');
    renderList('months', data.months, 'name', 'users');
    renderList('outbound', data.outbound, 'name', 'count');
    renderList('downloads', data.downloads, 'name', 'count');
    renderList('searches', data.searches, 'name', 'count');

    document.getElementById('foot').textContent =
      'Datos de Google Analytics 4 · panel ' + PANEL_VERSION + ' · actualizado ' +
      new Date(data.generatedAt).toLocaleString('es-VE');
  }

  function mostrarEsqueletos() {
    var k = document.getElementById('kpis');
    if (k && !k.querySelector('.kpi')) {
      var html = '';
      for (var i = 0; i < 10; i++) {
        html += '<div class="kpi esqueleto"><span class="sk sk-label"></span><span class="sk sk-value"></span><span class="sk sk-sub"></span></div>';
      }
      k.innerHTML = html;
    }
    var ins = document.getElementById('insights');
    if (ins && !ins.querySelector('.insight')) {
      var h = '';
      for (var j = 0; j < 6; j++) {
        h += '<div class="insight esqueleto"><span class="sk sk-label"></span><span class="sk sk-value"></span><span class="sk sk-sub"></span></div>';
      }
      ins.innerHTML = h;
    }
  }

  function load() {
    setLoading(true);
    hideError();
    mostrarEsqueletos();
    var consulta = (state.start
      ? 'start=' + encodeURIComponent(state.start) + '&end=' + encodeURIComponent(state.end || todayISO())
      : 'days=' + state.days) + '&token=' + encodeURIComponent(TOKEN_APP);
    fetch('/api/data?' + consulta, { cache: 'no-store', credentials: 'same-origin' })
      .then(function (res) {
        return res.text().then(function (txt) {
          var body;
          try {
            body = JSON.parse(txt);
          } catch (e) {
            body = { error: 'El servidor devolvió una página en vez de datos. Puede que la sesión haya caducado.' };
          }
          return { ok: res.ok, status: res.status, body: body };
        });
      })
      .then(function (r) {
        if (!r.ok || r.body.error) throw new Error(r.body.error || 'HTTP ' + r.status);
        render(r.body);
      })
      .catch(function (e) {
        var msg = 'No se pudieron cargar los datos: ' + e.message;
        showError(msg);
        var k = document.getElementById('kpis');
        if (k) k.innerHTML = '<div class="kpi-error">' + esc(msg) + '</div>';
        var ins = document.getElementById('insights');
        if (ins) ins.innerHTML = '';
      })
      .finally(function () { setLoading(false); });
  }

  function loadRealtime() {
    fetch('/api/realtime', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.error) throw new Error(d.error);
        document.getElementById('rtUsers').textContent = d.activeUsers || 0;
        var el = document.getElementById('rtPages');
        el.innerHTML = '';
        if (!d.pages || !d.pages.length) {
          el.innerHTML = '<p class="empty">Sin usuarios activos ahora.</p>';
        } else {
          d.pages.forEach(function (p) {
            var row = document.createElement('div');
            row.className = 'rt-row';
            var a = document.createElement('span');
            a.textContent = p.name || '(sin título)';
            var b = document.createElement('span');
            b.textContent = p.activeUsers;
            row.appendChild(a);
            row.appendChild(b);
            el.appendChild(row);
          });
        }
        var ev = document.getElementById('rtEvents');
        if (ev) {
          ev.innerHTML = '';
          (d.events || []).forEach(function (e) {
            var chip = document.createElement('span');
            chip.className = 'rt-event';
            chip.textContent = (e.name || '') + ' · ' + e.count;
            ev.appendChild(chip);
          });
        }
        document.getElementById('realtimeLabel').textContent =
          'Actualizado ' + new Date(d.generatedAt).toLocaleTimeString('es-VE');
      })
      .catch(function () { /* silencioso: el realtime es opcional */ });
  }

  function loadObras() {
    fetch('/api/obras?token=' + encodeURIComponent(TOKEN_APP), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        renderList('obras', d.items || [], 'name', 'count', null,
          'Para ver esto, crea en GA4 la dimensión personalizada «Obra» (ámbito evento, parámetro obra).');
      })
      .catch(function () {});
  }

  var rangeButtons = document.querySelectorAll('#ranges button:not([data-custom])');
  var btnFechas = document.getElementById('btnFechas');
  var panelFechas = document.getElementById('rangoPersonalizado');
  var fechaStart = document.getElementById('fechaStart');
  var fechaEnd = document.getElementById('fechaEnd');
  var aplicarFechas = document.getElementById('aplicarFechas');
  var limpiarFechas = document.getElementById('limpiarFechas');
  var rangoError = document.getElementById('rangoError');
  function isoResta(iso, dias) {
    var d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() - dias);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function prepararFechas() {
    if (!fechaStart || !fechaEnd) return;
    var hoy = todayISO();
    fechaStart.max = hoy;
    fechaEnd.max = hoy;
    if (!fechaStart.value || !fechaEnd.value) {
      var finBase = state.end || hoy;
      var diasBase = state.days || 28;
      fechaEnd.value = finBase;
      fechaStart.value = state.start || isoResta(finBase, diasBase - 1);
    }
  }
  function errorRango(msg) {
    if (!rangoError) return;
    rangoError.textContent = msg;
    rangoError.hidden = !msg;
  }
  Array.prototype.forEach.call(rangeButtons, function (b) {
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(rangeButtons, function (x) { x.classList.remove('on'); });
      if (btnFechas) btnFechas.classList.remove('on');
      if (panelFechas) panelFechas.hidden = true;
      if (btnFechas) btnFechas.setAttribute('aria-expanded', 'false');
      b.classList.add('on');
      var preset = b.getAttribute('data-preset');
      var desde = b.getAttribute('data-start');
      if (preset === 'hoy') {
        state.start = todayISO();
        state.end = todayISO();
        state.days = 0;
      } else if (preset === 'ayer') {
        var ayer = yesterdayISO();
        state.start = ayer;
        state.end = ayer;
        state.days = 0;
      } else if (desde) {
        state.start = desde;
        state.end = todayISO();
        state.days = 0;
      } else {
        state.start = null;
        state.end = null;
        state.days = parseInt(b.getAttribute('data-days'), 10) || 28;
      }
      load();
    });
  });
  if (btnFechas && panelFechas) {
    btnFechas.addEventListener('click', function () {
      var abrir = panelFechas.hidden;
      panelFechas.hidden = !abrir;
      btnFechas.setAttribute('aria-expanded', abrir ? 'true' : 'false');
      if (abrir) {
        prepararFechas();
        errorRango('');
        if (fechaStart) fechaStart.focus();
      }
    });
  }
  if (aplicarFechas) {
    aplicarFechas.addEventListener('click', function () {
      var sd = fechaStart ? fechaStart.value : '';
      var ed = fechaEnd ? fechaEnd.value : '';
      var hoy = todayISO();
      if (!sd || !ed) { errorRango('Elige una fecha de inicio y una de fin.'); return; }
      if (sd > ed) { errorRango('La fecha inicial no puede ser posterior a la final.'); return; }
      if (sd > hoy || ed > hoy) { errorRango('No se pueden elegir fechas futuras.'); return; }
      errorRango('');
      Array.prototype.forEach.call(rangeButtons, function (x) { x.classList.remove('on'); });
      if (btnFechas) btnFechas.classList.add('on');
      state.start = sd;
      state.end = ed;
      state.days = 0;
      if (panelFechas) panelFechas.hidden = true;
      if (btnFechas) btnFechas.setAttribute('aria-expanded', 'false');
      load();
    });
  }
  if (limpiarFechas) {
    limpiarFechas.addEventListener('click', function () {
      if (fechaStart) fechaStart.value = '';
      if (fechaEnd) fechaEnd.value = '';
      errorRango('');
      if (panelFechas) panelFechas.hidden = true;
      if (btnFechas) {
        btnFechas.setAttribute('aria-expanded', 'false');
        btnFechas.classList.remove('on');
      }
      var activo = document.querySelector('#ranges button[data-days="28"]');
      if (activo) activo.click();
    });
  }

  document.getElementById('refresh').addEventListener('click', function () { load(); loadRealtime(); loadObras(); });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(function () {});
  }
  var btnAjustes = document.getElementById('abrirAjustes');
  if (window.PanelAndroid) {
    var barraWebOculta = document.querySelector('.flotantes');
    if (barraWebOculta) {
      barraWebOculta.hidden = true;
      barraWebOculta.style.display = 'none';
    }
  }
  if (btnAjustes && window.PanelAndroid && typeof window.PanelAndroid.abrirAjustes === 'function') {
    btnAjustes.hidden = false;
    btnAjustes.addEventListener('click', function () { window.PanelAndroid.abrirAjustes(); });
  }
  var exportar = document.getElementById('exportar');
  if (exportar) exportar.addEventListener('click', descargarCSV);

  (function pestanasPanel() {
    var enlaces = Array.prototype.slice.call(document.querySelectorAll('.section-nav a'));
    if (!enlaces.length) return;
    var secciones = [];
    var porId = {};
    enlaces.forEach(function (a) {
      var id = (a.getAttribute('href') || '').replace('#', '');
      var sec = document.getElementById(id);
      if (!sec) return;
      var tabId = 'tab-' + id.replace(/^sec-/, '');
      a.id = tabId;
      a.setAttribute('role', 'tab');
      a.setAttribute('aria-controls', id);
      sec.setAttribute('role', 'tabpanel');
      sec.setAttribute('aria-labelledby', tabId);
      secciones.push(sec);
      porId[id] = sec;
    });
    function redibujar(sec) {
      if (trendChart) trendChart.resize();
      if (deviceChart) deviceChart.resize();
      Object.keys(barCharts).forEach(function (k) { if (barCharts[k]) barCharts[k].resize(); });
      Array.prototype.forEach.call(sec.querySelectorAll('canvas'), function (c) {
        try {
          var chart = window.Chart && typeof Chart.getChart === 'function' ? Chart.getChart(c) : null;
          if (chart) chart.resize();
        } catch (e) { }
      });
    }
    function activar(id, actualizarHash, enfocar) {
      if (!porId[id]) {
        id = (enlaces[0].getAttribute('href') || '').replace('#', '');
      }
      var activa = porId[id];
      secciones.forEach(function (sec) {
        var on = sec.id === id;
        sec.hidden = !on;
        sec.classList.toggle('activa', on);
      });
      enlaces.forEach(function (a) {
        var on = (a.getAttribute('href') || '') === '#' + id;
        a.classList.toggle('activo', on);
        a.setAttribute('aria-selected', on ? 'true' : 'false');
        a.setAttribute('tabindex', on ? '0' : '-1');
        if (on && enfocar) a.focus();
      });
      if (actualizarHash) {
        if (location.hash !== '#' + id) {
          try { history.replaceState(null, '', '#' + id); } catch (e) { }
        }
        var suave = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        try { activa.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' }); } catch (e) { }
      }
      if (activa) {
        requestAnimationFrame(function () { redibujar(activa); });
        setTimeout(function () { redibujar(activa); }, 80);
      }
    }
    enlaces.forEach(function (a, i) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        activar((a.getAttribute('href') || '').replace('#', ''), true, false);
      });
      a.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault();
        var idx = e.key === 'Home' ? 0 : e.key === 'End' ? enlaces.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + enlaces.length) % enlaces.length;
        var destino = enlaces[idx];
        activar((destino.getAttribute('href') || '').replace('#', ''), true, true);
      });
    });
    window.addEventListener('popstate', function () {
      var id = location.hash.replace('#', '');
      activar(porId[id] ? id : (enlaces[0].getAttribute('href') || '').replace('#', ''), false, false);
    });
    var inicial = location.hash.replace('#', '');
    activar(porId[inicial] ? inicial : (enlaces[0].getAttribute('href') || '').replace('#', ''), false, false);
  })();

  (function filtrosDatos() {
    var botones = document.querySelectorAll('#filtrosEventos .filtro');
    if (!botones.length) return;
    var filas = document.querySelectorAll('#tab-eventos .tabla tbody tr');
    Array.prototype.forEach.call(botones, function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(botones, function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        var filtro = b.getAttribute('data-filtro');
        Array.prototype.forEach.call(filas, function (tr) {
          tr.hidden = filtro !== 'todos' && tr.getAttribute('data-tipo') !== filtro;
        });
      });
    });
  })();

  var botonTema = document.getElementById('tema');
  function pintarTema() {
    var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    if (botonTema) {
      botonTema.textContent = t === 'dark' ? '☀' : '☾';
      botonTema.title = t === 'dark' ? 'Cambiar a claro' : 'Cambiar a oscuro';
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', '#050505');
  }
  pintarTema();
  if (botonTema) {
    botonTema.addEventListener('click', function () {
      var actual = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      var nuevo = actual === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', nuevo);
      try { localStorage.setItem('panel-tema', nuevo); } catch (e) {}
      pintarTema();
    });
  }

  var arriba = document.getElementById('arriba');
  if (arriba) {
    var actualizarArriba = function () {
      arriba.disabled = window.scrollY < 600;
    };
    window.addEventListener('scroll', actualizarArriba, { passive: true });
    actualizarArriba();
    arriba.addEventListener('click', function () {
      var suave = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      window.scrollTo({ top: 0, behavior: suave ? 'smooth' : 'auto' });
    });
  }

  agregarDescripciones();
  load();
  loadRealtime();
  loadObras();
  setInterval(loadRealtime, 30000);
})();
</script>
</body>
</html>`;

const ICON_192 = 'iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAMAAABlApw1AAAAIGNIUk0AAHomAACAhAAA+gAAAIDoAAB1MAAA6mAAADqYAAAXcJy6UTwAAACQUExURQBNkQJOkgRQkwJPkgBLkFuNuLrP4bfN4LvP4XCbwQBMkABKj4Koyf///5+81oCmyJy61J271dPg7GWUvWOSvGWTvD13q7bM3wBMkQBJj7jN4AhSlOvx9rbM4L/S4yFknx1hnh5inhJZmff5++Lr8+Lr8ubu9IquzZ261XihxfX4+/H1+ZO00RhemzFvpjBvpvxCi20AAAAHdElNRQfqDAwXABz5RSlHAAAAJXRFWHRkYXRlOmNyZWF0ZQAyMDI2LTEyLTEyVDIzOjAwOjI3KzAwOjAwtJ5+dQAAACV0RVh0ZGF0ZTptb2RpZnkAMjAyNi0xMi0xMlQyMzowMDoyNyswMDowMMXDxskAAAAodEVYdGRhdGU6dGltZXN0YW1wADIwMjYtMTItMTJUMjM6MDA6MjgrMDA6MDBknpf/AAABRElEQVR42u3bWVLCYBCF0YAoGpxHwBFnUXH/u3MBWvU/JJ0OxTkbyP1ek05VAQAAAAAAAEDBYBhpK3z/aHtnHGd3r44OmOwfRDqMDzgKDTgWIECAAAECBAgQIEDAxgacJAScnp235uIyev8/AVfT2aQts1FCwHgY/lABAnpEQDYB2QRkE5BNQDYB2QRkE5BNQDYB2QRk+xswv+73gVAx4Gbe7wOhYkAz8QdCwQHxXzQECBAgQIAAAQIECBDQ14D4A6FiQKN7oQ4OhIoBje6FOjgQKgas/WsVAQIEZG8SkL1JQPYmAdmbBGRvEpC9SUD2JgHZmxoG3A7qFiUE3N0/tGbxmBDw9PzSmtc3f/IlB6z9v5QCBAgQIECAAAECBOQFvMcHfCw/4yy/wgOm36ufOKtF9P6qqkeRuj79AAAAAAAAANgovwa9fgFMhKGuAAAAAElFTkSuQmCC';
const ICON_512 = 'iVBORw0KGgoAAAANSUhEUgAAAgAAAAIAAQMAAADOtka5AAAAIGNIUk0AAHomAACAhAAA+gAAAIDoAAB1MAAA6mAAADqYAAAXcJy6UTwAAAAGUExURQBNkf///wBGheQAAAABYktHRAH/Ai3eAAAAB3RJTUUH6gwMFwAbZyG85AAAACV0RVh0ZGF0ZTpjcmVhdGUAMjAyNi0xMi0xMlQyMzowMDoyNyswMDowMLSefnUAAAAldEVYdGRhdGU6bW9kaWZ5ADIwMjYtMTItMTJUMjM6MDA6MjcrMDA6MDDFw8bJAAAAKHRFWHRkYXRlOnRpbWVzdGFtcAAyMDI2LTEyLTEyVDIzOjAwOjI3KzAwOjAwktbnFgAAAI9JREFUeNrt28sJACAMREE7sP9urExtwN9BkMi88zIFBJKSJEmSJEmSJEmSpF/KbVkFAAAAAAAAAAAAgPBA2e4AAAAAAAAAAAAAAAAAAAAAwBVg1P6QBwAAAAAAAAAAAAAhgHI2BgAAAAAAAAAAAAAAABAXmBbngwIAAAAAAAAAAAAAJEmSJEmSJEmSJD2qA7f9qnvjWxTYAAAAAElFTkSuQmCC';

const SW_JS = "self.addEventListener('install',function(e){self.skipWaiting();});self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});self.addEventListener('fetch',function(e){});";

function loginPage(error) {
  const texto = error === true ? 'Usuario o contraseña incorrectos.' : (typeof error === 'string' ? error : '');
  const mensaje = texto ? '<p class="err" role="alert">' + texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</p>' : '';
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#050505">
<title>Acceso · Tráfico web</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  :root{
    color-scheme:light dark;
    --fondo:#ffffff; --superficie:#ffffff; --borde:#e9e9e9; --borde-fuerte:#d6d6d6;
    --texto:#101010; --suave:#6e6e6e; --apagado:#8a8a8a;
    --acento:#004d91; --acento-hover:#00397b; --sobre-acento:#ffffff;
    --radio:16px; --error:#a33a2a; --error-fondo:#fdf1ef; --error-borde:#e9c3bd;
    --fuente-titulo:'Outfit',system-ui,sans-serif; --fuente-texto:'DM Sans',system-ui,sans-serif;
  }
  @media (prefers-color-scheme: dark){
    :root{
      --fondo:#0b0b0b; --superficie:#101010; --borde:#262626; --borde-fuerte:#343434;
      --texto:#f4f4f4; --suave:#a3a3a3; --apagado:#7a7a7a;
      --acento:#4c8fd8; --acento-hover:#6aa3e2; --sobre-acento:#0b0b0b;
      --error:#ffb3ad; --error-fondo:#2a1515; --error-borde:#5b2b2b;
    }
  }
  *{box-sizing:border-box;margin:0;padding:0}
  :focus-visible{outline:2px solid var(--acento);outline-offset:2px}
  html,body{min-height:100%}
  body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1.2rem;
    background:var(--fondo);color:var(--texto);font-family:var(--fuente-texto)}
  .acceso{width:100%;max-width:380px}
  .marca{font-size:.6rem;letter-spacing:.18em;text-transform:uppercase;color:var(--suave);font-weight:600;margin-bottom:.35rem}
  h1{font-family:var(--fuente-titulo);font-weight:400;font-size:clamp(1.9rem,5vw,2.35rem);line-height:1.05;color:var(--texto)}
  .sub{font-size:.82rem;color:var(--suave);line-height:1.55;margin:.55rem 0 1.1rem}
  .caja{background:var(--superficie);border:1px solid var(--borde-fuerte);border-radius:var(--radio);padding:1.35rem}
  label{display:block;font-size:.62rem;letter-spacing:.12em;text-transform:uppercase;color:var(--suave);font-weight:600;margin:.75rem 0 .35rem}
  input{width:100%;padding:.72rem .8rem;border:1px solid var(--borde-fuerte);border-radius:10px;background:var(--superficie);
    color:var(--texto);font-family:inherit;font-size:1rem;transition:border-color .18s,box-shadow .18s}
  input::placeholder{color:var(--apagado)}
  input:focus{outline:none;border-color:var(--acento);box-shadow:0 0 0 3px color-mix(in srgb, var(--acento) 18%, transparent)}
  input:-webkit-autofill{-webkit-text-fill-color:var(--texto);-webkit-box-shadow:0 0 0 1000px var(--superficie) inset;transition:background-color 9999s}
  .campo-clave{position:relative}
  .campo-clave input{padding-right:2.8rem}
  .ver{position:absolute;right:.35rem;top:50%;transform:translateY(-50%);width:2.1rem;height:2.1rem;border:0;background:transparent;
    color:var(--suave);border-radius:8px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
  .ver:hover{color:var(--texto);background:color-mix(in srgb, var(--texto) 6%, transparent)}
  .ver:focus-visible{outline:2px solid var(--acento);outline-offset:1px}
  .aviso{margin:.45rem 0 0;font-size:.7rem;color:var(--acento)}
  .aviso[hidden]{display:none}
  .entrar{width:100%;margin-top:1.05rem;padding:.78rem;border:0;border-radius:10px;
    background:var(--acento);color:var(--sobre-acento);font-family:inherit;font-size:.9rem;font-weight:700;
    letter-spacing:.02em;cursor:pointer;transition:background-color .18s,transform .18s;display:inline-flex;align-items:center;justify-content:center;gap:.5rem}
  .entrar:hover{background:var(--acento-hover)}
  .entrar:active{transform:translateY(1px)}
  .entrar:disabled{opacity:.65;cursor:default}
  .spinner{width:1rem;height:1rem;border-radius:50%;border:2px solid color-mix(in srgb, var(--sobre-acento) 35%, transparent);border-top-color:var(--sobre-acento);
    animation:girar .7s linear infinite;display:none}
  .entrar.cargando .spinner{display:inline-block}
  @keyframes girar{to{transform:rotate(360deg)}}
  .err{margin:.8rem 0 0;padding:.65rem .75rem;border:1px solid var(--error-borde);border-radius:10px;
    background:var(--error-fondo);color:var(--error);font-size:.78rem;line-height:1.45}
  .pie{margin:.9rem 0 0;font-size:.66rem;color:var(--apagado);text-align:center;line-height:1.5}
  .pie a{color:var(--suave);text-decoration:underline;text-underline-offset:2px}
  .pie a:hover{color:var(--texto)}
  @media (prefers-reduced-motion: reduce){
    *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
  }
</style>
</head>
<body>
  <main class="acceso">
    <p class="marca">Edgar Fernández · Portafolio</p>
    <h1>Tráfico web</h1>
    <p class="sub">Acceso privado al panel de estadísticas.</p>
    <form class="caja" method="post" action="/login" id="form-acceso">
      <label for="usuario">Usuario</label>
      <input id="usuario" name="usuario" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="80" required autofocus>
      <label for="clave">Contraseña</label>
      <div class="campo-clave">
        <input id="clave" name="clave" type="password" autocomplete="current-password" maxlength="128" required aria-describedby="mayus">
        <button type="button" class="ver" id="ver" aria-label="Mostrar contraseña" aria-pressed="false"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg></button>
      </div>
      <p class="aviso" id="mayus" hidden>Bloq Mayús está activado.</p>
      <button type="submit" class="entrar" id="entrar"><span class="spinner" aria-hidden="true"></span><span id="texto-entrar">Entrar</span></button>
      ${mensaje}
    </form>
    <p class="pie">Acceso privado · <a href="https://artedgarfernandez.github.io/">Volver al portafolio</a></p>
  </main>
  <script>
    (function () {
      var clave = document.getElementById('clave');
      var ver = document.getElementById('ver');
      var form = document.getElementById('form-acceso');
      var entrar = document.getElementById('entrar');
      var texto = document.getElementById('texto-entrar');
      var mayus = document.getElementById('mayus');
      if (ver && clave) {
        ver.addEventListener('click', function () {
          var mostrar = clave.type === 'password';
          clave.type = mostrar ? 'text' : 'password';
          ver.setAttribute('aria-pressed', mostrar ? 'true' : 'false');
          ver.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
          clave.focus();
        });
      }
      if (clave && mayus) {
        var revisar = function (e) {
          var activo = e.getModifierState && e.getModifierState('CapsLock');
          mayus.hidden = !activo;
        };
        clave.addEventListener('keydown', revisar);
        clave.addEventListener('keyup', revisar);
      }
      if (form && entrar) {
        form.addEventListener('submit', function () {
          if (!form.checkValidity()) return;
          entrar.disabled = true;
          entrar.classList.add('cargando');
          if (texto) texto.textContent = 'Entrando…';
        });
      }
    })();
  </script>
</body>
</html>`;
}

function ipCliente(request) {
  const cf = request.headers.get('CF-Connecting-IP');
  if (cf) return cf.trim();
  const xff = request.headers.get('X-Forwarded-For');
  if (xff) return xff.split(',')[0].trim();
  return 'desconocida';
}

function limpiarMapaIntentos() {
  if (intentosLogin.size < 2000) return;
  const ahora = Date.now();
  for (const [ip, r] of intentosLogin) {
    const fin = Math.max(r.ultimo || 0, r.bloqueadoHasta || 0);
    if (ahora - fin > LOGIN_BLOQUEO_MS * 2) intentosLogin.delete(ip);
  }
}

function estadoIntento(ip) {
  const r = intentosLogin.get(ip);
  const ahora = Date.now();
  if (!r) return { bloqueado: false, intentos: 0, restantes: LOGIN_MAX_INTENTOS };
  if (r.bloqueadoHasta && ahora < r.bloqueadoHasta) {
    return { bloqueado: true, intentos: r.intentos, restantes: 0, esperaMs: r.bloqueadoHasta - ahora };
  }
  if (ahora - r.inicio > LOGIN_VENTANA_MS) {
    intentosLogin.delete(ip);
    return { bloqueado: false, intentos: 0, restantes: LOGIN_MAX_INTENTOS };
  }
  return { bloqueado: false, intentos: r.intentos, restantes: Math.max(0, LOGIN_MAX_INTENTOS - r.intentos) };
}

function registrarFalloLogin(ip) {
  limpiarMapaIntentos();
  const ahora = Date.now();
  let r = intentosLogin.get(ip);
  if (!r || ahora - r.inicio > LOGIN_VENTANA_MS) r = { inicio: ahora, intentos: 0, bloqueadoHasta: 0 };
  r.intentos += 1;
  r.ultimo = ahora;
  if (r.intentos >= LOGIN_MAX_INTENTOS) r.bloqueadoHasta = ahora + LOGIN_BLOQUEO_MS;
  intentosLogin.set(ip, r);
  return estadoIntento(ip);
}

function igualSeguro(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length, 1);
  for (let i = 0; i < n; i++) {
    diff |= (a.charCodeAt(i % a.length) || 0) ^ (b.charCodeAt(i % b.length) || 0);
  }
  return diff === 0;
}

async function handleLogin(request, env) {
  if (request.method === 'GET') {
    return new Response(loginPage(false), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }
  if (request.method !== 'POST') return new Response('Método no permitido', { status: 405 });
  const ip = ipCliente(request);
  const estado = estadoIntento(ip);
  if (estado.bloqueado) {
    const minutos = Math.max(1, Math.ceil(estado.esperaMs / 60000));
    return new Response(loginPage('Demasiados intentos. Espera ' + minutos + (minutos === 1 ? ' minuto' : ' minutos') + ' antes de volver a intentar.'), {
      status: 429,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'Retry-After': String(Math.ceil(estado.esperaMs / 1000))
      }
    });
  }
  const form = await request.formData();
  const user = String(form.get('usuario') || '');
  const pass = String(form.get('clave') || '');
  const correcto = !!env.DASH_USER && !!env.DASH_PASS && igualSeguro(user, env.DASH_USER) && igualSeguro(pass, env.DASH_PASS);
  if (correcto) {
    intentosLogin.delete(ip);
    const exp = Date.now() + 30 * 24 * 3600 * 1000;
    const sig = await sign(String(exp), sessionSecret(env));
    const cookie = 'panel_session=' + exp + '.' + sig + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000';
    return new Response(null, { status: 302, headers: { Location: '/', 'Set-Cookie': cookie } });
  }
  const trasFallo = registrarFalloLogin(ip);
  if (trasFallo.bloqueado) {
    return new Response(loginPage('Demasiados intentos fallidos. El acceso queda bloqueado temporalmente durante ' + Math.ceil(LOGIN_BLOQUEO_MS / 60000) + ' minutos.'), {
      status: 429,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'Retry-After': String(Math.ceil(LOGIN_BLOQUEO_MS / 1000))
      }
    });
  }
  const restantes = trasFallo.restantes;
  const aviso = restantes <= 2
    ? 'Usuario o contraseña incorrectos. Te quedan ' + restantes + (restantes === 1 ? ' intento.' : ' intentos.')
    : 'Usuario o contraseña incorrectos.';
  return new Response(loginPage(aviso), { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

function handleLogout() {
  return new Response(null, {
    status: 302,
    headers: { Location: '/login', 'Set-Cookie': 'panel_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' }
  });
}

function manifestResponse() {
  const manifest = {
    name: 'Tráfico web · Edgar Fernández',
    short_name: 'Panel',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#050505',
    theme_color: '#050505',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
    ]
  };
  return new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=3600' } });
}

function swResponse() {
  return new Response(SW_JS, { headers: { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store' } });
}

function iconResponse(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
}

function sessionSecret(env) {
  return env.SESSION_SECRET || env.DASH_PASS || 'panel-secreto';
}

function getCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  const parts = header.split(';');
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim();
    if (p.indexOf(name + '=') === 0) return decodeURIComponent(p.slice(name.length + 1));
  }
  return '';
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret || 'panel'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return b64urlBytes(new Uint8Array(sig));
}

async function handleSalud(request, env) {
  const inicio = Date.now();
  const out = {
    ok: true,
    servicio: 'panel-trafico',
    version: WORKER_VERSION,
    tiempo: new Date().toISOString(),
    config: {
      dashUser: !!env.DASH_USER,
      dashPass: !!env.DASH_PASS,
      sessionSecret: !!env.SESSION_SECRET,
      appToken: !!env.APP_TOKEN,
      ga4Property: env.GA4_PROPERTY_ID || '531795568'
    },
    login: { maxIntentos: LOGIN_MAX_INTENTOS, ventanaMin: 15, bloqueoMin: 15 },
    servicios: {}
  };
  try {
    const t0 = Date.now();
    const token = await accessToken(env);
    await runReport(token, env.GA4_PROPERTY_ID || '531795568', {
      dateRanges: [{ startDate: 'yesterday', endDate: 'yesterday' }],
      metrics: [{ name: 'activeUsers' }]
    });
    out.servicios.ga4 = { ok: true, ms: Date.now() - t0 };
  } catch (e) {
    out.ok = false;
    out.servicios.ga4 = { ok: false, error: e && e.message ? e.message : String(e) };
  }
  out.ms = Date.now() - inicio;
  return json(out, out.ok ? 200 : 503);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return json({ ok: true, servicio: 'panel-trafico', version: WORKER_VERSION, tiempo: new Date().toISOString() });
    }
    if (url.pathname === '/login') return handleLogin(request, env);
    if (url.pathname === '/logout') return handleLogout();
    if (url.pathname === '/manifest.webmanifest') return manifestResponse();
    if (url.pathname === '/sw.js') return swResponse();
    if (url.pathname === '/icon-192.png') return iconResponse(ICON_192);
    if (url.pathname === '/icon-512.png') return iconResponse(ICON_512);
    if (url.pathname === '/api/watch') return handleWatch(request, env);
    if (url.pathname === '/api/widget') return handleWidget(request, env);
    if (url.pathname === '/api/summary') return handleSummary(request, env);
    if (url.pathname === '/api/rt-diag') return handleRtDiag(request, env);
    if (url.pathname === '/api/ultima-obra') return handleUltimaObra(request, env);

    const appToken = url.searchParams.get('token') || request.headers.get('x-app-token') || '';
    const appOk = env.APP_TOKEN && appToken === env.APP_TOKEN &&
      (url.pathname === '/api/data' || url.pathname === '/api/obras' || url.pathname === '/api/diag' || url.pathname === '/api/salud');
    if (!appOk && !(await authorized(request, env))) {
      if (url.pathname.startsWith('/api/')) return json({ error: 'No autorizado' }, 401);
      return Response.redirect(new URL('/login', url).toString(), 302);
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(PANEL_HTML, {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }
      });
    }

    if (url.pathname === '/api/salud') return handleSalud(request, env);

    if (url.pathname === '/api/data') {
      const days = clamp(parseInt(url.searchParams.get('days') || '28', 10), 1, 365);
      const start = url.searchParams.get('start');
      const end = url.searchParams.get('end');
      try {
        const data = await buildReport(env, days, start, end);
        return json(data);
      } catch (e) {
        return json({ error: e.message }, 500);
      }
    }

    if (url.pathname === '/api/realtime') {
      try {
        return json(await buildRealtime(env));
      } catch (e) {
        return json({ error: e.message }, 500);
      }
    }

    if (url.pathname === '/api/diag') {
      try {
        return json(await buildDiag(env));
      } catch (e) {
        return json({ error: e.message }, 500);
      }
    }

    if (url.pathname === '/api/obras') {
      try {
        return json(await buildObras(env));
      } catch (e) {
        return json({ error: e.message }, 500);
      }
    }

    return new Response('No encontrado', { status: 404 });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(checkEvents(env));
  }
};

async function handleWatch(request, env) {
  const url = new URL(request.url);
  const token = request.headers.get('x-app-token') || url.searchParams.get('token') || '';
  if (!env.APP_TOKEN || token !== env.APP_TOKEN) return json({ error: 'No autorizado' }, 401);
  try {
    const t = await accessToken(env);
    const propertyId = env.GA4_PROPERTY_ID || '531795568';
    const importantes = ['page_view', 'obra_abierta', 'whatsapp_click', 'email_click', 'telefono_click'];
    const base = {
      dimensions: [
        { name: 'eventName' },
        { name: 'country' },
        { name: 'deviceCategory' }
      ],
      metrics: [{ name: 'eventCount' }],
      dimensionFilter: {
        filter: {
          fieldName: 'eventName',
          inListFilter: { values: importantes }
        }
      },
      orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
      limit: 100
    };

    let report;
    try {
      report = await realtimeReport(t, propertyId, base);
    } catch (e) {
      report = await realtimeReport(t, propertyId, {
        dimensions: [{ name: 'eventName' }],
        metrics: [{ name: 'eventCount' }],
        limit: 20
      });
    }

    const events = {};
    const detalles = {};
    rowsSimple(report).forEach(function (row) {
      const ev = row.eventName;
      const n = Number(row.eventCount || 0);
      events[ev] = (events[ev] || 0) + n;
      if (!detalles[ev] || n > detalles[ev].cantidad) {
        detalles[ev] = {
          pagina: row.unifiedScreenName || '',
          pais: row.country || '',
          dispositivo: row.deviceCategory || '',
          obra: row['customEvent:obra'] || '',
          cantidad: n
        };
      }
    });

    return json({ generatedAt: new Date().toISOString(), events: events, detalles: detalles });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

async function handleWidget(request, env) {
  const url = new URL(request.url);
  const token = request.headers.get('x-app-token') || url.searchParams.get('token') || '';
  if (!env.APP_TOKEN || token !== env.APP_TOKEN) return json({ error: 'No autorizado' }, 401);
  try {
    const t = await accessToken(env);
    const propertyId = env.GA4_PROPERTY_ID || '531795568';
    const rt = await realtimeReport(t, propertyId, { metrics: [{ name: 'activeUsers' }] });
    const hoy = await runReport(t, propertyId, {
      dateRanges: [{ startDate: 'today', endDate: 'today' }],
      metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }]
    });
    const now = rowsSimple(rt)[0] || {};
    const day = rowsSimple(hoy)[0] || {};
    return json({
      generatedAt: new Date().toISOString(),
      now: { activeUsers: Number(now.activeUsers || 0) },
      today: {
        users: Number(day.activeUsers || 0),
        sessions: Number(day.sessions || 0),
        views: Number(day.screenPageViews || 0)
      }
    });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

async function handleRtDiag(request, env) {
  const url = new URL(request.url);
  const token = request.headers.get('x-app-token') || url.searchParams.get('token') || '';
  if (!env.APP_TOKEN || token !== env.APP_TOKEN) return json({ error: 'No autorizado' }, 401);
  try {
    const t = await accessToken(env);
    const propertyId = env.GA4_PROPERTY_ID || '531795568';
    const combos = [
      { nombre: 'simple', req: { dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }], limit: 5 } },
      { nombre: 'event+page', req: { dimensions: [{ name: 'eventName' }, { name: 'unifiedScreenName' }], metrics: [{ name: 'eventCount' }], limit: 5 } },
      { nombre: 'event+country', req: { dimensions: [{ name: 'eventName' }, { name: 'country' }], metrics: [{ name: 'eventCount' }], limit: 5 } },
      { nombre: 'event+device', req: { dimensions: [{ name: 'eventName' }, { name: 'deviceCategory' }], metrics: [{ name: 'eventCount' }], limit: 5 } },
      { nombre: 'event+obra', req: { dimensions: [{ name: 'eventName' }, { name: 'customEvent:obra' }], metrics: [{ name: 'eventCount' }], limit: 5 } },
      { nombre: 'page-only', req: { dimensions: [{ name: 'unifiedScreenName' }, { name: 'country' }, { name: 'deviceCategory' }], metrics: [{ name: 'eventCount' }], dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: 'page_view', matchType: 'EXACT' } } }, limit: 5 } },
      { nombre: 'obra-only', req: { dimensions: [{ name: 'customEvent:obra' }], metrics: [{ name: 'eventCount' }], dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: 'obra_abierta', matchType: 'EXACT' } } }, limit: 5 } }
    ];
    const salida = [];
    for (let i = 0; i < combos.length; i++) {
      try {
        const r = await realtimeReport(t, propertyId, combos[i].req);
        salida.push({ nombre: combos[i].nombre, ok: true, filas: rowsSimple(r).length });
      } catch (e) {
        salida.push({ nombre: combos[i].nombre, ok: false, error: e.message });
      }
    }
    return json(salida);
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

async function handleUltimaObra(request, env) {
  const url = new URL(request.url);
  const token = request.headers.get('x-app-token') || url.searchParams.get('token') || '';
  if (!env.APP_TOKEN || token !== env.APP_TOKEN) return json({ error: 'No autorizado' }, 401);
  try {
    const t = await accessToken(env);
    const propertyId = env.GA4_PROPERTY_ID || '531795568';
    const r = await runReport(t, propertyId, {
      dateRanges: [{ startDate: 'today', endDate: 'today' }],
      dimensions: [{ name: 'customEvent:obra' }],
      metrics: [{ name: 'eventCount' }],
      dimensionFilter: {
        filter: {
          fieldName: 'eventName',
          stringFilter: { value: 'obra_abierta', matchType: 'EXACT' }
        }
      },
      orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
      limit: 1
    });
    const filas = rowsSimple(r);
    return json({ obra: filas.length ? (filas[0]['customEvent:obra'] || '') : '' });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

async function handleSummary(request, env) {
  const url = new URL(request.url);
  const token = request.headers.get('x-app-token') || url.searchParams.get('token') || '';
  if (!env.APP_TOKEN || token !== env.APP_TOKEN) return json({ error: 'No autorizado' }, 401);
  try {
    const t = await accessToken(env);
    const propertyId = env.GA4_PROPERTY_ID || '531795568';
    const rango = [{ startDate: 'yesterday', endDate: 'yesterday' }];
    const resumen = await runReport(t, propertyId, {
      dateRanges: rango,
      metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }]
    });
    const eventos = await runReport(t, propertyId, {
      dateRanges: rango,
      dimensions: [{ name: 'eventName' }],
      metrics: [{ name: 'eventCount' }],
      dimensionFilter: {
        filter: {
          fieldName: 'eventName',
          inListFilter: { values: ['obra_abierta', 'whatsapp_click', 'email_click', 'telefono_click'] }
        }
      },
      limit: 20
    });
    const s = rowsSimple(resumen)[0] || {};
    const ev = {};
    rowsSimple(eventos).forEach(function (row) { ev[row.eventName] = Number(row.eventCount || 0); });
    return json({
      date: 'yesterday',
      users: Number(s.activeUsers || 0),
      sessions: Number(s.sessions || 0),
      views: Number(s.screenPageViews || 0),
      events: ev
    });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

async function authorized(request, env) {
  const cookie = getCookie(request, 'panel_session');
  if (!cookie) return false;
  const parts = cookie.split('.');
  if (parts.length !== 2) return false;
  const exp = Number(parts[0]);
  if (!isFinite(exp) || exp < Date.now()) return false;
  const expected = await sign(String(exp), sessionSecret(env));
  return parts[1] === expected;
}

async function checkEvents(env) {
  if (!env.NTFY_TOPIC) return;
  const token = await accessToken(env);
  const propertyId = env.GA4_PROPERTY_ID || '531795568';
  const report = await realtimeReport(token, propertyId, {
    dimensions: [{ name: 'eventName' }],
    metrics: [{ name: 'eventCount' }],
    limit: 20
  });
  const current = {};
  rowsSimple(report).forEach(function (x) { current[x.eventName] = x.eventCount; });

  const kv = env.PANEL_KV;
  let previous = {};
  if (kv) {
    const stored = await kv.get('last-events');
    if (stored) { try { previous = JSON.parse(stored); } catch (e) {} }
  }

  const importantes = ['obra_abierta', 'whatsapp_click', 'email_click', 'telefono_click'];
  const novedades = [];
  Object.keys(current).forEach(function (name) {
    if (importantes.indexOf(name) === -1) return;
    const antes = previous[name] || 0;
    const ahora = current[name] || 0;
    if (ahora > antes) novedades.push(name + ' (+' + (ahora - antes) + ')');
  });

  if (novedades.length) {
    await fetch('https://ntfy.sh/' + encodeURIComponent(env.NTFY_TOPIC), {
      method: 'POST',
      headers: {
        Title: 'Nuevo evento en tu web',
        Tags: 'bar_chart',
        Priority: 'default'
      },
      body: novedades.join(' · ')
    });
  }

  if (kv) await kv.put('last-events', JSON.stringify(current));
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function clamp(n, min, max) {
  if (isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

async function buildReport(env, days, start, end) {
  const token = await accessToken(env);
  const fechaValida = function (f) { return typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f); };
  const range = fechaValida(start)
    ? { startDate: start, endDate: fechaValida(end) ? end : 'today' }
    : { startDate: days + 'daysAgo', endDate: 'today' };

  const isoDe = function (d) { return d.toISOString().slice(0, 10); };
  let prevRange;
  if (fechaValida(start)) {
    const s = new Date(start + 'T00:00:00Z');
    const e = new Date((fechaValida(end) ? end : isoDe(new Date())) + 'T00:00:00Z');
    const diff = Math.max(1, Math.round((e - s) / 86400000) + 1);
    const pe = new Date(s.getTime() - 86400000);
    const ps = new Date(pe.getTime() - (diff - 1) * 86400000);
    prevRange = { startDate: isoDe(ps), endDate: isoDe(pe) };
  } else {
    prevRange = { startDate: (days * 2) + 'daysAgo', endDate: (days + 1) + 'daysAgo' };
  }

  const req = function (extra) {
    return Object.assign({ dateRanges: [range] }, extra);
  };

  const metricsResumen = [
    { name: 'activeUsers' },
    { name: 'newUsers' },
    { name: 'sessions' },
    { name: 'engagedSessions' },
    { name: 'screenPageViews' },
    { name: 'screenPageViewsPerSession' },
    { name: 'averageSessionDuration' },
    { name: 'engagementRate' },
    { name: 'keyEvents' },
    { name: 'bounceRate' }
  ];

  const requests = [
    req({ metrics: metricsResumen }),
    req({
      dimensions: [{ name: 'date' }],
      metrics: [
        { name: 'activeUsers' },
        { name: 'sessions' },
        { name: 'screenPageViews' }
      ],
      orderBys: [{ dimension: { dimensionName: 'date' } }],
      limit: 400
    }),
    req({
      dimensions: [{ name: 'pagePath' }],
      metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
      limit: 12
    }),
    req({
      dimensions: [{ name: 'sessionSourceMedium' }],
      metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      limit: 12
    }),
    req({
      dimensions: [{ name: 'country' }],
      metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'deviceCategory' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 5
    }),
    req({
      dimensions: [{ name: 'eventName' }],
      metrics: [{ name: 'eventCount' }],
      orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
      limit: 20
    }),
    req({
      dimensions: [{ name: 'city' }],
      metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'region' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'operatingSystem' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'browser' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'mobileDeviceModel' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'language' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'screenResolution' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'platform' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 6
    }),
    req({
      dimensions: [{ name: 'newVsReturning' }],
      metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 3
    }),
    req({
      dimensions: [{ name: 'sessionDefaultChannelGroup' }],
      metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'hour' }],
      metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
      orderBys: [{ dimension: { dimensionName: 'hour' } }],
      limit: 24
    }),
    req({
      dimensions: [{ name: 'landingPage' }],
      metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'userAgeBracket' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 8
    }),
    req({
      dimensions: [{ name: 'userGender' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 5
    }),
    req({
      dimensions: [{ name: 'dayOfWeek' }],
      metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
      orderBys: [{ dimension: { dimensionName: 'dayOfWeek' } }],
      limit: 7
    }),
    req({
      dimensions: [{ name: 'month' }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ dimension: { dimensionName: 'month' } }],
      limit: 24
    }),
    req({
      dimensions: [{ name: 'sessionCampaignName' }],
      metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'linkUrl' }],
      metrics: [{ name: 'eventCount' }],
      dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: 'click', matchType: 'EXACT' } } },
      orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'fileName' }],
      metrics: [{ name: 'eventCount' }],
      dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: 'file_download', matchType: 'EXACT' } } },
      orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
      limit: 10
    }),
    req({
      dimensions: [{ name: 'searchTerm' }],
      metrics: [{ name: 'eventCount' }],
      dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: 'view_search_results', matchType: 'EXACT' } } },
      orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
      limit: 10
    }),
    {
      dateRanges: [prevRange],
      metrics: metricsResumen
    }
  ];

  const claves = [
    'resumen', 'tendencia', 'paginas', 'fuentes', 'paises',
    'dispositivos', 'eventos', 'ciudades', 'regiones', 'sistemas',
    'navegadores', 'modelos', 'idiomas', 'resolucion', 'plataforma',
    'nuevos', 'canales', 'horas', 'landing', 'edad', 'genero',
    'diasemana', 'meses', 'campanas', 'salientes', 'descargas', 'busquedas', 'anterior'
  ];

  const propertyId = env.GA4_PROPERTY_ID || '531795568';
  const reports = [];
  for (let i = 0; i < requests.length; i += 5) {
    const parte = await runBatch(token, propertyId, requests.slice(i, i + 5));
    for (let j = 0; j < parte.length; j++) reports.push(parte[j]);
  }

  const byKey = {};
  reports.forEach(function (r, i) {
    if (claves[i]) byKey[claves[i]] = r;
  });

  const filas = function (clave) { return rowsOf(byKey[clave]); };

  const trend = filas('tendencia').map(function (x) {
    return { date: x.date, users: x.activeUsers, sessions: x.sessions, views: x.screenPageViews };
  });
  const pages = filas('paginas').map(function (x) {
    return { path: x.pagePath, views: x.screenPageViews, users: x.activeUsers };
  });
  const sources = filas('fuentes').map(function (x) {
    return { source: x.sessionSourceMedium, sessions: x.sessions, users: x.activeUsers };
  });
  const countries = filas('paises').map(function (x) {
    return { country: x.country, users: x.activeUsers, sessions: x.sessions };
  });
  const devices = filas('dispositivos').map(function (x) {
    return { device: x.deviceCategory, users: x.activeUsers };
  });
  const events = filas('eventos').map(function (x) {
    return { name: x.eventName, count: x.eventCount };
  });
  const cities = filas('ciudades').map(function (x) {
    return { city: x.city, users: x.activeUsers, sessions: x.sessions };
  });
  const regions = filas('regiones').map(function (x) {
    return { region: x.region, users: x.activeUsers };
  });
  const systems = filas('sistemas').map(function (x) {
    return { name: x.operatingSystem, users: x.activeUsers };
  });
  const browsers = filas('navegadores').map(function (x) {
    return { name: x.browser, users: x.activeUsers };
  });
  const models = filas('modelos').map(function (x) {
    return { name: x.mobileDeviceModel, users: x.activeUsers };
  });
  const languages = filas('idiomas').map(function (x) {
    return { name: x.language, users: x.activeUsers };
  });
  const resolutions = filas('resolucion').map(function (x) {
    return { name: x.screenResolution, users: x.activeUsers };
  });
  const platforms = filas('plataforma').map(function (x) {
    return { name: x.platform, users: x.activeUsers };
  });
  const returning = filas('nuevos').map(function (x) {
    return {
      name: x.newVsReturning === 'new' ? 'Nuevos' : x.newVsReturning === 'returning' ? 'Recurrentes' : x.newVsReturning,
      users: x.activeUsers,
      sessions: x.sessions
    };
  });
  const channels = filas('canales').map(function (x) {
    return { name: x.sessionDefaultChannelGroup, sessions: x.sessions, users: x.activeUsers };
  });
  const hours = filas('horas').map(function (x) {
    const h = String(x.hour || '0');
    return { hour: (h.length === 1 ? '0' + h : h) + ':00', users: x.activeUsers, sessions: x.sessions };
  });
  const landing = filas('landing').map(function (x) {
    return { path: x.landingPage, sessions: x.sessions, users: x.activeUsers };
  });
  const ages = filas('edad').map(function (x) {
    return { name: x.userAgeBracket, users: x.activeUsers };
  });
  const genders = filas('genero').map(function (x) {
    return {
      name: x.userGender === 'male' ? 'Hombres' : x.userGender === 'female' ? 'Mujeres' : x.userGender,
      users: x.activeUsers
    };
  });

  const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const nombresMes = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const weekdays = filas('diasemana').map(function (x) {
    const n = Number(x.dayOfWeek);
    return {
      name: (!isNaN(n) && dias[n]) ? dias[n] : x.dayOfWeek,
      users: x.activeUsers,
      sessions: x.sessions
    };
  });
  const months = filas('meses').map(function (x) {
    const s = String(x.month || '');
    let nombre = s;
    if (s.length === 6) {
      const m = Number(s.slice(4, 6)) - 1;
      nombre = (nombresMes[m] || s.slice(4, 6)) + ' ' + s.slice(0, 4);
    }
    return { name: nombre, users: x.activeUsers };
  });
  const campaigns = filas('campanas').map(function (x) {
    return { name: x.sessionCampaignName, sessions: x.sessions, users: x.activeUsers };
  });
  const outbound = filas('salientes').map(function (x) {
    return { name: x.linkUrl, count: x.eventCount };
  });
  const downloads = filas('descargas').map(function (x) {
    return { name: x.fileName, count: x.eventCount };
  });
  const searches = filas('busquedas').map(function (x) {
    return { name: x.searchTerm, count: x.eventCount };
  });

  return {
    days: days,
    range: range,
    previousRange: prevRange,
    generatedAt: new Date().toISOString(),
    meta: {
      propertyId: propertyId,
      rows: {
        summary: (byKey.resumen && byKey.resumen.rows ? byKey.resumen.rows.length : 0),
        trend: trend.length,
        pages: pages.length,
        sources: sources.length,
        countries: countries.length,
        devices: devices.length,
        events: events.length
      }
    },
    summary: summaryOf(byKey.resumen),
    previous: summaryOf(byKey.anterior),
    trend: trend,
    pages: pages,
    sources: sources,
    countries: countries,
    devices: devices,
    events: events,
    cities: cities,
    regions: regions,
    systems: systems,
    browsers: browsers,
    models: models,
    languages: languages,
    resolutions: resolutions,
    platforms: platforms,
    returning: returning,
    channels: channels,
    hours: hours,
    landing: landing,
    ages: ages,
    genders: genders,
    weekdays: weekdays,
    months: months,
    campaigns: campaigns,
    outbound: outbound,
    downloads: downloads,
    searches: searches
  };
}

async function runBatch(token, propertyId, requests) {
  const res = await fetch(
    'https://analyticsdata.googleapis.com/v1beta/properties/' + propertyId + ':batchRunReports',
    {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({ requests: requests })
    }
  );
  const body = await res.json();
  if (!res.ok) {
    const msg = body && body.error && body.error.message ? body.error.message : 'HTTP ' + res.status;
    throw new Error('GA4: ' + msg);
  }
  return body.reports || [];
}

async function buildRealtime(env) {
  const token = await accessToken(env);
  const propertyId = env.GA4_PROPERTY_ID || '531795568';

  const totalReq = { metrics: [{ name: 'activeUsers' }] };
  const pagesReq = {
    dimensions: [{ name: 'unifiedScreenName' }],
    metrics: [{ name: 'activeUsers' }],
    limit: 5,
    orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }]
  };
  const countriesReq = {
    dimensions: [{ name: 'country' }],
    metrics: [{ name: 'activeUsers' }],
    limit: 5,
    orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }]
  };
  const eventsReq = {
    dimensions: [{ name: 'eventName' }],
    metrics: [{ name: 'eventCount' }],
    limit: 6,
    orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }]
  };

  const salida = await Promise.all([
    realtimeReport(token, propertyId, totalReq),
    realtimeReport(token, propertyId, pagesReq),
    realtimeReport(token, propertyId, countriesReq),
    realtimeReport(token, propertyId, eventsReq)
  ]);

  const total = salida[0];
  const pages = salida[1];
  const countries = salida[2];
  const events = salida[3];

  const totales = (total.totals && total.totals[0] && total.totals[0].metricValues) ||
    (total.rows && total.rows[0] && total.rows[0].metricValues) || [];
  const activos = Number(totales[0] ? totales[0].value : 0);

  return {
    generatedAt: new Date().toISOString(),
    activeUsers: activos,
    pages: rowsSimple(pages).map(function (x) {
      return { name: x.unifiedScreenName, activeUsers: x.activeUsers };
    }),
    countries: rowsSimple(countries).map(function (x) {
      return { name: x.country, activeUsers: x.activeUsers };
    }),
    events: rowsSimple(events).map(function (x) {
      return { name: x.eventName, count: x.eventCount };
    })
  };
}

async function buildDiag(env) {
  const token = await accessToken(env);
  const propertyId = env.GA4_PROPERTY_ID || '531795568';
  const headers = { authorization: 'Bearer ' + token, 'content-type': 'application/json' };
  const salida = { propertyId: propertyId, version: 'v41' };

  try {
    const r = await fetch('https://analyticsadmin.googleapis.com/v1beta/properties/' + propertyId, { headers: headers });
    const j = await r.json();
    salida.property = r.ok
      ? { displayName: j.displayName, timeZone: j.timeZone, createTime: j.createTime }
      : { error: j.error && j.error.message };
  } catch (e) {
    salida.property = { error: e.message };
  }

  try {
    const r = await fetch('https://analyticsadmin.googleapis.com/v1beta/properties/' + propertyId + '/dataStreams', { headers: headers });
    const j = await r.json();
    salida.streams = r.ok
      ? (j.dataStreams || []).map(function (s) {
          return {
            name: s.displayName,
            type: s.type,
            measurementId: s.webStreamData && s.webStreamData.measurementId
          };
        })
      : { error: j.error && j.error.message };
  } catch (e) {
    salida.streams = { error: e.message };
  }

  try {
    const r = await fetch('https://analyticsdata.googleapis.com/v1beta/properties/' + propertyId + ':runReport', {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({
        dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
        metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }]
      })
    });
    const j = await r.json();
    salida.historical28d = r.ok
      ? { rowCount: j.rowCount, totals: j.totals, rows: j.rows }
      : { error: j.error && j.error.message };
  } catch (e) {
    salida.historical28d = { error: e.message };
  }

  return salida;
}

async function buildObras(env) {
  const token = await accessToken(env);
  const propertyId = env.GA4_PROPERTY_ID || '531795568';
  const res = await fetch(
    'https://analyticsdata.googleapis.com/v1beta/properties/' + propertyId + ':runReport',
    {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate: '365daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'customEvent:obra' }],
        metrics: [{ name: 'eventCount' }],
        dimensionFilter: {
          filter: {
            fieldName: 'eventName',
            stringFilter: { value: 'obra_abierta', matchType: 'EXACT' }
          }
        },
        orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
        limit: 12
      })
    }
  );
  const body = await res.json();
  if (!res.ok) {
    return {
      needsDimension: true,
      items: [],
      error: body && body.error && body.error.message ? body.error.message : 'HTTP ' + res.status
    };
  }
  return {
    needsDimension: false,
    items: rowsOf(body).map(function (x) {
      return { name: x['customEvent:obra'], count: x.eventCount };
    })
  };
}

async function runReport(token, propertyId, request) {
  const res = await fetch(
    'https://analyticsdata.googleapis.com/v1beta/properties/' + propertyId + ':runReport',
    {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify(request)
    }
  );
  const body = await res.json();
  if (!res.ok) {
    const msg = body && body.error && body.error.message ? body.error.message : 'HTTP ' + res.status;
    throw new Error(msg);
  }
  return body;
}

async function realtimeReport(token, propertyId, request) {
  const res = await fetch(
    'https://analyticsdata.googleapis.com/v1beta/properties/' + propertyId + ':runRealtimeReport',
    {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify(request)
    }
  );
  const body = await res.json();
  if (!res.ok) {
    const msg = body && body.error && body.error.message ? body.error.message : 'HTTP ' + res.status;
    throw new Error('GA4 realtime: ' + msg);
  }
  return body;
}

function rowsSimple(report) {
  const dims = (report && report.dimensionHeaders || []).map(function (h) { return h.name; });
  const mets = (report && report.metricHeaders || []).map(function (h) { return h.name; });
  return (report && report.rows || []).map(function (row) {
    const o = {};
    dims.forEach(function (d, i) {
      o[d] = row.dimensionValues && row.dimensionValues[i] ? row.dimensionValues[i].value : '';
    });
    mets.forEach(function (m, i) {
      o[m] = Number(row.metricValues && row.metricValues[i] ? row.metricValues[i].value : 0);
    });
    return o;
  });
}

function rowsOf(report) {
  if (!report) return [];
  const dims = (report.dimensionHeaders || []).map(function (h) { return h.name; });
  const mets = (report.metricHeaders || []).map(function (h) { return h.name; });
  return (report.rows || []).map(function (row) {
    const o = {};
    dims.forEach(function (d, i) {
      o[d] = row.dimensionValues && row.dimensionValues[i] ? row.dimensionValues[i].value : '';
    });
    mets.forEach(function (m, i) {
      o[m] = Number(row.metricValues && row.metricValues[i] ? row.metricValues[i].value : 0);
    });
    return o;
  });
}

function summaryOf(report) {
  if (!report) return {};
  const mets = (report.metricHeaders || []).map(function (h) { return h.name; });
  const values = (report.totals && report.totals[0] && report.totals[0].metricValues) ||
    (report.rows && report.rows[0] && report.rows[0].metricValues) || [];
  const o = {};
  mets.forEach(function (m, i) {
    o[m] = Number(values[i] ? values[i].value : 0);
  });
  return o;
}

async function accessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claim = {
    iss: env.GA4_CLIENT_EMAIL,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now
  };
  const unsigned = b64url(JSON.stringify(header)) + '.' + b64url(JSON.stringify(claim));
  const key = await importKey(env.GA4_PRIVATE_KEY);
  const signature = await crypto.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    key,
    new TextEncoder().encode(unsigned)
  );
  const jwt = unsigned + '.' + b64urlBytes(new Uint8Array(signature));

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    }).toString()
  });

  const body = await res.json();
  if (!res.ok) {
    throw new Error('Google OAuth: ' + (body.error_description || body.error || res.status));
  }
  return body.access_token;
}

async function importKey(pem) {
  const clean = String(pem || '')
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const der = Uint8Array.from(atob(clean), function (c) { return c.charCodeAt(0); });
  return crypto.subtle.importKey(
    'pkcs8',
    der.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

function b64url(str) {
  return b64urlBytes(new TextEncoder().encode(str));
}

function b64urlBytes(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
