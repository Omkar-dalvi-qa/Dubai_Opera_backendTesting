import { redisService } from '@/services/redis.service';

type QueryParams = Record<string, unknown>;

type CachedListResult<T> = {
  data: T;
  fromCache: boolean;
};

export async function getOrSetListCache<T>(
  prefix: string,
  queryParams: QueryParams,
  fetcher: () => Promise<T>,
): Promise<CachedListResult<T>> {
  const cacheKey = redisService.createCacheKey(prefix, queryParams);
  const cached = await redisService.getValueByKey<T>(cacheKey);
  if (cached) {
    return { data: cached, fromCache: true };
  }

  const data = await fetcher();
  await redisService.setValueWithExpiry(cacheKey, data);
  return { data, fromCache: false };
}

export async function getOrSetDetailCache<T>(
  prefix: string,
  detailParams: QueryParams,
  fetcher: () => Promise<T>,
): Promise<CachedListResult<T>> {
  const cacheKey = redisService.createCacheKey(prefix, detailParams);
  const cached = await redisService.getValueByKey<T>(cacheKey);
  if (cached) {
    return { data: cached, fromCache: true };
  }

  const data = await fetcher();
  await redisService.setValueWithExpiry(cacheKey, data);
  return { data, fromCache: false };
}

export async function setDetailAndInvalidateList(
  detailPrefix: string,
  listPrefix: string,
  detailParams: QueryParams,
  payload: unknown,
): Promise<void> {
  await redisService.setValueWithExpiry(redisService.createCacheKey(detailPrefix, detailParams), payload);
  await redisService.delByPattern(`${listPrefix}*`);
}

export async function deleteDetailAndInvalidateList(
  detailPrefix: string,
  listPrefix: string,
  detailParams: QueryParams,
): Promise<void> {
  await redisService.del(redisService.createCacheKey(detailPrefix, detailParams));
  await redisService.delByPattern(`${listPrefix}*`);
}

export async function deleteManyDetailsAndInvalidateList(
  detailPrefix: string,
  listPrefix: string,
  details: QueryParams[],
): Promise<void> {
  await redisService.delByPattern(`${listPrefix}*`);
  await Promise.all(
    details.map((detailParams) =>
      redisService.del(redisService.createCacheKey(detailPrefix, detailParams))),
  );
}
