// ============================================================================
// CHAT EMOJIS & CUTE ILLUSTRATED SVG STICKERS
//  - Curated general everyday emojis (faces, hands, reactions, hearts, cozy icons)
//  - 16 bespoke cute chibi SVG stickers (zero external URLs, instant render, XSS-safe ID lookup)
// ============================================================================

export const GENERAL_EMOJIS = [
  // Faces & expressions
  '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣',
  '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰',
  '😘', '😋', '😛', '😜', '🤪', '🧐', '🤓', '😎',
  '🤩', '🥳', '😏', '😒', '😔', '🥺', '😢', '😭',
  '😤', '😠', '🤯', '😳', '🥵', '🥶', '😱', '🤔',
  '🤭', '🤫', '😶', '😐', '🙄', '😬', '😴', '🥱',
  '🤒', '🤢', '😵', '🤠', '👻', '💀', '🤡', '😈',
  // Hands, gestures & reactions
  '👋', '✋', '👌', '✌️', '🤞', '👍', '👎', '👏',
  '🙌', '🤝', '🙏', '💪', '👀', '💯', '🔥', '✨',
  // Hearts, nature & cozy vibes
  '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍',
  '⭐', '🌟', '🎉', '🎊', '🌸', '🌙', '☀️', '🌈',
  '☕', '🍵', '🍕', '🍰', '🎵', '🎮', '🐱', '🐶'
];

/**
 * 16 bespoke cute chibi SVG stickers.
 * Every sticker renders cleanly at 44px (picker), 68px (chat feed), or 76px (3D overhead bubble).
 */
export const CHAT_STICKERS = [
  {
    id: 'wave-cat',
    label: 'Hiii!',
    bg: '#fff3d6',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#fff3d6" stroke="#f2c478" stroke-width="3"/>
      <polygon points="20,30 16,12 32,22" fill="#ffe1b0" stroke="#7d5636" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="60,30 64,12 48,22" fill="#ffe1b0" stroke="#7d5636" stroke-width="2.5" stroke-linejoin="round"/>
      <ellipse cx="40" cy="44" rx="22" ry="20" fill="#ffe7bf" stroke="#7d5636" stroke-width="2.5"/>
      <circle cx="31" cy="42" r="3" fill="#3a2820"/>
      <circle cx="49" cy="42" r="3" fill="#3a2820"/>
      <circle cx="32" cy="41" r="1" fill="#fff"/>
      <circle cx="50" cy="41" r="1" fill="#fff"/>
      <ellipse cx="25" cy="47" rx="4" ry="2.4" fill="#ff9eb5" opacity=".75"/>
      <ellipse cx="55" cy="47" rx="4" ry="2.4" fill="#ff9eb5" opacity=".75"/>
      <path d="M35 48 Q40 53 45 48" fill="none" stroke="#7d5636" stroke-width="2.3" stroke-linecap="round"/>
      <ellipse cx="64" cy="46" rx="7" ry="9" transform="rotate(24 64 46)" fill="#ffe7bf" stroke="#7d5636" stroke-width="2.4"/>
      <circle cx="64" cy="43" r="2.2" fill="#ff9eb5"/>
      <path d="M68 24 L72 20 M70 30 L75 29" stroke="#f09a4b" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'blush-bunny',
    label: 'Hehe~',
    bg: '#ffe8f1',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#ffe8f1" stroke="#f7a8c6" stroke-width="3"/>
      <ellipse cx="30" cy="20" rx="6" ry="15" transform="rotate(-10 30 20)" fill="#fff" stroke="#7a5465" stroke-width="2.4"/>
      <ellipse cx="50" cy="20" rx="6" ry="15" transform="rotate(10 50 20)" fill="#fff" stroke="#7a5465" stroke-width="2.4"/>
      <ellipse cx="30" cy="21" rx="2.8" ry="9" transform="rotate(-10 30 21)" fill="#ffb8d1"/>
      <ellipse cx="50" cy="21" rx="2.8" ry="9" transform="rotate(10 50 21)" fill="#ffb8d1"/>
      <ellipse cx="40" cy="47" rx="21" ry="18" fill="#fff" stroke="#7a5465" stroke-width="2.4"/>
      <path d="M27 45 Q31 40 35 45" fill="none" stroke="#472d39" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M45 45 Q49 40 53 45" fill="none" stroke="#472d39" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse cx="25" cy="50" rx="4.6" ry="2.6" fill="#ff8fb8" opacity=".85"/>
      <ellipse cx="55" cy="50" rx="4.6" ry="2.6" fill="#ff8fb8" opacity=".85"/>
      <path d="M36 52 Q40 56 44 52" fill="none" stroke="#7a5465" stroke-width="2.2" stroke-linecap="round"/>
      <text x="58" y="29" font-size="11" fill="#f06292">✦</text>
    </svg>`
  },
  {
    id: 'cozy-tea',
    label: 'Tea time',
    bg: '#e6f6e9',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#e6f6e9" stroke="#8fd0a0" stroke-width="3"/>
      <path d="M30 24 Q28 17 32 13 M40 22 Q38 15 42 11 M50 24 Q48 17 52 13" fill="none" stroke="#78b88a" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M20 34 H58 L54 58 Q53 64 46 64 H32 Q25 64 24 58 Z" fill="#fffaf0" stroke="#5b7c62" stroke-width="2.6" stroke-linejoin="round"/>
      <ellipse cx="39" cy="34" rx="19" ry="4.5" fill="#9cd896" stroke="#5b7c62" stroke-width="2.2"/>
      <path d="M56 40 Q66 40 65 49 Q64 56 54 55" fill="none" stroke="#5b7c62" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="32" cy="48" r="2.4" fill="#3a4d3d"/>
      <circle cx="46" cy="48" r="2.4" fill="#3a4d3d"/>
      <path d="M35 53 Q39 57 43 53" fill="none" stroke="#5b7c62" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="28" cy="52" rx="3.2" ry="1.8" fill="#ff9eb5" opacity=".75"/>
      <ellipse cx="50" cy="52" rx="3.2" ry="1.8" fill="#ff9eb5" opacity=".75"/>
    </svg>`
  },
  {
    id: 'sleepy-bear',
    label: 'Sleepy',
    bg: '#ebe8ff',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#ebe8ff" stroke="#b3a6f2" stroke-width="3"/>
      <circle cx="22" cy="27" r="8" fill="#c99a74" stroke="#6b4a33" stroke-width="2.4"/>
      <circle cx="58" cy="27" r="8" fill="#c99a74" stroke="#6b4a33" stroke-width="2.4"/>
      <ellipse cx="40" cy="46" rx="22" ry="19" fill="#d9ad87" stroke="#6b4a33" stroke-width="2.4"/>
      <ellipse cx="40" cy="52" rx="9" ry="7" fill="#f7e3ce"/>
      <path d="M26 44 Q31 47 35 44" fill="none" stroke="#4a3121" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M45 44 Q49 47 54 44" fill="none" stroke="#4a3121" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="40" cy="49" rx="3" ry="2.2" fill="#4a3121"/>
      <circle cx="46" cy="56" r="5" fill="#bce6ff" stroke="#6caad9" stroke-width="1.8" opacity=".85"/>
      <text x="53" y="23" font-family="sans-serif" font-weight="700" font-size="11" fill="#6d5cc9">zZ</text>
    </svg>`
  },
  {
    id: 'sakura-frog',
    label: 'Vibing',
    bg: '#e5f9ec',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#e5f9ec" stroke="#7dd49b" stroke-width="3"/>
      <circle cx="26" cy="30" r="8.5" fill="#89d98c" stroke="#3c7344" stroke-width="2.4"/>
      <circle cx="54" cy="30" r="8.5" fill="#89d98c" stroke="#3c7344" stroke-width="2.4"/>
      <ellipse cx="40" cy="48" rx="23" ry="17" fill="#89d98c" stroke="#3c7344" stroke-width="2.4"/>
      <ellipse cx="40" cy="55" rx="14" ry="8" fill="#d9f7c8"/>
      <circle cx="26" cy="29" r="3.4" fill="#233827"/>
      <circle cx="54" cy="29" r="3.4" fill="#233827"/>
      <circle cx="27" cy="28" r="1.2" fill="#fff"/>
      <circle cx="55" cy="28" r="1.2" fill="#fff"/>
      <ellipse cx="24" cy="46" rx="4.2" ry="2.3" fill="#ff9eb5" opacity=".8"/>
      <ellipse cx="56" cy="46" rx="4.2" ry="2.3" fill="#ff9eb5" opacity=".8"/>
      <path d="M32 47 Q40 53 48 47" fill="none" stroke="#3c7344" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="40" cy="24" r="4" fill="#ff9cc2"/>
      <circle cx="36" cy="21" r="3.5" fill="#ffb8d4"/>
      <circle cx="44" cy="21" r="3.5" fill="#ffb8d4"/>
      <circle cx="40" cy="18" r="3.5" fill="#ffb8d4"/>
      <circle cx="40" cy="21" r="2" fill="#ffe169"/>
    </svg>`
  },
  {
    id: 'shy-ghost',
    label: 'Boo~',
    bg: '#eef2ff',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#eef2ff" stroke="#a6b8f5" stroke-width="3"/>
      <path d="M21 58 Q21 20 40 20 Q59 20 59 58 Q53 53 47 58 Q40 53 33 58 Q27 53 21 58 Z" fill="#ffffff" stroke="#5b6a9c" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="33" cy="39" r="3.2" fill="#2e3554"/>
      <circle cx="47" cy="39" r="3.2" fill="#2e3554"/>
      <circle cx="34" cy="38" r="1.1" fill="#fff"/>
      <circle cx="48" cy="38" r="1.1" fill="#fff"/>
      <ellipse cx="27" cy="44" rx="4" ry="2.3" fill="#ff9ec4" opacity=".82"/>
      <ellipse cx="53" cy="44" rx="4" ry="2.3" fill="#ff9ec4" opacity=".82"/>
      <ellipse cx="40" cy="45" rx="2.5" ry="3.2" fill="#ff8fb8"/>
      <text x="14" y="26" font-size="11" fill="#7c8ee6">✦</text>
      <text x="59" y="28" font-size="10" fill="#7c8ee6">✦</text>
    </svg>`
  },
  {
    id: 'star-chick',
    label: 'Woaaah!',
    bg: '#fff9d6',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#fff9d6" stroke="#f7d35c" stroke-width="3"/>
      <path d="M38 20 Q40 12 44 18 Q48 13 46 21" fill="none" stroke="#c98520" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="40" cy="46" rx="22" ry="20" fill="#ffe26a" stroke="#b57718" stroke-width="2.5"/>
      <text x="24" y="47" font-size="14" fill="#d97706">★</text>
      <text x="43" y="47" font-size="14" fill="#d97706">★</text>
      <polygon points="40,48 35,54 45,54" fill="#ff8c32" stroke="#b55210" stroke-width="1.8" stroke-linejoin="round"/>
      <ellipse cx="25" cy="51" rx="3.8" ry="2.2" fill="#ff8f8f" opacity=".75"/>
      <ellipse cx="55" cy="51" rx="3.8" ry="2.2" fill="#ff8f8f" opacity=".75"/>
    </svg>`
  },
  {
    id: 'gg-crown',
    label: 'GG!',
    bg: '#fff2cc',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#fff2cc" stroke="#f0be4f" stroke-width="3"/>
      <polygon points="16,54 20,26 32,40 40,20 48,40 60,26 64,54" fill="#ffd452" stroke="#9e6b14" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="16" y="54" width="48" height="8" rx="4" fill="#f7b928" stroke="#9e6b14" stroke-width="2.4"/>
      <circle cx="40" cy="44" r="4" fill="#ff5c8a"/>
      <circle cx="27" cy="47" r="3" fill="#5ec2ff"/>
      <circle cx="53" cy="47" r="3" fill="#5ec2ff"/>
      <circle cx="40" cy="18" r="3.5" fill="#fff4b8" stroke="#9e6b14" stroke-width="1.8"/>
    </svg>`
  },
  {
    id: 'shiba-smile',
    label: 'Nice!',
    bg: '#ffeedb',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#ffeedb" stroke="#f0ad69" stroke-width="3"/>
      <polygon points="20,32 18,13 34,24" fill="#e89a4d" stroke="#7d4a1e" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="60,32 62,13 46,24" fill="#e89a4d" stroke="#7d4a1e" stroke-width="2.4" stroke-linejoin="round"/>
      <ellipse cx="40" cy="46" rx="22" ry="19" fill="#eea356" stroke="#7d4a1e" stroke-width="2.4"/>
      <path d="M21 50 Q29 40 40 46 Q51 40 59 50 Q55 64 40 64 Q25 64 21 50 Z" fill="#fff8ef"/>
      <circle cx="31" cy="41" r="2.8" fill="#3a2414"/>
      <circle cx="49" cy="41" r="2.8" fill="#3a2414"/>
      <ellipse cx="40" cy="47" rx="3.4" ry="2.4" fill="#3a2414"/>
      <path d="M35 53 Q40 57 45 53" fill="none" stroke="#7d4a1e" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="40" cy="57" rx="3" ry="3.4" fill="#ff7fa0"/>
    </svg>`
  },
  {
    id: 'cry-cloud',
    label: 'Nooo',
    bg: '#e5f3ff',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#e5f3ff" stroke="#89c4f5" stroke-width="3"/>
      <path d="M22 52 Q14 52 15 43 Q16 35 24 34 Q28 22 41 23 Q53 24 56 35 Q65 36 65 44 Q65 52 57 52 Z" fill="#ffffff" stroke="#5382ad" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M28 40 Q32 37 35 40" fill="none" stroke="#365778" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M45 40 Q48 37 52 40" fill="none" stroke="#365778" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M36 47 Q40 43 44 47" fill="none" stroke="#365778" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M30 56 Q28 62 30 64 Q32 62 30 56 Z M40 58 Q38 64 40 66 Q42 64 40 58 Z M50 56 Q48 62 50 64 Q52 62 50 56 Z" fill="#5fb4ff"/>
    </svg>`
  },
  {
    id: 'pout-cat',
    label: 'Hmph!',
    bg: '#f2ecfa',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#f2ecfa" stroke="#bda2e8" stroke-width="3"/>
      <polygon points="20,31 16,14 33,24" fill="#c9c4d6" stroke="#534a69" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="60,31 64,14 47,24" fill="#c9c4d6" stroke="#534a69" stroke-width="2.4" stroke-linejoin="round"/>
      <ellipse cx="40" cy="46" rx="22" ry="19" fill="#dbd6e6" stroke="#534a69" stroke-width="2.4"/>
      <path d="M26 39 L35 43 M54 39 L45 43" stroke="#3a314d" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="31" cy="45" r="2.6" fill="#3a314d"/>
      <circle cx="49" cy="45" r="2.6" fill="#3a314d"/>
      <ellipse cx="25" cy="51" rx="4.5" ry="3" fill="#ff9eb5" opacity=".82"/>
      <ellipse cx="55" cy="51" rx="4.5" ry="3" fill="#ff9eb5" opacity=".82"/>
      <path d="M36 53 Q40 50 44 53" fill="none" stroke="#534a69" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M58 18 L63 23 M63 18 L58 23" stroke="#ff5c77" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'cheer-panda',
    label: 'Yay!!',
    bg: '#eefae6',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#eefae6" stroke="#9ed982" stroke-width="3"/>
      <circle cx="22" cy="24" r="8" fill="#36353d"/>
      <circle cx="58" cy="24" r="8" fill="#36353d"/>
      <ellipse cx="40" cy="46" rx="22" ry="19" fill="#ffffff" stroke="#36353d" stroke-width="2.5"/>
      <ellipse cx="30" cy="44" rx="6" ry="5" transform="rotate(-18 30 44)" fill="#36353d"/>
      <ellipse cx="50" cy="44" rx="6" ry="5" transform="rotate(18 50 44)" fill="#36353d"/>
      <circle cx="31" cy="43" r="1.8" fill="#fff"/>
      <circle cx="49" cy="43" r="1.8" fill="#fff"/>
      <ellipse cx="40" cy="49" rx="3" ry="2" fill="#36353d"/>
      <path d="M34 53 Q40 59 46 53" fill="#ff8fa8" stroke="#36353d" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="18" cy="52" rx="5.5" ry="7" transform="rotate(-32 18 52)" fill="#36353d"/>
      <ellipse cx="62" cy="52" rx="5.5" ry="7" transform="rotate(32 62 52)" fill="#36353d"/>
    </svg>`
  },
  {
    id: 'onigiri-pal',
    label: 'Yum!',
    bg: '#fff0e6',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#fff0e6" stroke="#f5b384" stroke-width="3"/>
      <path d="M40 16 Q56 18 63 54 Q63 63 52 63 H28 Q17 63 17 54 Q24 18 40 16 Z" fill="#ffffff" stroke="#615249" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="28" y="48" width="24" height="15" rx="3" fill="#2f3834"/>
      <circle cx="32" cy="38" r="2.7" fill="#3b2f2a"/>
      <circle cx="48" cy="38" r="2.7" fill="#3b2f2a"/>
      <ellipse cx="27" cy="42" rx="3.8" ry="2.1" fill="#ff98a8" opacity=".82"/>
      <ellipse cx="53" cy="42" rx="3.8" ry="2.1" fill="#ff98a8" opacity=".82"/>
      <path d="M36 42 Q40 46 44 42" fill="none" stroke="#3b2f2a" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'moon-cat',
    label: 'Gn~',
    bg: '#1f2647',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#222a4d" stroke="#7c8fd9" stroke-width="3"/>
      <path d="M52 16 A22 22 0 1 0 58 58 A17 17 0 1 1 52 16 Z" fill="#ffe285" stroke="#d9a938" stroke-width="2"/>
      <ellipse cx="45" cy="49" rx="13" ry="10" fill="#fff4e6" stroke="#6c5d78" stroke-width="2"/>
      <polygon points="35,43 34,35 41,40" fill="#fff4e6" stroke="#6c5d78" stroke-width="1.8"/>
      <polygon points="52,43 54,35 47,40" fill="#fff4e6" stroke="#6c5d78" stroke-width="1.8"/>
      <path d="M39 48 Q41 50 43 48 M47 48 Q49 50 51 48" fill="none" stroke="#473c52" stroke-width="1.8" stroke-linecap="round"/>
      <text x="54" y="30" font-size="10" fill="#ffe285">✦</text>
      <text x="20" y="25" font-size="9" fill="#9ec5ff">★</text>
    </svg>`
  },
  {
    id: 'peek-fox',
    label: 'Peeking',
    bg: '#ffebd9',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#ffebd9" stroke="#f09c5b" stroke-width="3"/>
      <polygon points="21,42 15,18 35,30" fill="#f27a35" stroke="#7a3714" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="59,42 65,18 45,30" fill="#f27a35" stroke="#7a3714" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M18 58 Q20 30 40 30 Q60 30 62 58 Z" fill="#f27a35" stroke="#7a3714" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M22 58 Q31 46 40 51 Q49 46 58 58 Z" fill="#fff6eb"/>
      <circle cx="31" cy="45" r="3" fill="#2d1a10"/>
      <circle cx="49" cy="45" r="3" fill="#2d1a10"/>
      <circle cx="32" cy="44" r="1.1" fill="#fff"/>
      <circle cx="50" cy="44" r="1.1" fill="#fff"/>
      <rect x="12" y="56" width="56" height="8" rx="4" fill="#8b6246" stroke="#523624" stroke-width="2"/>
    </svg>`
  },
  {
    id: 'duck-vibing',
    label: 'Cool',
    bg: '#e0f7ff',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="#e0f7ff" stroke="#7ad0f5" stroke-width="3"/>
      <ellipse cx="40" cy="45" rx="22" ry="20" fill="#fff8c9" stroke="#8a7a36" stroke-width="2.5"/>
      <rect x="21" y="34" width="16" height="10" rx="3" fill="#1e2433"/>
      <rect x="43" y="34" width="16" height="10" rx="3" fill="#1e2433"/>
      <line x1="37" y1="38" x2="43" y2="38" stroke="#1e2433" stroke-width="3"/>
      <line x1="24" y1="37" x2="29" y2="37" stroke="#6ee7ff" stroke-width="2" stroke-linecap="round"/>
      <line x1="46" y1="37" x2="51" y2="37" stroke="#6ee7ff" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="40" cy="51" rx="9" ry="4.8" fill="#ff9838" stroke="#9e4d12" stroke-width="2"/>
      <path d="M35 51 Q40 54 45 51" fill="none" stroke="#9e4d12" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`
  }
];

const STICKER_MAP = new Map(CHAT_STICKERS.map((s) => [s.id, s]));

export function getStickerById(id) {
  return STICKER_MAP.get(String(id || '')) || null;
}

export function renderStickerHtml(id, size = 58) {
  const st = getStickerById(id);
  if (!st) return '';
  return `<span class="chat-sticker-wrap" style="width:${size}px;height:${size}px" title="${st.label}">${st.svg}<span class="chat-sticker-cap">${st.label}</span></span>`;
}
