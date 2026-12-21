// Ship the parser and its worker on our own origin, with no CDN or file upload.
import { copyFile, mkdir } from 'node:fs/promises';
const source = new URL('../node_modules/pdfjs-dist/', import.meta.url);
const destination = new URL('../public/js/pdfjs/', import.meta.url);
await mkdir(destination, {recursive:true});
for (const name of ['pdf', 'pdf.worker']) {
  await copyFile(new URL('legacy/build/'+name+'.min.mjs',source), new URL(name+'.js',destination));
}
await copyFile(new URL('LICENSE',source),new URL('LICENSE.txt',destination));
