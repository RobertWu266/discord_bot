# Anonymous Task Check-in

A GitHub Pages frontend backed by Google Apps Script.

## Modes

### Task check-in

Opening a task URL immediately checks that task in the Google Sheet. There is no
second confirmation button.

```text
https://robertwu266.github.io/discord_bot/userID=12#task=morning_revival
```

The `userID` is the spreadsheet row number. The task must be one of:

- `morning_revival`
- `night_life_study`
- `morning_life_study`
- `home_meeting`
- `preach`
- `sunday_meeting`

An unknown row prints `userID not founded`; an unknown task prints
`task not founded`.

### Registration

Opening the root URL displays registration:

https://robertwu266.github.io/discord_bot/

The user enters a name and one property: `brother`, `sister`, `male`, or
`female`. The backend writes the first empty row and uses that row number as the
private implementation value for `userID`. The page does not print the ID by
itself; it prints each task name and its complete task URL, separated by a blank
line.

## Sheet schema

| Column | Value |
| --- | --- |
| A | `name` |
| B | `property` |
| C | `morning_revival` |
| D | `night_life_study` |
| E | `morning_life_study` |
| F | `home_meeting` |
| G | `preach` |
| H | `sunday_meeting` |

The task columns contain native Google Sheets Boolean checkboxes.

## Deploy the updated Apps Script backend

The frontend requires the matching backend version in
[`backend/Code.gs`](backend/Code.gs).

1. Open the existing project at https://script.google.com.
2. Replace its `Code.gs` with [`backend/Code.gs`](backend/Code.gs).
3. Select **Deploy → Manage deployments**.
4. Edit the active web app deployment.
5. Choose **New version**, then **Deploy**.
6. Keep **Execute as: Me** and **Who has access: Anyone**.

The existing `/exec` URL normally remains unchanged.

## Why `404.html` exists

GitHub Pages is static and has no dynamic routes. The matching
[`404.html`](404.html) renders the app when a URL such as `/userID=12` is
requested, while preserving the exact path and `#task` fragment.

## Run and test locally

```bash
python3 -m http.server 8000
deno test
```

The automated tests mock Apps Script and never modify the live spreadsheet.
