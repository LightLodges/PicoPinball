// Loaded only when a table's address has ?emulate (see the loader in each table's <head>).
// Installs an emulated Meta Quest 3 (IWER, MIT licence) so the table can enter VR on a desktop browser
// with no headset or extension. Same setup as serve.py and tools/xr/check-xr.mjs.
import { XRDevice, metaQuest3 } from './iwer.module.js';
const d = new XRDevice(metaQuest3, { stereoEnabled: false });
d.installRuntime({ forceInstall: true });
d.position.set(0, 1.6, 0);
window.__xr = d;
