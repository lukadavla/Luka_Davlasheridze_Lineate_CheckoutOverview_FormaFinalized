import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

// Tabs share the session cookie. Tell the others when it changes.
const otherTabs = new BroadcastChannel('forma.account');

/** The session lives in an HttpOnly cookie, so the server is asked who is signed in. */
export function useAccount() {
  const [user, setUser] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const { user } = await api('/session');
      setUser(user);
      return user;
    } catch {
      // Keep the last known state. The API still checks every request.
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh();
    otherTabs.onmessage = () => void refresh();
    return () => { otherTabs.onmessage = null; };
  }, [refresh]);

  async function enter(path, fields) {
    const { user } = await api(path, { method: 'POST', body: fields });
    setUser(user);
    otherTabs.postMessage('changed');
  }

  async function signOut() {
    await api('/session', { method: 'DELETE' });
    setUser(null);
    otherTabs.postMessage('changed');
  }

  return { user, refresh, enter, signOut };
}
