import {currentCVLink, defaultCVLink} from './cv-link.mjs';
import {renderCVFrame} from './cv-frame.mjs';
const ontopOrigin = new URL(defaultCVLink).origin;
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
  const res = await env.ASSETS.fetch(new Request(target, {method: req.method, headers:req.headers}));
  const headers = new Headers(res.headers);
  for (const [key,value] of Object.entries(SECURITY)) headers.set(key,value);
  if (path.endsWith('.html')) headers.set('Cache-Control','no-cache');
  return new Response(req.method === 'HEAD' ? null : res.body, {status:res.status,headers});
}
export function createUnifiedWorker(cv) {
  return {
    async fetch(req, env, ctx) {
      const url = new URL(req.url), p = url.pathname;
      if (p === '/' || p === '/index.html' || p === '/home.html') return asset(req,env,'/home.html');
      if (p === '/home.css' || p === '/home.js' || p === '/home-hero.webp') return asset(req,env,p);
      if (['/cv','/cv/','/cv-default.html','/cv-christmas.html','/cv-tet.html'].includes(p)) {
        if (!['GET','HEAD'].includes(req.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
        const headers={...SECURITY,'Cache-Control':'no-store'};
        try {
          const location=await currentCVLink(env.DB,url.origin);
          // Keep other admin-configured providers on their own sites.
          if (new URL(location).origin !== ontopOrigin)
            return new Response(null,{status:302,headers:{...headers,Location:location}});
          headers['Content-Type']='text/html; charset=utf-8';
          headers['Content-Security-Policy'] += '; frame-src ' + ontopOrigin;
          return new Response(req.method==='HEAD' ? null : renderCVFrame(location), {headers});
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
