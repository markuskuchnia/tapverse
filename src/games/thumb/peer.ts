/**
 * The real online connection: PeerJS with its free cloud server (only for finding each
 * other; the game itself runs directly between the two devices). PeerJS is loaded only
 * when the online mode is used, so the rest of the game stays small.
 */
import type { DataConnection, Peer as PeerType } from 'peerjs';
import { NET } from './config';
import { InboxTransport, parseMsg, peerId, type Closable, type NetProvider } from './net';

type PeerCtor = typeof PeerType;
let peerCtor: Promise<PeerCtor> | null = null;

function loadPeer(): Promise<PeerCtor> {
  peerCtor ??= import('peerjs').then((m) => m.Peer);
  return peerCtor;
}

function wrap(conn: DataConnection, onGone: () => void): InboxTransport {
  let closed = false;
  const t: InboxTransport = new InboxTransport(
    (msg) => {
      if (!closed && conn.open) void conn.send(msg);
    },
    () => {
      if (closed) return;
      closed = true;
      try {
        conn.close();
      } catch {
        // already closed
      }
      t.onClose?.();
      onGone();
    },
  );
  conn.on('data', (data) => {
    const msg = parseMsg(data);
    if (msg) t.receive(msg);
  });
  conn.on('close', () => t.close());
  conn.on('error', () => t.close());
  return t;
}

export const peerProvider: NetProvider = {
  host(code, h) {
    let peer: PeerType | null = null;
    let stopped = false;
    let ready = false;
    let hasGuest = false;
    const timer = setTimeout(() => {
      if (!ready && !stopped) {
        h.onError('network');
        stop();
      }
    }, NET.connectTimeout * 1000);
    const stop = (): void => {
      stopped = true;
      clearTimeout(timer);
      peer?.destroy();
      peer = null;
    };
    loadPeer()
      .then((Peer) => {
        if (stopped) return;
        const p = new Peer(peerId(code), { debug: 0 });
        peer = p;
        p.on('open', () => {
          ready = true;
          clearTimeout(timer);
          if (!stopped) h.onReady();
        });
        p.on('connection', (conn) => {
          if (hasGuest || stopped) {
            conn.on('open', () => conn.close());
            return;
          }
          hasGuest = true;
          conn.on('open', () => {
            if (!stopped) h.onGuest(wrap(conn, stop));
          });
        });
        p.on('error', (err) => {
          if (stopped) return;
          const type = String(err.type);
          if (type === 'unavailable-id') h.onError('taken');
          else if (!ready || type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
            if (hasGuest) return; // the game runs directly between the devices; the server is not needed any more
            h.onError(type === 'browser-incompatible' ? 'other' : 'network');
          } else return;
          stop();
        });
      })
      .catch(() => {
        if (!stopped) h.onError('network');
        stop();
      });
    return { close: stop } satisfies Closable;
  },

  join(code, h) {
    let peer: PeerType | null = null;
    let stopped = false;
    let connected = false;
    const fail = (e: 'not-found' | 'network' | 'timeout' | 'other'): void => {
      if (stopped || connected) return;
      h.onError(e);
      stop();
    };
    const timer = setTimeout(() => fail('timeout'), NET.connectTimeout * 1000);
    const stop = (): void => {
      stopped = true;
      clearTimeout(timer);
      peer?.destroy();
      peer = null;
    };
    loadPeer()
      .then((Peer) => {
        if (stopped) return;
        const p = new Peer({ debug: 0 });
        peer = p;
        p.on('open', () => {
          if (stopped) return;
          const conn = p.connect(peerId(code), { reliable: true, serialization: 'json' });
          conn.on('open', () => {
            if (stopped) return;
            connected = true;
            clearTimeout(timer);
            h.onConnected(wrap(conn, stop));
          });
        });
        p.on('error', (err) => {
          const type = String(err.type);
          if (connected) return;
          if (type === 'peer-unavailable') fail('not-found');
          else if (type === 'browser-incompatible') fail('other');
          else fail('network');
        });
      })
      .catch(() => fail('network'));
    return { close: stop } satisfies Closable;
  },
};
