import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPlatformServices, registerPlatformServices } from '../src/platform';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

const defaultServices = getPlatformServices();
const globalDescriptors = new Map<string, PropertyDescriptor | undefined>();
const urlDescriptors = new Map<string, PropertyDescriptor | undefined>();

function setGlobal(name: string, value: unknown) {
  if (!globalDescriptors.has(name)) {
    globalDescriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  }
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}

function setUrlMethod(name: 'createObjectURL' | 'revokeObjectURL', value: (...args: any[]) => any) {
  if (!urlDescriptors.has(name)) urlDescriptors.set(name, Object.getOwnPropertyDescriptor(URL, name));
  Object.defineProperty(URL, name, { configurable: true, writable: true, value });
}

afterEach(() => {
  registerPlatformServices(defaultServices);
  for (const [name, descriptor] of globalDescriptors) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
  globalDescriptors.clear();
  for (const [name, descriptor] of urlDescriptors) {
    if (descriptor) Object.defineProperty(URL, name, descriptor);
    else Reflect.deleteProperty(URL, name);
  }
  urlDescriptors.clear();
});

describe('web platform services', () => {
  it('keeps local storage synchronous and uses the existing browser store', () => {
    const storage = new MemoryStorage();
    setGlobal('localStorage', storage);

    const port = getPlatformServices().storage;
    port.setItem('helm_test', 'saved');
    assert.equal(port.getItem('helm_test'), 'saved');
    port.removeItem('helm_test');
    assert.equal(port.getItem('helm_test'), null);
  });

  it('returns browser geolocation coordinates and forwards accuracy options', async () => {
    let receivedOptions: unknown;
    setGlobal('navigator', {
      geolocation: {
        getCurrentPosition(success: (position: unknown) => void, _failure: unknown, options: unknown) {
          receivedOptions = options;
          success({ coords: { latitude: 10.25, longitude: 76.5 } });
        },
      },
    });

    const position = await getPlatformServices().geolocation.getCurrentPosition({
      timeout: 5000,
      enableHighAccuracy: true,
    });

    assert.deepEqual(position, { latitude: 10.25, longitude: 76.5 });
    assert.deepEqual(receivedOptions, { timeout: 5000, enableHighAccuracy: true });
  });

  it('reports unavailable browser geolocation without hanging', async () => {
    setGlobal('navigator', {});
    await assert.rejects(
      getPlatformServices().geolocation.getCurrentPosition(),
      /Geolocation is not supported/,
    );
  });

  it('reads a selected JSON backup and enforces the 5 MB limit', async () => {
    const file = { size: 12, text: async () => '{"version":1}' };
    const input: any = {
      type: '',
      accept: '',
      files: [file],
      onchange: null,
      addEventListener() {},
      click() { this.onchange?.(); },
    };
    setGlobal('document', { createElement: () => input });

    assert.equal(await getPlatformServices().backupFiles.pickBackup(), '{"version":1}');
    assert.equal(input.type, 'file');
    assert.equal(input.accept, 'application/json,.json');

    input.files = [{ size: 5 * 1024 * 1024 + 1, text: async () => 'too large' }];
    await assert.rejects(getPlatformServices().backupFiles.pickBackup(), /5 MB or smaller/);
  });

  it('downloads an exported backup and revokes its temporary object URL', async () => {
    const anchor: any = {
      href: '',
      download: '',
      clicked: false,
      removed: false,
      click() { this.clicked = true; },
      remove() { this.removed = true; },
    };
    let revoked = '';
    setGlobal('document', { createElement: () => anchor, body: { appendChild() {} } });
    setGlobal('window', { setTimeout(callback: () => void) { callback(); return 1; } });
    setUrlMethod('createObjectURL', () => 'blob:helm-backup');
    setUrlMethod('revokeObjectURL', (url: string) => { revoked = url; });

    await getPlatformServices().backupFiles.exportBackup('helm-backup.json', '{"version":3}');

    assert.equal(anchor.download, 'helm-backup.json');
    assert.equal(anchor.href, 'blob:helm-backup');
    assert.equal(anchor.clicked, true);
    assert.equal(anchor.removed, true);
    assert.equal(revoked, 'blob:helm-backup');
  });

  it('uses the Web Share API when available', async () => {
    let shared: unknown;
    setGlobal('navigator', {
      share: async (payload: unknown) => { shared = payload; },
    });
    const payload = { title: 'Helm Almanac', text: 'Share this reference' };

    await getPlatformServices().share.share(payload);

    assert.deepEqual(shared, payload);
  });

  it('reports app visibility changes through the lifecycle adapter', () => {
    const target = new EventTarget() as EventTarget & { visibilityState: DocumentVisibilityState };
    Object.defineProperty(target, 'visibilityState', { configurable: true, value: 'visible' });
    setGlobal('document', target);
    const states: boolean[] = [];
    const unsubscribe = getPlatformServices().lifecycle.onAppStateChange(active => states.push(active));

    target.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(target, 'visibilityState', { configurable: true, value: 'hidden' });
    target.dispatchEvent(new Event('visibilitychange'));
    unsubscribe();

    assert.deepEqual(states, [true, false]);
  });
});
