## v0.6.2 – Violet Pool Card

✅ **STABLE RELEASE**

### 🏠 Home Assistant 2026.12.2+ Compatibility

- **Updated minimum Home Assistant version to `2026.12.2`** in `hacs.json`.
- **Migrated visual editor controls away from removed Material Web Components:**
  replaced `<ha-textfield>` with `<ha-input>`, `<mwc-button>` with `<ha-button>`,
  and removed legacy `<mwc-list-item>` children from `<ha-select>`.

### 🐛 Bug Fixes & Code Quality

- **Fixed firmware update installation in the system update component:** installing
  now works when update details are resolved automatically from `hass.states`,
  and prefers Violet/pool update entities over unrelated Home Assistant updates.
- **Fixed lazy service caller initialization** in the error dashboard, heater
  control, and pump control components so actions work reliably when `hass` is
  assigned or updated after mount.
- **Fixed numeric config parsing in the card editor:** `blur_intensity = 0` is
  now preserved instead of falling back to `10`, and invalid inputs no longer
  store `NaN`.
- **Improved type safety and null checks** across the card and components,
  eliminating all ESLint warnings.

### 📦 Installation

**HACS (Recommended):**
1. Open HACS in Home Assistant
2. Go to "Frontend"
3. Click "+" and search for "Violet Pool Card"
4. Click "Download"
5. Restart Home Assistant

**Manual:**
1. Download `violet-pool-card.js` from the assets below
2. Copy to `config/www/violet-pool-card.js`
3. Add resource in Configuration → Lovelace Dashboards → Resources
   - URL: `/local/violet-pool-card.js`
   - Type: `JavaScript Module`
4. Restart Home Assistant

### ❤️ Support

This card is built in my spare time. If it helps you, support is very welcome:

- ☕ **[Buy Me a Coffee](https://buymeacoffee.com/xerolux)**
- 🚗 **[Tesla Referral Code](https://ts.la/sebastian564489)**
- ⭐ **Star this repository**
