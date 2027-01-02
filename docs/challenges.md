# Challenges as files

A challenge is a JSON file. The public ones are in `apps/web/src/challenges/files`, and the name of a file is its id. A private one is the same file, packed into a link. `apps/web/src/challenges/format.ts` reads and checks both.

```json
{
  "format": 1,
  "title": { "en": "A Sunday by the lake", "de": "Ein Sonntag am See" },
  "icon": "heron",
  "circle": [48.01, 11.12, 8],
  "levels": [{ "goals": 2 }, { "species": 3 }],
  "goals": [{ "taxa": [4956] }, { "taxa": [47851], "hint": "Look at the bark." }, { "tags": ["wetland"] }]
}
```

Every text is either one text, or has one for `en`, for `de` or for both.

| Key | Contents |
| --- | --- |
| `title` | The name. Needed |
| `about`, `tips` | What it is about, and lists of tips for `en` and `de` |
| `by`, `on` | Who made it, and the day, such as `2027-01-02`. The game adds both to a private challenge, with the username on iNaturalist. Links from before version 0.1.25 have neither |
| `icon` | The name of a drawing in `apps/web/icons/woodcut.json`, or of a tag. It becomes the badge. Needed |
| `border`, `circle` or `regions` | Where finds count: corners as latitude and longitude, a middle with its radius in kilometres, or ids such as `AT` and `DE-BY`. Without any of them, all of Central Europe counts |
| `names` | Names of places that lead to it in the search, in lower case |
| `levels` | One to three, each harder than the one before. `goals` is the number of goals needed, and all of them without it. `species` is the number of different species for each goal, and one without it |
| `goals` | Up to 30. Needed |

A goal has:

| Key | Contents |
| --- | --- |
| `taxa` | Ids of iNaturalist. A species counts if it is one of them or in one of them |
| `tags` | Tags of the game. A species needs all of them |
| `each` | `role` or `habitat`: one species for each tag of that layer |
| `not` | Ids of species or groups that do not count after all |
| `shown` | Ids that stand for `taxa` in the data of the game, if that does not have them, as with tribes |
| `name`, `hint`, `part` | Without a name, it has that of its tags and groups. Goals in a row with the same `part` stand below it as a heading |
| `picture` | The id of the species on the picture. Without it, the one recorded most |
| `from`, `to` | The first and the last day on which a find has to be observed, such as `2027-05-01`. Either can stand alone. Without them, finds from any day count |

A goal needs `taxa`, `tags` or `each`. Rarer species that are not on the map count for `taxa`, but not for tags, because those are not known.

## Links

- `#challenge=<id>` leads to a public challenge.
- `#private=<code>` holds a private one: the JSON, packed with deflate, in base64url. Several codes with dots between them hold several.

Browsers do not send what follows the `#` to the server.
