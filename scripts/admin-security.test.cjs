const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const site="blingd";let role='owner',now=1800000000000;
class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
const env={NODE_ENV:'production',ADMIN_SESSION_SECRET:'fixture-session-secret-at-least-32-characters',TCUTE_ADMIN_SESSION_SECRET:'fixture-session-secret-at-least-32-characters',ADMIN_PASSWORD:'fixture-password',APPWRITE_API_KEY:'fixture-key'};
function load(file,imports={},globals={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,{exports,Buffer,URL,Request,Response,Headers,AbortSignal,Date:Clock,Map,console,process:{env},...globals,require:n=>n==='server-only'?{}:imports[n]||(n.startsWith('@/')?load(n.slice(2)+'.ts',imports,globals):require(n))});return exports;}
const origins={alterego:'www.alteregotos.com',blingd:'blingd.ng',slime:'www.slimeseasons.com',bastilluxe:'www.bastilluxeapparel.com',tcute:'www.tcutehair.com.ng',couture:'www.couture.com.ng'};const host=origins[site];
const security=load('lib/adminRequestSecurity.ts');
test('admin mutations reject foreign origins and cross-site browser requests behind HTTPS proxies',()=>{
const req=(origin,extra={})=>new Request('http://localhost/api/admin',{method:'POST',headers:{host,origin,...extra}});
assert.equal(security.isSafeAdminMutation(req('https://'+host)),true);
assert.equal(security.isSafeAdminMutation(req('https://evil.example')),false);
assert.equal(security.isSafeAdminMutation(req('https://'+host,{'sec-fetch-site':'cross-site'})),false);
assert.equal(security.isSafeAdminMutation(req('null')),false);
assert.equal(security.isSafeAdminMutation(req('http://'+host)),false);
});
test('marketing cannot send or parse recipient data without authenticated admin access',async()=>{
let parsed=0;const route=load('app/api/email/marketing/route.ts',{'next/server':{NextResponse:{json:Response.json}},'@/lib/adminAuth':{isAdminRequest:async()=>false,getAdminIdentity:async()=>null},'@/lib/adminTeam':{hasAdminPermission:async()=>false},'@/lib/adminRequestSecurity':security,'@/lib/resend':{},'@/lib/email':{}});
const r=await route.POST({method:'POST',url:'https://'+host+'/api/email/marketing',headers:new Headers(),json:()=>{parsed++;throw Error('unauthorized body was read')}});assert.equal(r.status,401);assert.equal(parsed,0);
});
if(['alterego','blingd','slime','couture'].includes(site))test('sessions reject malformed cookies, appended segments, signatures, foreign origins and expired tokens',async()=>{
const imports={'@/lib/adminRequestSecurity':security,'@/lib/hubAdminAccess':{hasHubAdminAccess:async()=>true},'@/lib/timziHubAccess':{getTimziHubAdminRole:async()=>role}};const api=load('lib/adminAuth.ts',imports);const token=site==='alterego'?api.createAdminSessionToken({$id:'fixture-user',email:'officialtimzi@gmail.com'}):site==='blingd'||site==='slime'?api.createAdminSessionToken('officialtimzi@gmail.com'):api.createAdminSessionToken();
assert.ok(token);assert.equal(api.isValidAdminSessionToken(token),true);assert.equal(api.isValidAdminSessionToken(token+'.extra'),false);assert.equal(api.isValidAdminSessionToken('x.y'),false);
const request=(cookie,origin='https://'+host)=>new Request('http://localhost/api/admin',{method:'POST',headers:{host,origin,cookie:api.ADMIN_SESSION_COOKIE+'='+cookie}});
assert.equal(await api.isAdminRequest(request('%ZZ')),false);assert.equal(await api.isAdminRequest(request(token)),true);assert.equal(await api.isAdminRequest(request(token,'https://evil.example')),false);
if(site==='slime'){role=null;assert.equal(await api.isAdminRequest(request(token)),false);role='owner';}
now+=api.ADMIN_SESSION_SECONDS*1000+1;assert.equal(api.isValidAdminSessionToken(token),false);
});
if(site==='bastilluxe')test('password sessions require finite bounded expiry and safely reject invalid cookies',async()=>{
const api=load('lib/adminSession.ts');const token=api.createAdminToken();assert.ok(api.verifyAdminToken(token));assert.equal(api.verifyAdminToken(token+'.extra'),null);
const auth=load('lib/adminAuth.ts',{'next/server':{NextResponse:{json:Response.json}},'@/lib/adminSession':api,'@/lib/adminRequestSecurity':security});
assert.equal(await auth.getAdminIdentity(new Request('https://'+host,{headers:{cookie:api.ADMIN_COOKIE_NAME+'=%ZZ'}})),null);
now+=api.ADMIN_SESSION_LIFETIME_SECONDS*1000+1;assert.equal(api.verifyAdminToken(token),null);
});
if(site==='tcute')test('owner recovery tokens have signed bounded expiry; old perpetual token is rejected',()=>{
class Client{setEndpoint(){return this}setProject(){return this}setKey(){return this}}
const api=load('lib/adminAuth.ts',{'@/lib/appwriteConfig':{Config:{}},'@/lib/serverAppwrite':{},'@/lib/timziHub':{},'node-appwrite':{Client,TablesDB:class{}}});
const token=api.createAdminSessionToken();assert.equal(api.verifyOwnerRecoverySession(token),true);assert.equal(api.verifyOwnerRecoverySession(token+'.extra'),false);assert.equal(api.verifyOwnerRecoverySession('a'.repeat(64)),false);
now+=api.ADMIN_SESSION_MAX_AGE_SECONDS*1000+1;assert.equal(api.verifyOwnerRecoverySession(token),false);
});
