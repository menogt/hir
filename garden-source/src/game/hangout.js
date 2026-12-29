// ============================================================================
// HANGOUT RPG ACTIVITIES — Lightweight multiplayer hangout & bonding systems:
//  1. Overhead RPG Speech Bubbles (Enter to chat) + Recent Party Chat log
//  2. 6 Live 17-Bone Emotes + Sit Anywhere (1-6 hotkeys, N to bow, compact emote bar + sparkler FX)
//  3. "Tea & Talk" Synced Question & Would-You-Rather Deck (48 non-romantic prompts)
//  4. Starfall Catch (60s friendly score race / co-op challenge, 1 InstancedMesh)
//  5. Sky-Ring Parkour Time Trial (10 scenic gates across bridge, pavilion & shrine)
//  6. Co-op Guardian Trial (3 escalating sprite waves + Giant Frost Sovereign Boss)
// ============================================================================
import * as T from 'three';
import { PATH_SAMPLES, HERO_SITES } from '../../layout.js';
import { GENERAL_EMOJIS, CHAT_STICKERS, getStickerById, renderStickerHtml } from './chatStickers.js';

export const EMOTES = [
  { id: 'wave', key: '1', icon: '👋', label: 'Wave' },
  { id: 'cheer', key: '2', icon: '✨', label: 'Cheer' },
  { id: 'dance', key: '3', icon: '🎶', label: 'Dance' },
  { id: 'laugh', key: '4', icon: '😄', label: 'Laugh' },
  { id: 'sparkler', key: '5', icon: '🎇', label: 'Sparkler' },
  { id: 'sit', key: '6', icon: '🍵', label: 'Sit' },
  { id: 'bow', key: 'N', code: 'KeyN', icon: '🙇', label: 'Bow' }
];
const emoteCode = (e) => e.code || `Digit${e.key}`;
const MUTUAL_BOW_WINDOW = 3.5; // seconds between the two bows
const MUTUAL_BOW_RANGE = 6;

const SKY_COMMANDS = {
  ily: 'ily', 143: 'ily', starlight: 'ily',
  heart: 'heart', constellation: 'constellation', hearts: 'hearts',
  stars: 'stars', wish: 'stars', aurora: 'aurora',
  sky: 'sky', write: 'sky', fireworks: 'fireworks', finale: 'fireworks',
  countdown: 'countdown', petals: 'petals'
};
const CATACLYSM_COMMANDS = new Set(['shatter', 'burn', 'ruin', 'destroy', 'end', 'corrupt']);
const RESTORE_COMMANDS = new Set(['restore', 'rebuild', 'peace', 'heal', 'chill']);

export const TEA_DECKS = {
  icebreakers: {
    label: '✨ Icebreakers',
    cards: [
      { q: 'What is a completely useless skill or weird talent you secretly have?' },
      { q: 'If you could teleport anywhere in the world for just 2 hours tonight, where are you going?' },
      { q: 'What comfort movie or show could you rewatch 10 times and never get tired of?' },
      { q: 'What is your go-to midnight snack when nobody is judging?' },
      { q: 'What song has been stuck in your head lately?' },
      { q: 'If you opened a tiny cafe or shop, what would its vibe and signature item be?' },
      { q: 'What was your absolute favorite cartoon or game growing up?' },
      { q: 'Are you an early-morning person, a golden-hour person, or a 2 AM night owl?' },
      { q: 'What is one food everyone seems to love that you secretly cannot stand?' },
      { q: 'If you had a warning label on your forehead, what would it say?' },
      { q: 'What is the funniest misunderstanding or clumsy moment you have had recently?' },
      { q: 'If animals could talk, which animal do you think would be the rudest?' }
    ]
  },
  wyr: {
    label: '⚖️ Would You Rather',
    cards: [
      { q: 'Would you rather…', a: 'Speak every human language fluently', b: 'Be able to talk to animals' },
      { q: 'Would you rather…', a: 'Live in a cozy mountain cabin', b: 'Live in a house right by the ocean' },
      { q: 'Would you rather…', a: 'Pause time whenever you want', b: 'Rewind time by 10 minutes' },
      { q: 'Would you rather…', a: 'Never have to sleep again (full energy!)', b: 'Eat anything forever with perfect health' },
      { q: 'Would you rather…', a: 'Explore deep space', b: 'Explore the deepest uncharted ocean' },
      { q: 'Would you rather…', a: 'Always know when someone is lying', b: 'Get away with any harmless white lie' },
      { q: 'Would you rather…', a: 'Only listen to 3 favorite artists for a year', b: 'Never hear the same song twice' },
      { q: 'Would you rather…', a: 'Survive a horror movie together', b: 'Compete on an obstacle-course game show' },
      { q: 'Would you rather…', a: 'Have unlimited free plane tickets', b: 'Have free food at every restaurant forever' },
      { q: 'Would you rather…', a: 'Always be slightly overdressed', b: 'Always be slightly underdressed' },
      { q: 'Would you rather…', a: 'Have a tiny dragon the size of a cat', b: 'Have a giant dog the size of a horse' },
      { q: 'Would you rather…', a: 'Relive one favorite day from the past', b: 'Peek 5 years into the future for 60 seconds' }
    ]
  },
  chaotic: {
    label: '🎲 Random & Funny',
    cards: [
      { q: 'If we were characters in a fantasy RPG party, what class/role would each of us be?' },
      { q: 'In a zombie apocalypse, how long are you realistically surviving—and what is your plan?' },
      { q: 'What is the most irrational fear you had as a kid that makes zero sense now?' },
      { q: 'What is a hill you will happily die on about something completely trivial?' },
      { q: 'If your phone battery is at 3% and you have no charger, what are you using it for?' },
      { q: 'What is the weirdest thing currently sitting on your desk or in your room right now?' },
      { q: 'If you had to win a talent show tomorrow night or pay $1,000, what act are you performing?' },
      { q: 'Which fictional world looks fun in movies but would actually be terrible to live in?' },
      { q: 'What is the longest you have ever procrastinated on something super easy?' },
      { q: 'If someone made a documentary about your week, what would the title be?' },
      { q: 'What is a small everyday thing that instantly puts you in a great mood?' },
      { q: 'If you could master any musical instrument overnight, which one do you pick?' }
    ]
  },
  deep: {
    label: '🌙 Late-Night Talk',
    cards: [
      { q: 'What is a small, ordinary moment from this year that you still think about fondly?' },
      { q: 'What is something people often misread about you when they first meet you?' },
      { q: 'What makes you feel most calm and at ease after a chaotic week?' },
      { q: 'If you could give your 15-year-old self one sentence of advice, what would you say?' },
      { q: 'What is a dream or goal on your bucket list you have not told many people about?' },
      { q: 'What quality do you appreciate most in the people closest to you?' },
      { q: 'When was the last time you laughed so hard your stomach hurt?' },
      { q: 'What is something you used to worry about a lot that does not bother you anymore?' },
      { q: 'If tomorrow had zero obligations at all, what would your ideal day look like?' },
      { q: 'What is a compliment someone once gave you that genuinely stuck with you?' },
      { q: 'What kind of conversations make you lose track of time completely?' },
      { q: 'What are you most looking forward to in the next few months?' }
    ]
  }
};

const PARKOUR_GATES = [
  { x: -5.2, z: 14.5, h: 0.9 },
  { x: -9.4, z: 9.6, h: 1.45 },
  { x: -8.6, z: 0.2, h: 0.9 },
  { x: 0.0, z: 0.0, h: 1.55 },
  { x: 8.6, z: 0.0, h: 0.9 },
  { x: 13.4, z: -4.4, h: 1.4 },
  { x: 12.8, z: -12.6, h: 0.95 },
  { x: 6.8, z: -16.6, h: 1.45 },
  { x: 0.0, z: -16.8, h: 0.95 },
  { x: 0.0, z: -19.8, h: 1.15 }
];

const STAR_COUNT = 18;

const HANGOUT_CSS = `
.rpg-chat-bubble {
  position: fixed; left: 0; top: 0; z-index: 31; pointer-events: none;
  max-width: 240px; padding: 7px 12px; border-radius: 14px;
  background: rgba(24, 19, 38, 0.9); border: 1px solid rgba(245, 210, 146, 0.55);
  color: #fff8ee; font: 500 13px/1.35 'DM Sans', system-ui, sans-serif;
  box-shadow: 0 8px 24px rgba(0,0,0,0.42); backdrop-filter: blur(8px);
  text-align: center; word-break: break-word; animation: rpgPop .18s ease-out;
}
.rpg-chat-bubble::after {
  content: ''; position: absolute; left: 50%; bottom: -6px; transform: translateX(-50%) rotate(45deg);
  width: 10px; height: 10px; background: rgba(24, 19, 38, 0.9);
  border-right: 1px solid rgba(245, 210, 146, 0.55); border-bottom: 1px solid rgba(245, 210, 146, 0.55);
}
.rpg-chat-bubble.sticker-bubble {
  padding: 6px 8px 4px; border-radius: 18px;
  background: rgba(24, 19, 38, 0.92);
}
@keyframes rpgPop { from { opacity: 0; transform: translate(-50%, -88%) scale(0.86); } }

#rpgChatBox {
  position: fixed; left: 18px; bottom: 16px; z-index: 34;
  width: min(372px, calc(100vw - 240px)); display: flex; flex-direction: column; gap: 6px;
  pointer-events: none; font-family: 'DM Sans', system-ui, sans-serif;
  transition: width .22s ease;
}
#rpgChatBox.expanded {
  width: min(424px, calc(100vw - 180px));
}
body:not(.playing) #rpgChatBox { visibility: hidden; }
body.capturing-postcard #rpgChatBox { visibility: hidden !important; }

#rpgChatWrap {
  display: flex; flex-direction: column;
  border-radius: 14px; overflow: hidden;
  background: linear-gradient(180deg, rgba(16, 20, 32, 0.62), rgba(14, 18, 28, 0.84));
  border: 1px solid rgba(242, 229, 201, 0.24);
  backdrop-filter: blur(10px);
  pointer-events: auto;
  transition: opacity .35s ease, border-color .2s ease;
  opacity: 0.94;
}
#rpgChatWrap[hidden] { display: none !important; }
#rpgChatWrap.dimmed { opacity: 0.58; }
#rpgChatBox:hover #rpgChatWrap,
#rpgChatBox.typing #rpgChatWrap,
#rpgChatBox.expanded #rpgChatWrap {
  opacity: 1;
  border-color: rgba(245, 210, 146, 0.42);
}

#rpgChatHead {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 5px 10px 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase;
  color: rgba(245, 210, 146, 0.88);
}
#rpgChatHead .chat-meta { display: flex; align-items: center; gap: 6px; }
#rpgChatHead .chat-count {
  padding: 1px 6px; border-radius: 999px;
  background: rgba(245, 210, 146, 0.14); color: #f5d292;
  font-weight: 700; letter-spacing: 0; text-transform: none;
}
#rpgChatHead button {
  border: 1px solid rgba(255, 255, 255, 0.16); background: rgba(255, 255, 255, 0.06);
  color: #f4ead6; border-radius: 6px; padding: 1px 7px; font: 600 11px 'DM Sans', sans-serif;
  cursor: pointer;
}
#rpgChatHead button:hover { border-color: #f5d292; color: #f5d292; }

#rpgChatFeed {
  display: flex; flex-direction: column; gap: 5px;
  padding: 8px 10px;
  max-height: 205px; overflow-y: auto; overscroll-behavior: contain;
  scrollbar-width: thin; scrollbar-color: rgba(245, 210, 146, 0.42) transparent;
}
#rpgChatBox.expanded #rpgChatFeed {
  max-height: 385px;
}
#rpgChatBox.picker-open #rpgChatFeed {
  max-height: 128px;
}
#rpgChatFeed::-webkit-scrollbar { width: 6px; }
#rpgChatFeed::-webkit-scrollbar-track { background: transparent; }
#rpgChatFeed::-webkit-scrollbar-thumb { background: rgba(245, 210, 146, 0.36); border-radius: 99px; }
#rpgChatFeed::-webkit-scrollbar-thumb:hover { background: rgba(245, 210, 146, 0.62); }

#rpgChatFeed .chat-line {
  font-size: 12.5px; line-height: 1.38; color: #f8f4ee;
  text-shadow: 0 1px 3px rgba(8, 12, 22, 0.88); word-break: break-word;
}
#rpgChatFeed .chat-line .chat-ts {
  font-size: 10px; color: rgba(232, 224, 210, 0.5); margin-right: 5px; font-variant-numeric: tabular-nums;
}
#rpgChatFeed .chat-line b { color: #f5d292; font-weight: 600; margin-right: 5px; }
#rpgChatFeed .chat-line.partner b { color: #9eeaff; }
#rpgChatFeed .chat-line.is-sticker {
  display: flex; flex-direction: column; align-items: flex-start; gap: 3px;
}
#rpgChatFeed .chat-line.is-sticker .chat-st-head { font-size: 11.5px; }

.chat-sticker-wrap {
  display: inline-flex; flex-direction: column; align-items: center; gap: 2px;
  position: relative; vertical-align: middle;
}
.chat-sticker-wrap svg {
  width: 100%; height: 100%; display: block;
  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.34));
}
.chat-sticker-cap {
  font: 700 9.5px/1 'DM Sans', sans-serif; color: #fff7e6;
  background: rgba(18, 22, 36, 0.82); border: 1px solid rgba(245, 210, 146, 0.35);
  padding: 2px 6px; border-radius: 999px; margin-top: -6px; z-index: 1;
}

#chatPicker {
  display: flex; flex-direction: column; gap: 6px;
  padding: 8px; border-radius: 14px;
  background: rgba(18, 22, 36, 0.93);
  border: 1px solid rgba(245, 210, 146, 0.42);
  backdrop-filter: blur(12px);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
  pointer-events: auto;
}
#chatPicker[hidden] { display: none !important; }
#chatPicker .cp-tabs {
  display: flex; align-items: center; gap: 6px;
}
#chatPicker .cp-tab {
  flex: 1; padding: 5px 10px; border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14); background: rgba(255, 255, 255, 0.05);
  color: #e4dcca; font: 600 11.5px 'DM Sans', sans-serif; cursor: pointer;
}
#chatPicker .cp-tab.active {
  border-color: rgba(245, 210, 146, 0.65); background: rgba(245, 210, 146, 0.2); color: #fff5df;
}
#chatPicker .cp-grid {
  max-height: 176px; overflow-y: auto; overscroll-behavior: contain;
  scrollbar-width: thin; scrollbar-color: rgba(245, 210, 146, 0.38) transparent;
}
#chatPicker .cp-emoji-grid {
  display: grid; grid-template-columns: repeat(8, 1fr); gap: 3px;
}
#chatPicker .cp-emoji-btn {
  height: 32px; border: 0; border-radius: 8px; background: transparent;
  font-size: 18px; cursor: pointer; display: grid; place-items: center;
  transition: background .12s, transform .12s;
}
#chatPicker .cp-emoji-btn:hover {
  background: rgba(245, 210, 146, 0.22); transform: scale(1.16);
}
#chatPicker .cp-sticker-grid {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
}
#chatPicker .cp-sticker-btn {
  display: flex; flex-direction: column; align-items: center; gap: 3px;
  padding: 6px 4px 5px; border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.1); background: rgba(255, 255, 255, 0.05);
  color: #f6efe2; font: 600 10px 'DM Sans', sans-serif; cursor: pointer;
  transition: transform .14s, border-color .14s, background .14s;
}
#chatPicker .cp-sticker-btn:hover {
  transform: translateY(-2px) scale(1.04);
  border-color: rgba(245, 210, 146, 0.62); background: rgba(245, 210, 146, 0.16);
}
#chatPicker .cp-sticker-btn svg { width: 46px; height: 46px; display: block; }

#emoteBar {
  display: flex; gap: 5px; width: fit-content; padding: 5px 7px; border-radius: 999px;
  background: rgba(18, 22, 34, 0.72); border: 1px solid rgba(242, 229, 201, 0.34);
  backdrop-filter: blur(10px); pointer-events: auto;
}
#emoteBar[hidden] { display: none !important; }
#emoteBar button {
  width: 32px; height: 32px; min-height: 32px; padding: 0; border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.06);
  color: #fff; font-size: 15px; cursor: pointer; position: relative; display: grid; place-items: center;
  transition: transform .14s, border-color .14s;
}
#emoteBar button:hover, #emoteBar button.active {
  transform: translateY(-2px) scale(1.06); border-color: #f5d292; background: rgba(245, 210, 146, 0.2);
}
#emoteBar button small {
  position: absolute; bottom: -3px; right: -2px; font: 700 8.5px 'DM Sans', sans-serif;
  background: rgba(18,22,34,0.92); color: #f5d292; border-radius: 4px; padding: 0 3px;
  border: 1px solid rgba(245,210,146,0.4);
}

#chatDock {
  display: flex; align-items: center; gap: 5px; width: 100%; padding: 4px 6px 4px 10px;
  border-radius: 999px; background: rgba(18, 22, 34, 0.56);
  border: 1px solid rgba(242, 229, 201, 0.32); backdrop-filter: blur(10px);
  pointer-events: auto; transition: background .2s, border-color .2s;
}
#rpgChatBox.typing #chatDock {
  background: rgba(18, 22, 34, 0.88); border-color: rgba(245, 210, 146, 0.68);
}
#chatDock .chat-key {
  font: 600 9.5px 'DM Sans', sans-serif; padding: 2px 6px; border-radius: 6px;
  background: rgba(255,255,255,0.12); color: #f5d292; flex-shrink: 0;
}
#chatDock input {
  flex: 1; min-width: 0; border: 0; outline: none; background: transparent;
  color: #fff; font: 500 12.5px 'DM Sans', sans-serif; padding: 3px 4px;
}
#chatDock input::placeholder { color: rgba(246, 239, 228, 0.66); }
#chatDock button {
  min-height: 28px; height: 28px; padding: 0 9px; border-radius: 999px;
  border: 1px solid rgba(245,210,146,0.38); background: rgba(245,210,146,0.14);
  color: #f5d292; font: 600 11.5px 'DM Sans', sans-serif; cursor: pointer; flex-shrink: 0;
}
#chatDock #toggleEmotesBtn,
#chatDock #togglePickerBtn,
#chatDock #closeChatBtn,
#chatDock #expandChatBtn {
  width: 28px; padding: 0; display: grid; place-items: center; font-size: 14px;
  border-color: rgba(255,255,255,0.2); background: rgba(255,255,255,0.06); color: #fff;
}
#chatDock #toggleEmotesBtn.open,
#chatDock #togglePickerBtn.open,
#chatDock #expandChatBtn.open { border-color: #f5d292; background: rgba(245,210,146,0.22); color: #f5d292; }

/* closed: only a round button with the number of unread messages is left */
#chatOpenBtn {
  display: none; position: relative; width: 42px; height: 42px; min-height: 42px; padding: 0; border-radius: 50%;
  place-items: center; font-size: 18px; cursor: pointer; pointer-events: auto; color: #fff7ea;
  background: rgba(18, 22, 34, 0.62); border: 1px solid rgba(242, 229, 201, 0.34); backdrop-filter: blur(10px);
  transition: border-color .2s, background .2s;
}
#chatOpenBtn:hover, #chatOpenBtn.has-unread { border-color: #f5d292; background: rgba(40, 36, 44, 0.82); }
#chatOpenBtn .chat-unread {
  position: absolute; top: -5px; right: -7px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 999px;
  display: grid; place-items: center; background: #d8486b; color: #fff; border: 1.5px solid rgba(18, 22, 34, 0.9);
  font: 700 11px/1 'DM Sans', sans-serif; font-variant-numeric: tabular-nums;
}
#chatOpenBtn .chat-unread[hidden] { display: none; }
#chatOpenBtn .chat-unread.pop { animation: chatUnreadPop .32s ease-out; }
@keyframes chatUnreadPop { 45% { transform: scale(1.35); } }
@media (prefers-reduced-motion: reduce) { #chatOpenBtn .chat-unread.pop { animation: none; } }
#rpgChatBox.closed { width: auto; }
#rpgChatBox.closed > :not(#chatOpenBtn) { display: none !important; }
#rpgChatBox.closed #chatOpenBtn { display: grid; }

#minigameHud {
  position: fixed; top: 64px; left: 50%; transform: translateX(-50%); z-index: 33;
  min-width: 250px; max-width: min(460px, calc(100vw - 32px)); padding: 9px 16px;
  border-radius: 14px; background: rgba(18, 22, 34, 0.78);
  border: 1px solid rgba(245, 210, 146, 0.48); color: #fff8ee;
  font: 600 13px 'DM Sans', sans-serif; text-align: center;
  box-shadow: 0 12px 28px rgba(0,0,0,0.34); backdrop-filter: blur(12px); pointer-events: auto;
}
#minigameHud[hidden] { display: none !important; }
#minigameHud .mg-title { font-family: 'Cinzel', serif; font-size: 10.5px; letter-spacing: .15em; color: #f5d292; display: block; margin-bottom: 3px; }
#minigameHud .mg-bar { height: 7px; border-radius: 9px; background: rgba(255,255,255,0.14); overflow: hidden; margin-top: 6px; }
#minigameHud .mg-bar i { display: block; height: 100%; background: linear-gradient(90deg, #ff7f9e, #f5d292); transition: width .18s; }

#teaCardBanner {
  position: fixed; top: 68px; left: 50%; transform: translateX(-50%); z-index: 34;
  width: min(450px, calc(100vw - 28px)); padding: 14px 18px 13px; border-radius: 16px;
  background: rgba(20, 24, 36, 0.88); border: 1px solid rgba(245, 210, 146, 0.45);
  color: #f9f3ff; font-family: 'DM Sans', sans-serif; box-shadow: 0 16px 40px rgba(0,0,0,0.42);
  backdrop-filter: blur(14px); pointer-events: auto;
}
#teaCardBanner[hidden] { display: none !important; }
#teaCardBanner .tc-head { display: flex; justify-content: space-between; align-items: center; font-size: 11px; letter-spacing: .12em; color: #f5d292; text-transform: uppercase; margin-bottom: 6px; }
#teaCardBanner .tc-q { font-size: 15px; font-weight: 600; line-height: 1.42; margin: 0 0 10px; color: #fff; }
#teaCardBanner .tc-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 8px; }
#teaCardBanner .tc-opt { padding: 8px 10px; border-radius: 11px; border: 1px solid rgba(214,178,255,0.32); background: rgba(255,255,255,0.06); color: #f6ecf9; font: 500 12.5px/1.3 'DM Sans', sans-serif; cursor: pointer; text-align: left; }
#teaCardBanner .tc-opt:hover { border-color: #f5d292; background: rgba(245,210,146,0.12); }
#teaCardBanner .tc-picks { font-size: 12px; color: #c9f0ff; margin-bottom: 8px; min-height: 16px; }
#teaCardBanner .tc-actions { display: flex; gap: 7px; justify-content: flex-end; }
#teaCardBanner .tc-btn { padding: 5px 11px; border-radius: 9px; border: 1px solid rgba(245,210,146,0.42); background: rgba(245,210,146,0.12); color: #f5d292; font: 600 11.5px 'DM Sans', sans-serif; cursor: pointer; }
#teaCardBanner .tc-btn.ghost { border-color: rgba(255,255,255,0.2); color: #d8ccee; background: transparent; }

@media (max-width: 720px) {
  #rpgChatBox { left: 10px; bottom: 10px; width: min(230px, calc(100vw - 135px)); }
  #rpgChatBox.typing, #rpgChatBox.expanded { width: min(330px, calc(100vw - 20px)); }
  #chatDock .chat-key { display: none; }
  #rpgChatBox:not(.typing):not(.expanded) #rpgChatWrap { display: none; }
  #rpgChatFeed { max-height: 175px; }
  #rpgChatBox.expanded #rpgChatFeed { max-height: 260px; }
  #chatPicker .cp-emoji-grid { grid-template-columns: repeat(7, 1fr); }
  #emoteBar button { width: 28px; height: 28px; min-height: 28px; font-size: 13px; }
  #emoteBar button small { display: none; }
}
`;

const ALL_WALK_PTS = [
  ...PATH_SAMPLES.left.pts,
  ...PATH_SAMPLES.right.pts,
  ...PATH_SAMPLES.bridge.pts,
  ...PATH_SAMPLES.northSpur.pts
];

function seededRng(seed) {
  let s = seed >>> 0 || 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createHangout(ctx) {
  const { scene, camera, player, fx, combat, progress, net } = ctx;

  const styleEl = document.createElement('style');
  styleEl.textContent = HANGOUT_CSS;
  document.head.appendChild(styleEl);

  // 1. Local overhead speech bubble
  const localBubble = document.createElement('div');
  localBubble.className = 'rpg-chat-bubble';
  localBubble.hidden = true;
  document.body.appendChild(localBubble);
  let localBubbleTimer = 0;
  const MAX_CHAT_HISTORY = 200;
  const MAX_SHARED_CHAT = 120;
  const chatHistory = []; // [{ id, from, text, sticker, ts, self }]
  let roomKey = String(ctx.initialRoomCode || '').trim().toUpperCase() || 'SOLO';
  const storageKeyFor = (rk) => `hir_chat_v1_${rk || 'SOLO'}`;

  // 2. Bigger Scrollable Bottom-Left RPG Chat Box + Emoji/Sticker Picker + Emote Pill Bar
  const chatBox = document.createElement('div');
  chatBox.id = 'rpgChatBox';

  const chatWrap = document.createElement('div');
  chatWrap.id = 'rpgChatWrap';
  chatWrap.hidden = true;

  const chatHead = document.createElement('div');
  chatHead.id = 'rpgChatHead';
  chatHead.innerHTML = `
    <span class="chat-meta"><span id="rpgChatRoomLabel">Room Chat</span><span class="chat-count" id="rpgChatCount">0</span></span>
    <button type="button" id="rpgChatHeadToggle" title="Expand / Collapse chat history">⤢ Bigger</button>`;
  chatWrap.appendChild(chatHead);

  const chatFeed = document.createElement('div');
  chatFeed.id = 'rpgChatFeed';
  chatWrap.appendChild(chatFeed);
  chatBox.appendChild(chatWrap);

  const chatPicker = document.createElement('div');
  chatPicker.id = 'chatPicker';
  chatPicker.hidden = true;
  chatPicker.innerHTML = `
    <div class="cp-tabs">
      <button type="button" class="cp-tab active" data-cp-tab="emoji">😊 Emojis</button>
      <button type="button" class="cp-tab" data-cp-tab="sticker">🌸 Cute Stickers</button>
    </div>
    <div class="cp-grid cp-emoji-grid" id="cpEmojiGrid">
      ${GENERAL_EMOJIS.map((em) => `<button type="button" class="cp-emoji-btn" data-emoji="${em}">${em}</button>`).join('')}
    </div>
    <div class="cp-grid cp-sticker-grid" id="cpStickerGrid" hidden>
      ${CHAT_STICKERS.map((s) => `<button type="button" class="cp-sticker-btn" data-sticker="${s.id}" title="${s.label}">${s.svg}<span>${s.label}</span></button>`).join('')}
    </div>`;
  chatBox.appendChild(chatPicker);

  const emoteBar = document.createElement('div');
  emoteBar.id = 'emoteBar';
  emoteBar.hidden = true;
  emoteBar.innerHTML = EMOTES.map(
    (e) => `<button type="button" data-emote="${e.id}" title="${e.label} (${e.key})">${e.icon}<small>${e.key}</small></button>`
  ).join('');
  chatBox.appendChild(emoteBar);

  const chatDock = document.createElement('form');
  chatDock.id = 'chatDock';
  chatDock.innerHTML = `
    <span class="chat-key">↵</span>
    <input id="chatInput" type="text" maxlength="160" placeholder="Press Enter to chat" autocomplete="off" />
    <button type="button" id="togglePickerBtn" title="Emojis &amp; Cute Stickers">😊</button>
    <button type="button" id="toggleEmotesBtn" title="3D Character Emotes &amp; Sit (1–6, N)">✨</button>
    <button type="button" id="expandChatBtn" title="Expand / Collapse chat history">⤢</button>
    <button type="button" id="closeChatBtn" title="Close chat (new messages are counted)" aria-label="Close chat">✕</button>`;
  chatBox.appendChild(chatDock);
  if (matchMedia('(pointer: coarse)').matches) chatDock.querySelector('#chatInput').placeholder = 'Chat…';

  const chatOpenBtn = document.createElement('button');
  chatOpenBtn.id = 'chatOpenBtn';
  chatOpenBtn.type = 'button';
  chatOpenBtn.innerHTML = '💬<span class="chat-unread" hidden></span>';
  chatBox.appendChild(chatOpenBtn);
  document.body.appendChild(chatBox);

  // Keep mouse wheel scrolling & clicking inside chat/picker from zooming or rotating the 3D camera
  [chatWrap, chatPicker, emoteBar, chatDock, chatOpenBtn].forEach((el) => {
    el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
  });

  let chatDimTimer = null;
  let chatFocusTimer = null;
  let chatFocused = false;
  let chatExpanded = false;
  // Closed chat: when it was closed (0 = open; kept for the next visit) and which messages came in since
  const CLOSED_KEY = 'hir_chat_closed_at';
  let chatClosedAt = 0;
  try {
    chatClosedAt = Number(localStorage.getItem(CLOSED_KEY)) || 0;
  } catch {
    // storage unavailable: the chat simply starts open
  }
  const unread = new Set();

  function renderUnread() {
    const badge = chatOpenBtn.querySelector('.chat-unread');
    const n = unread.size;
    const text = n > 99 ? '99+' : String(n);
    if (n && badge.textContent !== text) {
      badge.classList.remove('pop');
      void badge.offsetWidth; // restart the little pop
      badge.classList.add('pop');
    }
    badge.textContent = text;
    badge.hidden = !n;
    chatOpenBtn.classList.toggle('has-unread', n > 0);
    chatOpenBtn.title = n ? `Open chat · ${n} unread` : 'Open chat (Enter)';
    chatOpenBtn.setAttribute('aria-label', n ? `Open chat, ${n} unread message${n > 1 ? 's' : ''}` : 'Open chat');
  }
  function countUnread(id) {
    if (!chatClosedAt) return;
    unread.add(id);
    renderUnread();
  }
  function setChatClosed(on) {
    if (on) {
      closeChat();
      setChatExpanded(false);
      emoteBar.hidden = true;
      toggleEmotesBtn.classList.remove('open');
    }
    chatClosedAt = on ? Date.now() : 0;
    unread.clear();
    try {
      if (on) localStorage.setItem(CLOSED_KEY, String(chatClosedAt));
      else localStorage.removeItem(CLOSED_KEY);
    } catch {
      // not remembered, still works for this visit
    }
    chatBox.classList.toggle('closed', on);
    renderUnread();
    if (!on) renderChatFeed(true);
  }

  // 3. Mini-game & Boss HUD banner
  const mgHud = document.createElement('div');
  mgHud.id = 'minigameHud';
  mgHud.hidden = true;
  document.body.appendChild(mgHud);

  // 4. Tea & Talk Card Banner
  const teaBanner = document.createElement('div');
  teaBanner.id = 'teaCardBanner';
  teaBanner.hidden = true;
  document.body.appendChild(teaBanner);

  const chatInput = chatDock.querySelector('#chatInput');
  const _projV = new T.Vector3();
  const _handPos = new T.Vector3();
  const _dummy = new T.Object3D();
  const _goldCol = new T.Color('#ffe082');
  const _cyanCol = new T.Color('#8be9fd');
  const _tmpCol = new T.Color();

  function showLocalBubble(text, duration = 7.5) {
    const clean = String(text || '').trim().slice(0, 160);
    if (!clean) return;
    localBubble.classList.remove('sticker-bubble');
    localBubble.textContent = clean;
    localBubble.hidden = false;
    localBubbleTimer = duration;
  }

  function showLocalSticker(stickerId, duration = 6.5) {
    const st = getStickerById(stickerId);
    if (!st) return;
    localBubble.classList.add('sticker-bubble');
    localBubble.innerHTML = renderStickerHtml(st.id, 74);
    localBubble.hidden = false;
    localBubbleTimer = duration;
  }

  function formatTs(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function saveRoomChat() {
    try {
      const compact = chatHistory.slice(-MAX_CHAT_HISTORY).map((m) => ({
        id: m.id,
        from: m.from,
        text: m.text || '',
        sticker: m.sticker || '',
        ts: m.ts || 0,
        self: !!m.self
      }));
      localStorage.setItem(storageKeyFor(roomKey), JSON.stringify(compact));
    } catch {
      // storage full or unavailable
    }
  }

  function syncRoomChatToNet() {
    if (!net?.connected) return;
    const compact = chatHistory.slice(-MAX_SHARED_CHAT).map((m) => ({
      id: m.id,
      from: m.from,
      text: m.text || '',
      sticker: m.sticker || '',
      ts: m.ts || 0
    }));
    net.sendShared?.('chatLog', compact);
  }

  function loadRoomChat() {
    chatHistory.length = 0;
    try {
      const raw = JSON.parse(localStorage.getItem(storageKeyFor(roomKey)) || '[]');
      if (Array.isArray(raw)) {
        raw.slice(-MAX_CHAT_HISTORY).forEach((m) => {
          if (!m || (!m.text && !m.sticker)) return;
          chatHistory.push({
            id: m.id || `${m.ts || 0}_${Math.random().toString(36).slice(2, 6)}`,
            from: String(m.from || 'Traveler').slice(0, 24),
            text: String(m.text || '').slice(0, 160),
            sticker: m.sticker && getStickerById(m.sticker) ? m.sticker : '',
            ts: Number(m.ts) || 0,
            self: !!m.self
          });
        });
      }
    } catch {
      // fresh room chat
    }
    // messages that came in while the chat was closed on an earlier visit
    unread.clear();
    if (chatClosedAt) chatHistory.forEach((m) => !m.self && m.ts > chatClosedAt && unread.add(m.id));
    renderUnread();
    renderChatFeed(true);
  }

  function renderChatFeed(forceBottom = false) {
    const nearBottom = forceBottom || chatFeed.scrollHeight - chatFeed.scrollTop - chatFeed.clientHeight < 48;
    const roomLabelEl = chatHead.querySelector('#rpgChatRoomLabel');
    const countEl = chatHead.querySelector('#rpgChatCount');
    if (roomLabelEl) roomLabelEl.textContent = roomKey === 'SOLO' ? 'Garden Chat' : `Room ${roomKey}`;
    if (countEl) countEl.textContent = `${chatHistory.length}`;

    chatWrap.hidden = chatHistory.length === 0 && !chatExpanded;
    chatFeed.innerHTML = chatHistory
      .map((m) => {
        const tsHtml = m.ts ? `<span class="chat-ts">${formatTs(m.ts)}</span>` : '';
        if (m.sticker && getStickerById(m.sticker)) {
          return `<div class="chat-line is-sticker ${m.self ? 'self' : 'partner'}"><span class="chat-st-head">${tsHtml}<b>${escapeHtml(m.from)}</b></span>${renderStickerHtml(m.sticker, 64)}</div>`;
        }
        return `<div class="chat-line ${m.self ? 'self' : 'partner'}">${tsHtml}<b>${escapeHtml(m.from)}:</b>${escapeHtml(m.text)}</div>`;
      })
      .join('');

    if (nearBottom) {
      chatFeed.scrollTop = chatFeed.scrollHeight;
    }
    chatWrap.classList.remove('dimmed');
    clearTimeout(chatDimTimer);
    chatDimTimer = setTimeout(() => {
      if (!chatExpanded && !chatFocused) chatWrap.classList.add('dimmed');
    }, 12000);
  }

  function pushChat(from, text, self = false, { sticker = '', id = '', ts = Date.now(), sync = false } = {}) {
    const cleanId = id || `${ts}_${Math.random().toString(36).slice(2, 7)}`;
    if (!self) countUnread(cleanId);
    if (chatHistory.some((m) => m.id === cleanId)) return;
    chatHistory.push({
      id: cleanId,
      from: String(from || 'Traveler').slice(0, 24),
      text: String(text || '').slice(0, 160),
      sticker: sticker && getStickerById(sticker) ? sticker : '',
      ts,
      self
    });
    while (chatHistory.length > MAX_CHAT_HISTORY) chatHistory.shift();
    saveRoomChat();
    renderChatFeed(self);
    if (sync) syncRoomChatToNet();
    ctx.onRefreshHud?.();
  }

  function applySharedChat(list) {
    if (!Array.isArray(list) || !list.length) return;
    const myName = (ctx.getMyName?.() || '').toLowerCase();
    let changed = false;
    for (const m of list) {
      if (!m || (!m.text && !m.sticker)) continue;
      const cid = m.id || `${m.ts || 0}_${m.from || ''}_${(m.text || m.sticker || '').slice(0, 16)}`;
      if (chatHistory.some((e) => e.id === cid)) continue;
      const stId = m.sticker && getStickerById(m.sticker) ? m.sticker : '';
      if (!stId && !m.text) continue;
      chatHistory.push({
        id: cid,
        from: String(m.from || 'Traveler').slice(0, 24),
        text: String(m.text || '').slice(0, 160),
        sticker: stId,
        ts: Number(m.ts) || Date.now(),
        self: !!myName && String(m.from || '').toLowerCase() === myName
      });
      const added = chatHistory[chatHistory.length - 1];
      if (!added.self && added.ts > chatClosedAt) countUnread(cid);
      changed = true;
    }
    if (!changed) return;
    chatHistory.sort((a, b) => (a.ts || 0) - (b.ts || 0));
    while (chatHistory.length > MAX_CHAT_HISTORY) chatHistory.shift();
    saveRoomChat();
    renderChatFeed(false);
    ctx.onRefreshHud?.();
  }

  function setRoom(code) {
    const next = String(code || '').trim().toUpperCase() || 'SOLO';
    if (next === roomKey) return;
    roomKey = next;
    loadRoomChat();
    ctx.onRefreshHud?.();
  }

  function sendSticker(stickerId) {
    const st = getStickerById(stickerId);
    if (!st) return;
    const myName = ctx.getMyName();
    const ts = Date.now();
    const id = `${ts}_${Math.random().toString(36).slice(2, 7)}`;
    showLocalSticker(st.id);
    pushChat(myName, '', true, { sticker: st.id, id, ts, sync: true });
    ctx.getAvatarApi?.()?.setExpression?.('happy', 2.4);
    ctx.chime([659.25, 880]);
    net.sendEvent('chat', { sticker: st.id, name: myName, id, ts });
  }

  function sendChatMessage(raw) {
    const text = String(raw || '').trim().slice(0, 160);
    if (!text) return;
    const cmd = text.toLowerCase();
    // Hidden sky-show & world-cataclysm commands: never shown in chat history or bubbles
    if (cmd.startsWith('/')) {
      const [word, ...rest] = text.slice(1).split(/\s+/);
      const key = (word || '').toLowerCase();
      if (CATACLYSM_COMMANDS.has(key)) {
        const localOnly = rest.some((r) => r.toLowerCase() === 'local');
        ctx.onCataclysm?.(true, !localOnly);
        return;
      }
      if (RESTORE_COMMANDS.has(key)) {
        const localOnly = rest.some((r) => r.toLowerCase() === 'local');
        ctx.onCataclysm?.(false, !localOnly);
        return;
      }
      const show = SKY_COMMANDS[key];
      if (show) {
        ctx.onSecretShow?.(show, true, rest.join(' '));
        return;
      }
    }
    const myName = ctx.getMyName();
    const ts = Date.now();
    const id = `${ts}_${Math.random().toString(36).slice(2, 7)}`;
    showLocalBubble(text);
    pushChat(myName, text, true, { id, ts, sync: true });
    ctx.getAvatarApi?.()?.setExpression?.('happy', 2.4);
    ctx.chime([587.33, 783.99]);
    net.sendEvent('chat', { text, name: myName, id, ts });
  }

  function setChatExpanded(exp) {
    chatExpanded = !!exp;
    chatBox.classList.toggle('expanded', chatExpanded);
    expandChatBtn.classList.toggle('open', chatExpanded);
    expandChatBtn.textContent = chatExpanded ? '⤡' : '⤢';
    const headBtn = chatHead.querySelector('#rpgChatHeadToggle');
    if (headBtn) headBtn.textContent = chatExpanded ? '⤡ Compact' : '⤢ Bigger';
    chatWrap.hidden = chatHistory.length === 0 && !chatExpanded;
    if (chatExpanded) {
      chatWrap.classList.remove('dimmed');
      requestAnimationFrame(() => { chatFeed.scrollTop = chatFeed.scrollHeight; });
    }
  }

  function openChat() {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    if (chatClosedAt) setChatClosed(false);
    chatFocused = true;
    chatBox.classList.add('typing');
    chatWrap.classList.remove('dimmed');
    clearTimeout(chatFocusTimer);
    chatFocusTimer = setTimeout(() => {
      if (chatFocused) chatInput.focus();
    }, 10);
  }
  function closeChat() {
    clearTimeout(chatFocusTimer);
    chatFocused = false;
    chatBox.classList.remove('typing');
    chatBox.classList.remove('picker-open');
    chatPicker.hidden = true;
    togglePickerBtn.classList.remove('open');
    chatInput.blur();
  }

  chatInput.addEventListener('focus', () => {
    chatFocused = true;
    chatBox.classList.add('typing');
    chatWrap.classList.remove('dimmed');
  });
  chatInput.addEventListener('blur', () => {
    setTimeout(() => {
      if (document.activeElement === chatInput) return;
      chatFocused = false;
      chatBox.classList.remove('typing');
    }, 120);
  });

  chatDock.addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatMessage(chatInput.value);
    chatInput.value = '';
    closeChat();
  });

  const togglePickerBtn = chatDock.querySelector('#togglePickerBtn');
  const toggleEmotesBtn = chatDock.querySelector('#toggleEmotesBtn');
  const expandChatBtn = chatDock.querySelector('#expandChatBtn');
  const cpEmojiGrid = chatPicker.querySelector('#cpEmojiGrid');
  const cpStickerGrid = chatPicker.querySelector('#cpStickerGrid');

  togglePickerBtn.onclick = () => {
    const opening = chatPicker.hidden;
    chatPicker.hidden = !opening;
    chatBox.classList.toggle('picker-open', opening);
    togglePickerBtn.classList.toggle('open', opening);
    if (opening) {
      emoteBar.hidden = true;
      toggleEmotesBtn.classList.remove('open');
      if (document.pointerLockElement) document.exitPointerLock?.();
    }
  };
  toggleEmotesBtn.onclick = () => {
    const opening = emoteBar.hidden;
    emoteBar.hidden = !opening;
    toggleEmotesBtn.classList.toggle('open', opening);
    if (opening) {
      chatPicker.hidden = true;
      chatBox.classList.remove('picker-open');
      togglePickerBtn.classList.remove('open');
    }
  };
  chatDock.querySelector('#closeChatBtn').onclick = () => setChatClosed(true);
  chatOpenBtn.onclick = () => setChatClosed(false);
  chatBox.classList.toggle('closed', chatClosedAt > 0);
  expandChatBtn.onclick = () => setChatExpanded(!chatExpanded);
  chatHead.querySelector('#rpgChatHeadToggle').onclick = () => setChatExpanded(!chatExpanded);

  chatPicker.querySelectorAll('[data-cp-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const which = tabBtn.dataset.cpTab;
      chatPicker.querySelectorAll('[data-cp-tab]').forEach((b) => b.classList.toggle('active', b === tabBtn));
      cpEmojiGrid.hidden = which !== 'emoji';
      cpStickerGrid.hidden = which !== 'sticker';
    });
  });

  cpEmojiGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-emoji]');
    if (!btn) return;
    const em = btn.dataset.emoji;
    const start = chatInput.selectionStart ?? chatInput.value.length;
    const end = chatInput.selectionEnd ?? chatInput.value.length;
    const nextVal = (chatInput.value.slice(0, start) + em + chatInput.value.slice(end)).slice(0, 160);
    chatInput.value = nextVal;
    chatInput.focus();
    const pos = Math.min(nextVal.length, start + em.length);
    chatInput.setSelectionRange?.(pos, pos);
  });

  cpStickerGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sticker]');
    if (!btn) return;
    sendSticker(btn.dataset.sticker);
    chatPicker.hidden = true;
    chatBox.classList.remove('picker-open');
    togglePickerBtn.classList.remove('open');
  });

  // Load saved chat history for the initial room right away
  loadRoomChat();

  function triggerEmote(id, announce = true, style = null) {
    const av = ctx.getAvatarApi?.();
    av?.setEmote?.(id, undefined, style);
    if (id === 'wave') ctx.chime([523.25, 659.25]);
    else if (id === 'cheer') {
      ctx.chime([523.25, 659.25, 783.99, 1046.5]);
      fx.burst(player.position.x, player.position.y + 1.5, player.position.z, {
        count: 26,
        colors: ['#ffd27a', '#ffb3d6', '#c9f0ff'],
        speed: 2.6,
        up: 2.4,
        life: 0.9,
        size: 0.24
      });
    } else if (id === 'dance') ctx.chime([440, 554.37, 659.25]);
    else if (id === 'laugh') ctx.chime([659.25, 783.99, 659.25]);
    else if (id === 'sparkler') ctx.chime([783.99, 987.77, 1174.66]);
    else if (id === 'sit') ctx.chime([392, 493.88]);
    else if (id === 'bow') {
      ctx.chime([392, 523.25]);
      myBowAt = performance.now() / 1000;
      checkMutualBow();
    }

    updateEmoteButtons();
    if (announce) net.sendEvent('emote', style ? { id, style } : { id });
  }

  // Bowing to each other: both players bow within a few seconds while close by.
  // Each client detects it on its own, so both see the moment.
  let myBowAt = -1e9;
  let partnerBowAt = -1e9;
  let lastMutualBowAt = -1e9;
  let lastBowXpAt = -1e9;
  function checkMutualBow() {
    const now = performance.now() / 1000;
    if (Math.abs(myBowAt - partnerBowAt) > MUTUAL_BOW_WINDOW || now - lastMutualBowAt < 6) return;
    const p = ctx.getPartner();
    if (!p) return;
    const dx = p.position.x - player.position.x;
    const dz = p.position.z - player.position.z;
    if (Math.hypot(dx, dz) > MUTUAL_BOW_RANGE) return;
    lastMutualBowAt = now;
    const mx = (p.position.x + player.position.x) / 2;
    const mz = (p.position.z + player.position.z) / 2;
    // let the bows reach their lowest point before the petals rise
    setTimeout(() => {
      fx.ring(mx, player.position.y + 0.25, mz, 1.3, { colors: ['#ffd27a', '#ffb3d6', '#fff2cc'], count: 54 });
      fx.burst(mx, player.position.y + 1.4, mz, { count: 22, colors: ['#ffc6dc', '#fff2cc'], speed: 1.2, up: 1.6, life: 1.4, size: 0.16 });
      ctx.chime([523.25, 659.25, 783.99]);
      ctx.toast(`🙇 You and ${ctx.getPartnerName()} bowed to each other`, 2800);
      if (now - lastBowXpAt > 60) {
        lastBowXpAt = now;
        progress.addXp(5, 'A gracious bow');
      }
    }, 450);
  }

  function updateEmoteButtons() {
    const cur = ctx.getAvatarApi?.()?.activeEmote || null;
    emoteBar.querySelectorAll('[data-emote]').forEach((b) => {
      b.classList.toggle('active', b.dataset.emote === cur);
    });
  }

  emoteBar.querySelectorAll('[data-emote]').forEach((b) => {
    b.addEventListener('click', () => triggerEmote(b.dataset.emote, true));
  });

  // ============================================================================
  // TEA & TALK SYNCED DECK
  // ============================================================================
  let activeTeaCard = null; // { deckKey, idx, picks: { [name]: choice } }
  const deckIndices = { icebreakers: -1, wyr: -1, chaotic: -1, deep: -1 };

  function renderTeaBanner() {
    if (!activeTeaCard) {
      teaBanner.hidden = true;
      return;
    }
    const deck = TEA_DECKS[activeTeaCard.deckKey] || TEA_DECKS.icebreakers;
    const card = deck.cards[activeTeaCard.idx % deck.cards.length];
    const picksEntries = Object.entries(activeTeaCard.picks || {});
    const picksHtml = picksEntries.length
      ? picksEntries.map(([who, ans]) => `<span><b>${escapeHtml(who)}:</b> ${escapeHtml(ans)}</span>`).join(' · ')
      : '';

    teaBanner.hidden = false;
    teaBanner.innerHTML = `
      <div class="tc-head">
        <span>${deck.label.replace(/^[^\p{L}]+/u, '')}</span>
        <button type="button" class="tc-btn ghost" id="tcCloseBtn" style="padding:2px 8px">×</button>
      </div>
      <p class="tc-q">${escapeHtml(card.q)}</p>
      ${
        card.a && card.b
          ? `<div class="tc-opts">
               <button type="button" class="tc-opt" data-pick="A"><b>A.</b> ${escapeHtml(card.a)}</button>
               <button type="button" class="tc-opt" data-pick="B"><b>B.</b> ${escapeHtml(card.b)}</button>
             </div>`
          : ''
      }
      <div class="tc-picks">${picksHtml}</div>
      <div class="tc-actions">
        <button type="button" class="tc-btn ghost" id="tcReplyBtn">💬 Type answer</button>
        <button type="button" class="tc-btn" id="tcNextBtn">Next card ↻</button>
      </div>`;

    teaBanner.querySelector('#tcCloseBtn').onclick = () => {
      activeTeaCard = null;
      teaBanner.hidden = true;
    };
    teaBanner.querySelector('#tcReplyBtn').onclick = () => openChat();
    teaBanner.querySelector('#tcNextBtn').onclick = () => drawTeaCard(activeTeaCard.deckKey, true);
    teaBanner.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.onclick = () => {
        const choiceLabel = btn.dataset.pick === 'A' ? `A (${card.a})` : `B (${card.b})`;
        const myName = ctx.getMyName();
        activeTeaCard.picks[myName] = btn.dataset.pick;
        showLocalBubble(`I pick ${choiceLabel}!`, 6.5);
        ctx.chime([523.25, 659.25]);
        net.sendEvent('teaPick', { who: myName, pick: btn.dataset.pick, text: `I pick ${choiceLabel}!` });
        renderTeaBanner();
      };
    });
  }

  function drawTeaCard(deckKey = 'icebreakers', broadcast = true, forcedIdx = null) {
    const deck = TEA_DECKS[deckKey] || TEA_DECKS.icebreakers;
    const nextIdx =
      forcedIdx !== null
        ? forcedIdx
        : (deckIndices[deckKey] + 1 + Math.floor(Math.random() * 2)) % deck.cards.length;
    deckIndices[deckKey] = nextIdx;
    activeTeaCard = { deckKey, idx: nextIdx, picks: {} };
    ctx.chime([440, 554.37, 659.25]);
    renderTeaBanner();
    if (broadcast) net.sendEvent('teaCard', { deckKey, idx: nextIdx });
  }

  // ============================================================================
  // MINI-GAME 1: STARFALL CATCH (18 glowing orbs in 1 InstancedMesh!)
  // ============================================================================
  const starGeo = new T.OctahedronGeometry(0.24, 1);
  const starMat = new T.MeshStandardMaterial({
    color: '#fff4c2',
    emissive: new T.Color('#ffd27a'),
    emissiveIntensity: 0.75,
    roughness: 0.25
  });
  const starMesh = new T.InstancedMesh(starGeo, starMat, STAR_COUNT);
  starMesh.count = 0;
  starMesh.frustumCulled = false;
  starMesh.layers.set(1);
  scene.add(starMesh);

  let starGame = null; // { timeLeft, myScore, partnerScore, orbs: [{id,x,yBase,z,taken,gold}] }

  function spawnStarOrbs(seed) {
    const rng = seededRng(seed);
    const orbs = [];
    const stride = Math.max(1, Math.floor(ALL_WALK_PTS.length / STAR_COUNT));
    for (let i = 0; i < STAR_COUNT; i++) {
      const pt = ALL_WALK_PTS[(i * stride + Math.floor(rng() * stride)) % ALL_WALK_PTS.length];
      const gold = i % 4 === 0;
      const airLift = gold ? 1.55 + rng() * 0.75 : 0.65 + rng() * 0.45;
      const x = pt.x + (rng() - 0.5) * 1.1;
      const z = pt.z + (rng() - 0.5) * 1.1;
      orbs.push({
        id: i,
        x,
        z,
        yBase: ctx.getWalkable(x, z) + airLift,
        taken: false,
        gold
      });
    }
    return orbs;
  }

  function startStarfall(seed = (Date.now() & 0xffffff) || 777, broadcast = true) {
    raceGame = null;
    ringMesh.visible = nextRingMesh.visible = false;
    starGame = {
      seed,
      timeLeft: 60,
      myScore: 0,
      partnerScore: 0,
      orbs: spawnStarOrbs(seed)
    };
    ctx.banner('Catch the stars', 'Gold stars up high count double');
    ctx.chime([523.25, 659.25, 783.99, 1046.5]);
    if (broadcast) net.sendEvent('starStart', { seed });
  }

  // ============================================================================
  // MINI-GAME 2: SKY-RING PARKOUR TIME TRIAL (2 lightweight torus meshes!)
  // ============================================================================
  const ringGeo = new T.TorusGeometry(1.05, 0.075, 10, 32);
  const ringMat = new T.MeshStandardMaterial({
    color: '#ffe082',
    emissive: new T.Color('#ffbe55'),
    emissiveIntensity: 0.85,
    roughness: 0.3
  });
  const nextRingMat = new T.MeshBasicMaterial({
    color: '#9fe8ff',
    transparent: true,
    opacity: 0.38
  });
  const ringMesh = new T.Mesh(ringGeo, ringMat);
  const nextRingMesh = new T.Mesh(ringGeo, nextRingMat);
  ringMesh.visible = false;
  nextRingMesh.visible = false;
  ringMesh.layers.set(1);
  nextRingMesh.layers.set(1);
  scene.add(ringMesh, nextRingMesh);

  let raceGame = null; // { gateIdx, elapsed, partnerBest }

  function placeRaceRings() {
    if (!raceGame || raceGame.gateIdx >= PARKOUR_GATES.length) {
      ringMesh.visible = false;
      nextRingMesh.visible = false;
      return;
    }
    const g = PARKOUR_GATES[raceGame.gateIdx];
    const gy = ctx.getWalkable(g.x, g.z) + g.h;
    ringMesh.position.set(g.x, gy, g.z);
    const nx = raceGame.gateIdx + 1 < PARKOUR_GATES.length ? PARKOUR_GATES[raceGame.gateIdx + 1] : null;
    if (nx) {
      ringMesh.lookAt(nx.x, gy, nx.z);
      nextRingMesh.position.set(nx.x, ctx.getWalkable(nx.x, nx.z) + nx.h, nx.z);
      nextRingMesh.lookAt(g.x, gy, g.z);
      nextRingMesh.visible = true;
    } else {
      ringMesh.rotation.set(0, 0, 0);
      nextRingMesh.visible = false;
    }
    ringMesh.visible = true;
  }

  function startParkourRace(broadcast = true) {
    starGame = null;
    starMesh.count = 0;
    raceGame = { gateIdx: 0, elapsed: 0, partnerTime: null };
    // Teleport near Lantern Gate start line so race begins cleanly!
    const g0 = PARKOUR_GATES[0];
    player.position.set(g0.x, ctx.getWalkable(g0.x, g0.z + 2.2), g0.z + 2.2);
    player.rotation.y = Math.PI;
    placeRaceRings();
    ctx.banner('Sky ring race', 'Sprint, jump & glide through all 10 golden rings!');
    ctx.chime([440, 554.37, 659.25, 880]);
    if (broadcast) net.sendEvent('raceStart', {});
  }

  // ============================================================================
  // MINI-GAME 3: CO-OP GUARDIAN TRIAL (3 Waves + Frost Sovereign Boss!)
  // ============================================================================
  let trialState = null; // { wave: 1|2|3, announceCooldown }

  function spawnTrialWave(wave) {
    if (ctx.isGuest()) return;
    // Spawn around the open north-central plaza (0, -14.5) near Blossom Shrine approach
    const cx = 0.0;
    const cz = -14.8;
    if (wave === 1) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const p = ctx.findFree(cx + Math.cos(a) * 3.2, cz + Math.sin(a) * 3.2, 0.8);
        combat.spawnCustom({ x: p.x, z: p.z, hp: 5, scale: 1.0, trial: true });
      }
    } else if (wave === 2) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const p = ctx.findFree(cx + Math.cos(a) * 3.6, cz + Math.sin(a) * 3.6, 0.8);
        combat.spawnCustom({ x: p.x, z: p.z, hp: i < 2 ? 9 : 5, scale: i < 2 ? 1.38 : 1.0, trial: true });
      }
    } else if (wave === 3) {
      const bp = ctx.findFree(cx, cz - 1.2, 1.2);
      combat.spawnCustom({ x: bp.x, z: bp.z, hp: 32, scale: 2.25, boss: true, trial: true });
      for (const side of [-1, 1]) {
        const gp = ctx.findFree(cx + side * 3.2, cz + 1.0, 0.8);
        combat.spawnCustom({ x: gp.x, z: gp.z, hp: 7, scale: 1.2, trial: true });
      }
    }
  }

  function startGuardianTrial(broadcast = true) {
    trialState = { wave: 1, nextWaveDelay: 1.2, spawnedWave: 0 };
    ctx.banner('Guardian trial, wave 1 of 3', 'Head to the North Plaza (near the Shrine)!');
    ctx.chime([392, 493.88, 587.33, 783.99]);
    if (broadcast) net.sendEvent('trialStart', {});
  }

  // ============================================================================
  // NETWORK EVENT HANDLER
  // ============================================================================
  function handleNetEvent(type, p) {
    switch (type) {
      case 'chat':
        ctx.getPartner()?.setName(p.name);
        if (p.sticker && getStickerById(p.sticker)) {
          ctx.getPartner()?.showSticker?.(p.sticker);
          pushChat(p.name || ctx.getPartnerName(), '', false, {
            sticker: p.sticker,
            id: p.id || '',
            ts: Number(p.ts) || Date.now()
          });
          ctx.chime([659.25, 880]);
        } else {
          ctx.getPartner()?.showBubble(p.text);
          pushChat(p.name || ctx.getPartnerName(), p.text, false, {
            id: p.id || '',
            ts: Number(p.ts) || Date.now()
          });
          ctx.chime([523.25, 659.25]);
        }
        return true;
      case 'emote':
        ctx.getPartner()?.setEmote(p.id, p.style || null);
        if (p.id === 'bow') {
          partnerBowAt = performance.now() / 1000;
          checkMutualBow();
        }
        return true;
      case 'teaCard':
        drawTeaCard(p.deckKey, false, p.idx);
        return true;
      case 'teaPick':
        if (activeTeaCard) {
          activeTeaCard.picks[p.who || ctx.getPartnerName()] = p.pick;
          renderTeaBanner();
        }
        ctx.getPartner()?.showBubble(p.text);
        ctx.chime([523.25, 659.25]);
        return true;
      case 'starStart':
        startStarfall(p.seed, false);
        return true;
      case 'starGrab':
        if (starGame) {
          const orb = starGame.orbs[p.id];
          if (orb && !orb.taken) {
            orb.taken = true;
            fx.burst(orb.x, orb.yBase, orb.z, { count: 22, colors: ['#ffd27a', '#8be9fd'], speed: 2.5, up: 1.8, life: 0.7, size: 0.22 });
          }
          starGame.partnerScore = p.score || starGame.partnerScore + (orb?.gold ? 2 : 1);
        }
        return true;
      case 'raceStart':
        startParkourRace(false);
        return true;
      case 'raceFinish':
        if (raceGame) raceGame.partnerTime = p.time;
        ctx.toast(`🏁 ${p.name || ctx.getPartnerName()} finished the Sky-Ring Race in ${Number(p.time).toFixed(1)}s!`, 4500);
        ctx.chime([523.25, 659.25, 783.99, 1046.5]);
        return true;
      case 'trialStart':
        trialState = { wave: 1, nextWaveDelay: 1.2, spawnedWave: 0 };
        ctx.banner('Guardian trial, wave 1 of 3', 'Meet at the North Plaza!');
        return true;
      case 'trialWave':
        if (trialState) trialState.wave = p.wave;
        ctx.banner(`Guardian trial, wave ${p.wave} of 3`, p.wave === 3 ? 'The Frost Sovereign awakens!' : 'More Frost Sprites incoming!');
        return true;
      case 'trialWin':
        trialState = null;
        progress.addXp(90, 'Guardian Trial');
        ctx.banner('Guardian trial won', 'Victory over the Frost Sovereign! +90 XP');
        ctx.chime([523.25, 659.25, 783.99, 1046.5]);
        return true;
      default:
        return false;
    }
  }

  // ============================================================================
  // PER-FRAME UPDATE (Zero heap allocations in steady state!)
  // ============================================================================
  let sparkTimer = 0;

  function update(dt, t) {
    // 1. Local speech bubble screen projection
    if (localBubbleTimer > 0) {
      localBubbleTimer -= dt;
      if (localBubbleTimer <= 0) {
        localBubble.hidden = true;
      } else {
        _projV.set(player.position.x, player.position.y + 1.86, player.position.z).project(camera);
        if (_projV.z > 1 || Math.abs(_projV.x) > 1.2 || Math.abs(_projV.y) > 1.2) {
          localBubble.style.display = 'none';
        } else {
          const sx = (_projV.x * 0.5 + 0.5) * innerWidth;
          const sy = (-_projV.y * 0.5 + 0.5) * innerHeight;
          localBubble.style.display = '';
          localBubble.style.transform = `translate(-50%, -100%) translate(${sx}px, ${sy}px)`;
        }
      }
    }

    // 2. Golden sparkler hand particles (local + remote!)
    sparkTimer -= dt;
    if (sparkTimer <= 0) {
      sparkTimer = 0.055;
      const localAv = ctx.getAvatarApi?.();
      if (localAv?.activeEmote === 'sparkler') {
        localAv.getRightHandWorldPos(_handPos);
        fx.burst(_handPos.x, _handPos.y + 0.06, _handPos.z, {
          count: 4,
          colors: ['#fff6c8', '#ffd27a', '#ff9ec4'],
          speed: 1.5,
          up: 1.2,
          life: 0.42,
          size: 0.14
        });
      }
      const partAv = ctx.getPartner()?.avatar;
      if (partAv?.activeEmote === 'sparkler') {
        partAv.getRightHandWorldPos(_handPos);
        fx.burst(_handPos.x, _handPos.y + 0.06, _handPos.z, {
          count: 4,
          colors: ['#fff6c8', '#ffd27a', '#9fe8ff'],
          speed: 1.5,
          up: 1.2,
          life: 0.42,
          size: 0.14
        });
      }
      updateEmoteButtons();
    }

    // 3. Starfall Catch update
    if (starGame) {
      starGame.timeLeft -= dt;
      let idx = 0;
      for (let i = 0; i < starGame.orbs.length; i++) {
        const o = starGame.orbs[i];
        if (o.taken) continue;
        const bobY = o.yBase + Math.sin(t * 3.1 + o.id) * 0.16;
        // Pickup check
        if (Math.hypot(player.position.x - o.x, player.position.z - o.z) < 1.35 && Math.abs(player.position.y + 0.9 - bobY) < 1.35) {
          o.taken = true;
          const pts = o.gold ? 2 : 1;
          starGame.myScore += pts;
          progress.addXp(pts * 4, 'Starfall');
          ctx.chime(o.gold ? [783.99, 1046.5, 1318.5] : [659.25, 880]);
          fx.burst(o.x, bobY, o.z, { count: 24, colors: o.gold ? ['#ffd27a', '#fff8dc'] : ['#8be9fd', '#ffffff'], speed: 2.8, up: 2.0, life: 0.75, size: 0.24 });
          net.sendEvent('starGrab', { id: o.id, score: starGame.myScore });
          continue;
        }
        _dummy.position.set(o.x, bobY, o.z);
        _dummy.rotation.set(0, t * 2.2 + o.id, 0);
        _dummy.scale.setScalar(o.gold ? 1.28 : 0.92);
        _dummy.updateMatrix();
        starMesh.setMatrixAt(idx, _dummy.matrix);
        _tmpCol.copy(o.gold ? _goldCol : _cyanCol);
        starMesh.setColorAt(idx, _tmpCol);
        idx++;
      }
      starMesh.count = idx;
      starMesh.instanceMatrix.needsUpdate = true;
      if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;

      const secs = Math.max(0, Math.ceil(starGame.timeLeft));
      const pLabel = ctx.hasPartner() ? ` · ${escapeHtml(ctx.getPartnerName())}: ${starGame.partnerScore}` : '';
      mgHud.hidden = false;
      mgHud.innerHTML = `<span class="mg-title">Catch the stars: ${secs} s left</span>You: <b>${starGame.myScore}</b>${pLabel}`;

      if (starGame.timeLeft <= 0 || idx === 0) {
        const total = starGame.myScore + starGame.partnerScore;
        ctx.banner('All stars caught', `You caught ${starGame.myScore} points${ctx.hasPartner() ? `, together ${total}` : ''}!`);
        ctx.chime([523.25, 659.25, 783.99, 1046.5]);
        starGame = null;
        starMesh.count = 0;
        mgHud.hidden = true;
      }
      return;
    }

    // 4. Sky-Ring Parkour Race update
    if (raceGame) {
      raceGame.elapsed += dt;
      ringMesh.rotation.z = t * 1.8;
      const g = PARKOUR_GATES[raceGame.gateIdx];
      const gy = ctx.getWalkable(g.x, g.z) + g.h;
      const d = Math.hypot(player.position.x - g.x, player.position.z - g.z);
      if (d < 1.65 && Math.abs(player.position.y + 0.9 - gy) < 1.65) {
        fx.burst(g.x, gy, g.z, { count: 30, colors: ['#ffe082', '#ffffff', '#ffb3d6'], speed: 3.0, up: 2.0, life: 0.8, size: 0.25 });
        const note = 440 * Math.pow(1.06, raceGame.gateIdx * 2);
        ctx.chime([note, note * 1.25]);
        raceGame.gateIdx += 1;
        if (raceGame.gateIdx >= PARKOUR_GATES.length) {
          const finalTime = raceGame.elapsed;
          progress.addXp(55, 'Sky-Ring Race');
          ctx.banner('You reached the finish', `Time: ${finalTime.toFixed(1)}s, +55 XP`);
          net.sendEvent('raceFinish', { time: +finalTime.toFixed(2), name: ctx.getMyName() });
          raceGame = null;
          ringMesh.visible = false;
          nextRingMesh.visible = false;
          mgHud.hidden = true;
          return;
        }
        placeRaceRings();
      }
      mgHud.hidden = false;
      mgHud.innerHTML = `<span class="mg-title">Sky ring race</span>Gate <b>${raceGame.gateIdx + 1} / ${PARKOUR_GATES.length}</b> · ${raceGame.elapsed.toFixed(1)}s`;
      return;
    }

    // 5. Guardian Boss Trial update
    if (trialState) {
      if (!ctx.isGuest()) {
        if (trialState.spawnedWave < trialState.wave) {
          trialState.nextWaveDelay -= dt;
          if (trialState.nextWaveDelay <= 0) {
            trialState.spawnedWave = trialState.wave;
            spawnTrialWave(trialState.wave);
          }
        } else if (combat.trialCount() === 0) {
          if (trialState.wave < 3) {
            trialState.wave += 1;
            trialState.nextWaveDelay = 1.6;
            ctx.banner(
              `Guardian trial, wave ${trialState.wave} of 3`,
              trialState.wave === 3 ? 'The Giant Frost Sovereign appears!' : 'Wave cleared! Next wave incoming…'
            );
            ctx.chime([440, 554.37, 659.25]);
            net.sendEvent('trialWave', { wave: trialState.wave });
          } else {
            trialState = null;
            progress.addXp(90, 'Guardian Trial');
            fx.ring(player.position.x, player.position.y + 0.3, player.position.z, 3.2, { colors: ['#ffd27a', '#ffb3d6', '#9fe8ff'], count: 110 });
            ctx.banner('Guardian trial won', 'Victory over the Frost Sovereign! +90 XP');
            ctx.chime([523.25, 659.25, 783.99, 1046.5]);
            net.sendEvent('trialWin', {});
            mgHud.hidden = true;
            return;
          }
        }
      }

      const boss = combat.getBossInfo();
      mgHud.hidden = false;
      if (boss) {
        const pct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
        mgHud.innerHTML = `<span class="mg-title">The Frost Sovereign, last wave</span>HP ${boss.hp} / ${boss.maxHp}<div class="mg-bar"><i style="width:${pct}%"></i></div>`;
      } else {
        mgHud.innerHTML = `<span class="mg-title">Guardian trial, wave ${trialState.wave} of 3</span>Defeat the Frost Sprites in the North Plaza!`;
      }
      return;
    }

    if (!mgHud.hidden) mgHud.hidden = true;
  }

  function nearTeaHouse(px, pz) {
    return Math.hypot(px - HERO_SITES.teaHouse.x, pz - HERO_SITES.teaHouse.z) < 4.3;
  }

  return {
    chatHistory,
    get chatOpen() {
      return chatFocused;
    },
    openChat,
    closeChat,
    sendChatMessage,
    sendSticker,
    setRoom,
    applySharedChat,
    /** after a dropped connection: messages the other side may have missed */
    syncChat: () => chatHistory.length && syncRoomChatToNet(),
    triggerEmote,
    drawTeaCard,
    startStarfall,
    startParkourRace,
    startGuardianTrial,
    handleNetEvent,
    nearTeaHouse,
    onKeyDown(e) {
      if (chatFocused) {
        if (e.code === 'Escape') {
          closeChat();
          return true;
        }
        return false;
      }
      if (e.code === 'Enter') {
        openChat();
        return true;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const em = EMOTES.find((x) => emoteCode(x) === e.code);
        if (em) {
          if (e.repeat) return true; // holding the key must not restart the animation every frame
          triggerEmote(em.id, true);
          return true;
        }
      }
      return false;
    },
    update
  };
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
