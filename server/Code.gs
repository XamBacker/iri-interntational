// Bound Google Apps Script. Run connectSheet once from the spreadsheet editor.
// The public web app has only a POST handler and never returns sheet contents.
const headers = ['Дата и время (МСК)', 'Электронная почта', 'Страна', 'Проект',
  'Комментарий', 'Язык', 'Согласие', 'ID заявки'];

function connectSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName('Заявки');
  if (!sheet || !headers.every((name, i) => sheet.getRange(1, i + 1).getValue() === name)) {
    throw new Error('Проверьте лист «Заявки» и заголовки A1:H1.');
  }
  PropertiesService.getScriptProperties().setProperty('BOOK_ID', book.getId());
}

function parseRequest_(raw) {
  if (typeof raw !== 'string' || raw.length > 12000) return null;
  let data;
  try { data = JSON.parse(raw); } catch { return null; }
  if (!data || data.consent !== true || !['ru', 'en'].includes(data.lang) ||
      typeof data.id !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(data.id)) return null;
  const limits = {email:254, country:100, project:160, message:1500};
  for (const key of Object.keys(limits)) {
    if (typeof data[key] !== 'string' || data[key].length > limits[key] ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(data[key])) return null;
    data[key] = data[key].trim();
  }
  if (!data.country || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return null;
  return data;
}

function requestRow_(data, stamp) {
  // Neutralise formula prefixes, including in later spreadsheet exports.
  const text = value => /^[=+@-]/.test(value) ? "'" + value : value;
  return [stamp, text(data.email), text(data.country), text(data.project || 'Подборка проектов'),
    text(data.message), data.lang.toUpperCase(), 'Да', data.id];
}

function doPost(event) {
  const reply = obj => ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
  const failure = {ok:false};
  const data = parseRequest_(event && event.postData && event.postData.contents);
  if (!data) return reply(failure);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return reply(failure);
  try {
    const id = PropertiesService.getScriptProperties().getProperty('BOOK_ID');
    if (!id) return reply(failure);
    const sheet = SpreadsheetApp.openById(id).getSheetByName('Заявки');
    if (!sheet || sheet.getRange('H1').getValue() !== headers[7]) return reply(failure);
    const count = sheet.getLastRow();
    const duplicate = count > 1 && sheet.getRange(2, 8, count - 1, 1)
      .createTextFinder(data.id).matchEntireCell(true).findNext();
    if (!duplicate) {
      const now = Utilities.formatDate(new Date(), 'Europe/Moscow', 'yyyy-MM-dd HH:mm:ss');
      sheet.appendRow(requestRow_(data, now));
      SpreadsheetApp.flush();
    }
    return reply({ok:true, id:data.id});
  } catch {
    return reply(failure);
  } finally {
    lock.releaseLock();
  }
}
