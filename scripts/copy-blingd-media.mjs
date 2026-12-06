import fs from 'node:fs';
import {createHash} from 'node:crypto';
const endpoint='https://fra.cloud.appwrite.io/v1';
const project='6abbe74100349fb57ed4';
const bucket='blingd_media';
const key=process.env.APPWRITE_HUB_API_KEY||process.env.APPWRITE_API_KEY;
if(!key)throw new Error('A server-only BLINGD storage key is required');
const headers={'X-Appwrite-Project':project,'X-Appwrite-Key':key};
const hash=data=>createHash('sha256').update(data).digest('hex');
const mapPath=new URL('../lib/blingd-media-map.json',import.meta.url);
const map=fs.existsSync(mapPath)?JSON.parse(fs.readFileSync(mapPath,'utf8')):{};
const list=new URL(endpoint+'/tablesdb/timzi_hub/tables/blingd_products/rows');
list.searchParams.set('queries[0]',JSON.stringify({method:'limit',values:[100]}));
const response=await fetch(list,{headers});
if(!response.ok)throw new Error('Cannot read BLINGD catalogue');
const products=await response.json();
if(products.total>100)throw new Error('Catalogue grew beyond this bounded migration; add pagination before proceeding');
const sources=new Set();
for(const product of products.rows){
 let images;try{images=JSON.parse(product.images);}catch{images=[product.images];}
 for(const value of Array.isArray(images)?images:[]){if(!value)continue;const url=new URL(value);if(url.protocol!=='https:'||url.hostname!=='ik.imagekit.io')throw new Error('Unexpected image origin; review before copying');sources.add(url.href);}
}
let bytesCopied=0;
const verified=[];
for(const source of sources){
 const id='bd_'+hash(source).slice(0,24);
 const path=endpoint+'/storage/buckets/'+bucket+'/files/'+id;
 const image=await fetch(source,{redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!image.ok||!image.headers.get('content-type')?.startsWith('image/'))throw new Error('Source image unavailable');
 const bytes=Buffer.from(await image.arrayBuffer());
 if(bytes.length>26214400||(bytesCopied+=bytes.length)>100*1024*1024)throw new Error('Media exceeds the bounded copy budget');
 const type=image.headers.get('content-type').split(';')[0];
 const extension=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif','image/gif':'gif'})[type];
 if(!extension)throw new Error('Unsupported catalogue image type');
 let metadata=await fetch(path,{headers});
 if(metadata.status===404){
   for(let start=0;start<bytes.length;start+=5*1024*1024){
    const end=Math.min(start+5*1024*1024,bytes.length);
    const form=new FormData();form.set('fileId',id);form.set('file',new Blob([bytes.subarray(start,end)],{type}),id+'.'+extension);form.set('permissions[]','read("any")');
    const upload=await fetch(endpoint+'/storage/buckets/'+bucket+'/files',{method:'POST',headers:{...headers,...(bytes.length>5*1024*1024?{'Content-Range':`bytes ${start}-${end-1}/${bytes.length}`}:{}),...(start?{'X-Appwrite-ID':id}:{})},body:form,signal:AbortSignal.timeout(60000)});
    if(!upload.ok)throw new Error('Appwrite image upload failed ('+upload.status+')');
   }
   metadata=await fetch(path,{headers});
 }
 if(!metadata.ok)throw new Error('Cannot verify copied image metadata');
 const file=await metadata.json();
 if(file.sizeOriginal!==bytes.length||!file.$permissions.includes('read("any")'))throw new Error('Copied image size or public-read permission differs');
 const destination=path+'/view?project='+project;
 // Verify every asset's public bytes, not just a successful upload response.
 const publicResponse=await fetch(destination,{signal:AbortSignal.timeout(30000)});
 if(!publicResponse.ok||hash(Buffer.from(await publicResponse.arrayBuffer()))!==hash(bytes))throw new Error('Public copy failed byte parity');
 map[source]=destination;
 fs.writeFileSync(mapPath,JSON.stringify(map,null,2)+'\n');
 verified.push({file:id,bytes:bytes.length});
 console.log(JSON.stringify({copied:verified.length,total:sources.size,bytes:bytes.length,byteParity:true}));
}
console.log(JSON.stringify({products:products.total,assets:verified.length,bytesCopied,originalsPreserved:true,catalogueRowsChanged:0}));
