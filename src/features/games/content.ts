import type { GuessMyAnswerQuestion, ThisOrThatQuestion } from "@/features/games/types";

export const THIS_OR_THAT_DECK: readonly ThisOrThatQuestion[] = [
  { id: "tt-sunrise", a: "Sunrise", a_emoji: "🌅", b: "Sunset", b_emoji: "🌇" },
  { id: "tt-coffee", a: "Coffee", a_emoji: "☕", b: "Tea", b_emoji: "🍵" },
  { id: "tt-beach", a: "Beach", a_emoji: "🏖️", b: "Mountains", b_emoji: "🏔️" },
  { id: "tt-night", a: "Night in", a_emoji: "🛋️", b: "Night out", b_emoji: "🌃" },
  { id: "tt-cook", a: "Cook together", a_emoji: "🍳", b: "Order in", b_emoji: "🥡" },
  { id: "tt-travel", a: "Road trip", a_emoji: "🚗", b: "Flight", b_emoji: "✈️" },
  { id: "tt-weather", a: "Rain", a_emoji: "🌧️", b: "Snow", b_emoji: "❄️" },
  { id: "tt-pets", a: "Cats", a_emoji: "🐈", b: "Dogs", b_emoji: "🐕" },
  { id: "tt-stories", a: "Books", a_emoji: "📚", b: "Movies", b_emoji: "🎬" },
  { id: "tt-breakfast", a: "Breakfast in bed", a_emoji: "🥐", b: "Brunch out", b_emoji: "🥞" },
  { id: "tt-plans", a: "Plan everything", a_emoji: "🗓️", b: "Wing it", b_emoji: "🎈" },
  { id: "tt-getaway", a: "City break", a_emoji: "🏙️", b: "Cabin in the woods", b_emoji: "🌲" },
  { id: "tt-message", a: "Love letter", a_emoji: "💌", b: "Voice note", b_emoji: "🎙️" },
  { id: "tt-dance", a: "Slow dance", a_emoji: "💃", b: "Dance like no one's watching", b_emoji: "🕺" },
  { id: "tt-sky", a: "Stargazing", a_emoji: "🌌", b: "Cloud watching", b_emoji: "☁️" },
  { id: "tt-italian", a: "Pizza", a_emoji: "🍕", b: "Pasta", b_emoji: "🍝" },
  { id: "tt-clock", a: "Early bird", a_emoji: "🐦", b: "Night owl", b_emoji: "🦉" },
  { id: "tt-games", a: "Board games", a_emoji: "🎲", b: "Video games", b_emoji: "🎮" },
  { id: "tt-taste", a: "Sweet", a_emoji: "🍰", b: "Savory", b_emoji: "🧀" },
  { id: "tt-dinner", a: "Picnic", a_emoji: "🧺", b: "Fancy dinner", b_emoji: "🍷" },
  { id: "tt-season", a: "Summer", a_emoji: "☀️", b: "Winter", b_emoji: "⛄" },
  { id: "tt-treat", a: "Hot chocolate", a_emoji: "🍫", b: "Ice cream", b_emoji: "🍦" },
  { id: "tt-day-out", a: "Museum", a_emoji: "🖼️", b: "Theme park", b_emoji: "🎢" },
  { id: "tt-seat", a: "Window seat", a_emoji: "🪟", b: "Aisle seat", b_emoji: "🚶" },
  { id: "tt-surprise", a: "Handwritten card", a_emoji: "✍️", b: "Surprise gift", b_emoji: "🎁" },
  { id: "tt-car", a: "Sing in the car", a_emoji: "🎤", b: "Podcast in the car", b_emoji: "🎧" },
  { id: "tt-active", a: "Hiking", a_emoji: "🥾", b: "Cycling", b_emoji: "🚲" },
  { id: "tt-swim", a: "Ocean swim", a_emoji: "🌊", b: "Lounge by the pool", b_emoji: "🏊" },
  { id: "tt-cozy", a: "Matching pajamas", a_emoji: "🧦", b: "Stealing their hoodie", b_emoji: "🧥" },
  { id: "tt-calls", a: "Spontaneous call", a_emoji: "📞", b: "Planned date night", b_emoji: "📅" },
  { id: "tt-close", a: "Morning cuddles", a_emoji: "🛏️", b: "Late-night talks", b_emoji: "🌙" },
  { id: "tt-stay", a: "Camping", a_emoji: "⛺", b: "Hotel", b_emoji: "🏨" },
  { id: "tt-snack", a: "Popcorn", a_emoji: "🍿", b: "Candy", b_emoji: "🍬" },
  { id: "tt-flowers", a: "Sunflowers", a_emoji: "🌻", b: "Roses", b_emoji: "🌹" },
  { id: "tt-storm", a: "Thunderstorms", a_emoji: "⛈️", b: "Clear skies", b_emoji: "🌤️" },
  { id: "tt-learn", a: "Learn a dance", a_emoji: "🩰", b: "Learn a language", b_emoji: "🗣️" },
  { id: "tt-browse", a: "Farmers market", a_emoji: "🥕", b: "Bookshop browse", b_emoji: "📖" },
  { id: "tt-unwind", a: "Bubble bath", a_emoji: "🛁", b: "Long shower", b_emoji: "🚿" },
  { id: "tt-lights", a: "Fireworks", a_emoji: "🎆", b: "Northern lights", b_emoji: "✨" },
  { id: "tt-explore", a: "Follow the map", a_emoji: "🗺️", b: "Get a little lost", b_emoji: "🧭" },
];

export const GUESS_MY_ANSWER_DECK: readonly GuessMyAnswerQuestion[] = [
  { id: "gm-sunday", prompt: "My perfect lazy Sunday", options: ["Sleeping in", "A long walk", "Brunch with friends", "Movie marathon"] },
  { id: "gm-comfort", prompt: "Comfort food after a long day", options: ["Noodles", "Pizza", "Something sweet", "A home-cooked meal"] },
  { id: "gm-trip", prompt: "My dream trip", options: ["Japan", "Italy", "Iceland", "Somewhere tropical"] },
  { id: "gm-power", prompt: "The superpower I'd pick", options: ["Teleporting", "Flying", "Pausing time", "Reading minds"] },
  { id: "gm-recharge", prompt: "How I recharge", options: ["Alone time", "With friends", "Outdoors", "Lots of sleep"] },
  { id: "gm-drink", prompt: "My morning drink", options: ["Coffee", "Tea", "Juice", "Just water"] },
  { id: "gm-love", prompt: "What makes me feel closest to you", options: ["Long talks", "Hugs", "Little surprises", "Doing nothing together"] },
  { id: "gm-karaoke", prompt: "Me at karaoke", options: ["Power ballad", "Pop anthem", "A duet", "Cheering from the crowd"] },
  { id: "gm-weekend", prompt: "A weekend away", options: ["Beach", "Mountains", "A big city", "A cozy cabin"] },
  { id: "gm-season", prompt: "My favorite season", options: ["Spring", "Summer", "Autumn", "Winter"] },
  { id: "gm-stress", prompt: "When I'm stressed, I", options: ["Go quiet", "Talk it out", "Keep busy", "Need a snack"] },
  { id: "gm-date", prompt: "My ideal date night", options: ["Dinner out", "Cooking together", "Movie night", "Something adventurous"] },
  { id: "gm-pet", prompt: "The pet I'd love", options: ["A dog", "A cat", "Something tiny", "No pets, thanks"] },
  { id: "gm-breakfast", prompt: "Breakfast, ideally", options: ["Sweet", "Savory", "Skip it", "Whatever's there"] },
  { id: "gm-home", prompt: "My dream home", options: ["City apartment", "House with a garden", "By the sea", "Somewhere remote"] },
  { id: "gm-afternoon", prompt: "A free afternoon, I'd", options: ["Nap", "Read", "Explore", "Call you"] },
  { id: "gm-clock", prompt: "I'm more of", options: ["An early bird", "A night owl", "It depends on the day"] },
  { id: "gm-movie", prompt: "Movie I'd pick tonight", options: ["Comedy", "Romance", "Thriller", "Animated"] },
  { id: "gm-reach", prompt: "My favorite way to hear from you", options: ["Text", "Voice note", "Phone call", "Video call"] },
  { id: "gm-pizza", prompt: "My pizza order", options: ["Margherita", "Pepperoni", "Veggie", "Pineapple, proudly"] },
  { id: "gm-talent", prompt: "My hidden talent", options: ["Cooking", "Singing", "Remembering details", "Napping anywhere"] },
  { id: "gm-cheer", prompt: "Best way to cheer me up", options: ["Make me laugh", "A hug", "Feed me", "Let me vent"] },
  { id: "gm-holiday", prompt: "On holiday, I like to", options: ["Relax", "Explore", "Plan everything", "Wing it"] },
  { id: "gm-group", prompt: "In a group, I'm the", options: ["Planner", "Joker", "Listener", "Snack bringer"] },
  { id: "gm-weather", prompt: "My ideal weather", options: ["Sunny and warm", "Crisp and cool", "Rainy", "Snowy"] },
  { id: "gm-pack", prompt: "First thing I pack", options: ["Snacks", "A book", "Headphones", "Comfy clothes"] },
  { id: "gm-dessert", prompt: "Dessert I can't refuse", options: ["Chocolate", "Ice cream", "Fruit", "Cheesecake"] },
  { id: "gm-craving", prompt: "My late-night craving", options: ["Chips", "Ice cream", "Toast", "Leftovers"] },
  { id: "gm-next-trip", prompt: "Our next trip should be", options: ["Somewhere new", "Back somewhere we loved", "A food trip", "Into nature"] },
  { id: "gm-gift", prompt: "A gift I'd love", options: ["Something handmade", "An experience", "Something practical", "A surprise"] },
];

export const DOODLE_WORDS: readonly string[] = [
  "cat", "sun", "house", "tree", "pizza", "heart", "moon", "flower", "coffee", "airplane",
  "umbrella", "star", "fish", "guitar", "cake", "bicycle", "rainbow", "cloud", "mountain", "boat",
  "balloon", "snowman", "key", "glasses", "rocket", "ice cream", "banana", "apple", "butterfly", "turtle",
  "penguin", "dog", "bird", "car", "train", "book", "candle", "clock", "lamp", "cactus",
  "donut", "crown", "ghost", "robot", "castle", "tent", "bridge", "lighthouse", "kite", "mushroom",
  "snail", "owl", "whale", "octopus", "dinosaur", "shoe", "hat", "sock", "gift", "ring",
  "phone", "camera", "pillow", "toothbrush", "cookie", "burger", "taco", "popcorn", "campfire", "island",
  "volcano", "sunflower", "leaf", "lightning", "planet", "anchor", "sailboat", "teapot", "headphones", "suitcase",
];

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

/** Picks fresh questions first, so recent rounds don't repeat until the deck runs low. */
export function pickRoundQuestions<T extends { id: string }>(
  deck: readonly T[],
  count: number,
  recentlyUsedIds: ReadonlySet<string> = new Set()
): T[] {
  const fresh = shuffled(deck.filter((question) => !recentlyUsedIds.has(question.id)));
  const used = shuffled(deck.filter((question) => recentlyUsedIds.has(question.id)));
  return [...fresh, ...used].slice(0, count);
}

export function pickDoodleWords(count: number, exclude: readonly string[] = []): string[] {
  const excluded = new Set(exclude);
  return shuffled(DOODLE_WORDS.filter((word) => !excluded.has(word))).slice(0, count);
}
