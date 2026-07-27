const APP_CONFIG = Object.freeze({
  spreadsheetId: "1vRbaX8DO7dN-N7QHP9FlIE4KiHn9KjYaVfbAseKoqmU",
  sheetName: "Sheet1",
  firstDataRow: 2,
  maximumDataRows: 500,
  toggleCooldownSeconds: 3,
});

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
  const username = validateUsername_(parameters.username);

  if (action === "status") {
    return publicUser_(findUser_(username));
  }
  if (action === "toggle") {
    return publicUser_(toggleUser_(username));
  }

  throw apiError_("INVALID_ACTION", "The requested action is not allowed.");
}

function findUser_(username) {
  const sheet = getSheet_();
  const lastRow = Math.min(
    sheet.getLastRow(),
    APP_CONFIG.firstDataRow + APP_CONFIG.maximumDataRows - 1,
  );
  if (lastRow < APP_CONFIG.firstDataRow) {
    throw apiError_("NOT_FOUND", "Username not found.");
  }

  const rowCount = lastRow - APP_CONFIG.firstDataRow + 1;
  const values = sheet
    .getRange(APP_CONFIG.firstDataRow, 1, rowCount, 2)
    .getValues();
  const wanted = username.toLowerCase();
  const index = values.findIndex(
    (row) => String(row[0]).trim().toLowerCase() === wanted,
  );

  if (index === -1) {
    throw apiError_("NOT_FOUND", "Username not found.");
  }
  if (typeof values[index][1] !== "boolean") {
    throw apiError_("INVALID_DATA", "The username has no Boolean value.");
  }

  return {
    sheet: sheet,
    username: String(values[index][0]),
    enabled: values[index][1],
    rowNumber: APP_CONFIG.firstDataRow + index,
  };
}

function toggleUser_(username) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    throw apiError_("BUSY", "The service is busy. Try again.");
  }

  try {
    const cache = CacheService.getScriptCache();
    const cacheKey = "toggle:" + digest_(username.toLowerCase());
    if (cache.get(cacheKey)) {
      throw apiError_(
        "RATE_LIMITED",
        "Please wait a few seconds before altering this username again.",
      );
    }

    const user = findUser_(username);
    user.enabled = !user.enabled;
    user.sheet.getRange(user.rowNumber, 2).setValue(user.enabled);
    SpreadsheetApp.flush();
    cache.put(cacheKey, "1", APP_CONFIG.toggleCooldownSeconds);
    return user;
  } finally {
    lock.releaseLock();
  }
}

function getSheet_() {
  const spreadsheet = SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);
  const sheet = spreadsheet.getSheetByName(APP_CONFIG.sheetName);
  if (!sheet) {
    throw apiError_("CONFIGURATION_ERROR", "The configured sheet is missing.");
  }
  return sheet;
}

function publicUser_(user) {
  return {
    ok: true,
    username: user.username,
    enabled: user.enabled,
  };
}

function validateUsername_(value) {
  const username = String(value || "").trim();
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(username)) {
    throw apiError_(
      "INVALID_USERNAME",
      "Enter a username using letters, numbers, dots, underscores, or hyphens.",
    );
  }
  return username;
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

function digest_(value) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    value,
  );
  return Utilities.base64EncodeWebSafe(bytes).slice(0, 32);
}

function apiError_(code, message) {
  const error = new Error(message);
  error.apiCode = code;
  return error;
}
