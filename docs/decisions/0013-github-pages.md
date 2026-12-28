# 13. GitHub Pages and the home screen

Date: 2026-12-28

## Decided

- The first public version runs on GitHub Pages. This replaces Cloudflare from decision 1.
- On the first visit on a phone, instructions show how to put the app on the home screen.

## Starting point, open to change

- Publishing is started by hand, not by every change to `main`.
- The instructions fit the browser that is open. Where it offers to install the app itself, a button does it. They do not show on a computer or in the installed app, nor again once closed. The info window opens them again.
- They come before the question for a username, because on an iPhone the installed app does not see what was stored in the browser.
- The info window leads to the legal notice and the privacy notice. The operator's name and address come from a secret of the repository, so that they are not in its history.
- The app has no service worker, so it needs a connection to open.
- The PNG icons in `apps/web/public` are drawn from `icon.svg`.
