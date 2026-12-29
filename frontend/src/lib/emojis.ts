export type EmojiEntry = {
  emoji: string;
  name: string;
  keywords: string[];
};

export type EmojiCategory = {
  id: string;
  label: string;
  icon: string;
  emojis: EmojiEntry[];
};

export const QUICK_REACTIONS = ['❤️', '😂', '👍', '🔥', '😮', '😢'] as const;

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'smileys',
    label: 'Smileys',
    icon: '😀',
    emojis: [
      { emoji: '😀', name: 'grinning face', keywords: ['smile', 'happy', 'joy'] },
      { emoji: '😃', name: 'grinning eyes', keywords: ['happy', 'smile', 'excited'] },
      { emoji: '😄', name: 'smiling eyes', keywords: ['laugh', 'cheerful'] },
      { emoji: '😁', name: 'beaming face', keywords: ['grin', 'happy'] },
      { emoji: '😅', name: 'sweat smile', keywords: ['relief', 'nervous', 'phew'] },
      { emoji: '😂', name: 'tears of joy', keywords: ['laugh', 'lol', 'funny', 'haha'] },
      { emoji: '🤣', name: 'rolling laughing', keywords: ['rofl', 'lmao', 'funny'] },
      { emoji: '😊', name: 'smiling blush', keywords: ['warm', 'happy', 'thanks'] },
      { emoji: '😇', name: 'smiling halo', keywords: ['angel', 'innocent'] },
      { emoji: '🙂', name: 'slightly smiling', keywords: ['ok', 'fine', 'smile'] },
      { emoji: '🙃', name: 'upside down', keywords: ['sarcasm', 'silly'] },
      { emoji: '😉', name: 'winking face', keywords: ['wink', 'joke', 'flirt'] },
      { emoji: '😌', name: 'relieved face', keywords: ['calm', 'peace'] },
      { emoji: '😍', name: 'heart eyes', keywords: ['love', 'crush', 'amazing'] },
      { emoji: '🥰', name: 'smiling hearts', keywords: ['love', 'adore', 'sweet'] },
      { emoji: '😘', name: 'blowing kiss', keywords: ['kiss', 'love'] },
      { emoji: '😋', name: 'savoring food', keywords: ['yum', 'tasty', 'delicious'] },
      { emoji: '😎', name: 'sunglasses', keywords: ['cool', 'awesome', 'chill'] },
      { emoji: '🤓', name: 'nerd face', keywords: ['geek', 'code', 'smart'] },
      { emoji: '🧐', name: 'monocle', keywords: ['curious', 'inspect', 'thinking'] },
      { emoji: '🤔', name: 'thinking face', keywords: ['hmm', 'wonder', 'question'] },
      { emoji: '🤨', name: 'raised eyebrow', keywords: ['doubt', 'skeptical'] },
      { emoji: '😐', name: 'neutral face', keywords: ['meh', 'blank'] },
      { emoji: '😑', name: 'expressionless', keywords: ['tired', 'deadpan'] },
      { emoji: '🙄', name: 'rolling eyes', keywords: ['sigh', 'whatever'] },
      { emoji: '😏', name: 'smirking face', keywords: ['smirk', 'clever'] },
      { emoji: '😬', name: 'grimacing', keywords: ['awkward', 'oops', 'yikes'] },
      { emoji: '😮', name: 'open mouth', keywords: ['wow', 'surprise', 'shock'] },
      { emoji: '😲', name: 'astonished', keywords: ['amazed', 'shocked'] },
      { emoji: '🤯', name: 'exploding head', keywords: ['mind blown', 'woah'] },
      { emoji: '😳', name: 'flushed face', keywords: ['embarrassed', 'shy'] },
      { emoji: '🥺', name: 'pleading face', keywords: ['please', 'cute', 'puppy'] },
      { emoji: '😢', name: 'crying face', keywords: ['sad', 'tear', 'sorry'] },
      { emoji: '😭', name: 'loudly crying', keywords: ['sob', 'sad', 'overwhelmed'] },
      { emoji: '😤', name: 'steam nose', keywords: ['frustrated', 'proud', 'determined'] },
      { emoji: '😠', name: 'angry face', keywords: ['mad', 'upset'] },
      { emoji: '🤬', name: 'swearing face', keywords: ['furious', 'angry'] },
      { emoji: '😱', name: 'screaming fear', keywords: ['scared', 'panic', 'omg'] },
      { emoji: '😴', name: 'sleeping face', keywords: ['tired', 'sleep', 'zzz'] },
      { emoji: '🥱', name: 'yawning face', keywords: ['bored', 'sleepy'] },
      { emoji: '🤒', name: 'thermometer', keywords: ['sick', 'ill'] },
      { emoji: '🤗', name: 'hugging face', keywords: ['hug', 'warm', 'welcome'] },
      { emoji: '🫡', name: 'saluting face', keywords: ['yes', 'roger', 'respect'] },
      { emoji: '🫠', name: 'melting face', keywords: ['oops', 'hot', 'embarrassed'] },
      { emoji: '🥳', name: 'partying face', keywords: ['celebrate', 'birthday', 'hooray'] },
      { emoji: '🤩', name: 'star struck', keywords: ['wow', 'amazing', 'excited'] },
      { emoji: '🫣', name: 'peeking eye', keywords: ['nervous', 'shy'] },
      { emoji: '🤫', name: 'shushing face', keywords: ['quiet', 'secret'] },
    ],
  },
  {
    id: 'gestures',
    label: 'Gestures',
    icon: '👍',
    emojis: [
      { emoji: '👍', name: 'thumbs up', keywords: ['yes', 'ok', 'good', 'like', 'approve'] },
      { emoji: '👎', name: 'thumbs down', keywords: ['no', 'bad', 'dislike'] },
      { emoji: '👏', name: 'clapping hands', keywords: ['bravo', 'applause', 'congrats'] },
      { emoji: '🙌', name: 'raising hands', keywords: ['hooray', 'celebrate', 'praise'] },
      { emoji: '🤝', name: 'handshake', keywords: ['deal', 'agree', 'team'] },
      { emoji: '🙏', name: 'folded hands', keywords: ['please', 'thanks', 'grateful'] },
      { emoji: '✌️', name: 'victory hand', keywords: ['peace', 'two', 'cool'] },
      { emoji: '🤞', name: 'crossed fingers', keywords: ['luck', 'hope'] },
      { emoji: '🤟', name: 'love you gesture', keywords: ['love', 'rock'] },
      { emoji: '👌', name: 'ok hand', keywords: ['perfect', 'nice', 'got it'] },
      { emoji: '🤌', name: 'pinched fingers', keywords: ['chef kiss', 'italian'] },
      { emoji: '💪', name: 'flexed biceps', keywords: ['strong', 'gym', 'power'] },
      { emoji: '👋', name: 'waving hand', keywords: ['hello', 'hi', 'bye'] },
      { emoji: '🫡', name: 'salute', keywords: ['understood', 'sir', 'ack'] },
      { emoji: '🫶', name: 'heart hands', keywords: ['love', 'support', 'thanks'] },
      { emoji: '☝️', name: 'index up', keywords: ['idea', 'point', 'note'] },
      { emoji: '👀', name: 'eyes', keywords: ['look', 'watching', 'check'] },
      { emoji: '🧠', name: 'brain', keywords: ['smart', 'idea', 'think'] },
      { emoji: '🫡', name: 'salute', keywords: ['respect', 'on it'] },
      { emoji: '✍️', name: 'writing hand', keywords: ['notes', 'write'] },
    ],
  },
  {
    id: 'hearts',
    label: 'Hearts & Status',
    icon: '❤️',
    emojis: [
      { emoji: '❤️', name: 'red heart', keywords: ['love', 'like', 'favorite'] },
      { emoji: '🩵', name: 'light blue heart', keywords: ['love', 'teal', 'calm'] },
      { emoji: '💚', name: 'green heart', keywords: ['love', 'good', 'green'] },
      { emoji: '💙', name: 'blue heart', keywords: ['love', 'trust'] },
      { emoji: '💜', name: 'purple heart', keywords: ['love', 'support'] },
      { emoji: '🖤', name: 'black heart', keywords: ['dark', 'love'] },
      { emoji: '🤍', name: 'white heart', keywords: ['pure', 'love'] },
      { emoji: '🧡', name: 'orange heart', keywords: ['warm', 'love'] },
      { emoji: '💛', name: 'yellow heart', keywords: ['friend', 'happy'] },
      { emoji: '💔', name: 'broken heart', keywords: ['sad', 'hurt'] },
      { emoji: '💯', name: 'hundred points', keywords: ['perfect', 'agree', '100'] },
      { emoji: '🔥', name: 'fire', keywords: ['hot', 'lit', 'awesome', 'ship'] },
      { emoji: '✨', name: 'sparkles', keywords: ['magic', 'clean', 'shine', 'new'] },
      { emoji: '⭐', name: 'star', keywords: ['favorite', 'great', 'best'] },
      { emoji: '🌟', name: 'glowing star', keywords: ['awesome', 'shine'] },
      { emoji: '⚡', name: 'lightning', keywords: ['fast', 'energy', 'zap'] },
      { emoji: '💥', name: 'collision', keywords: ['boom', 'impact'] },
      { emoji: '✅', name: 'check mark', keywords: ['done', 'yes', 'fixed', 'green'] },
      { emoji: '❌', name: 'cross mark', keywords: ['no', 'wrong', 'blocked'] },
      { emoji: '⚠️', name: 'warning', keywords: ['alert', 'caution', 'heads up'] },
      { emoji: '🚨', name: 'rotating light', keywords: ['urgent', 'incident', 'alert'] },
      { emoji: '❓', name: 'question mark', keywords: ['ask', 'help', 'why'] },
      { emoji: '❗', name: 'exclamation', keywords: ['important', 'notice'] },
      { emoji: '💬', name: 'speech bubble', keywords: ['chat', 'reply', 'message'] },
    ],
  },
  {
    id: 'celebrations',
    label: 'Celebrations',
    icon: '🎉',
    emojis: [
      { emoji: '🎉', name: 'party popper', keywords: ['celebrate', 'congrats', 'launch'] },
      { emoji: '🎊', name: 'confetti ball', keywords: ['party', 'yay'] },
      { emoji: '🚀', name: 'rocket', keywords: ['ship', 'deploy', 'launch', 'fast'] },
      { emoji: '🥂', name: 'clinking glasses', keywords: ['cheers', 'toast'] },
      { emoji: '🏆', name: 'trophy', keywords: ['win', 'award', 'champion'] },
      { emoji: '🥇', name: 'gold medal', keywords: ['first', 'best', 'win'] },
      { emoji: '🎯', name: 'bullseye', keywords: ['goal', 'target', 'accurate'] },
      { emoji: '🎁', name: 'gift', keywords: ['present', 'bonus'] },
      { emoji: '🎈', name: 'balloon', keywords: ['birthday', 'party'] },
      { emoji: '🎵', name: 'musical note', keywords: ['music', 'song'] },
      { emoji: '🎶', name: 'musical notes', keywords: ['music', 'vibe'] },
      { emoji: '💎', name: 'gem stone', keywords: ['valuable', 'polish', 'rare'] },
    ],
  },
  {
    id: 'work',
    label: 'Work & Tech',
    icon: '💻',
    emojis: [
      { emoji: '💻', name: 'laptop', keywords: ['code', 'dev', 'computer', 'work'] },
      { emoji: '🖥️', name: 'desktop', keywords: ['screen', 'monitor'] },
      { emoji: '📱', name: 'mobile phone', keywords: ['phone', 'app', 'mobile'] },
      { emoji: '⚙️', name: 'gear', keywords: ['settings', 'config', 'build'] },
      { emoji: '🔧', name: 'wrench', keywords: ['fix', 'tool', 'debug'] },
      { emoji: '🔨', name: 'hammer', keywords: ['build', 'fix'] },
      { emoji: '🐛', name: 'bug', keywords: ['issue', 'error', 'fix'] },
      { emoji: '🧪', name: 'test tube', keywords: ['test', 'experiment', 'qa'] },
      { emoji: '📦', name: 'package', keywords: ['release', 'build', 'npm', 'docker'] },
      { emoji: '🔒', name: 'locked', keywords: ['security', 'private', 'auth'] },
      { emoji: '🔑', name: 'key', keywords: ['token', 'secret', 'access'] },
      { emoji: '📊', name: 'bar chart', keywords: ['metrics', 'stats', 'analytics'] },
      { emoji: '📈', name: 'chart increasing', keywords: ['growth', 'up', 'good'] },
      { emoji: '📉', name: 'chart decreasing', keywords: ['down', 'drop'] },
      { emoji: '📝', name: 'memo', keywords: ['docs', 'note', 'plan'] },
      { emoji: '📎', name: 'paperclip', keywords: ['file', 'attach'] },
      { emoji: '📌', name: 'pushpin', keywords: ['pin', 'important'] },
      { emoji: '📅', name: 'calendar', keywords: ['date', 'meeting', 'schedule'] },
      { emoji: '⏰', name: 'alarm clock', keywords: ['deadline', 'time', 'reminder'] },
      { emoji: '💡', name: 'light bulb', keywords: ['idea', 'tip'] },
      { emoji: '☕', name: 'coffee', keywords: ['morning', 'break', 'drink'] },
      { emoji: '🍕', name: 'pizza', keywords: ['food', 'lunch', 'party'] },
      { emoji: '🍔', name: 'burger', keywords: ['food', 'lunch'] },
      { emoji: '🌍', name: 'globe', keywords: ['world', 'global', 'remote'] },
    ],
  },
];

// Deduplicate any repeated entries inside categories
for (const category of EMOJI_CATEGORIES) {
  const seen = new Set<string>();
  category.emojis = category.emojis.filter((entry) => {
    if (seen.has(entry.emoji)) return false;
    seen.add(entry.emoji);
    return true;
  });
}

export const ALL_EMOJIS: EmojiEntry[] = EMOJI_CATEGORIES.flatMap((c) => c.emojis);

const RECENT_KEY = 'relay:recent-emojis';
const MAX_RECENT = 16;

export function getRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [...QUICK_REACTIONS];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const valid = parsed.filter((item): item is string => typeof item === 'string');
      return valid.length ? valid.slice(0, MAX_RECENT) : [...QUICK_REACTIONS];
    }
  } catch {
    // Ignore storage issues.
  }
  return [...QUICK_REACTIONS];
}

export function recordRecentEmoji(emoji: string): string[] {
  const current = getRecentEmojis().filter((item) => item !== emoji);
  const next = [emoji, ...current].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage issues.
  }
  return next;
}
