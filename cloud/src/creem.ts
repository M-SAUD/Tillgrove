import {boundedBody,forbidden,invalid,json,notFound,reject,type Account,type ReadyEnv} from './http';

interface Product {id:string}
interface Subscription {id:string;mode:string;product:Product|string;status:string;current_period_end_date:string;customer:Product|string}
interface Checkout {id:string;mode:string;request_id:string;product:Product|string;checkout_url:string;subscription?:Subscription|string}
const entityId=(entity: Product|string|undefined)=>typeof entity==='string'?entity:entity?.id;
export function testBilling(env: ReadyEnv) {
  return Boolean(env.CREEM_TEST_API_KEY?.startsWith('creem_test_') && env.CREEM_TEST_PRODUCT_ID && env.CREEM_TEST_WEBHOOK_SECRET);
}
async function api<T>(env: ReadyEnv,path:string,body?:object):Promise<T> {
  const response=await fetch('https://test-api.creem.io/v1/'+path,{method:body?'POST':'GET',headers:{'x-api-key':env.CREEM_TEST_API_KEY!,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(15000)});
  if (!response.ok) return reject(503,'billing_unavailable','Test billing is unavailable.');
  return await response.json() as T;
}
export async function startCheckout(env:ReadyEnv,account:Account) {
  if (!testBilling(env)) return notFound();
  if (account.active || account.deleting_at!==null || account.plan!=='none') return forbidden();
  // Only explicitly mapped test accounts may open sandbox checkout.
  const order=await env.DB.prepare('INSERT INTO creem_test_orders(account_id,request_id) SELECT account_id,? FROM google_test_accounts WHERE account_id=? ON CONFLICT(account_id) DO UPDATE SET account_id=excluded.account_id RETURNING request_id,checkout_id,subscription_id').bind(crypto.randomUUID(),account.id).first<{request_id:string;checkout_id:string|null;subscription_id:string|null}>();
  if (!order || order.subscription_id) return forbidden();
  const checkout=order.checkout_id
    ? await api<Checkout>(env,'checkouts?checkout_id='+encodeURIComponent(order.checkout_id))
    : await api<Checkout>(env,'checkouts',{product_id:env.CREEM_TEST_PRODUCT_ID,request_id:order.request_id,customer:{email:account.email}});
  if (!checkout.id || checkout.mode!=='test' || checkout.request_id!==order.request_id || entityId(checkout.product)!==env.CREEM_TEST_PRODUCT_ID) return invalid('Unexpected test checkout.');
  const url=new URL(checkout.checkout_url);
  if (url.origin!=='https://www.creem.io' && url.origin!=='https://creem.io' && url.origin!=='https://checkout.creem.io') return invalid('Unknown checkout host.');
  const saved=await env.DB.prepare('UPDATE creem_test_orders SET checkout_id=? WHERE account_id=? AND (checkout_id IS NULL OR checkout_id=?)').bind(checkout.id,account.id,checkout.id).run();
  if (!saved.meta.changes) return reject(409,'checkout_pending','Refresh the current checkout.');
  return json({url:url.href});
}
export async function billingWebhook(request:Request,env:ReadyEnv) {
  if (!testBilling(env)) return notFound();
  const signature=request.headers.get('creem-signature')??'';
  if (!/^[a-f0-9]{64}$/i.test(signature)) return forbidden();
  const raw=await boundedBody(request,128*1024);
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.CREEM_TEST_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const mac=Uint8Array.from(signature.match(/../g)!,part=>parseInt(part,16));
  if (!await crypto.subtle.verify('HMAC',key,mac,raw)) return forbidden();
  const event=JSON.parse(new TextDecoder().decode(raw)) as {eventType:string;object:{id:string;mode:string;request_id?:string;product?:Product|string;subscription?:Product|string}};
  const data=event.object;
  if (data?.mode!=='test') return invalid('Expected a test event.');
  if (event.eventType==='checkout.completed' && data.request_id && entityId(data.product)===env.CREEM_TEST_PRODUCT_ID) {
    const id=entityId(data.subscription);
    if (!id) return invalid('Missing subscription.');
    await env.DB.prepare('UPDATE creem_test_orders SET checkout_id=?,subscription_id=? WHERE request_id=? AND (checkout_id IS NULL OR checkout_id=?) AND (subscription_id IS NULL OR subscription_id=?)').bind(data.id,id,data.request_id,data.id,id).run();
    await syncSubscription(env,id);
  } else if (event.eventType.startsWith('subscription.')) await syncSubscription(env,data.id);
  return json({received:true});
}
async function syncSubscription(env:ReadyEnv,id:string) {
  const order=await env.DB.prepare('UPDATE creem_test_orders SET revision=revision+1 WHERE subscription_id=? RETURNING revision,account_id').bind(id).first<{revision:number;account_id:string}>();
  if (!order) return;
  const sub=await api<Subscription>(env,'subscriptions?subscription_id='+encodeURIComponent(id));
  if (sub.mode!=='test'||sub.id!==id||entityId(sub.product)!==env.CREEM_TEST_PRODUCT_ID) return invalid('Unexpected subscription.');
  const active=['active','scheduled_cancel'].includes(sub.status) && Date.parse(sub.current_period_end_date)>Date.now();
  await env.DB.prepare('UPDATE creem_test_orders SET entitled_until=? WHERE account_id=? AND subscription_id=? AND revision=?').bind(active?Date.parse(sub.current_period_end_date):0,order.account_id,id,order.revision).run();
}
export async function refreshTestAccess(env:ReadyEnv,account:Account, reconcile:boolean) {
  if (!testBilling(env)) return;
  const order=await env.DB.prepare('SELECT subscription_id FROM creem_test_orders WHERE account_id=?').bind(account.id).first<{subscription_id:string|null}>();
  if (!order?.subscription_id) return;
  if (reconcile) await syncSubscription(env,order.subscription_id);
  await env.DB.prepare('UPDATE creem_test_orders SET entitled_until=0 WHERE account_id=? AND entitled_until>0 AND entitled_until<=?').bind(account.id,Date.now()).run();
  const current=await env.DB.prepare('SELECT active,plan FROM accounts WHERE id=?').bind(account.id).first<Pick<Account,'active'|'plan'>>();
  if (current) Object.assign(account,current);
}

export async function billingPortal(env:ReadyEnv,account:Account) {
  if (!testBilling(env) || account.deleting_at!==null) return notFound();
  const order=await env.DB.prepare('SELECT subscription_id FROM creem_test_orders WHERE account_id=?').bind(account.id).first<{subscription_id:string|null}>();
  if (!order?.subscription_id) return forbidden();
  const sub=await api<Subscription>(env,'subscriptions?subscription_id='+encodeURIComponent(order.subscription_id));
  const customer=entityId(sub.customer);
  if (!customer || sub.id!==order.subscription_id || sub.mode!=='test' || entityId(sub.product)!==env.CREEM_TEST_PRODUCT_ID) return forbidden();
  const portal=await api<{customer_portal_link:string}>(env,'customers/billing',{customer_id:customer});
  return json({url:portal.customer_portal_link});
}
