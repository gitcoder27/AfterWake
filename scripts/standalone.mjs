import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
const base=resolve(process.argv[2]??'dist');
const output=resolve(process.argv[3]??'Afterwake.html');
let document=readFileSync(join(base,'index.html'),'utf8');
const asset=(href)=>{
  if(!/^\.?\/?assets\/[\w./-]+$/.test(href)||href.includes('..'))throw new Error('Expected only a local build asset: '+href);
  return readFileSync(join(base,'assets',basename(href)),'utf8');
};
let scripts=0;
document=document.replace(/<script\s+([^>]+)>\s*<\/script>/g,(tag,attrs)=>{
  const source=attrs.match(/\bsrc="([^"]+)"/);
  if(!source)return tag;
  const body=asset(source[1]);
  scripts++;
  if(/\bimport\s*\(\s*[\x27\x22]\.?\.?\//.test(body))throw new Error('Offline bundle still has a split JavaScript import');
  return '<script type="module">\n'+body.replace(/<\/script/gi,'<\\/script')+'\n</script>';
});
document=document.replace(/<link\s+[^>]*\brel="modulepreload"[^>]*>/g,'');
document=document.replace(/<link\s+([^>]+)>/g,(tag,attrs)=>{
  if(!/\brel="stylesheet"/.test(attrs))return tag;
  const match=attrs.match(/\bhref="([^"]+)"/);
  if(!match)return tag;
  let css=asset(match[1]);
  if(/url\(\s*[\x27\x22]?\.?\.?\/(?!\/)/.test(css))throw new Error('Offline bundle references a separate CSS asset');
  return '<style>\n'+css.replace(/<\/style/gi,'<\\/style')+'\n</style>';
});
if(scripts!==1)throw new Error('Expected one browser entry bundle, found '+scripts);
if(/(?:src|href)="\.?\/?assets\//.test(document))throw new Error('Offline bundle still links to a separate asset');
const notices=['THREE-MIT.txt','SPACE-GROTESK-OFL.txt'].map(name=>readFileSync(join(base,'licenses',name),'utf8')).join('\n\n');
document += '\n<!-- Third-party notices\n'+notices.replace(/-->/g,'-- >')+'\n-->\n';
writeFileSync(output,document,'utf8');
console.log('Verified single-file package:',basename(output),Buffer.byteLength(document),'bytes');
