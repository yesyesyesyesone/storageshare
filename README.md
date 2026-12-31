# Storage Share

**Your friends' empty space, as a drive on your computer.**

> **Status: early version.** It runs from the code, and two computers can connect with a code over the internet. The Mac app works. The Windows and Linux ones open and connect on GitHub's test computers, but nobody has used them at home yet, so don't keep your only copy of anything in it.

Your laptop is full. Your friend's PC has 200 GB sitting empty. Storage Share turns that empty space into a drive on your laptop that you use like any other drive.

## How it works

1. Your friend picks how much space to share, like 200 GB, and gets a code. It works once.
2. You type in the code while they have Storage Share open.
3. A **Storage Share** drive shows up in Finder or File Explorer.
4. You drop files on the app. They get locked, then saved on two friends' computers.
5. You open a file like normal, and it comes back over the internet.

You always see all your files and folders. The files themselves live on your friends' computers, so they don't fill up yours.

## Features

Recovery words, the iCloud copy and "Keep on this laptop" for whole folders aren't built yet.

**Your files**

- **Locked before they leave.** Files are encrypted on your computer, so your friends can't open them or see their names.
- **Two copies.** Each file is saved with two friends, in case one computer is off or breaks.
- **Checked before deleting.** Nothing is removed from your laptop until both copies have been checked and you say yes.
- **Only loads what you need.** Opening a big file gets the parts you use, not the whole thing.
- **Keep on this laptop.** Pick the folders you use every day and they stay on your computer.
- **Recovery words.** If your laptop dies, a set of words gets your files back on a new one.

**Sharing with friends**

- **Groups.** Make one for your friends and give it a color.
- **You choose how much.** A slider for each friend, and you can see how much each one has used.
- **Codes for space.** Make a code worth 50 GB and send it to a friend.
- **Shut-off alerts.** Get a notification when a friend's PC turns off, and when it comes back.
- **Take your space back.** Your friend's files move somewhere safe first.

**For Mac users**

- **iCloud copy (optional).** Save a locked copy of your own files in your own iCloud Drive. It's off unless you turn it on, and it never holds friends' files.

## Good to know

- A friend's computer has to be on for you to open files stored there. It works best when someone in the group has a PC that stays on.
- Big files are only as fast as your friend's upload speed.
- It's best for things you don't open much, like old projects, photos and downloads. Don't run games from it.
- Only share space with people you trust.

## Try it

You need [Node.js](https://nodejs.org) 24 or newer.

```bash
npm ci --ignore-scripts
npm start
```

`npm run app` makes the app you double-click, in `dist`, for the kind of computer you're on. A Mac needs Xcode for that. Windows needs nothing extra. Linux makes a `.deb`.

Closing the window keeps Storage Share running, so friends can still reach their files. Quit stops it.

`npm run practice` opens it with made-up friends and files, so you can click everything.

## How it's built

- [iroh](https://www.iroh.computer) connects two computers directly, and what they send is encrypted. If a router won't allow that, it goes through iroh's free public relay, which is very slow (about 50 KB a second). The relay can see your IP address and how much you send, but not what.
- Files are locked with AES-256 before they leave.
- The Mac drive is WebDAV. So is the Linux one, through the files app. On Windows it uses the same system OneDrive does.

## Roadmap

- [x] Test the drive on one Mac with a pretend friend
- [x] Connect with a code over the internet
- [x] Two copies, and checking both before deleting
- [x] Groups, sliders, usage and codes for space
- [x] Shut-off alerts
- [x] An app you double-click on a Mac
- [ ] Try the Windows and Linux apps on real PCs
- [ ] Recovery words and the iCloud copy
- [ ] First version to download
