// LINEのチャネルアクセストークンはコードに書かず、スクリプト プロパティ LINE_ACCESS_TOKEN に入れる
const LINE_ACCESS_TOKEN = PropertiesService.getScriptProperties().getProperty('LINE_ACCESS_TOKEN');

const SHEET_NAMES = {
  STAFF_MASTER: 'StaffMaster',
  USERS: 'Users'
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('スタッフ登録')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  const params = JSON.parse(e.postData.contents);
  let result;

  if (params.action === 'verify') {
    result = verifyUserCode(params.storeId, params.staffId, params.uid, params.name);
  } else if (params.action === 'register') {
    result = registerUser(params);
  } else if (params.action === 'checkAdmin') {
    result = checkAdmin(params.uid);
  } else if (params.action === 'saveStore') {
    result = saveStore(params);
  } else if (params.action === 'saveSettings') {
    result = saveSettings(params);
  } else if (params.action === 'getShiftTemplate') {
    result = getShiftTemplate(params.storeId);
  } else if (params.action === 'saveShiftTemplate') {
    result = saveShiftTemplate(params);
  } else if (params.action === 'getHolidays') {
    result = getHolidays(params);
  } else if (params.action === 'getShiftOverrides') {
    result = getShiftOverrides(params);
  } else if (params.action === 'saveShiftOverride') {
    result = saveShiftOverride(params);
  } else if (params.action === 'addStaff') {
  result = addStaff(params);
  } else if (params.action === 'getStaffList') {
  result = getStaffList(params);
  } else if (params.action === 'updateStaffRole') {
    result = updateStaffRole(params);
  } else if (params.action === 'resetLineId') {
    result = resetLineId(params);
  } else if (params.action === 'deleteStaff') {
    result = deleteStaff(params);
  } else if (params.action === 'getStaffInfo') {
    result = getStaffInfo(params.uid);
  } else if (params.action === 'getAvailability') {
    result = getAvailability(params);
  } else if (params.action === 'saveAvailability') {
    result = saveAvailability(params);
  } else if (params.action === 'getRecruitments') {
    result = getRecruitments(params);
  } else if (params.action === 'applyShift') {
    result = applyShift(params);
  } else if (params.action === 'getMyApplications') {
    result = getMyApplications(params);
  } else if (params.action === 'getMyShifts') {
    result = getMyShifts(params);
  } else if (params.action === 'getAllShifts') {
    result = getAllShifts(params);
  } else if (params.action === 'getInitialData') {
    result = getInitialData(params);
  } else if (params.action === 'getShiftsByMonth') {
    result = getShiftsByMonth(params);
  } else if (params.action === 'updateShiftStatus') {
    result = updateShiftStatus(params);
  } else if (params.action === 'updateApplicationStatus') {
    result = updateApplicationStatus(params);
  } else if (params.action === 'generateShifts') {
    result = generateShiftForStore(
      SpreadsheetApp.getActiveSpreadsheet(),
      params.storeId,
      params.yearMonth
    );
    result = { success: true };
  } else if (params.action === 'sendShiftConfirmations') {
    sendShiftConfirmations(params.storeId, params.yearMonth);
    result = { success: true };
  } else {
      result = { success: false, msg: '不明なアクション' };
    }

  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function verifyUserCode(storeId, staffId, uid, name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const masterSheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  if (!masterSheet) return { success: false, msg: 'StaffMasterシートが見つかりません' };

  const data = masterSheet.getDataRange().getValues();
  const targetStore = String(storeId).trim();
  const targetStaff = String(staffId).trim();
  const targetName = String(name).trim();

  // LINE IDの重複チェック
  for (let i = 1; i < data.length; i++) {
    const existingLineId = String(data[i][3]).trim();
    if (existingLineId !== '' && existingLineId === String(uid).trim()) {
      return { success: false, msg: 'このLINEアカウントは既に登録されています。' };
    }
  }

  // 店舗ID・スタッフID・名前の3点照合
  for (let i = 1; i < data.length; i++) {
    const rowStore = String(data[i][0]).trim();
    const rowStaff = String(data[i][1]).trim();
    const rowName  = String(data[i][4]).trim();
    const lineId   = data[i][3];

    if (rowStore === targetStore && rowStaff === targetStaff) {
      if (lineId && String(lineId).trim() !== '') {
        return { success: false, msg: 'このIDは既に登録済みです。' };
      }
      if (rowName !== targetName) {
        return { success: false, msg: '入力情報が正しくありません。' };
      }
      return { success: true, role: data[i][2] };
    }
  }
  return { success: false, msg: '入力情報が正しくありません。' };
}

function registerUser(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const masterSheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  const userSheet = ss.getSheetByName(SHEET_NAMES.USERS);

  if (!masterSheet) return { success: false, msg: "StaffMasterシートが見つかりません" };

  const allData = masterSheet.getDataRange().getValues();
  const targetStore = String(data.storeId).trim();
  const targetStaff = String(data.staffId).trim();

  for (let i = 1; i < allData.length; i++) {
    const existingLineId = String(allData[i][3]).trim();
    if (existingLineId !== "" && existingLineId === String(data.uid).trim()) {
      return { success: false, msg: "このLINEアカウントは既に別のIDで登録されています。" };
    }
  }

  let targetRow = -1;
  let role = 'staff';

  for (let i = 1; i < allData.length; i++) {
    if (String(allData[i][0]).trim() === targetStore && String(allData[i][1]).trim() === targetStaff) {
      targetRow = i + 1;
      role = allData[i][2];
      break;
    }
  }

  if (targetRow === -1) return { success: false, msg: "IDが見つかりません。" };


masterSheet.getRange(targetRow, 4).setValue(data.uid);

if (userSheet) {
  const name = masterSheet.getRange(targetRow, 5).getValue(); // シートから名前を取得
  userSheet.appendRow([data.storeId, data.staffId, data.uid, name, role, new Date()]);
}

  return { success: true };
}

function protectLineIdColumn() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const masterSheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);

  const protections = masterSheet.getProtections(SpreadsheetApp.ProtectionType.RANGE);
  protections.forEach(p => p.remove());

  const protection = masterSheet.getRange('D:D').protect();
  protection.setDescription('LINE_ID保護 - 編集禁止');
  protection.removeEditors(protection.getEditors());

  if (protection.canDomainEdit()) {
    protection.setDomainEdit(false);
  }

  return { success: true, msg: 'D列の保護が完了しました' };
}

function protectUsersSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const userSheet = ss.getSheetByName(SHEET_NAMES.USERS);

  if (!userSheet) {
    Logger.log('Usersシートが見つかりません');
    return;
  }

  const protections = userSheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
  protections.forEach(p => p.remove());

  const protection = userSheet.protect();
  protection.setDescription('Usersシート保護 - 編集禁止');
  protection.removeEditors(protection.getEditors());

  if (protection.canDomainEdit()) {
    protection.setDomainEdit(false);
  }

  Logger.log('Usersシートの保護が完了しました');
}

function removeAllProtections() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.getSheets().forEach(sheet => {
    sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(p => p.remove());
    sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(p => p.remove());
  });
  Logger.log('全保護を解除しました');
}

function checkAdmin(uid) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const masterSheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  if (!masterSheet) return { success: false, msg: 'シートが見つかりません' };

  const data = masterSheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][3]).trim() === String(uid).trim()) {
      if (data[i][2] === 'admin') {
        const storeId = data[i][0];
        const storeData = getStoreData(storeId);
        return { success: true, storeId: storeId, storeData: storeData };
      } else {
        return { success: false, msg: '管理者権限がありません' };
      }
    }
  }
  return { success: false, msg: 'スタッフ情報が見つかりません' };
}

function getStoreData(storeId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Stores');
  if (!sheet) return null;

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(storeId).trim()) {
      return {
        name: data[i][1],
        openTime: data[i][2],
        closeTime: data[i][3],
        holiday: data[i][4],
        sections: data[i][5]
      };
    }
  }
  return null;
}

function saveStore(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Stores');
  if (!sheet) return { success: false, msg: 'Storesシートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  let targetRow = -1;

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim()) {
      targetRow = i + 1;
      break;
    }
  }

  if (targetRow === -1) {
    sheet.appendRow([params.storeId, params.storeName, params.openTime, params.closeTime, params.holiday, params.sections]);
  } else {
    sheet.getRange(targetRow, 2).setValue(params.storeName);
    sheet.getRange(targetRow, 3).setValue(params.openTime);
    sheet.getRange(targetRow, 4).setValue(params.closeTime);
    sheet.getRange(targetRow, 5).setValue(params.holiday);
    sheet.getRange(targetRow, 6).setValue(params.sections);
  }

  return { success: true };
}

function saveSettings(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Settings');
  if (!sheet) return { success: false, msg: 'Settingsシートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  let targetRow = -1;

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim()) {
      targetRow = i + 1;
      break;
    }
  }

  if (targetRow === -1) {
    sheet.appendRow([params.storeId, params.cycle, params.deadline, params.submitDeadline, params.notifyTiming]);
  } else {
    sheet.getRange(targetRow, 2).setValue(params.cycle);
    sheet.getRange(targetRow, 3).setValue(params.deadline);
    sheet.getRange(targetRow, 4).setValue(params.submitDeadline);
    sheet.getRange(targetRow, 5).setValue(params.notifyTiming);
  }

  return { success: true };
}

function getShiftTemplate(storeId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('ShiftTemplate');
  if (!sheet) return { success: true, data: [] };

  const data = sheet.getDataRange().getValues();
  const result = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(storeId).trim()) {
      result.push({
        dayType: data[i][1],
        section: data[i][2],
        startTime: data[i][3],
        endTime: data[i][4],
        requiredNum: data[i][5]
      });
    }
  }
  return { success: true, data: result };
}

function saveShiftTemplate(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('ShiftTemplate');
  if (!sheet) {
    sheet = ss.insertSheet('ShiftTemplate');
    sheet.appendRow(['店舗ID', '曜日', 'セクション', '開始時間', '終了時間', '必要人数']);
  }

  // 保存する曜日の一覧を取得
  const dayTypes = [...new Set(params.entries.map(e => e.dayType))];

  // その曜日のデータだけ削除
  const data = sheet.getDataRange().getValues();
  const rowsToDelete = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim() &&
        dayTypes.includes(String(data[i][1]).trim())) {
      rowsToDelete.push(i + 1);
    }
  }
  for (let i = rowsToDelete.length - 1; i >= 0; i--) {
    sheet.deleteRow(rowsToDelete[i]);
  }

  // 新しいデータを追加
  for (const entry of params.entries) {
    sheet.appendRow([params.storeId, entry.dayType, entry.section, entry.startTime, entry.endTime, entry.requiredNum]);
  }

  return { success: true };
}


function getHolidays(params) {
  try {
    const year = parseInt(params.year);
    const month = parseInt(params.month);
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59);
    const calendar = CalendarApp.getCalendarById('ja.japanese#holiday@group.v.calendar.google.com');
    const events = calendar.getEvents(start, end);
    const holidays = events.map(e => ({
      date: Utilities.formatDate(e.getStartTime(), 'Asia/Tokyo', 'yyyy-MM-dd'),
      title: e.getTitle()
    }));
    return { success: true, holidays };
  } catch (e) {
    return { success: false, msg: e.message };
  }
}

function getShiftOverrides(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('ShiftOverride');
  if (!sheet) return { success: true, data: [] };

  const data = sheet.getDataRange().getValues();
  const result = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim() &&
        String(data[i][1]).trim().slice(0, 7) === String(params.yearMonth).trim().slice(0, 7)) {
      result.push({
        date: data[i][1],
        section: data[i][2],
        startTime: data[i][3],
        endTime: data[i][4],
        requiredNum: data[i][5]
      });
    }
  }
  return { success: true, data: result };
}

function saveShiftOverride(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('ShiftOverride');
  if (!sheet) {
    sheet = ss.insertSheet('ShiftOverride');
    sheet.appendRow(['店舗ID', '日付', 'セクション', '開始時間', '終了時間', '必要人数']);
  }

  // entriesが空＝テンプレートに戻す→その日のデータだけ削除
  if (!params.entries || params.entries.length === 0) {
    const data = sheet.getDataRange().getValues();
    const rowsToDelete = [];
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(params.storeId).trim() &&
          String(data[i][1]).trim() === String(params.date).trim()) {
        rowsToDelete.push(i + 1);
      }
    }
    for (let i = rowsToDelete.length - 1; i >= 0; i--) {
      sheet.deleteRow(rowsToDelete[i]);
    }
    return { success: true };
  }

  const data = sheet.getDataRange().getValues();

  for (const entry of params.entries) {
    let found = false;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(params.storeId).trim() &&
          String(data[i][1]).trim() === String(params.date).trim() &&
          String(data[i][2]).trim() === String(entry.section).trim() &&
          String(data[i][3]).trim() === String(entry.startTime).trim()) {
        // 既存行を更新
        sheet.getRange(i + 1, 5).setValue(entry.endTime);
        sheet.getRange(i + 1, 6).setValue(entry.requiredNum);
        found = true;
        break;
      }
    }
    if (!found) {
      // 新規追加
      sheet.appendRow([params.storeId, params.date, entry.section, entry.startTime, entry.endTime, entry.requiredNum]);
    }
  }
  return { success: true };
}

function addStaff(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  if (!sheet) return { success: false, msg: 'シートが見つかりません' };

  const data = sheet.getDataRange().getValues();

  // 同じ店舗の最大連番を取得
  let maxNum = 0;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim()) {
      const id = String(data[i][1]).trim();
      const match = id.match(/^staff(\d+)$/);
      if (match) maxNum = Math.max(maxNum, parseInt(match[1]));
    }
  }

  const newId = `staff${String(maxNum + 1).padStart(3, '0')}`;
  sheet.appendRow([params.storeId, newId, params.role, '', params.name]);
  return { success: true, staffId: newId };
}

function getStaffList(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  if (!sheet) return { success: false, msg: 'シートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  const result = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim()) {
      result.push({
        storeId: data[i][0],
        staffId: data[i][1],
        role: data[i][2],
        lineId: data[i][3] || '',
        name: data[i][4] || '未登録'
      });
    }
  }
  return { success: true, data: result };
}

function updateStaffRole(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  if (!sheet) return { success: false, msg: 'シートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim() &&
        String(data[i][1]).trim() === String(params.staffId).trim()) {
      sheet.getRange(i + 1, 3).setValue(params.role);
      return { success: true };
    }
  }
  return { success: false, msg: 'スタッフが見つかりません' };
}

function resetLineId(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  if (!sheet) return { success: false, msg: 'シートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim() &&
        String(data[i][1]).trim() === String(params.staffId).trim()) {
      sheet.getRange(i + 1, 4).setValue('');
      return { success: true };
    }
  }
  return { success: false, msg: 'スタッフが見つかりません' };
}

function deleteStaff(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  if (!sheet) return { success: false, msg: 'シートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim() &&
        String(data[i][1]).trim() === String(params.staffId).trim()) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false, msg: 'スタッフが見つかりません' };
}

function getStaffInfo(uid) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  if (!sheet) return { success: false, msg: 'シートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][3]).trim() === String(uid).trim()) {
      return {
        success: true,
        storeId: data[i][0],
        staffId: data[i][1],
        role: data[i][2],
        name: data[i][4]
      };
    }
  }
  return { success: false, msg: 'スタッフ情報が見つかりません。先に登録してください。' };
}

function getAvailability(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Availability');
  if (!sheet) return { success: true, data: [] };

  const data = sheet.getDataRange().getValues();
  const result = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim() &&
        String(data[i][2]).trim() === String(params.uid).trim() &&
        String(data[i][1]).trim().slice(0, 7) === String(params.yearMonth).trim().slice(0, 7)) {
      result.push({
        date: data[i][1],
        startTime: data[i][3],
        endTime: data[i][4],
        status: data[i][5],
        note: data[i][6]
      });
    }
  }
  return { success: true, data: result };
}

function saveAvailability(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Availability');
  if (!sheet) {
    sheet = ss.insertSheet('Availability');
    sheet.appendRow(['店舗ID', '日付', 'LINE_ID', '開始時間', '終了時間', 'ステータス', '備考']);
  }

  const data = sheet.getDataRange().getValues();

  // entries空=その日の希望を削除
  if (!params.entries || params.entries.length === 0) {
    const rowsToDelete = [];
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(params.storeId).trim() &&
          String(data[i][1]).trim() === String(params.date).trim() &&
          String(data[i][2]).trim() === String(params.uid).trim()) {
        rowsToDelete.push(i + 1);
      }
    }
    for (let i = rowsToDelete.length - 1; i >= 0; i--) {
      sheet.deleteRow(rowsToDelete[i]);
    }
    return { success: true };
  }

  // その日の既存データを削除してから追加
  const rowsToDelete = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim() &&
        String(data[i][1]).trim() === String(params.date).trim() &&
        String(data[i][2]).trim() === String(params.uid).trim()) {
      rowsToDelete.push(i + 1);
    }
  }
  for (let i = rowsToDelete.length - 1; i >= 0; i--) {
    sheet.deleteRow(rowsToDelete[i]);
  }

  for (const entry of params.entries) {
    sheet.appendRow([params.storeId, params.date, params.uid, entry.startTime, entry.endTime, '提出済み', entry.note || '']);
  }
  return { success: true };
}

function getRecruitments(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Shifts');
  if (!sheet) return { success: true, data: [] };

  const data = sheet.getDataRange().getValues();
  const result = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() !== String(params.storeId).trim()) continue;
    if (String(data[i][8]).trim() !== '募集中') continue;
    const dateStr = formatDateValue(data[i][1]);
    if (dateStr.slice(0, 7) !== String(params.yearMonth).trim().slice(0, 7)) continue;
    result.push({
      date: dateStr,
      dayOfWeek: data[i][2],
      section: data[i][3],
      startTime: formatTimeValue(data[i][4]),
      endTime: formatTimeValue(data[i][5]),
      requiredNum: data[i][6],
      confirmedStaff: data[i][7],
      note: data[i][9]
    });
  }
  return { success: true, data: result };
}

function applyShift(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Application');
  if (!sheet) {
    sheet = ss.insertSheet('Application');
    sheet.appendRow(['店舗ID', '日付', 'セクション', '開始時間', '終了時間', 'LINE_ID', '名前', '応募日時', 'ステータス']);
  }

  // 同じ枠への重複応募チェック（日付・時間を正しく変換して比較）
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim() &&
        formatDateValue(data[i][1]) === String(params.date).trim() &&
        String(data[i][2]).trim() === String(params.section).trim() &&
        formatTimeValue(data[i][3]) === String(params.startTime).trim() &&
        String(data[i][5]).trim() === String(params.uid).trim()) {
      return { success: false, msg: 'この枠には既に応募済みです' };
    }
  }

  sheet.appendRow([
    params.storeId, params.date, params.section,
    params.startTime, params.endTime,
    params.uid, params.name,
    new Date(), 'pending'
  ]);
  return { success: true };
}

function getMyApplications(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Application');
  if (!sheet) return { success: true, data: [] };

  const data = sheet.getDataRange().getValues();
  const result = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(params.storeId).trim() &&
        String(data[i][5]).trim() === String(params.uid).trim() &&
        String(data[i][1]).trim().slice(0, 7) === String(params.yearMonth).trim().slice(0, 7)) {
      result.push({
        date: data[i][1],
        section: data[i][2],
        startTime: data[i][3],
        endTime: data[i][4],
        status: data[i][8]
      });
    }
  }
  return { success: true, data: result };
}

function getMyShifts(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Shifts');
  if (!sheet) return { success: true, data: [] };

  const staffSheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  let staffName = '';
  if (staffSheet) {
    const staffData = staffSheet.getDataRange().getValues();
    for (let i = 1; i < staffData.length; i++) {
      if (String(staffData[i][3]).trim() === String(params.uid).trim()) {
        staffName = String(staffData[i][4]).trim();
        break;
      }
    }
  }

  const data = sheet.getDataRange().getValues();
  const result = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() !== String(params.storeId).trim()) continue;
    if (String(data[i][8]).trim() !== '確定') continue;
    const dateStr = formatDateValue(data[i][1]);
    if (dateStr.slice(0, 7) !== String(params.yearMonth).trim()) continue;
    const confirmed = String(data[i][7]).trim();
    if (confirmed.includes(staffName)) {
      result.push({
        date: dateStr,
        dayOfWeek: data[i][2],
        section: data[i][3],
        startTime: formatTimeValue(data[i][4]),
        endTime: formatTimeValue(data[i][5])
      });
    }
  }
  result.sort((a, b) => a.date > b.date ? 1 : -1);
  return { success: true, data: result };
}

function getAllShifts(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Shifts');
  if (!sheet) return { success: true, data: [] };

  const data = sheet.getDataRange().getValues();
  const result = [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() !== String(params.storeId).trim()) continue;
    if (String(data[i][8]).trim() !== '確定') continue;
    const dateStr = formatDateValue(data[i][1]);
    if (dateStr !== String(params.date).trim()) continue;
    result.push({
      section: data[i][3],
      startTime: formatTimeValue(data[i][4]),
      endTime: formatTimeValue(data[i][5]),
      confirmedStaff: data[i][7]
    });
  }
  return { success: true, data: result };
}

function getInitialData(params) {
  const staffInfo = getStaffInfo(params.uid);
  if (!staffInfo.success) return { success: false, msg: staffInfo.msg };

  const storeId = staffInfo.storeId;
  const yearMonth = params.yearMonth;

  const availability   = getAvailability({ storeId, uid: params.uid, yearMonth });
  const recruitments   = getRecruitments({ storeId, yearMonth });
  const myApplications = getMyApplications({ storeId, uid: params.uid, yearMonth });
  const myShifts       = getMyShifts({ storeId, uid: params.uid, yearMonth });

  return {
    success: true,
    staffInfo,
    availability:    availability.data    || [],
    recruitments:    recruitments.data    || [],
    myApplications:  myApplications.data  || [],
    myShifts:        myShifts.data        || []
  };
}

function getShiftsByMonth(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shiftSheet = ss.getSheetByName('Shifts');
  const appSheet = ss.getSheetByName('Application');
  if (!shiftSheet) return { success: true, shifts: [], applications: [] };

  const shiftData = shiftSheet.getDataRange().getValues();
  const shifts = [];
  for (let i = 1; i < shiftData.length; i++) {
    const dateStr = formatDateValue(shiftData[i][1]);
    if (String(shiftData[i][0]).trim() !== String(params.storeId).trim()) continue;
    if (dateStr.slice(0, 7) !== String(params.yearMonth).trim().slice(0, 7)) continue;
    shifts.push({
      row: i + 1,
      date: dateStr,
      dayOfWeek: shiftData[i][2],
      section: shiftData[i][3],
      startTime: formatTimeValue(shiftData[i][4]),
      endTime: formatTimeValue(shiftData[i][5]),
      requiredNum: shiftData[i][6],
      confirmedStaff: shiftData[i][7],
      status: shiftData[i][8] || '',
      note: shiftData[i][9]
    });
  }

  const applications = [];
  if (appSheet) {
    const appData = appSheet.getDataRange().getValues();
    for (let i = 1; i < appData.length; i++) {
      const dateStr = formatDateValue(appData[i][1]);
      if (String(appData[i][0]).trim() !== String(params.storeId).trim()) continue;
      if (dateStr.slice(0, 7) !== String(params.yearMonth).trim().slice(0, 7)) continue;
      applications.push({
        row: i + 1,
        date: dateStr,
        section: appData[i][2],
        startTime: formatTimeValue(appData[i][3]),
        endTime: formatTimeValue(appData[i][4]),
        lineId: appData[i][5],
        name: appData[i][6],
        appliedAt: appData[i][7],
        status: appData[i][8]
      });
    }
  }
  return { success: true, shifts, applications };
}

function updateShiftStatus(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Shifts');
  if (!sheet) return { success: false, msg: 'Shiftsシートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() !== String(params.storeId).trim()) continue;
    if (formatDateValue(data[i][1]) !== String(params.date).trim()) continue;
    if (String(data[i][3]).trim() !== String(params.section).trim()) continue;
    if (formatTimeValue(data[i][4]) !== String(params.startTime).trim()) continue;
    sheet.getRange(i + 1, 9).setValue(params.status);
    return { success: true };
  }
  return { success: false, msg: 'シフトが見つかりません' };
}

function updateApplicationStatus(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shiftSheet = ss.getSheetByName('Shifts');
  const appSheet = ss.getSheetByName('Application');
  if (!appSheet) return { success: false, msg: 'Applicationシートが見つかりません' };

  // 応募ステータスを更新
  appSheet.getRange(params.row, 9).setValue(params.status);

  // 承認の場合: Shiftsシートの確定者に名前を追記
  if (params.status === 'approved' && shiftSheet) {
    const shiftData = shiftSheet.getDataRange().getValues();
    for (let i = 1; i < shiftData.length; i++) {
      if (String(shiftData[i][0]).trim() === String(params.storeId).trim() &&
          formatDateValue(shiftData[i][1]) === String(params.date).trim() &&
          String(shiftData[i][3]).trim() === String(params.section).trim() &&
          formatTimeValue(shiftData[i][4]) === String(params.startTime).trim()) {

        const current = String(shiftData[i][7]).trim();
        const newVal = current ? current + ',' + params.name : params.name;
        shiftSheet.getRange(i + 1, 8).setValue(newVal);

        // 必要人数チェック
        const confirmedCount = newVal.split(',').filter(n => n.trim()).length;
        const required = parseInt(shiftData[i][6]);
        if (confirmedCount >= required) {
          shiftSheet.getRange(i + 1, 9).setValue('確定');
        }
        break;
      }
    }
  }

  // 却下の場合: Shiftsシートの確定者から名前を削除
  if (params.status === 'rejected' && shiftSheet) {
    const shiftData = shiftSheet.getDataRange().getValues();
    for (let i = 1; i < shiftData.length; i++) {
      if (String(shiftData[i][0]).trim() === String(params.storeId).trim() &&
          formatDateValue(shiftData[i][1]) === String(params.date).trim() &&
          String(shiftData[i][3]).trim() === String(params.section).trim() &&
          formatTimeValue(shiftData[i][4]) === String(params.startTime).trim()) {

        const current = String(shiftData[i][7]).trim();
        const newVal = current.split(',').map(n => n.trim()).filter(n => n && n !== params.name).join(',');
        shiftSheet.getRange(i + 1, 8).setValue(newVal);
        break;
      }
    }
  }

  return { success: true };
}

// ===== シフト自動生成 =====

function autoGenerateShifts() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = ss.getSheetByName('Settings');
  const storeSheet = ss.getSheetByName('Stores');
  if (!settingsSheet || !storeSheet) return;

  const today = new Date();
  const todayDay = today.getDate();

  const settingsData = settingsSheet.getDataRange().getValues();
  for (let i = 1; i < settingsData.length; i++) {
    const storeId = String(settingsData[i][0]).trim();
    const deadline = parseInt(settingsData[i][2]);
    if (todayDay !== deadline) continue;

    // 対象月を計算（締切日の翌月がシフト対象月）
    const targetDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const yearMonth = Utilities.formatDate(targetDate, 'Asia/Tokyo', 'yyyy-MM');

    generateShiftForStore(ss, storeId, yearMonth);
  }
}

function generateShiftForStore(ss, storeId, yearMonth) {
  const availSheet = ss.getSheetByName('Availability');
  const shiftsSheet = ss.getSheetByName('Shifts');
  const masterSheet = ss.getSheetByName('StaffMaster');
  if (!availSheet || !shiftsSheet || !masterSheet) return;

  // LINE_ID → 名前のマップを作成
  const masterData = masterSheet.getDataRange().getValues();
  const nameMap = {};
  for (let i = 1; i < masterData.length; i++) {
    if (String(masterData[i][0]).trim() === String(storeId).trim()) {
      nameMap[String(masterData[i][3]).trim()] = String(masterData[i][4]).trim();
    }
  }

  // Availabilityから希望データを取得
  const availData = availSheet.getDataRange().getValues();
  const staffByDate = {}; // date -> [{name, startTime, endTime}]

  for (let i = 1; i < availData.length; i++) {
    if (String(availData[i][0]).trim() !== String(storeId).trim()) continue;
    const dateStr = formatDateValue(availData[i][1]);
    if (dateStr.slice(0, 7) !== yearMonth) continue;

    const lineId = String(availData[i][2]).trim();
    const name = nameMap[lineId] || '不明';
    const startTime = formatTimeValue(availData[i][3]);
    const endTime = formatTimeValue(availData[i][4]);

    if (!staffByDate[dateStr]) staffByDate[dateStr] = [];
    staffByDate[dateStr].push({ name, startTime, endTime });
  }

  // Shiftsシートに既存データがあれば削除
  const existingShifts = shiftsSheet.getDataRange().getValues();
  const rowsToDelete = [];
  for (let i = 1; i < existingShifts.length; i++) {
    if (String(existingShifts[i][0]).trim() === String(storeId).trim() &&
        String(existingShifts[i][1]).trim().slice(0, 7) === yearMonth) {
      rowsToDelete.push(i + 1);
    }
  }
  for (let i = rowsToDelete.length - 1; i >= 0; i--) {
    shiftsSheet.deleteRow(rowsToDelete[i]);
  }

  // Shiftsシートに書き込み
  for (const [date, staffList] of Object.entries(staffByDate).sort()) {
    const d = new Date(date + 'T00:00:00');
    const dayNames = ['日','月','火','水','木','金','土'];
    const dayOfWeek = dayNames[d.getDay()];

    for (const staff of staffList) {
      shiftsSheet.appendRow([
        storeId, date, dayOfWeek, '',
        staff.startTime, staff.endTime, 1,
        staff.name, '確定', ''
      ]);
    }
  }

  // ShiftTableシートを生成
  generateShiftTable(ss, storeId, yearMonth, staffByDate, masterData);
  return { success: true };
}

function generateShiftTable(ss, storeId, yearMonth, staffByDate, masterData) {
  // ===== Googleドライブにフォルダを作成 =====
  // シフト表を保存するGoogleドライブのフォルダID。コードには書かず、スクリプト プロパティ SHIFT_FOLDER_ID に入れる
  const SHIFT_FOLDER_ID = PropertiesService.getScriptProperties().getProperty('SHIFT_FOLDER_ID');
  const parentFolder = DriveApp.getFolderById(SHIFT_FOLDER_ID);
  let folder;
  const subFolders = parentFolder.getFoldersByName('ShiftTable');
  if (subFolders.hasNext()) {
    folder = subFolders.next();
  } else {
    folder = parentFolder.createFolder('ShiftTable');
    Logger.log('ShiftTableフォルダを作成しました');
  }

  // ===== 既存の同月ファイルを削除 =====
  const fileName = `ShiftTable_${yearMonth}`;
  const existingFiles = folder.getFilesByName(fileName);
  while (existingFiles.hasNext()) {
    existingFiles.next().setTrashed(true);
    Logger.log(`既存ファイルを削除: ${fileName}`);
  }

  // ===== 新しいスプレッドシートを作成 =====
  const newSS = SpreadsheetApp.create(fileName);
  DriveApp.getFileById(newSS.getId()).moveTo(folder);

  // ===== スタッフのみリストアップ =====
  const staffNames = [];
  for (let i = 1; i < masterData.length; i++) {
    if (String(masterData[i][0]).trim() !== String(storeId).trim()) continue;
    const name = String(masterData[i][4]).trim();
    const role = String(masterData[i][2]).trim();
    if (!name || role === 'admin') continue;
    if (!staffNames.includes(name)) staffNames.push(name);
  }

  // ===== 時間スロット =====
  const timeSlots = [];
  for (let h = 8; h < 24; h++) {
    for (let m of [0, 30]) {
      timeSlots.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`);
    }
  }

  const dayNames = ['日','月','火','水','木','金','土'];
  const year = parseInt(yearMonth.slice(0, 4));
  const month = parseInt(yearMonth.slice(5, 7));
  const daysInMonth = new Date(year, month, 0).getDate();

  // デフォルトシートを取得（後で削除用）
  const defaultSheet = newSS.getSheets()[0];
  let firstSheetCreated = false;

  // ===== シフトがある日のみシートを作成 =====
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${yearMonth}-${String(d).padStart(2,'0')}`;
    const dayStaffList = staffByDate[dateStr];
    if (!dayStaffList || dayStaffList.length === 0) continue;

    const dow = new Date(dateStr + 'T00:00:00').getDay();
    const sheetName = `${month}/${d}(${dayNames[dow]})`;
    const sheet = newSS.insertSheet(sheetName);
    firstSheetCreated = true;

    // ヘッダー行
    const header = ['名前'];
    for (const t of timeSlots) {
      header.push(t.endsWith(':00') ? t : '');
    }
    header.push('勤務時間');
    sheet.appendRow(header);

    // スタッフ行
    for (const name of staffNames) {
      const dayStaff = dayStaffList.find(s => s.name === name);
      const row = [name];
      let totalMinutes = 0;

      for (const slot of timeSlots) {
        if (dayStaff) {
          const slotM = timeToMinutes(slot);
          const startM = timeToMinutes(dayStaff.startTime);
          const endM = timeToMinutes(dayStaff.endTime);
          row.push(slotM >= startM && slotM < endM ? '●' : '');
          if (slotM >= startM && slotM < endM) totalMinutes += 30;
        } else {
          row.push('');
        }
      }
      row.push(totalMinutes > 0 ? (totalMinutes / 60).toFixed(1) + 'h' : '');
      sheet.appendRow(row);
    }

    // 人数合計行
    const totalRow = ['人数合計'];
    for (const slot of timeSlots) {
      const count = dayStaffList.filter(s => {
        const slotM = timeToMinutes(slot);
        return slotM >= timeToMinutes(s.startTime) && slotM < timeToMinutes(s.endTime);
      }).length;
      totalRow.push(count > 0 ? count : '');
    }
    totalRow.push('');
    sheet.appendRow(totalRow);

    // ===== 書式設定 =====
    const lastCol = timeSlots.length + 2;
    const lastRow = staffNames.length + 2;

    // ヘッダー背景
    sheet.getRange(1, 1, 1, lastCol)
      .setBackground('#333333').setFontColor('white').setFontWeight('bold');

    // 人数合計行
    sheet.getRange(lastRow, 1, 1, lastCol)
      .setBackground('#eeeeee').setFontWeight('bold');

    // ●のセルをグレーに
    for (let r = 2; r < lastRow; r++) {
      for (let c = 2; c <= lastCol - 1; c++) {
        const cell = sheet.getRange(r, c);
        if (cell.getValue() === '●') {
          cell.setBackground('#06C755').setFontColor('#06C755');
        }
      }
    }

    // 列幅調整
    sheet.setColumnWidth(1, 80);
    for (let c = 2; c <= lastCol - 1; c++) sheet.setColumnWidth(c, 20);
    sheet.setColumnWidth(lastCol, 60);

    // 枠線
    sheet.getRange(1, 1, lastRow, lastCol)
      .setBorder(true, true, true, true, true, true);
  }

  // デフォルトシートを削除
  if (firstSheetCreated) {
    newSS.deleteSheet(defaultSheet);
  }

  Logger.log(`${fileName} をGoogleドライブに生成しました`);
  return { success: true };
}

function timeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const parts = String(timeStr).split(':');
  return parseInt(parts[0]) * 60 + parseInt(parts[1] || 0);
}

function formatDateValue(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Tokyo', 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function formatTimeValue(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Tokyo', 'HH:mm');
  }
  return String(val).trim();
}

// ===== 通知機能 =====

function sendLineMessage(lineId, message) {
  const url = 'https://api.line.me/v2/bot/message/push';
  const payload = {
    to: lineId,
    messages: [{ type: 'text', text: message }]
  };
  const options = {
    method: 'post',
    contentType: 'application/json',
    headers: { 'Authorization': 'Bearer ' + LINE_ACCESS_TOKEN },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  const res = UrlFetchApp.fetch(url, options);
  Logger.log(res.getContentText());
}

function sendReminders() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = ss.getSheetByName('Settings');
  const masterSheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  const availSheet = ss.getSheetByName('Availability');
  if (!settingsSheet || !masterSheet) return;

  const today = new Date();
  const todayDay = today.getDate();

  const settingsData = settingsSheet.getDataRange().getValues();
  for (let i = 1; i < settingsData.length; i++) {
    const storeId = String(settingsData[i][0]).trim();
    const submitDeadline = parseInt(settingsData[i][3]); // 提出期限
    const notifyTiming = parseInt(settingsData[i][4]);   // 通知タイミング（何日前）
    const reminderDay = submitDeadline - notifyTiming;

    if (todayDay !== reminderDay) continue;

    // 対象月を計算
    const targetDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const yearMonth = Utilities.formatDate(targetDate, 'Asia/Tokyo', 'yyyy-MM');

    // 提出済みのLINE IDを取得
    const submittedIds = new Set();
    if (availSheet) {
      const availData = availSheet.getDataRange().getValues();
      for (let j = 1; j < availData.length; j++) {
        if (String(availData[j][0]).trim() === storeId &&
            String(availData[j][1]).trim().slice(0, 7) === yearMonth) {
          submittedIds.add(String(availData[j][2]).trim());
        }
      }
    }

    // 未提出スタッフへ通知
    const masterData = masterSheet.getDataRange().getValues();
    for (let j = 1; j < masterData.length; j++) {
      if (String(masterData[j][0]).trim() !== storeId) continue;
      const lineId = String(masterData[j][3]).trim();
      const name = String(masterData[j][4]).trim();
      if (!lineId || submittedIds.has(lineId)) continue;

      const msg = `${name} さん、シフト希望の提出期限は${submitDeadline}日です。\nまだ提出されていません。早めに提出をお願いします！\n\nhttps://liff.line.me/YOUR_LIFF_ID?tab=avail`;
      sendLineMessage(lineId, msg);
    }
  }
}

function sendShiftConfirmations(storeId, yearMonth) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shiftsSheet = ss.getSheetByName('Shifts');
  const masterSheet = ss.getSheetByName(SHEET_NAMES.STAFF_MASTER);
  if (!shiftsSheet || !masterSheet) return;

  // LINE_ID → 名前のマップ
  const masterData = masterSheet.getDataRange().getValues();
  const lineIdMap = {}; // name -> lineId
  for (let i = 1; i < masterData.length; i++) {
    if (String(masterData[i][0]).trim() === storeId) {
      lineIdMap[String(masterData[i][4]).trim()] = String(masterData[i][3]).trim();
    }
  }

  // 確定シフトをスタッフごとにまとめる
  const shiftData = shiftsSheet.getDataRange().getValues();
  const staffShifts = {}; // name -> [{date, startTime, endTime}]

  for (let i = 1; i < shiftData.length; i++) {
    if (String(shiftData[i][0]).trim() !== storeId) continue;
    if (String(shiftData[i][1]).trim().slice(0, 7) !== yearMonth) continue;
    if (String(shiftData[i][8]).trim() !== '確定') continue;

    const confirmedStaff = String(shiftData[i][7]).trim();
    if (!confirmedStaff) continue;

    confirmedStaff.split(',').forEach(name => {
      name = name.trim();
      if (!name) return;
      if (!staffShifts[name]) staffShifts[name] = [];
      staffShifts[name].push({
        date: shiftData[i][1],
        dayOfWeek: shiftData[i][2],
        startTime: shiftData[i][4],
        endTime: shiftData[i][5]
      });
    });
  }

  // 各スタッフに通知
  for (const [name, shifts] of Object.entries(staffShifts)) {
    const lineId = lineIdMap[name];
    if (!lineId) continue;

    shifts.sort((a, b) => a.date > b.date ? 1 : -1);
    const shiftLines = shifts.map(s =>
      `${s.date}（${s.dayOfWeek}） ${s.startTime}〜${s.endTime}`
    ).join('\n');

    const msg = `${name} さんの${yearMonth.replace('-','年')}月のシフトが確定しました！\n\n${shiftLines}\n\n詳細はアプリで確認できます。\nhttps://liff.line.me/YOUR_LIFF_ID?tab=myshift`;
    sendLineMessage(lineId, msg);
  }

  Logger.log(`${yearMonth} のシフト確定通知を送信しました`);
}


function warmup() {
  Logger.log('warmup: ' + new Date());
}

