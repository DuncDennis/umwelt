# 13. GitHub Pages and the home screen

Date: 2026-12-28

## Decided

- The first public version runs on GitHub Pages. This replaces Cloudflare from decision 1.
- On the first visit on a phone, instructions show how to put the app on the home screen.
- The first version is a beta, 0.1.0. The site says so beside its name and in the info window.

## Starting point, open to change

- Publishing is started by hand, not by every change to `main`.
- The instructions fit the browser that is open. Where it offers to install the app itself, a button does it. They do not show on a computer or in the installed app, nor again once closed. The info window opens them again.
- They come before the question for a username, because on an iPhone the installed app does not see what was stored in the browser.
- The info window leads to the privacy notice. Contact is through the issues on GitHub. The secret `OPERATOR` can add a legal notice, see the README.
- The app has no service worker, so it needs a connection to open.
- The PNG icons in `apps/web/public` are drawn from `icon.svg`.
