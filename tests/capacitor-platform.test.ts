import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { handleNativeBack } from '../src/platform/backButton';
import {
  createCapacitorPlatformServices,
  type CapacitorPlatformDependencies,
} from '../src/platform/capacitor';

type Listener = (payload: any) => void;

function createDependencies(overrides: Record<string, any> = {}) {
  const listeners = new Map<string, Listener>();
  const removed: string[] = [];
  const calls = {
    permissionRequests: 0,
    positionOptions: undefined as unknown,
    positionCalls: 0,
    writeOptions: undefined as unknown,
    shareOptions: undefined as unknown,
    minimizeCalls: 0,
    systemBarStyles: [] as unknown[],
    splashHideCalls: 0,
  };

  const dependencies = {
    app: {
      addListener: async (eventName: string, listener: Listener) => {
        listeners.set(eventName, listener);
        return {
          remove: async () => {
            removed.push(eventName);
            listeners.delete(eventName);
          },
        };
      },
      minimizeApp: async () => {
        calls.minimizeCalls += 1;
      },
    },
    geolocation: {
      checkPermissions: async () => ({ location: 'granted', coarseLocation: 'granted' }),
      requestPermissions: async () => {
        calls.permissionRequests += 1;
        return { location: 'granted', coarseLocation: 'granted' };
      },
      getCurrentPosition: async (options: unknown) => {
        calls.positionCalls += 1;
        calls.positionOptions = options;
        return { coords: { latitude: 10.25, longitude: 76.5 } };
      },
    },
    filesystem: {
      writeFile: async (options: unknown) => {
        calls.writeOptions = options;
        return { uri: 'file:///cache/helm-backup.json' };
      },
    },
    share: {
      share: async (options: unknown) => {
        calls.shareOptions = options;
      },
    },
    systemBars: {
      setStyle: async ({ style }: { style: unknown }) => {
        calls.systemBarStyles.push(style);
      },
    },
    splashScreen: {
      hide: async () => {
        calls.splashHideCalls += 1;
      },
    },
    Directory: { Cache: 'CACHE' },
    Encoding: { UTF8: 'UTF8' },
    SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT' },
    ...overrides,
  };

  return {
    dependencies: dependencies as unknown as CapacitorPlatformDependencies,
    listeners,
    removed,
    calls,
  };
}

describe('Capacitor native platform services', () => {
  it('accepts approximate location permission and forwards position options', async () => {
    const state = createDependencies({
      geolocation: {
        checkPermissions: async () => ({ location: 'denied', coarseLocation: 'prompt' }),
        requestPermissions: async () => {
          state.calls.permissionRequests += 1;
          return { location: 'denied', coarseLocation: 'granted' };
        },
        getCurrentPosition: async (options: unknown) => {
          state.calls.positionCalls += 1;
          state.calls.positionOptions = options;
          return { coords: { latitude: 10.25, longitude: 76.5 } };
        },
      },
    });
    const services = createCapacitorPlatformServices(state.dependencies);

    const position = await services.geolocation.getCurrentPosition({
      timeout: 5000,
      enableHighAccuracy: true,
      maximumAge: 1000,
    });

    assert.deepEqual(position, { latitude: 10.25, longitude: 76.5 });
    assert.equal(state.calls.permissionRequests, 1);
    assert.deepEqual(state.calls.positionOptions, {
      timeout: 5000,
      enableHighAccuracy: true,
      maximumAge: 1000,
    });
  });

  it('does not request location again when precise permission is already granted', async () => {
    const state = createDependencies();
    const services = createCapacitorPlatformServices(state.dependencies);

    await services.geolocation.getCurrentPosition();

    assert.equal(state.calls.permissionRequests, 0);
    assert.equal(state.calls.positionCalls, 1);
  });

  it('rejects denied location permission without requesting a position', async () => {
    const state = createDependencies({
      geolocation: {
        checkPermissions: async () => ({ location: 'denied', coarseLocation: 'denied' }),
        requestPermissions: async () => ({ location: 'denied', coarseLocation: 'denied' }),
        getCurrentPosition: async () => {
          state.calls.positionCalls += 1;
          return { coords: { latitude: 0, longitude: 0 } };
        },
      },
    });
    const services = createCapacitorPlatformServices(state.dependencies);

    await assert.rejects(
      services.geolocation.getCurrentPosition(),
      /Location permission was denied/,
    );
    assert.equal(state.calls.positionCalls, 0);
  });

  it('writes backup data to cache and opens the native share sheet', async () => {
    const state = createDependencies();
    const services = createCapacitorPlatformServices(state.dependencies);

    await services.backupFiles.exportBackup('helm-backup.json', '{"version":3}');

    assert.deepEqual(state.calls.writeOptions, {
      path: 'helm-backup.json',
      data: '{"version":3}',
      directory: 'CACHE',
      encoding: 'UTF8',
    });
    assert.deepEqual(state.calls.shareOptions, {
      title: 'Helm Almanac backup',
      text: 'Export your Helm Almanac backup file.',
      url: 'file:///cache/helm-backup.json',
      dialogTitle: 'Share backup',
    });
  });

  it('uses the native share plugin for the shared platform port', async () => {
    const state = createDependencies();
    const services = createCapacitorPlatformServices(state.dependencies);
    const payload = { title: 'Helm Almanac', text: 'Share this reference' };

    await services.share.share(payload);

    assert.deepEqual(state.calls.shareOptions, payload);
  });

  it('maps dark app theme to light system-bar icons and vice versa', async () => {
    const state = createDependencies();
    const services = createCapacitorPlatformServices(state.dependencies);

    await services.systemBars.setStyle('dark');
    await services.systemBars.setStyle('light');

    assert.deepEqual(state.calls.systemBarStyles, ['LIGHT', 'DARK']);
  });

  it('hides the native splash screen through the platform port', async () => {
    const state = createDependencies();
    const services = createCapacitorPlatformServices(state.dependencies);

    await services.splashScreen.hide();

    assert.equal(state.calls.splashHideCalls, 1);
  });

  it('routes Android back events to the app handler and minimizes only when unhandled', async () => {
    const state = createDependencies();
    const services = createCapacitorPlatformServices(state.dependencies);
    const canGoBackValues: boolean[] = [];

    const unsubscribe = await services.lifecycle.onBackButton(canGoBack => {
      canGoBackValues.push(canGoBack);
      return canGoBack;
    });

    state.listeners.get('backButton')?.({ canGoBack: true });
    state.listeners.get('backButton')?.({ canGoBack: false });

    assert.deepEqual(canGoBackValues, [true, false]);
    assert.equal(state.calls.minimizeCalls, 1);

    unsubscribe();
    assert.deepEqual(state.removed, ['backButton']);
  });

  it('forwards native app active/inactive changes and removes the listener', async () => {
    const state = createDependencies();
    const services = createCapacitorPlatformServices(state.dependencies);
    const activeStates: boolean[] = [];

    const unsubscribe = services.lifecycle.onAppStateChange(active => activeStates.push(active));
    await Promise.resolve();
    state.listeners.get('appStateChange')?.({ isActive: true });
    state.listeners.get('appStateChange')?.({ isActive: false });
    unsubscribe();
    await Promise.resolve();

    assert.deepEqual(activeStates, [true, false]);
    assert.deepEqual(state.removed, ['appStateChange']);
  });
});


describe('Android back-button priority', () => {
  it('blurs an active form control before closing a dialog or navigating', () => {
    const calls: string[] = [];
    const handled = handleNativeBack(true, {
      dialogOpen: true, activeElementTag: 'INPUT',
      closeDialog: () => calls.push('close'), blurActiveElement: () => calls.push('blur'), goBack: () => calls.push('back'),
    });
    assert.equal(handled, true);
    assert.deepEqual(calls, ['blur']);
  });

  it('closes a dialog before navigating WebView history', () => {
    const calls: string[] = [];
    const handled = handleNativeBack(true, {
      dialogOpen: true, activeElementTag: 'BUTTON',
      closeDialog: () => calls.push('close'), blurActiveElement: () => calls.push('blur'), goBack: () => calls.push('back'),
    });
    assert.equal(handled, true);
    assert.deepEqual(calls, ['close']);
  });

  it('uses WebView history when no dialog or form control is active', () => {
    const calls: string[] = [];
    const handled = handleNativeBack(true, {
      dialogOpen: false, activeElementTag: 'DIV',
      closeDialog: () => calls.push('close'), blurActiveElement: () => calls.push('blur'), goBack: () => calls.push('back'),
    });
    assert.equal(handled, true);
    assert.deepEqual(calls, ['back']);
  });

  it('leaves root-level Back unhandled so the native adapter minimizes the app', () => {
    const handled = handleNativeBack(false, {
      dialogOpen: false, activeElementTag: 'DIV',
      closeDialog() {}, blurActiveElement() {}, goBack() {},
    });
    assert.equal(handled, false);
  });
});
