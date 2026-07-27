# Anonymous Task Check-in

A GitHub Pages frontend backed by Google Apps Script.

## Modes

### Task check-in

Opening a task URL immediately checks that task in the Google Sheet. There is no
second confirmation button.

```text
https://robertwu266.github.io/discord_bot/userID=12#task=morning_revival
```

The `userID` is the spreadsheet row number. URLs keep the English task keys,
while the site and spreadsheet display Traditional Chinese labels:

| URL task key | Display label |
| --- | --- |
| `morning_revival` | `晨興` |
| `night_life_study` | `晚上生命讀經` |
| `morning_life_study` | `早上生命讀經` |
| `home_meeting` | `家聚會` |
| `preach` | `傳福音` |
| `sunday_meeting` | `主日_僅限小羊` |

An unknown row prints `userID not founded`; an unknown task prints
`task not founded`.

### Registration

Opening the root URL displays registration:

https://robertwu266.github.io/discord_bot/

The user enters a name and one property: `brother`, `sister`, `male`, or
`female`. The backend writes the first empty row and uses that row number as the
private implementation value for `userID`. The page does not print the ID by
itself; it prints each Chinese task name and its complete task URL, separated by
a blank line. One **Copy** button after the complete output copies all six task
names, URLs, and blank lines together, then changes to **Copied**.

## Sheet schema

| Column | Value |
| --- | --- |
| A | `name` |
| B | `property` |
| C | `晨興` |
| D | `晚上生命讀經` |
| E | `早上生命讀經` |
| F | `家聚會` |
| G | `傳福音` |
| H | `主日_僅限小羊` |

The task columns contain native Google Sheets Boolean checkboxes.

## Daily count

The Apps Script records four snapshot rows in
[daily_count_church](https://docs.google.com/spreadsheets/d/1kRJeaoRCQsv0pIBPkh3tH0vHG8HHbk1HUeLgubS3L7I/edit)
at 23:59 Asia/Taipei time each day, one each for `brother`, `sister`,
`male`, and `female`. Each row contains:

| Column | Value |
| --- | --- |
| A | 日期（`MMdd`，例如 `0727`） |
| B | 分類 |
| C | 總人數 |
| D | 晨興 |
| E | 晚上生命讀經 |
| F | 早上生命讀經 |
| G | 家聚會 |
| H | 傳福音 |
| I | 主日_僅限小羊 |

Each class total and its six task totals count only named source rows with that
property. A second run on the same date updates the same four rows instead of
appending duplicates. After the scheduled snapshot is saved, the source task
checkboxes in `C2:H501` are reset to unchecked for the next day. The manual
`recordDailyCount` function records without clearing them. Google can run an
Apps Script time trigger slightly after its scheduled time; the trigger is set
for 23:59 and never intentionally runs early.

## Deploy the updated Apps Script backend

The frontend requires the matching backend version in
[`backend/Code.gs`](backend/Code.gs).

1. Open the existing project at https://script.google.com.
2. Replace its `Code.gs` with [`backend/Code.gs`](backend/Code.gs).
3. Open **Project Settings**, enable **Show "appsscript.json" manifest file in
   editor**, and replace it with [`backend/appsscript.json`](backend/appsscript.json).
4. Select **Deploy → Manage deployments**.
5. Edit the active web app deployment.
6. Choose **New version**, then **Deploy**.
7. Keep **Execute as: Me** and **Who has access: Anyone**.
8. Select `setupDailyCountTrigger` from the function menu and click **Run** once.
   Approve the requested spreadsheet and trigger permissions. Do not run it a
   second time unless you want to replace the existing schedule.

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
