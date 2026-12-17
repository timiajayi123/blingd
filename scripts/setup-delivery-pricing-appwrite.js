const { Client, Databases, IndexType, Query } = require('node-appwrite');

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://fra.cloud.appwrite.io/v1';
const projectId = process.env.APPWRITE_PROJECT_ID || process.env.NEXT_PUBLIC_APPWRITE_PROJECT;
const apiKey = process.env.APPWRITE_API_KEY;
const databaseId = process.env.APPWRITE_DATABASE_ID || process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID;
const collectionId = process.env.APPWRITE_DELIVERY_COLLECTION_ID || process.env.NEXT_PUBLIC_APPWRITE_DELIVERY_COLLECTION_ID || 'storefront_delivery';

if (!projectId || !apiKey || !databaseId) {
  throw new Error('Missing Appwrite project, API key, or database environment variables.');
}

const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
const databases = new Databases(client);

const stateNames = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT - Abuja', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara',
];
const interstatePrice = 10000;
const lagosAreas = [
  ['Lagos Island', 5500],
  ['Lagos Mainland', 7500],
];

const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ensureCollection() {
  try {
    await databases.getCollection(databaseId, collectionId);
  } catch (error) {
    if (error.code !== 404) throw error;
    await databases.createCollection(databaseId, collectionId, 'STOREFRONT DELIVERY', [], false, true);
  }
}

async function ensureAttribute(key, create) {
  try {
    await databases.getAttribute(databaseId, collectionId, key);
    return;
  } catch (error) {
    if (error.code !== 404) throw error;
  }
  await create();
}

async function waitForAttributes() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const result = await databases.listAttributes(databaseId, collectionId);
    if (result.attributes.length >= 6 && result.attributes.every((attribute) => attribute.status === 'available')) return;
    if (result.attributes.some((attribute) => attribute.status === 'failed')) throw new Error('An Appwrite delivery attribute failed to build.');
    await sleep(1000);
  }
  throw new Error('Timed out waiting for delivery attributes.');
}

async function ensureIndex(key, type, attributes) {
  try {
    await databases.getIndex(databaseId, collectionId, key);
  } catch (error) {
    if (error.code !== 404) throw error;
    await databases.createIndex(databaseId, collectionId, key, type, attributes);
  }
}

async function upsert(existing, documentId, data) {
  const current = existing.get(documentId);
  if (!current) {
    await databases.createDocument(databaseId, collectionId, documentId, data);
  } else if (Object.entries(data).some(([key, value]) => current[key] !== value)) {
    await databases.updateDocument(databaseId, collectionId, documentId, data);
  }
}

async function main() {
  await ensureCollection();
  await ensureAttribute('state', () => databases.createStringAttribute(databaseId, collectionId, 'state', 100, true));
  await ensureAttribute('name', () => databases.createStringAttribute(databaseId, collectionId, 'name', 160, true));
  await ensureAttribute('price', () => databases.createIntegerAttribute(databaseId, collectionId, 'price', true, 0, 10000000));
  await ensureAttribute('type', () => databases.createEnumAttribute(databaseId, collectionId, 'type', ['state', 'sub_location'], true));
  await ensureAttribute('active', () => databases.createBooleanAttribute(databaseId, collectionId, 'active', false, true));
  await ensureAttribute('sortOrder', () => databases.createIntegerAttribute(databaseId, collectionId, 'sortOrder', false, 0, 10000, 0));
  await waitForAttributes();
  await ensureIndex('state_idx', IndexType.Key, ['state']);
  await ensureIndex('type_idx', IndexType.Key, ['type']);

  const current = await databases.listDocuments(databaseId, collectionId, [Query.limit(200)]);
  const existing = new Map(current.documents.map((document) => [document.$id, document]));

  for (let index = 0; index < stateNames.length; index += 1) {
    const state = stateNames[index];
    // Lagos is a heading only; checkout requires an Island or Mainland choice.
    const price = state === 'Lagos' ? 0 : interstatePrice;
    await upsert(existing, `state_${slug(state)}`, { state, name: state, price, type: 'state', active: true, sortOrder: index });
  }
  for (let index = 0; index < lagosAreas.length; index += 1) {
    const [name, price] = lagosAreas[index];
    await upsert(existing, `place_${slug(name)}`, { state: 'Lagos', name, price, type: 'sub_location', active: true, sortOrder: index });
  }

  // Retire obsolete Lagos landmarks and bring any existing interstate areas to the same rate.
  for (const document of current.documents) {
    if (document.type !== 'sub_location' || lagosAreas.some(([name]) => document.name === name)) continue;
    const patch = document.state === 'Lagos' ? { active: false } : { price: interstatePrice };
    if (Object.entries(patch).some(([key, value]) => document[key] !== value)) {
      await databases.updateDocument(databaseId, collectionId, document.$id, patch);
    }
  }

  const result = await databases.listDocuments(databaseId, collectionId);
  console.log(`Delivery pricing ready: ${result.total} locations in ${collectionId}.`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
