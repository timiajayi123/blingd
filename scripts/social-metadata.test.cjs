const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/socialMetadata.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
 exports:exportsObject,URL,require:()=>({SITE_URL:'https://blingd.ng',SITE_NAME:'BLING’D',SITE_DESCRIPTION:'Eyewear and accessories',SITE_SOCIAL_IMAGE_URL:'/blingd-social.png'})
});
const {withSocialPreview} = exportsObject;
test('a child route overriding its Open Graph URL still has a publicly fetchable share image',()=>{
 const metadata=withSocialPreview({title:{absolute:'BLING’D | Official Store'},description:'Eyewear',openGraph:{url:'/'}});
 assert.equal(metadata.openGraph.images[0].url,'https://blingd.ng/blingd-social.png');
 assert.equal(metadata.openGraph.images[0].width,1200);
 assert.equal(metadata.openGraph.images[0].height,630);
 assert.equal(metadata.openGraph.title,'BLING’D | Official Store');
 assert.equal(metadata.twitter.card,'summary_large_image');
 assert.equal(metadata.twitter.images[0].url,metadata.openGraph.images[0].url);
});
test('product previews use the same product image for Open Graph and Twitter',()=>{
 const image={url:'https://fra.cloud.appwrite.io/v1/storage/buckets/blingd_media/files/product/view?project=hub',alt:'Muse shades'};
 const metadata=withSocialPreview({title:'Muse',description:'Muse shades',openGraph:{title:'Muse | BLING’D',url:'/product-details/muse',images:[image]}});
 assert.equal(metadata.openGraph.images[0].url,image.url);
 assert.equal(metadata.twitter.images[0].url,image.url);
 assert.equal(metadata.twitter.title,'Muse | BLING’D');
});
test('share-card defaults preserve private page indexing and explicit Twitter customization',()=>{
 const metadata=withSocialPreview({title:'Track order',robots:{index:false,follow:false},referrer:'no-referrer',openGraph:{url:'/track-order'},twitter:{title:'Order tracking'}});
 assert.equal(metadata.robots.index,false);
 assert.equal(metadata.referrer,'no-referrer');
 assert.equal(metadata.twitter.title,'Order tracking');
 assert.equal(metadata.twitter.images[0].url,'https://blingd.ng/blingd-social.png');
});
