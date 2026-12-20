// Independent theme entry pages; the original index is the legacy/custom editor.
// Generate once when common form markup changes, then edit the standalone pages as needed.
export function buildCVPage(base,id){
 if(!['default','christmas','tet'].includes(id))throw Error('Unknown CV page');
 let html=base.replace('<html lang="vi" class="cv-editor-page">','<html lang="vi" class="cv-editor-page" data-cv-theme="'+id+'">');
 if(id!=='default')html=html.replace('<body class="cv-editor ','<body class="cv-editor '+(id==='christmas'?'christmas-editor':'tet-editor')+' ');
 const remove=(name)=>{html=html.split('\n').filter(line=>!line.includes(name)).join('\n');};
 if(id!=='christmas'){for(const n of ['css/christmas-motion.css','css/noel-layers.css','js/christmas-original.js','js/christmas-motion.js','js/noel-layers.js'])remove(n);}
 if(id!=='tet'){for(const n of ['css/tet-motion.css','js/tet-original.js','js/tet-motion.js'])remove(n);}
 if(id==='tet')html=html.replace('</body>','<script src="js/tet-page-motion.js?rev=1"></script>\n</body>');
 return html;
}
