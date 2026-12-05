export type PetalsSuggestion = { word: string; hint: string };

const BY_HINT: Record<string, readonly string[]> = {
  Food: [
    "pancakes", "spaghetti", "avocado", "croissant", "dumplings", "lasagna", "burrito", "cheesecake", "popcorn", "pretzel",
    "sushi", "waffles", "tiramisu", "guacamole", "noodles", "omelette", "pineapple", "blueberry", "cinnamon roll", "hot chocolate",
  ],
  Places: [
    "paris", "tokyo", "iceland", "venice", "the beach", "lighthouse", "rainforest", "desert", "waterfall", "volcano",
    "library", "bakery", "museum", "airport", "carnival", "vineyard", "observatory", "aquarium", "treehouse", "greenhouse",
  ],
  Animals: [
    "penguin", "flamingo", "octopus", "hedgehog", "giraffe", "kangaroo", "dolphin", "butterfly", "koala", "peacock",
    "sloth", "otter", "jellyfish", "chameleon", "hummingbird", "red panda", "seahorse", "polar bear", "ladybug", "squirrel",
  ],
  Love: [
    "sweetheart", "soulmate", "honeymoon", "valentine", "slow dance", "love letter", "first kiss", "anniversary", "forever", "butterflies",
    "candlelight", "proposal", "cuddle", "romance", "serenade", "date night", "heartbeat", "together", "devotion", "affection",
  ],
  Movies: [
    "titanic", "frozen", "inception", "jurassic park", "the lion king", "toy story", "star wars", "harry potter", "finding nemo", "spiderman",
    "the notebook", "up", "coco", "shrek", "aladdin", "matilda", "jaws", "grease", "avatar", "moana",
  ],
  Things: [
    "umbrella", "telescope", "suitcase", "headphones", "lantern", "compass", "hourglass", "typewriter", "kaleidoscope", "snow globe",
    "paper plane", "teddy bear", "music box", "polaroid", "skateboard", "hammock", "fairy lights", "treasure map", "record player", "message in a bottle",
  ],
  Feelings: [
    "nostalgia", "wanderlust", "homesick", "excited", "grateful", "jealous", "curious", "sleepy", "giddy", "peaceful",
    "nervous", "hopeful", "cozy", "proud", "lovesick", "bashful", "content", "restless", "dreamy", "smitten",
  ],
};

export const PETALS_SUGGESTIONS: readonly PetalsSuggestion[] = Object.entries(BY_HINT).flatMap(([hint, words]) =>
  words.map((word) => ({ word, hint }))
);

export const PETALS_HINTS: readonly string[] = Object.keys(BY_HINT);
