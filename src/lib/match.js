// The browser end of a match's WebSocket: connects, hands every message to the caller, keeps the connection alive
// and reconnects if it drops. It knows nothing about the game (see matchState.js for that) and nothing about the
// API's address, so it also runs under `node --test` with a stand-in for WebSocket.

// 'https://api.robdev.uk' -> 'wss://api.robdev.uk/games/ABC234/ws?lang=es'; 'http://localhost:8789' -> 'ws://localhost:8789/...'
// `lang` is the language of the site we are on: the server turns us away if the match is for another one.
export const socketUrl = (apiUrl, code, lang) =>
  `${apiUrl.replace(/^http/, 'ws')}/games/${encodeURIComponent(code)}/ws?lang=${encodeURIComponent(lang)}`;

// How long to wait before reconnect attempt number `attempt` (0, 1, 2...), or null to give up.
const RETRY_DELAYS_MS = [250, 500, 1000, 2000, 4000, 4000, 4000, 4000];
export const reconnectDelay = attempt => RETRY_DELAYS_MS[attempt] ?? null;

// Close codes the server uses on purpose: 4000 "opened in another tab", 4003 "you can't play this match",
// 1000 "the match is over". Reconnecting after any of these would be pointless.
const FINAL_CLOSE_CODES = [4000, 4003, 1000];

const PING_EVERY_MS = 20000; // the server answers "ping" with "pong" without waking up, which keeps the connection open

// onMessage(message)      each JSON message from the server
// onConnection(event)     { status: 'open' } | { status: 'connecting' } (retrying) | { status: 'closed', code, reason }
// -> { send(message) -> boolean, close() }
export function connectToMatch({ url, onMessage, onConnection, WebSocketImpl = globalThis.WebSocket }) {
  let socket = null;
  let attempt = 0;
  let closedByUs = false;
  let retryTimer = null;
  let pingTimer = null;

  function open() {
    const thisSocket = (socket = new WebSocketImpl(url));

    thisSocket.onopen = () => {
      attempt = 0;
      onConnection({ status: 'open' });
      pingTimer = setInterval(() => thisSocket.readyState === 1 && thisSocket.send('ping'), PING_EVERY_MS);
    };

    thisSocket.onmessage = event => {
      if (event.data === 'pong') return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return; // not something we understand; ignore it
      }
      onMessage(message);
    };

    thisSocket.onclose = event => {
      clearInterval(pingTimer);
      if (closedByUs || socket !== thisSocket) return;
      if (FINAL_CLOSE_CODES.includes(event.code)) return onConnection({ status: 'closed', code: event.code, reason: event.reason });
      const delay = reconnectDelay(attempt++);
      if (delay === null) return onConnection({ status: 'closed', code: event.code, reason: 'Lost the connection.' });
      onConnection({ status: 'connecting' });
      retryTimer = setTimeout(open, delay);
    };
  }

  open();

  return {
    // False if the connection is not open right now (the message is not sent).
    send(message) {
      if (socket?.readyState !== 1) return false;
      socket.send(JSON.stringify(message));
      return true;
    },
    close() {
      closedByUs = true;
      clearTimeout(retryTimer);
      clearInterval(pingTimer);
      socket?.close();
    },
  };
}
