# Storage Share

**Your friends' empty space, as a drive on your computer.**

> **Status: planning.** There is nothing to download yet. This page describes what Storage Share is going to be.

Your laptop is full. Your friend's PC has 200 GB sitting empty. Storage Share turns that empty space into a drive on your laptop that you use like any other drive.

## How it will work

1. Your friend picks how much space to share, like 200 GB, and gets a code.
2. You type in the code, and your friend clicks Allow.
3. A **Storage Share** drive shows up in Finder or File Explorer.
4. You drag files in. They get locked, then saved on your friends' computers.
5. You open a file like normal, and it comes back over the internet.

You always see all your files and folders. The files themselves live on your friends' computers, so they don't fill up yours.

## Planned features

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

## How it will be built

- [rclone](https://rclone.org) for the drive, the encryption and loading only the parts of a file you need
- [iroh](https://www.iroh.computer) for connecting two computers directly
- Mac and Windows first

These are the current picks and still need to be tested together.

## Roadmap

- [ ] Test the drive on one Mac with a pretend friend
- [ ] Connect two real computers with a code
- [ ] Two copies, checks and recovery words
- [ ] Groups, sliders, usage and codes for space
- [ ] Shut-off alerts and the iCloud copy
- [ ] First version to download
