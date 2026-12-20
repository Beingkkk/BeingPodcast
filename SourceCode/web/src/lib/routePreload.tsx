import { lazy, type ComponentProps, type ComponentType } from 'react';

type LazyModule<T extends ComponentType<any>> = { default: T };

function createPreloadablePage<T extends ComponentType<any>>(loader: () => Promise<LazyModule<T>>) {
  let Resolved: T | null = null;
  let pending: Promise<LazyModule<T>> | null = null;

  const preload = (): Promise<LazyModule<T>> => {
    if (!pending) {
      pending = loader()
        .then((mod) => {
          Resolved = mod.default;
          return mod;
        })
        .catch((err) => {
          pending = null;
          throw err;
        });
    }
    return pending;
  };

  const LazyComponent = lazy(preload);

  function PreloadablePage(props: ComponentProps<T>) {
    if (Resolved) {
      return <Resolved {...props} />;
    }
    return <LazyComponent {...props} />;
  }

  return {
    Component: PreloadablePage,
    preload,
  };
}

const spreadReaderEntry = createPreloadablePage(() =>
  import('../pages/SpreadReaderPage').then((m) => ({ default: m.SpreadReaderPage }))
);

const worldsGalleryEntry = createPreloadablePage(() =>
  import('../pages/WorldsGalleryPage').then((m) => ({ default: m.WorldsGalleryPage }))
);

export const SpreadReaderPage = spreadReaderEntry.Component;
export const preloadSpreadReaderPage = spreadReaderEntry.preload;

export const WorldsGalleryPage = worldsGalleryEntry.Component;
export const preloadWorldsGalleryPage = worldsGalleryEntry.preload;
