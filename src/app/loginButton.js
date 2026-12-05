// Spotify login button (top left, above Volume). Off = not logged in: a press opens Spotify's login popup. On = logged in: a press shows the
// account's name and a Log Out button; that small panel closes on a press anywhere else (or Escape). Dev panel > Spotify Login Button.
import { setting, rgbaOf } from './settings.js';
import { hasClientId, isLoggedIn, loginPopup, logout, getAccessToken, onLoginChange } from './spotifyAuth.js';

const NAME_URL = 'https://api.spotify.com/v1/me';

export function initLoginButton({ button }) {
    const panel = document.createElement('div');
    panel.className = 'spx-device-panel spx-login-panel'; // the same look as the Play On Device list
    panel.id = 'spxLoginPanel';
    panel.hidden = true;
    document.body.appendChild(panel);
    let open = false, name = null, problem = null, loading = false, shownState = null;

    function sync() {
        const on = isLoggedIn();
        if (on !== shownState) { shownState = on; if (!on) { name = null; problem = null; setOpen(false); } }
        button.setAttribute('aria-pressed', String(on));
        button.setAttribute('aria-expanded', String(open));
        const label = on ? 'Spotify account' : 'Log in with Spotify';
        button.setAttribute('aria-label', label); button.title = label;
    }
    function place() {
        const r = button.getBoundingClientRect(), w = panel.offsetWidth || 220;
        panel.style.top = Math.max(4, r.top + setting('sliderLoginPanelOffsetY')) + 'px';
        panel.style.left = Math.max(4, Math.min(window.innerWidth - w - 4, r.right + setting('sliderLoginPanelOffsetX'))) + 'px';
    }
    function render() {
        panel.textContent = '';
        const head = document.createElement('div'); head.className = 'spx-dev-head';
        head.textContent = name || (loading ? 'Loading…' : 'Logged in to Spotify');
        panel.appendChild(head);
        if (problem) { const m = document.createElement('div'); m.className = 'spx-dev-msg'; m.textContent = problem; panel.appendChild(m); }
        const out = document.createElement('button'); out.type = 'button'; out.className = 'spx-dev-login'; out.textContent = 'Log Out';
        out.addEventListener('click', () => { logout(); setTimeout(() => location.reload(), 150); }); // a reload drops the Spotify player with the login
        panel.appendChild(out);
    }
    async function fetchName() {
        if (name || loading) return;
        loading = true; problem = null;
        try {
            const r = await fetch(NAME_URL, { headers: { Authorization: 'Bearer ' + await getAccessToken() } });
            if (r.status === 403) problem = 'Spotify has not approved this account for this app, so its name cannot be read.';
            else if (!r.ok) problem = 'The account name could not be read (Spotify answered ' + r.status + ').';
            else { const j = await r.json(); name = j.display_name || j.id || null; }
        } catch (e) { problem = 'The account name could not be read.'; }
        loading = false;
        if (open) { render(); place(); }
    }
    function setOpen(v) {
        open = v;
        panel.hidden = !v;
        button.setAttribute('aria-expanded', String(v));
        if (v) { fetchName(); render(); place(); }
    }

    button.addEventListener('click', () => {
        if (isLoggedIn()) setOpen(!open);
        else if (hasClientId()) loginPopup();
    });
    document.addEventListener('pointerdown', e => { if (open && !panel.contains(e.target) && !button.contains(e.target)) setOpen(false); }, true);
    document.addEventListener('keydown', e => { if (open && e.key === 'Escape') setOpen(false); });
    window.addEventListener('resize', () => { if (open) place(); });
    onLoginChange(sync);
    setInterval(sync, 1500); // a login made by a full-page redirect or cleared in this tab raises no storage event
    sync();

    return {
        sync,
        applySettings() {
            const s = panel.style;
            s.setProperty('--spx-dev-width', setting('sliderLoginPanelWidth') + 'px'); s.setProperty('--spx-dev-font', setting('sliderLoginPanelFontSize') + 'px');
            s.setProperty('--spx-dev-bg', rgbaOf(setting('colorLoginPanelBg'), setting('sliderLoginPanelBgOpacity') / 100));
            s.setProperty('--spx-dev-blur', setting('sliderLoginPanelBlur') + 'px'); s.setProperty('--spx-dev-accent', setting('colorLoginPanelAccent'));
            if (!setting('checkboxLoginButtonEnabled') && open) setOpen(false);
            if (open) { render(); place(); }
        },
    };
}
