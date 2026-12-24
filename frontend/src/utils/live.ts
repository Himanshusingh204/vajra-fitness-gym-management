type Options = {
  /** Where to connect; null when the server has live updates switched off. */
  url: () => Promise<string | null>;
  /** `fresh` asks for a new access token, after the last one was refused. */
  token: (fresh: boolean) => Promise<string | null>;
  onChange: () => void;
};

const SIGN_IN_AGAIN = 4401;
const TOO_MANY = 4429;
// A busy front desk changes something every few seconds; screens reload at most this often.
const GAP_MS = 3000;

/** Calls onChange when something changed on the server. Reconnects by itself. Returns a function that stops it. */
export function connectLive({ url, token, onChange }: Options) {
  let socket: WebSocket | undefined;
  let stopped = false;
  let wait = 1000;
  let fresh = false;
  let missed = false;
  let last = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;

  const changed = () => {
    pending ??= setTimeout(() => {
      pending = undefined;
      last = Date.now();
      onChange();
    }, Math.max(300, GAP_MS - (Date.now() - last)));
  };
  const later = () => {
    if (stopped) return;
    retry = setTimeout(open, wait);
    wait = Math.min(wait * 2, 60_000);
  };
  async function open() {
    try {
      const address = await url();
      if (!address) return;
      const pass = await token(fresh);
      if (stopped) return;
      if (!pass) return later();
      socket = new WebSocket(address);
      socket.onopen = () => socket?.send(JSON.stringify({ token: pass }));
      socket.onmessage = (event) => {
        if ((JSON.parse(String(event.data)) as { type?: string }).type !== 'ready') return changed();
        wait = 1000;
        fresh = false;
        // Something may have changed while disconnected.
        if (missed) changed();
        missed = true;
      };
      socket.onclose = ({ code }) => {
        fresh = code === SIGN_IN_AGAIN;
        if (code !== TOO_MANY) later();
      };
    } catch {
      later();
    }
  }
  void open();
  return () => {
    stopped = true;
    clearTimeout(retry);
    clearTimeout(pending);
    socket?.close();
  };
}
