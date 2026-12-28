<p align="center"><img src="branding/icon.png" width="112" alt=""></p>

# Zoomies

Small animals that live on your desktop. They stand on your Dock or taskbar and
on the tops of your windows, and they always have something going on.

![A tornado picks up a fox, a Persian cat and their wool while a corgi, a black cat and a rabbit run](branding/tornado.png)

## Install

**Mac** (Apple silicon and Intel)

```
curl -fsSL https://raw.githubusercontent.com/notshekhar/zoomies/main/install.sh | bash
```

It downloads the newest release, checks it, and puts `Zoomies.app` in
`/Applications`. The app is not notarized by Apple, so take this way rather than
opening the zip yourself: macOS would refuse to open it.

**Windows** (64-bit)

In PowerShell:

```
irm https://raw.githubusercontent.com/notshekhar/zoomies/main/install.ps1 | iex
```

Or take [`Zoomies-Setup.exe`](https://github.com/notshekhar/zoomies/releases/latest/download/Zoomies-Setup.exe)
and run it. It is not signed, so Windows may say it protected your PC: **More
info**, then **Run anyway**. Neither needs an administrator.

Then look for the paw in the menu bar or next to the clock.

## What they do

- **Thirty animals**, up to ten at once: eight cats, a shiba, a corgi, a
  dachshund, a rabbit, a fox and a red panda, and from the zoo and the farm a
  lion, tiger, panther, wolf, giraffe, zebra, horse, elephant, cow, pig, sheep,
  panda, raccoon, rat, capybara and koala. Each has a character of its own.
- **They hear what your computer plays** (Windows, and macOS 14.2 or newer): they
  dance to your music and hide from a horror film. macOS asks you first, and you
  can turn it off. It never uses the microphone, and nothing is recorded.
- **They can be heard too**, if you like: now and then a soft meow, moo or roar.
  Off until you switch it on.
- **They know each other.** They say hello, play tag, wash each other, nap in a
  pile, and some of them do not get along.
- **The capybara is everybody's friend.** It soaks in a hot spring with a yuzu on
  its head, and whoever is small enough climbs on its back for a nap. The koala
  does that too, when it is not asleep in its tree.
- **They are bodies, not animations.** Pick one up and throw it: it hits the
  walls, falls, and lands on its feet. The others watch it go by, or run.
- **They live on your windows.** Move a window and whoever sits on it notices.
- **Something happens now and then**: a tornado, a UFO, a treat that everybody
  wants, and more that you can find out yourself.
- **They stay out of the way.** Clicks go through to what is below them, and on
  Windows they leave while a film or a game fills the screen.

<p align="center"><img src="branding/settings.png" width="440" alt="The Zoomies window, where you pick your animals"></p>

The paw opens the window where you pick who lives with you, how large they are,
and whether they run after your mouse.

## Remove it

Mac:

```
curl -fsSL https://raw.githubusercontent.com/notshekhar/zoomies/main/install.sh | bash -s -- --uninstall
```

Windows: **Settings → Apps → Installed apps → Zoomies → Uninstall**.

## Good to know

- It does not update itself yet. Install it again to get a newer one.
- It sends nothing anywhere: it has no account and makes no network calls.
- To know what to stand on, it asks the system where your windows are. It does
  not read what is in them.

## Build it

You need [Bun](https://bun.sh) 1.5, [Zig](https://ziglang.org/download) 0.17.1 and
a C++ compiler: Xcode's command line tools on a Mac, LLVM and Visual Studio's
build tools on Windows, where the installer also needs
[Inno Setup](https://jrsoftware.org/isinfo.php).

```
bun install
bun run dev        # start it
bun run test       # types and tests
bun run package    # apps/zoomies/release
```

With a copy of pet-engine beside this folder, `scripts/run-local.sh` starts the app
with the animals from there. It does not need Zig.

This is the app. The animals are
[pet-engine](https://github.com/notshekhar/pet-engine), and live in
[oren](https://github.com/notshekhar/oren) too.
