import { extractVideoId } from './lib/youtube';

const MENU_ID = 'ytb-tc-open-video-in-sidebar';

const YOUTUBE_LINK_PATTERNS = [
  'https://www.youtube.com/watch*',
  'https://youtube.com/watch*',
  'https://m.youtube.com/watch*',
  'https://www.youtube.com/live/*',
  'https://youtube.com/live/*',
  'https://m.youtube.com/live/*',
  'https://www.youtube.com/shorts/*',
  'https://youtube.com/shorts/*',
  'https://m.youtube.com/shorts/*',
  'https://youtu.be/*',
];

chrome.runtime.onInstalled.addListener(() => {
  // removeAll first: menus persist across updates and re-creating the same id throws.
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Open video in sidebar',
      contexts: ['link'],
      targetUrlPatterns: YOUTUBE_LINK_PATTERNS,
    });
  });
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !info.linkUrl) return;
  const videoId = extractVideoId(info.linkUrl);
  if (!videoId) return;
  if (tab?.windowId !== undefined) {
    // Must be called synchronously: sidePanel.open() is only allowed while the
    // user gesture from the context-menu click is still active.
    void chrome.sidePanel.open({ windowId: tab.windowId });
  }
  // `ts` makes the value change even when the same video is picked again, so the
  // panel restarts playback from the beginning per the spec.
  void chrome.storage.session.set({ currentVideo: { videoId, ts: Date.now() } });
});
