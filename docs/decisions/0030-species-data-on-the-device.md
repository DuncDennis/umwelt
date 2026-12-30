# 30. Species data on the device

Date: 2026-12-30

## Decided

- The species data stays on the device until it changes. It is most of what has to load before the map shows, and a release made every phone load it again.
- A new version still shows the first time the app is opened after a release. This is why the app itself is not kept, which would open it faster.

## Starting point, open to change

- Three files are kept: the taxonomy with the records, the list of photos and the plan of the map. The texts on groups load after the map and are not kept.
- The app still has no service worker and needs a connection to open.
