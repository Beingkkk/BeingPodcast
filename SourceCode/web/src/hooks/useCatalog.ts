import { useEffect, useState } from 'react';
import type { CatalogData } from '../types/podcast';

let cachedCatalog: CatalogData | null = null;
let inflightPromise: Promise<CatalogData> | null = null;

export function getCatalogRequestUrl(): string {
  const version = typeof __CATALOG_VERSION__ === 'string' ? __CATALOG_VERSION__.trim() : '';
  return version ? `/data/catalog.json?v=${version}` : '/data/catalog.json';
}

export function fetchCatalog(): Promise<CatalogData> {
  if (cachedCatalog) return Promise.resolve(cachedCatalog);
  if (!inflightPromise) {
    inflightPromise = fetch(getCatalogRequestUrl())
      .then((res) => {
        if (!res.ok) throw new Error(`加载节目目录失败 (${res.status})`);
        return res.json() as Promise<CatalogData>;
      })
      .then((data) => {
        cachedCatalog = data;
        return data;
      })
      .catch((err) => {
        inflightPromise = null;
        throw err;
      });
  }
  return inflightPromise;
}

export function useCatalog() {
  const [catalog, setCatalog] = useState<CatalogData | null>(cachedCatalog);
  const [loading, setLoading] = useState(!cachedCatalog);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cachedCatalog) return;
    let active = true;
    fetchCatalog()
      .then((data) => {
        if (active) {
          setCatalog(data);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setError(err.message || '目录加载异常');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return { catalog, loading, error };
}
