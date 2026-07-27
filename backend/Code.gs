const APP_CONFIG = Object.freeze({
  spreadsheetId: "1vRbaX8DO7dN-N7QHP9FlIE4KiHn9KjYaVfbAseKoqmU",
  sheetName: "Sheet1",
  dailyCountSpreadsheetId: "1kRJeaoRCQsv0pIBPkh3tH0vHG8HHbk1HUeLgubS3L7I",
  dailyCountSheetName: "每日統計",
  timeZone: "Asia/Taipei",
  firstDataRow: 2,
  maximumDataRows: 500,
});

const DAILY_COUNT_TARGET_DATE_PROPERTY = "dailyCountTargetDate";

const TASKS = Object.freeze([
  Object.freeze({ key: "morning_revival", label: "晨興" }),
  Object.freeze({ key: "night_life_study", label: "晚上生命讀經" }),
  Object.freeze({ key: "morning_life_study", label: "早上生命讀經" }),
  Object.freeze({ key: "home_meeting", label: "家聚會" }),
  Object.freeze({ key: "preach", label: "傳福音" }),
  Object.freeze({ key: "sunday_meeting", label: "主日_僅限小羊" }),
]);

const PROPERTIES = Object.freeze([
  "brother",
  "sister",
  "male",
  "female",
]);

function doGet(event) {
  const parameters = event && event.parameter ? event.parameter : {};
  const callback = validateCallback_(parameters.callback);
  let payload;

  try {
    payload = routeRequest_(parameters);
  } catch (error) {
    console.error(error);
    payload = {
      ok: false,
      error: {
        code: error.apiCode || "INTERNAL_ERROR",
        message: error.apiCode
          ? error.message
          : "The spreadsheet service encountered an error.",
      },
    };
  }

  return ContentService.createTextOutput(
    callback + "(" + JSON.stringify(payload) + ");",
  ).setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function routeRequest_(parameters) {
  const action = String(parameters.action || "").toLowerCase();
  if (action === "check") {
    return checkTask_(
      validateUserID_(parameters.userID),
      validateTask_(parameters.task),
    );
  }
  if (action === "register") {
    return registerUser_(
      validateName_(parameters.name),
      validateProperty_(parameters.property),
    );
  }
  throw apiError_("INVALID_ACTION", "action not founded");
}

function checkTask_(userID, task) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    throw apiError_("BUSY", "The service is busy. Try again.");
  }

  try {
    const sheet = getSheet_();
    assertSchema_(sheet);
    if (
      userID < APP_CONFIG.firstDataRow ||
      userID >= APP_CONFIG.firstDataRow + APP_CONFIG.maximumDataRows
    ) {
      throw apiError_("USER_NOT_FOUND", "userID not founded");
    }

    const name = String(sheet.getRange(userID, 1).getValue()).trim();
    if (!name) {
      throw apiError_("USER_NOT_FOUND", "userID not founded");
    }

    const taskColumn = TASKS.findIndex(function (candidate) {
      return candidate.key === task.key;
    }) + 3;
    const cell = sheet.getRange(userID, taskColumn);
    cell.setValue(true);
    SpreadsheetApp.flush();

    return {
      ok: true,
      name: name,
      task: task.key,
      taskLabel: task.label,
      enabled: true,
    };
  } finally {
    lock.releaseLock();
  }
}

function registerUser_(name, property) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    throw apiError_("BUSY", "The service is busy. Try again.");
  }

  try {
    const sheet = getSheet_();
    assertSchema_(sheet);
    const names = sheet
      .getRange(
        APP_CONFIG.firstDataRow,
        1,
        APP_CONFIG.maximumDataRows,
        1,
      )
      .getValues()
      .map(function (row) {
        return String(row[0]).trim();
      });
    const normalizedName = name.toLowerCase();

    if (
      names.some(function (existingName) {
        return existingName.toLowerCase() === normalizedName;
      })
    ) {
      throw apiError_("DUPLICATE_NAME", "name already registered");
    }

    const emptyIndex = names.findIndex(function (existingName) {
      return !existingName;
    });
    if (emptyIndex === -1) {
      throw apiError_("SHEET_FULL", "registration is full");
    }

    const userID = APP_CONFIG.firstDataRow + emptyIndex;
    const values = [[name, property].concat(TASKS.map(function () {
      return false;
    }))];
    sheet.getRange(userID, 1, 1, 2 + TASKS.length).setValues(values);

    const propertyRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(PROPERTIES, true)
      .setAllowInvalid(false)
      .build();
    const checkboxRule = SpreadsheetApp.newDataValidation()
      .requireCheckbox()
      .setAllowInvalid(false)
      .build();
    sheet.getRange(userID, 2).setDataValidation(propertyRule);
    sheet
      .getRange(userID, 3, 1, TASKS.length)
      .setDataValidations([TASKS.map(function () {
        return checkboxRule;
      })]);
    SpreadsheetApp.flush();

    return {
      ok: true,
      name: name,
      property: property,
      userID: userID,
    };
  } finally {
    lock.releaseLock();
  }
}

function setupDailyCountTrigger() {
  assertSchema_(getSheet_());
  assertDailyCountSchema_(getDailyCountSheet_());

  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === "runDailyCountTrigger") {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  PropertiesService.getScriptProperties()
    .deleteProperty(DAILY_COUNT_TARGET_DATE_PROPERTY);
  return scheduleNextDailyCountTrigger_();
}

function runDailyCountTrigger() {
  const properties = PropertiesService.getScriptProperties();
  const targetDate = properties.getProperty(
    DAILY_COUNT_TARGET_DATE_PROPERTY,
  );

  try {
    return recordDailyCountForDate_(
      targetDate || formatDateKey_(new Date()),
      true,
    );
  } finally {
    properties.deleteProperty(DAILY_COUNT_TARGET_DATE_PROPERTY);
    scheduleNextDailyCountTrigger_();
  }
}

function recordDailyCount() {
  return recordDailyCountForDate_(formatDateKey_(new Date()), false);
}

function recordDailyCountForDate_(dateKey, resetTaskCheckboxes) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    throw apiError_("BUSY", "The service is busy. Try again.");
  }

  try {
    const sourceSheet = getSheet_();
    assertSchema_(sourceSheet);
    const rows = sourceSheet
      .getRange(
        APP_CONFIG.firstDataRow,
        1,
        APP_CONFIG.maximumDataRows,
        2 + TASKS.length,
      )
      .getValues();
    const snapshots = summarizeDailyRowsByProperty_(rows);
    const dailyCountSheet = getDailyCountSheet_();
    assertDailyCountSchema_(dailyCountSheet);
    const targetRow = findDailyCountStartRow_(dailyCountSheet, dateKey);
    const dateValue = new Date(dateKey + "T00:00:00+08:00");
    const dailyRows = snapshots.map(function (snapshot) {
      return [
        dateValue,
        snapshot.property,
        snapshot.totalNames,
      ].concat(snapshot.taskCounts);
    });

    dailyCountSheet
      .getRange(
        targetRow,
        1,
        PROPERTIES.length,
        3 + TASKS.length,
      )
      .setValues(dailyRows);
    dailyCountSheet
      .getRange(targetRow, 1, PROPERTIES.length, 1)
      .setNumberFormat("MMdd");
    SpreadsheetApp.flush();

    if (resetTaskCheckboxes) {
      sourceSheet
        .getRange(
          APP_CONFIG.firstDataRow,
          3,
          APP_CONFIG.maximumDataRows,
          TASKS.length,
        )
        .uncheck();
      SpreadsheetApp.flush();
    }

    return {
      date: dateKey,
      groups: snapshots,
      startRow: targetRow,
      checkboxesCleared: Boolean(resetTaskCheckboxes),
    };
  } finally {
    lock.releaseLock();
  }
}

function scheduleNextDailyCountTrigger_() {
  const now = new Date();
  const localDateParts = Utilities
    .formatDate(now, APP_CONFIG.timeZone, "yyyy,MM,dd")
    .split(",")
    .map(Number);
  let nextRun = new Date(Date.UTC(
    localDateParts[0],
    localDateParts[1] - 1,
    localDateParts[2],
    15,
    59,
  ));

  if (nextRun.getTime() <= now.getTime()) {
    nextRun = new Date(nextRun.getTime() + 24 * 60 * 60 * 1000);
  }

  const targetDate = Utilities.formatDate(
    nextRun,
    APP_CONFIG.timeZone,
    "yyyy-MM-dd",
  );
  PropertiesService.getScriptProperties().setProperty(
    DAILY_COUNT_TARGET_DATE_PROPERTY,
    targetDate,
  );
  const trigger = ScriptApp
    .newTrigger("runDailyCountTrigger")
    .timeBased()
    .at(nextRun)
    .create();

  return {
    targetDate: targetDate,
    scheduledFor: nextRun.toISOString(),
    triggerId: trigger.getUniqueId(),
  };
}

function summarizeDailyRowsByProperty_(rows) {
  const summaries = {};
  PROPERTIES.forEach(function (property) {
    summaries[property] = {
      property: property,
      totalNames: 0,
      taskCounts: TASKS.map(function () {
        return 0;
      }),
    };
  });

  rows.forEach(function (row) {
    if (!String(row[0] || "").trim()) {
      return;
    }

    const property = String(row[1] || "").trim().toLowerCase();
    const summary = summaries[property];
    if (!summary) {
      throw apiError_(
        "CONFIGURATION_ERROR",
        "registered user property not founded",
      );
    }

    summary.totalNames += 1;
    summary.taskCounts.forEach(function (_count, index) {
      if (row[index + 2] === true) {
        summary.taskCounts[index] += 1;
      }
    });
  });

  return PROPERTIES.map(function (property) {
    return summaries[property];
  });
}

function findDailyCountStartRow_(sheet, dateKey) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return 2;
  }

  const dateAndProperty = sheet
    .getRange(2, 1, lastRow - 1, 2)
    .getValues();
  const existingIndex = dateAndProperty.findIndex(function (row) {
    return row[0] && formatDateKey_(new Date(row[0])) === dateKey;
  });
  if (existingIndex === -1) {
    return lastRow + 1;
  }

  const existingProperties = dateAndProperty
    .slice(existingIndex, existingIndex + PROPERTIES.length)
    .map(function (row) {
      return String(row[1] || "").trim().toLowerCase();
    });
  if (existingProperties.join("\n") !== PROPERTIES.join("\n")) {
    throw apiError_(
      "CONFIGURATION_ERROR",
      "daily count property rows not founded",
    );
  }
  return existingIndex + 2;
}

function formatDateKey_(date) {
  return Utilities.formatDate(date, APP_CONFIG.timeZone, "yyyy-MM-dd");
}

function getSheet_() {
  const spreadsheet = SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);
  const sheet = spreadsheet.getSheetByName(APP_CONFIG.sheetName);
  if (!sheet) {
    throw apiError_("CONFIGURATION_ERROR", "sheet not founded");
  }
  return sheet;
}

function getDailyCountSheet_() {
  const spreadsheet = SpreadsheetApp.openById(
    APP_CONFIG.dailyCountSpreadsheetId,
  );
  const sheet = spreadsheet.getSheetByName(
    APP_CONFIG.dailyCountSheetName,
  );
  if (!sheet) {
    throw apiError_(
      "CONFIGURATION_ERROR",
      "daily count sheet not founded",
    );
  }
  return sheet;
}

function assertSchema_(sheet) {
  const prefix = ["name", "property"];
  const englishHeaders = prefix.concat(TASKS.map(function (task) {
    return task.key;
  }));
  const chineseHeaders = prefix.concat(TASKS.map(function (task) {
    return task.label;
  }));
  const actual = sheet
    .getRange(1, 1, 1, englishHeaders.length)
    .getValues()[0]
    .map(function (value) {
      return String(value).trim();
    });
  const serialized = actual.join("\n");
  if (
    serialized !== englishHeaders.join("\n") &&
    serialized !== chineseHeaders.join("\n")
  ) {
    throw apiError_("CONFIGURATION_ERROR", "sheet schema not founded");
  }
}

function assertDailyCountSchema_(sheet) {
  const expected = ["日期", "分類", "總人數"].concat(TASKS.map(function (task) {
    return task.label;
  }));
  const actual = sheet
    .getRange(1, 1, 1, expected.length)
    .getValues()[0]
    .map(function (value) {
      return String(value).trim();
    });
  if (actual.join("\n") !== expected.join("\n")) {
    throw apiError_(
      "CONFIGURATION_ERROR",
      "daily count schema not founded",
    );
  }
}

function validateUserID_(value) {
  const userID = Number(value);
  if (!Number.isInteger(userID) || userID < APP_CONFIG.firstDataRow) {
    throw apiError_("USER_NOT_FOUND", "userID not founded");
  }
  return userID;
}

function validateTask_(value) {
  const taskKey = String(value || "").trim();
  const task = TASKS.find(function (candidate) {
    return candidate.key === taskKey;
  });
  if (!task) {
    throw apiError_("TASK_NOT_FOUND", "task not founded");
  }
  return task;
}

function validateName_(value) {
  const name = String(value || "").trim();
  if (
    !name ||
    name.length > 80 ||
    /[\u0000-\u001F\u007F]/.test(name)
  ) {
    throw apiError_("INVALID_NAME", "name not founded");
  }
  return name;
}

function validateProperty_(value) {
  const property = String(value || "").trim().toLowerCase();
  if (!PROPERTIES.includes(property)) {
    throw apiError_("PROPERTY_NOT_FOUND", "property not founded");
  }
  return property;
}

function validateCallback_(value) {
  const callback = String(value || "");
  const javascriptIdentifier =
    /^[A-Za-z_$][0-9A-Za-z_$]*(?:\.[A-Za-z_$][0-9A-Za-z_$]*)*$/;
  if (!javascriptIdentifier.test(callback)) {
    return "__invalidJsonpCallback";
  }
  return callback;
}

function apiError_(code, message) {
  const error = new Error(message);
  error.apiCode = code;
  return error;
}
