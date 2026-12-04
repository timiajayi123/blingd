export type DropRecord = {
  $id: string;
  project_id?: string | null;
  source_record_id?: string | null;
  name?: string;
  enabled?: boolean | string;
  status?: string | null;
  launchAt?: string | null;
  starts_at?: string | null;
};

export const DEFAULT_DROP_ID = 'project_0';

const asBoolean = (value: unknown) =>
  typeof value === 'string' ? value.toLowerCase() === 'true' : Boolean(value);

export function isDropLive(drop: DropRecord, now = Date.now()) {
  const enabled = drop.enabled !== undefined
    ? asBoolean(drop.enabled)
    : String(drop.status || '').toLowerCase() === 'active';
  if (!enabled) return false;
  const launchAt = drop.launchAt ?? drop.starts_at;
  if (!launchAt) return true;
  const launchTime = new Date(launchAt).getTime();
  return Number.isFinite(launchTime) && launchTime <= now;
}

export function getProductDropId(product: { dropId?: string | null }) {
  return product.dropId || DEFAULT_DROP_ID;
}

export function filterProductsByLiveDrops<T extends { dropId?: string | null }>(products: T[], drops: DropRecord[]) {
  const liveIds = new Set(drops.filter((drop) => isDropLive(drop)).flatMap((drop) => [drop.$id, drop.source_record_id].filter(Boolean) as string[]));
  return products.filter((product) => liveIds.has(getProductDropId(product)));
}
