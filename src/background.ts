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

// YouTube enforces embed identity via the Referer header (player error 153),
// but Chrome never sends a Referer from chrome-extension:// pages. This rule
// sets one on embed requests initiated by this extension only.
const EMBED_REFERER_RULE_ID = 1;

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
  void chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [EMBED_REFERER_RULE_ID],
    addRules: [
      {
        id: EMBED_REFERER_RULE_ID,
        priority: 1,
        condition: {
          initiatorDomains: [chrome.runtime.id],
          requestDomains: ['www.youtube.com'],
          resourceTypes: [chrome.declarativeNetRequest.ResourceType.SUB_FRAME],
        },
        action: {
          type: chrome.declarativeNetRequest.RuleActionType.MODIFY_HEADERS,
          requestHeaders: [
            {
              header: 'referer',
              operation: chrome.declarativeNetRequest.HeaderOperation.SET,
              // Must be a fully-qualified HTTPS URL identifying this client
              // (YouTube "embedded player API client identity"). Claiming
              // www.youtube.com itself is rejected with player error 152;
              // the companion web app's origin presents as a normal website
              // embed, which YouTube accepts.
              value: 'https://timecoder.netlify.app/',
            },
          ],
        },
      },
    ],
  });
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
