// Made-up friends and files, so the layout has something to show. The real app will fill this in itself.
// Sizes are in GB. "gives" is what a friend lends you, "gets" is what you lend them.
const SAMPLE = {
  groups: [
    { id: "game", name: "Game Night", color: "orange" },
    { id: "family", name: "Family", color: "green" },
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
  sending: { name: "Old laptop backup", size: 16, sent: 6, copy: 1, left: "About 6 hours left" },
  disks: [
    { name: "Main drive", size: 500, own: 180 },
    { name: "USB drive", size: 1000, own: 610, unplugs: true },
  ],
  disk: 0,
  codes: [{ code: "H4TW-9KXD", size: 20, left: "23 hours left" }],
  alerts: [
    { text: "Leo's PC shut off", more: "You can still open everything. Sam and Maya have the other copies.", time: "4:12 PM", isNew: true },
    { text: "3D models is saved with 2 friends", more: "", time: "1:05 PM" },
    { text: "Maya's PC is back on", more: "", time: "11:40 AM" },
  ],
};

// The one code that works in this preview: 50 GB more from Sam.
const SAMPLE_CODE = { code: "K7QM-4RZP", friend: "sam", size: 50 };
