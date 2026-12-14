import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';

// Exercise the exact Apps Script entry points without transmitting contacts to Google.
const source = name => readFileSync(new URL(name, import.meta.url), 'utf8');
let locked = false, bound = false, offline = false, flushes = 0;
const rows = [['Дата и время (МСК)', 'Электронная почта', 'Страна', 'Проект',
  'Комментарий', 'Язык', 'Согласие', 'ID заявки']];
const sheet = {
  getLastRow: () => rows.length,
  appendRow(row) { assert.ok(locked); rows.push([...row]); },
  getRange(r, c, n) {
    if (r === 'H1') return {getValue: () => rows[0][7]};
    if (r === 1) return {getValue: () => rows[0][c - 1]};
    return {createTextFinder(id) {
      return {matchEntireCell: () => ({findNext: () => rows.slice(r-1, r-1+n).find(row => row[c-1] === id)})};
    }};
  }
};
const book = {getId: () => 'workspace', getSheetByName: name => name === 'Заявки' && sheet};
const runtime = vm.createContext({
  SpreadsheetApp:{
    getActiveSpreadsheet: () => book,
    openById(id) { if (offline) throw Error('unavailable'); return id === book.getId() && book; },
    flush() { assert.ok(locked); flushes++; }
  },
  PropertiesService:{getScriptProperties: () => ({
    getProperty: () => bound, setProperty: (_, id) => {bound = id;}
  })},
  ContentService:{MimeType:{JSON:'application/json'},createTextOutput:value=>({setMimeType:()=>value})},
  LockService:{getScriptLock:()=>({tryLock(){ if (locked) return false; locked = true; return true; }, releaseLock(){locked = false;}})},
  Utilities:{formatDate:(when,tz) => when.toLocaleString('ru-RU',{timeZone:tz})}
});
vm.runInContext(source('Code.gs'), runtime);
function post(raw) {
  return JSON.parse(runtime.doPost({postData:{contents:raw}}));
}
const payload = {
  id:randomUUID(), email:'demo@example.org', country:'Бразилия', project:'Технолайк',
  message:'  =10+12', lang:'ru', consent:true
};
const request = data => post(JSON.stringify(data));
assert.equal(request(payload).ok, false);
runtime.connectSheet();
for (const invalid of [{consent:false},{country:' '},{lang:'other'},{id:'invalid'},{email:'bad@host'},
  {message:'x'.repeat(1501)}, {country:'x'.repeat(101)}, {email:null}, {project:42}]) {
  assert.deepEqual(request({...payload,...invalid}), {ok:false});
}
assert.equal(post('{').ok, false);
locked = true;
assert.equal(request(payload).ok, false);
locked = false;
offline = true;
assert.equal(request(payload).ok, false);
assert.equal(locked, false);
offline = false;
assert.equal(rows.length, 1);
const url = 'https://script.google.com/macros/s/test/exec';
let loseReply = true;
const frontend = vm.createContext({window:{},URL,AbortController,setTimeout,clearTimeout,
  fetch: async (target,options) => {
    assert.equal(target, url);
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'omit');
    assert.match(options.headers['Content-Type'],/^text\/plain/);
    const result = post(options.body);
    if (loseReply) throw Error('disconnected');
    return {ok:true, json:async () => result};
  }});
vm.runInContext(source('../docs/assets/partnership.js'),frontend);
const {send} = frontend.window.IRI_PARTNERSHIP;
assert.equal(await send(url,payload),false);
loseReply = false;
assert.equal(await send(url,payload),true);
assert.equal(rows.length,2);
assert.equal(flushes,1);
assert.deepEqual(rows[1].slice(1),[payload.email,'Бразилия','Технолайк',"'=10+12",'RU','Да',payload.id]);
assert.ok(request({...payload,id:randomUUID(),lang:'en',country:'Chile',project:''}).ok);
assert.equal(rows[2][3], 'Подборка проектов');
frontend.fetch = async () => ({ok:true, json:async () => ({ok:true,id:randomUUID()})});
assert.equal(await send(url,payload),false);
assert.equal(locked, false);
console.log('PASS: request validation, confirmation, write failure, retries, deduplication and formula escaping (simulated Sheets).');
