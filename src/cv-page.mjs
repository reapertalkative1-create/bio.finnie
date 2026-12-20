import {readCVTheme} from './cv-theme.mjs';

// Public URL remains /; only the selected independent page is served.
const PAGES=Object.freeze({default:'/cv-default.html',christmas:'/cv-christmas.html',tet:'/cv-tet.html'});
export async function resolveCVPage(env){
 const config=await readCVTheme(env);
 const active=config?.active;
 if(Object.hasOwn(PAGES,active))return PAGES[active];
 // Preserve older custom backgrounds on the original dynamic editor.
 if(typeof active==='string'&&active.startsWith('custom-')&&config.templates?.some(t=>t.id===active))return '/index.html';
 return PAGES.default;
}
