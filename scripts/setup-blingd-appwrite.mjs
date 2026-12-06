// Only provisions BLING'D resources. No example orders, prices or charges are seeded.
const endpoint = 'https://fra.cloud.appwrite.io/v1';
const project = '6abbe74100349fb57ed4';
const database = 'timzi_hub';
const key = process.env.APPWRITE_HUB_API_KEY || process.env.APPWRITE_API_KEY;
if (!key) throw new Error('A server-only HUB provisioning key is required');
const headers = { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key, 'Content-Type': 'application/json', 'X-Appwrite-Audit-Reason': 'Provision isolated BLINGD tables for Appwrite hosting migration' };
async function api(path, method = 'GET', body) {
  const response = await fetch(endpoint + path, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(30000) });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(`${method} ${path}: ${response.status} ${data.type || ''}`), { status: response.status });
  return data;
}
const string = (key, size, required = false) => ({ key, type: 'varchar', size, required });
const field = (key, type, required = false) => ({ key, type, required });
const index = (key, attributes, type = 'key') => ({ key, type, attributes });
export const definitions = [
  { tableId: 'blingd_orders', columns: [field('items', 'text', true), field('total', 'double', true), string('address', 2000), string('phone', 64), string('userName', 255), string('email', 320), string('orderNumber', 160, true), string('salesSource', 64)], indexes: [index('order_number_unique', ['orderNumber'], 'unique'), index('email_idx', ['email'])] },
  { tableId: 'blingd_inventory_reservations', columns: [string('reference', 160, true), string('status', 32, true), field('items', 'text', true), field('expiresAt', 'datetime', true), string('orderId', 64)], indexes: [index('reference_unique', ['reference'], 'unique'), index('expiry_status', ['status', 'expiresAt'])] },
  { tableId: 'blingd_delivery', columns: [string('state', 100, true), string('name', 160, true), field('price', 'integer', true), string('type', 32, true), { ...field('active', 'boolean'), default: true }, { ...field('sortOrder', 'integer'), default: 0 }], indexes: [index('state_idx', ['state']), index('type_idx', ['type'])] },
  { tableId: 'blingd_packaging', columns: [string('name', 160, true), field('price', 'double', true), string('type', 32), { ...field('active', 'boolean'), default: true }, string('imageFileId', 2048)], indexes: [] },
  { tableId: 'blingd_admin_push_subscriptions', columns: [string('endpoint', 512, true), string('p256dh', 512, true), string('auth', 512, true), string('adminUserId', 160), string('userAgent', 1024), { ...field('active', 'boolean'), default: true }], indexes: [index('endpoint_unique', ['endpoint'], 'unique'), index('active_idx', ['active'])] },
  { tableId: 'blingd_billing_services', columns: [string('service', 32, true), string('plan', 32), field('startDate', 'datetime'), field('monthlyPrice', 'double'), field('note', 'text'), string('managedBy', 32), ...['lastReminder7Day', 'lastReminder3Day', 'lastReminder1Day', 'lastExpiryReminder'].map(key => string(key, 64))], indexes: [] },
];
for (const definition of definitions) {
  const path = `/tablesdb/${database}/tables/${definition.tableId}`;
  let table;
  try { table = await api(path); }
  catch (error) {
    if (error.status !== 404) throw error;
    table = await api(`/tablesdb/${database}/tables`, 'POST', { ...definition, name: definition.tableId, permissions: [], rowSecurity: true, enabled: true });
  }
  const missing = definition.columns.filter(column => !table.columns.some(existing => existing.key === column.key));
  if (missing.length) throw new Error(`${definition.tableId} is missing columns; review its schema before proceeding`);
  console.log(JSON.stringify({ table: definition.tableId, private: table.$permissions.length === 0, columns: table.columns.length }));
}
let bucket;
try { bucket = await api('/storage/buckets/blingd_media'); }
catch (error) {
  if (error.status !== 404) throw error;
  bucket = await api('/storage/buckets', 'POST', { bucketId: 'blingd_media', name: 'BLINGD public catalogue media', permissions: [], fileSecurity: true, enabled: true, maximumFileSize: 26214400, allowedFileExtensions: ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'mp4', 'webm'], compression: 'none', encryption: true, antivirus: true, transformations: false });
}
console.log(JSON.stringify({ bucket: bucket.$id, fileSecurity: bucket.fileSecurity, publicBucketWrite: bucket.$permissions.some(permission => /create|update|delete/.test(permission)) }));
// Public media is rendered through server loaders. Lock passwords must never
// be readable through an unauthenticated SDK/database request.
const settings = await api(`/tablesdb/${database}/tables/blingd_settings`);
if (settings.$permissions.length || settings.rowSecurity) {
  await api(`/tablesdb/${database}/tables/blingd_settings`, 'PUT', { name: settings.name, permissions: [], rowSecurity: false, enabled: true });
}
console.log(JSON.stringify({ table: 'blingd_settings', serverOnly: true }));
