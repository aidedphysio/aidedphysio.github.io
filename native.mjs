// Bluetooth inside the iPhone app: the same connection the browser would give, through ios/Sources/Device.swift.
const bridge = globalThis.webkit?.messageHandlers?.bluetooth;
export const isNative = !!bridge;

// on: { opened, packet(DataView), closed(reason) }
export function openNative(on) {
  globalThis.nativeBluetooth = (event, text) => {
    if (event === 'packet') on.packet(new DataView(Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer));
    else if (event === 'opened') on.opened();
    else if (event === 'closed') on.closed(text);
  };
  bridge.postMessage({ do: 'connect' });
  return {
    send: async text => bridge.postMessage({ do: 'send', text }),
    close: () => { globalThis.nativeBluetooth = null; bridge.postMessage({ do: 'close' }); },
  };
}
