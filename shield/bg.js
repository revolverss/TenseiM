// Просыпается только при установке и когда меняют список сайтов-исключений, остальное время не занимает память.
const RU = ['*://*.yandex.ru/*', '*://*.ya.ru/*', '*://*.yandex.com/*', '*://*.yandex.by/*', '*://*.yandex.kz/*', '*://*.vk.com/*', '*://*.vk.ru/*', '*://*.dzen.ru/*', '*://*.ok.ru/*', '*://*.mail.ru/*'];
const YT = ['*://*.youtube.com/*', '*://*.youtube-nocookie.com/*'];
const SCRIPTS = [
  { id: 'css', matches: ['*://*/*'], css: ['hide.css'], allFrames: true, runAt: 'document_start' },
  { id: 'yt', matches: YT, js: ['youtube.js'], world: 'MAIN', allFrames: true, runAt: 'document_start' },
  { id: 'tw', matches: ['*://*.twitch.tv/*'], js: ['twitch.js'], world: 'MAIN', allFrames: true, runAt: 'document_start' },
  { id: 'ru', matches: RU, js: ['labels.js'], runAt: 'document_idle' }
];
let queue = Promise.resolve();
const sync = off => queue = queue.then(async () => {
  off = [...new Set(off)].filter(h => /^[a-z0-9.-]+$/i.test(h)).slice(0, 500);
  const old = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old.map(r => r.id), addRules: off.length ? [{ id: 1, priority: 100, action: { type: 'allowAllRequests' }, condition: { requestDomains: off, resourceTypes: ['main_frame'] } }] : [] });
  await chrome.scripting.unregisterContentScripts();
  const excludeMatches = off.map(h => `*://*.${h}/*`);
  await chrome.scripting.registerContentScripts(SCRIPTS.map(s => excludeMatches.length ? { ...s, excludeMatches } : s));
  await chrome.storage.local.set({ off });
}).catch(e => console.error(e));
const load = async () => sync((await chrome.storage.local.get('off')).off || []);
chrome.runtime.onInstalled.addListener(load);
chrome.runtime.onMessageExternal.addListener((m, s, reply) => { if (m && Array.isArray(m.off)) { chrome.storage.local.get('off').then(o => [...(o.off || [])].sort().join() === [...new Set(m.off)].sort().join() ? 0 : sync(m.off)).then(() => reply(true)); return true; } });
