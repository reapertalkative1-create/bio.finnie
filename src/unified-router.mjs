import {readSupport,renderSupport} from './support.mjs';
import {currentCVLink, defaultCVLink} from './cv-link.mjs';
import {renderCVFrame} from './cv-frame.mjs';
import {readTelegramLinks,renderTelegramLinks} from './telegram-links.mjs';
const ontopOrigin = new URL(defaultCVLink).origin;
// Only shipped UI files can be reused. Keep all database-backed pages,
// API responses, uploaded media and redirects on their original paths.
const sharedArt = /^\/assets\/(?:(?:finnie-[\w-]+|swim-[\w-]+)\.webp|(?:swim|swim-school|finnie|finnie-logo|finnie-shield)-lite\.png|finnie-(?:reef|seabed)-lite\.jpg|fonts\/[\w.-]+\.woff2)$/;
const sharedUI = /^\/(?:css\/(?:fonts|finnie-nav|cv-frame|ocean-theme|ocean-poses|benefits|bubbles|home-controls|support|vacancies|jd)\.css|js\/(?:finnie-nav|cv-frame|ocean-theme|ocean-life|ocean-lite|benefits|support|telegram-links|finnie-greeting|finnie-model|finnie-skin|bubble-styles|chibi-styles|greeting-effects|jd-reader)\.js)$/;
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
};
function redirect(url, path) {
  url.pathname = path;
  return new Response(null, {status: 308, headers: {Location: url.pathname + url.search, ...SECURITY}});
}
async function asset(req, env, path) {
  if (!['GET','HEAD'].includes(req.method)) return new Response('Method not allowed', {status: 405, headers:{Allow:'GET, HEAD',...SECURITY}});
  const target = new URL(req.url);
  target.pathname = path;
  const contacts = path==='/home.html' || path==='/typing/index.html';
  // Do not reuse an asset ETag or a partial response for database-backed HTML.
  const request = new Request(target, {method:req.method, headers:contacts ? {} : req.headers});
  const [res,links,policies] = await Promise.all([
    env.ASSETS.fetch(request),
    contacts && req.method==='GET' ? readTelegramLinks(env.DB).catch(()=>null) : null,
    path==='/home.html' && req.method==='GET' ? readSupport(env.DB).catch(()=>null) : null
  ]);
  const headers = new Headers(res.headers);
  for (const [key,value] of Object.entries(SECURITY)) headers.set(key,value);
  if (contacts && res.ok) {
    headers.set('Cache-Control','no-store');
    for (const key of ['etag','last-modified','content-encoding','content-length','accept-ranges'])
      headers.delete(key);
    return new Response(req.method==='HEAD' ? null : renderTelegramLinks(renderSupport(await res.text(),policies?.data),links), {headers});
  }
  if (path.endsWith('.html')) headers.set('Cache-Control','no-cache');
  else if ((res.status === 200 || res.status === 304) && !headers.has('Set-Cookie')) {
    if (sharedArt.test(path) || /^\/typing\/assets\/[\w./-]+\.(webp|png|svg)$/.test(path))
      headers.set('Cache-Control','public, max-age=86400');
    else if (/\.(js|css)$/.test(path))
      headers.set('Cache-Control','public, max-age=300');
  }
  return new Response(req.method === 'HEAD' ? null : res.body, {status:res.status,headers});
}
export function createUnifiedWorker(cv) {
  return {
    async fetch(req, env, ctx) {
      const url = new URL(req.url), p = url.pathname;
      if (p === '/' || p === '/index.html' || p === '/home.html') return asset(req,env,'/home.html');
      // A transient DB error must not send applicants to an obsolete contact.
      if (p==='/go/telegram/hr' || p==='/go/telegram/channel') {
        const headers={...SECURITY,'Cache-Control':'no-store'};
        if (!['GET','HEAD'].includes(req.method)) return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
        const links=await readTelegramLinks(env.DB).catch(()=>null);
        if (!links) return new Response(req.method==='HEAD'?null:'Chưa thể tải liên kết Telegram. Vui lòng thử lại.',{status:503,headers});
        return new Response(null,{status:302,headers:{...headers,Location:p.endsWith('/hr')?links.hr:links.channel}});
      }
      if (p === '/home.css' || p === '/home.js' || p === '/home-hero.webp' || sharedArt.test(p) || sharedUI.test(p))
        return asset(req,env,p);
      if (['/cv','/cv/','/cv-default.html','/cv-christmas.html','/cv-tet.html'].includes(p)) {
        if (!['GET','HEAD'].includes(req.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
        const headers={...SECURITY,'Cache-Control':'no-store'};
        try {
          const [location,links]=await Promise.all([
            currentCVLink(env.DB,url.origin), readTelegramLinks(env.DB).catch(()=>null)
          ]);
          // Keep other admin-configured providers on their own sites.
          if (new URL(location).origin !== ontopOrigin)
            return new Response(null,{status:302,headers:{...headers,Location:location}});
          headers['Content-Type']='text/html; charset=utf-8';
          headers['Content-Security-Policy'] += '; frame-src ' + ontopOrigin;
          return new Response(req.method==='HEAD' ? null : renderTelegramLinks(renderCVFrame(location),links), {headers});
        } catch {
          return new Response(req.method==='HEAD'?null:'Chưa thể mở trang tạo CV. Vui lòng thử lại.',{status:503,headers});
        }
      }
      if (['/admin','/admin/','/admin.html'].includes(p)) {
        url.pathname='/admin/jobs';
        return cv.fetch(new Request(url,req),env,ctx);
      }
      // The combined site no longer accepts, manages or sends CV files.
      if (/^\/api\/(records|stats|maintenance|cv-theme|cv|telegram\/send)(?:\/|$)/.test(p))
        return Response.json({error:'FINNIE đã ngừng quản lý CV tại đây.'},{status:410,headers:SECURITY});
      if (p === '/typing' && ['GET','HEAD'].includes(req.method)) return redirect(url,'/typing/');
      if (p === '/typing/') return asset(req,env,'/typing/index.html');
      if (/^\/typing\/[A-Za-z0-9_.\/-]+$/.test(p)) return asset(req,env,p);
      // Keep job management, authentication and the internal bridge.
      return cv.fetch(req,env,ctx);
    },
    scheduled(event,env,ctx) {
      if (event.cron==='* * * * *') return cv.scheduled(event,env,ctx);
    }
  };
}
