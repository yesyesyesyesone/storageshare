<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/readme/pour-dark.webp">
  <img src="site/readme/pour-light.webp" width="520" alt="A glass marked 200 GB tips over and pours its red juice down into an empty glass, until that one is full.">
</picture>

# Storage Share

**Your friends' empty space, as a drive on your computer.**

[How it works](#how-it-works) · [Get it](#get-it) · [What it does](#what-it-does) · [Website](#the-website)

</div>

Your laptop is full. Your friend Sam has 200 GB sitting empty. Sam pours some into your cup, and it shows up on your computer as a drive you use like any other.

<img src="site/readme/app.webp" alt="The app. Your drives and your friends are glasses of juice, and you drag a slice of citrus up or down to choose how much space each friend gets.">

*The real app, with made-up friends and files. Every glass is somebody's space, and you pull the juice up or down to share more or less.*

> [!WARNING]
> This is an early version, so don't keep your only copy of anything in it. The Mac app works. The Windows and Linux ones open and connect on GitHub's test computers, but nobody has used them at home yet.

## How it works

1. **Your friend picks how much**, like 200 GB, and gets a code that works once.
2. **You type in the code** while they have Storage Share open.
3. **A drive shows up** in Finder or File Explorer, called Storage Share.
4. **You drop files on the app.** They get locked, then saved with two friends.
5. **You open them like normal**, and they come back over the internet.

You always see all your files and folders. The files themselves live on your friends' computers, so they don't fill up yours.

## Get it

### Mac

Get [Node.js](https://nodejs.org) 24 or newer and [Xcode](https://apps.apple.com/app/xcode/id497799835) (a big download). Then paste this into Terminal. It makes the app and opens it.

```bash
git clone https://github.com/yesyesyesyesone/storageshare &&
cd storageshare &&
npm ci --ignore-scripts &&
npm run app &&
open "dist/Storage Share.app"
```

### Windows and Linux

There's nothing to download yet, but you can make it yourself. Get [Node.js](https://nodejs.org) 24 or newer and [Git](https://git-scm.com/downloads), then run these one at a time:

```bash
git clone https://github.com/yesyesyesyesone/storageshare
cd storageshare
npm ci --ignore-scripts
npm run app
```

Look in `dist`. Windows gets a folder with the app in it, and Linux gets a `.deb`.

### Just looking?

`npm run practice` opens it with made-up friends and files, so you can click everything.

Closing the window keeps Storage Share running, so friends can still reach their files. Quit stops it.

## What it does

| Your files | Your friends |
| --- | --- |
| **Locked before they leave.** Friends can't open your files or see their names. | **Groups.** Make one for your friends and give it a color. |
| **Two copies.** Each file is saved with two friends, in case one computer is off or breaks. | **You choose how much.** Pull the juice up or down for each friend, and see what they've used. |
| **Checked before deleting.** Nothing leaves your laptop until both copies are checked and you say yes. | **Codes for space.** Make a code worth 50 GB and send it to a friend. |
| **Only loads what you need.** Opening a big file gets the parts you use, not the whole thing. | **Shut-off alerts.** Find out when a friend's PC turns off, and when it's back. |
| **Finds old files for you.** It looks for ones you could move out to free up space. | **Take your space back.** Your friend's files move somewhere safe first. |

## Good to know

- A friend's computer has to be on for you to open files stored there. It works best when someone in the group has a PC that stays on.
- You need two friends, so every file has a spare copy.
- Big files are only as fast as your friend's upload speed.
- It's best for things you don't open much, like old projects, photos and downloads. Don't run games from it.
- Only share space with people you trust.

## The website

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/readme/website-dark.webp">
  <img src="site/readme/website-light.webp" alt="The website: a big glass of red juice in front of rings like a hard disk, next to the words: Sam has 200 GB to spare.">
</picture>

You scroll, and Sam's cup pours down the page into yours. It's all in [`site`](site), with no frameworks. The cup is a real 3D scene made in Blender, and [`site/film`](site/film) has the code that builds it. To open it on your computer:

```bash
python3 -m http.server 4800 --directory site
```

Then go to [localhost:4800](http://localhost:4800).

## How it's built

- [iroh](https://www.iroh.computer) connects two computers directly, and what they send is encrypted. If a router won't allow that, it goes through iroh's free public relay, which is very slow (about 50 KB a second). The relay can see your IP address and how much you send, but not what.
- Files are locked with AES-256 before they leave.
- The Mac drive is WebDAV. So is the Linux one, through the files app. On Windows it uses the same system OneDrive does.

## What's next

- [x] Test the drive on one Mac with a pretend friend
- [x] Connect with a code over the internet
- [x] Two copies, and checking both before deleting
- [x] Groups, sliders, usage and codes for space
- [x] Shut-off alerts
- [x] An app you double-click on a Mac
- [ ] Try the Windows and Linux apps on real PCs
- [ ] First version to download
- [ ] Recovery words, so a set of words gets your files back if your laptop dies
- [ ] An optional locked copy of your own files in your iCloud Drive
- [ ] Keep whole folders on your laptop
