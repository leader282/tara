export type DoodleDifficulty = "easy" | "medium" | "hard";

export const DOODLE_DIFFICULTIES: readonly DoodleDifficulty[] = ["easy", "medium", "hard"];

export const DOODLE_WORDS_BY_DIFFICULTY: Record<DoodleDifficulty, readonly string[]> = {
  easy: [
    "cat", "sun", "house", "tree", "pizza", "heart", "moon", "flower", "star", "fish",
    "cake", "rainbow", "cloud", "boat", "balloon", "key", "apple", "banana", "dog", "bird",
    "car", "book", "clock", "ghost", "hat", "sock", "ring", "phone", "cookie", "leaf",
    "egg", "ball", "cup", "door", "eye", "smile", "snake", "spoon", "fork", "bed",
    "chair", "table", "shoe", "kite", "bee", "frog", "duck", "pig", "cow", "lollipop",
    "candle", "donut", "glasses", "ice cream", "snowman", "umbrella", "mushroom", "carrot", "cherry", "grapes",
    "pear", "lemon", "watermelon", "tomato", "bread", "cheese", "sandwich", "bowl", "plate", "bottle",
    "hand", "foot", "nose", "ear", "tooth", "bone", "crown", "flag", "bell", "drum",
    "bucket", "ladder", "window", "envelope", "gift", "bag", "box", "mouse", "spider", "worm",
    "ant", "whale", "shark", "crab", "starfish", "turtle", "sunglasses", "hot dog", "fries", "rocket",
    "train", "bus", "bike", "truck", "plane", "anchor", "arrow", "lightning", "snowflake", "fire",
    "mountain", "island", "volcano", "wave", "planet", "comet", "lamp", "pencil", "scissors", "brush",
    "paint", "camera", "guitar", "piano", "robot", "dice", "puzzle", "teddy bear", "pillow", "blanket",
    "toothbrush", "soap", "towel", "bath", "sink", "tent", "campfire", "map", "compass", "shell",
  ],
  medium: [
    "airplane", "bicycle", "butterfly", "penguin", "octopus", "dinosaur", "lighthouse", "castle", "bridge", "cactus",
    "sailboat", "teapot", "headphones", "suitcase", "sunflower", "popcorn", "taco", "burger", "owl", "snail",
    "unicorn", "dragon", "mermaid", "pirate", "wizard", "vampire", "alien", "astronaut", "superhero", "princess",
    "giraffe", "elephant", "kangaroo", "zebra", "lion", "tiger", "monkey", "koala", "panda", "flamingo",
    "peacock", "parrot", "jellyfish", "seahorse", "squirrel", "hedgehog", "rabbit", "fox", "deer", "bat",
    "skateboard", "rollercoaster", "ferris wheel", "carousel", "hot air balloon", "parachute", "helicopter", "submarine", "tractor", "ambulance",
    "fire truck", "police car", "traffic light", "stop sign", "mailbox", "fountain", "statue", "windmill", "barn", "igloo",
    "pyramid", "treehouse", "skyscraper", "tower", "tunnel", "waterfall", "desert", "jungle", "beach", "cave",
    "toaster", "microwave", "fridge", "kettle", "blender", "vacuum", "washing machine", "television", "laptop", "keyboard",
    "remote", "battery", "light bulb", "magnet", "telescope", "microscope", "magnifying glass", "hourglass", "calendar", "alarm clock",
    "backpack", "wallet", "necklace", "earrings", "lipstick", "perfume", "high heels", "sneakers", "scarf", "mittens",
    "raincoat", "bow tie", "crown jewels", "sword", "shield", "bow and arrow", "treasure chest", "message in a bottle", "paper plane", "origami",
    "birthday cake", "wedding cake", "cupcake", "pancakes", "spaghetti", "sushi", "noodles", "dumpling", "croissant", "pretzel",
    "milkshake", "smoothie", "coconut", "pineapple", "avocado", "corn", "broccoli", "pumpkin", "chili pepper", "peanut",
    "violin", "trumpet", "microphone", "saxophone", "harp", "disco ball", "jukebox", "record player", "radio", "headband",
    "yoga", "swimming", "surfing", "skiing", "fishing", "camping", "picnic", "barbecue", "snowball fight", "sandcastle",
  ],
  hard: [
    "jealousy", "gravity", "echo", "wifi", "vacation", "dream", "nightmare", "homesick", "time zone", "long distance",
    "first kiss", "love letter", "blind date", "proposal", "honeymoon", "anniversary", "breakfast in bed", "slow dance", "road trip", "jet lag",
    "sunburn", "hiccups", "sneeze", "yawn", "snoring", "sleepwalking", "brain freeze", "goosebumps", "butterflies", "heartbreak",
    "rush hour", "traffic jam", "power outage", "spring cleaning", "laundry day", "online shopping", "selfie", "video call", "group chat", "screenshot",
    "password", "loading", "low battery", "airplane mode", "voicemail", "emoji", "hashtag", "podcast", "streaming", "spoiler",
    "deja vu", "procrastination", "multitasking", "daydreaming", "inside joke", "hide and seek", "tug of war", "musical chairs", "rock paper scissors", "pillow fight",
    "black hole", "solar eclipse", "shooting star", "northern lights", "constellation", "tornado", "earthquake", "avalanche", "tsunami", "rainforest",
    "evolution", "democracy", "recycling", "global warming", "photosynthesis", "electricity", "friction", "reflection", "shadow", "silence",
    "time travel", "teleport", "invisible", "haunted house", "fortune teller", "magic trick", "mind reading", "lucky charm", "wishbone", "crystal ball",
    "midlife crisis", "comfort zone", "bucket list", "happy place", "personal space", "morning person", "night owl", "couch potato", "bookworm", "early bird",
  ],
};

export const DOODLE_WORDS: readonly string[] = Object.values(DOODLE_WORDS_BY_DIFFICULTY).flat();

export function doodleDifficultyOf(word: string): DoodleDifficulty | null {
  const normalized = word.trim().toLowerCase();
  for (const difficulty of DOODLE_DIFFICULTIES) {
    if (DOODLE_WORDS_BY_DIFFICULTY[difficulty].includes(normalized)) {
      return difficulty;
    }
  }
  return null;
}
