// Made-up friends and files, so the layout has something to show. The real app will fill this in itself.
// Sizes are in GB. "gives" is what a friend lends you, "gets" is what you lend them.
const ON_MAC = /Mac/.test(navigator.platform);
const SAMPLE = {
  device: ON_MAC ? "MacBook Pro" : "My PC",
  groups: [
    { id: "game", name: "Game Night", color: "lilac" },
    { id: "family", name: "Family", color: "lime" },
  ],
  friends: [
    { id: "sam", name: "Sam", pc: "Gaming PC", group: "game", on: true, gives: 200, gets: 50, using: 22, alerts: true },
    { id: "maya", name: "Maya", pc: "MacBook Air", group: "game", on: true, gives: 200, gets: 60, using: 41, alerts: true },
    { id: "leo", name: "Leo", pc: "Old desktop", group: "game", on: false, gives: 100, gets: 40, using: 0, alerts: true },
    { id: "dad", name: "Dad", pc: "Office PC", group: "family", on: true, gives: 100, gets: 30, using: 12, alerts: false },
  ],
  // "with" is the friends holding a copy. "here" means it's kept on this computer too.
  files: [
    { name: "Game installers", size: 38, with: ["sam", "maya"], here: false },
    { name: "Minecraft worlds", size: 34, with: ["sam", "maya"], here: false },
    { name: "Photos 2025", size: 28, with: ["sam", "leo"], here: false },
    { name: "Family photos", size: 26, with: ["dad", "sam"], here: false },
    { name: "Old school projects", size: 12, with: ["maya", "leo"], here: true },
    { name: "3D models", size: 8, with: ["maya", "leo"], here: false, original: true }, // the one you dragged in is still on this computer
  ],
  // Files on this computer you haven't opened in a long time, that no app or project needs. "last" is when you last did.
  old: { days: 180, auto: false, files: [
    { name: "Lake trip video.mov", kind: "Video", size: 31, last: Date.now() - 430 * 864e5 },
    { name: "Old game installer.dmg", kind: "Installer", size: 24, last: Date.now() - 610 * 864e5 },
    { name: "Band practice.wav", kind: "Music", size: 17, last: Date.now() - 300 * 864e5 },
    { name: "School slides.pdf", kind: "Document", size: 14, last: Date.now() - 790 * 864e5 },
  ] },
  line: [], // waiting for the file that's sending
  sending: { name: "Old laptop backup", size: 16, sent: 6, copy: 1 },
  disks: [
    { name: ON_MAC ? "Macintosh HD" : "C: drive", size: 500, own: 455 },
    { name: ON_MAC ? "USB drive" : "D: drive", size: 1000, own: 640, unplugs: ON_MAC },
  ],
  disk: 1, // the drive your friends' files go on
  codes: [{ code: "H4TW-9KXD-R7LC", size: 20, left: "23 hours left" }], // space you're giving that nobody has taken yet
  request: null, // the code you made to ask for space
  alerts: [
    { text: "Leo's PC shut off", more: "You can still open everything. Sam and Maya have the other copies.", time: "4:12 PM", isNew: true },
    { text: "3D models is saved with 2 friends", more: "", time: "1:05 PM" },
    { text: "Maya's PC is back on", more: "", time: "11:40 AM" },
  ],
};

// The two codes that work in this preview: Sam giving you space, and Maya asking for some of yours.
const SAMPLE_CODES = {
  "K7QM-4RZP-9XDA": { friend: "sam", gives: 50 },
  "N3WT-6HBE-2JVF": { friend: "maya", asks: 40 },
};
