/* Runs Code.gs outside Google Sheets, two ways: over a fixture this file owns, so the importer's
   judgement calls are checked against fixed expectations; and over exampleFilmStock.csv, whose
   numbers are recomputed here independently rather than hard-coded — that file is alive, the
   prototype rewrites it. `node test-sheets.js`. Nothing here goes to Apps Script. */
const fs = require('fs');

/* ---------- enough Apps Script to hold the weight ---------- */
class Range {
  constructor(sh, r, c, nr, nc){ this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
  getDisplayValues(){
    const out = [];
    for(let i = 0; i < this.nr; i++){
      const row = this.sh.data[this.r + i] || [];
      out.push(Array.from({length: this.nc}, (_, j) => row[this.c + j] == null ? '' : String(row[this.c + j])));
    }
    return out;
  }
  getDisplayValue(){ return this.getDisplayValues()[0][0]; }
  getNumRows(){ return this.nr; }
  setValues(v){
    for(let i = 0; i < v.length; i++){
      const r = this.r + i;
      while(this.sh.data.length <= r) this.sh.data.push([]);
      for(let j = 0; j < v[i].length; j++) this.sh.data[r][this.c + j] = v[i][j];
    }
    return this;
  }
  setValue(v){ return this.setValues([[v]]); }
  setFontWeight(){ return this; }
  setDataValidation(){ return this; }
  setNumberFormat(){ return this; }
}
class Sheet {
  constructor(name){ this.name = name; this.data = []; this.maxRows = 1000; }  /* 1000, as a new tab has */
  getName(){ return this.name; }
  getMaxRows(){ return this.maxRows; }
  getDataRange(){
    const cols = Math.max(1, ...this.data.map(r => r.length));
    return new Range(this, 0, 0, Math.max(this.data.length, 1), cols);
  }
  getRange(a, b, c, d){
    if(typeof a === 'string'){
      const m = a.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);
      if(!m) throw new Error('fake getRange cannot parse ' + a);
      const col = s => [...s].reduce((v, ch) => v * 26 + ch.charCodeAt(0) - 64, 0);
      return new Range(this, +m[2] - 1, col(m[1]) - 1, (m[4] ? +m[4] : +m[2]) - +m[2] + 1,
                       (m[3] ? col(m[3]) : col(m[1])) - col(m[1]) + 1);
    }
    return new Range(this, a - 1, b - 1, c || 1, d || 1);
  }
  clear(){ this.data = []; return this; }        /* clears the cells, keeps the tab's size */
  insertRowsAfter(){ this.maxRows += arguments[1] || 0; return this; }
  setFrozenRows(){ return this; }
  setColumnWidth(){ return this; }
  setDataValidation(){ return this; }
}
const SS = {sheets: new Map(), active: null, getSheetByName(n){ return this.sheets.get(n) || null; },
            insertSheet(n){ const s = new Sheet(n); this.sheets.set(n, s); this.active = s; return s; }};
const dv = () => { const p = new Proxy({}, {   /* any validation builder chains, whatever it is called */
                     get: (t, k) => k === 'build' ? () => ({}) : () => p});
                   return p; };
const SpreadsheetApp = {getActiveSpreadsheet: () => SS, getUi: () => UI, newDataValidation: dv,
                        getActiveSheet: () => SS.active || SS.insertSheet('Sheet1')};
const alerts = [];
const menus = [], dialogs = [];
const UI = {ButtonSet: {OK: 'ok', OK_CANCEL: 'cancel'}, Button: {OK: 'ok', CANCEL: 'cancel', YES: 'yes', NO: 'no'},
            alert: (t, m) => alerts.push(t + ': ' + m),
            prompt: () => ({getSelectedButton: () => 'ok', getResponseText: () => UI.answer || ''}),
            showModalDialog: (html, title) => dialogs.push({html, title}),
            createMenu: label => { const items = []; menus.push({label, items});
              const menu = {addItem: (caption, fn) => { items.push({caption, fn}); return menu; },
                            addSeparator: () => { items.push({separator: true}); return menu; },
                            addToUi: () => {}};
              return menu; }};
const Drive = new Map();
const DriveApp = {getFilesByName(n){ const t = Drive.get(n); let done = false;
  return {hasNext: () => !!t && !done, next: () => { done = true; return {getName: () => n,
    getBlob: () => ({getDataAsString: () => t})}; }}; }};
let lockHeld = false;
const LockService = {getScriptLock: () => ({waitLock(){ if(lockHeld) throw new Error('Timed out waiting for the lock');
                                                       lockHeld = true; },
                                            releaseLock(){ lockHeld = false; }})};
const logs = [];
const Logger = {log: (fmt, ...a) => logs.push(fmt.replace(/%s/g, () => String(a.shift())))};
let pageInProject = false;      /* prototype.html is only in the script project after a clasp push */
const HtmlService = {createHtmlOutputFromFile: n => {
                        if(!pageInProject) throw new Error('The file with the given name, ' + n + ', does not exist.');
                        return {fileName: n, width: 0, height: 0,
                                setWidth(w){ this.width = w; return this; },
                                setHeight(h){ this.height = h; return this; }}; },
                     createHtmlOutput: h => ({content: h, setTitle(){ return this; }, addMetaTag(){ return this; }})};
const ContentService = {MimeType: {JSON: 'json'},
                        createTextOutput: t => ({body: t, setMimeType(){ return this; }})};

const src = fs.readFileSync('Code.gs', 'utf8');
const api = new Function('SpreadsheetApp', 'DriveApp', 'LockService', 'Logger', 'HtmlService',
  'ContentService', 'Browser', src + '; return {buildImport, reportRows, readModel_, writeModel_, setup, ' +
  'importCsvText, importFromDrive, importFromA1, refreshSummary, applyOp, inventory, sheetGet, sheetWrite, doGet, doPost, onOpen, openDashboard, LOW_AT};'
)(SpreadsheetApp, DriveApp, LockService, Logger, HtmlService, ContentService, {});

const res = [];
const ok = (n, c, x) => res.push((c ? 'PASS  ' : 'FAIL  ') + n + (x === undefined ? '' : '  << ' + JSON.stringify(x)));
const csv = fs.readFileSync('exampleFilmStock.csv', 'utf8');

/* A fixture with one of every mess in it, because exampleFilmStock.csv gets rewritten by the
   prototype and stops being messy. Expectations here are fixed and counted by hand. */
const MESSY = [
'Name,Brand,Emulsion Name,Expiration,Type,Format,Location,Exp,ISO,Modified ISO,Quantity,Total Exposures,Favorite,Unit,Purchase Ref,Frame',
'Kodak Gold 200,Kodak,Gold 200,06/2028,Color Negative,120,Shelf,8,200,,10,80,no,exposures,BH-4471',
'Kodak Gold 200,Kodak,Gold 200,06/2028,Color Negative,120,shelf,8,200,,2,999,no,exposures,',
'Kodak Gold 200,Kodak,Gold 200,Unknown,Color Negative,135,Fridge,36,200,,3,,yes,exposures,',
'Lomo Chrome XB,Lomo,Chrome XB,1989,Color Negative,135,Fridge,36,100-400,,1,,no,exposures,',
'Kodak Vision3 500T,Kodak,Vision3 500T,12/2030,Color Negative,35,Shelf,400,500,,2,,no,feet,',
'Wrong Date Film,Wrong,WD,06/200,BW,120,Shelf,12,100,,1,,no,exposures,',
'Dot Date Film,Dot,DD,1.2005,BW,120,Shelf,12,100,,1,,no,exposures,',
'Weird Qty Film,Weird,WQ,01/2030,BW,120,Shelf,12,100,,five,,no,exposures,',
'Fuji Acros 100,Fuji,Acros 100,06/2029,BW,220,Shelf,,100,,2,,no,exposures,,6x9',
'Wide Film,Wide,W,01/2031,BW,120,Shelf,,100,,1,,no,exposures,,6x12'].join('\n');

/* ---------- 1. the importer, on a file it cannot blame for changing ---------- */
const built = api.buildImport(MESSY);
const r = built.report;
ok('10 rows read, 9 holdings after combining the duplicate batch',
   r.rowsRead === 10 && r.batchesOut === 9 && r.combined.length === 1, {rows: r.rowsRead, out: r.batchesOut});
ok('9 films, one per name + format + box speed', r.films === 9, r.films);
ok('135 and 35 are one format, so Vision3 and Lomo are 35mm films',
   built.stocks.filter(s => s.format === '35mm').map(s => s.name).sort().join(', ') ===
   'Kodak Gold 200, Kodak Vision3 500T, Lomo Chrome XB', built.stocks.filter(s => s.format === '35mm').map(s => s.name));
ok('23 rolls counted, 296 exposures on canned film, 800 ft on bulk',
   r.rolls === 23 && r.exposures === 296 && r.bulkFeet === 800, {rolls: r.rolls, exp: r.exposures, ft: r.bulkFeet});
ok('Total Exposures in the file is ignored, never trusted',
   r.exposures === 296 && !/999/.test(JSON.stringify(built.holdings)), r.exposures);
ok('shelf folded into Shelf and the merge is reported',
   r.locations === 2 && r.casing.length === 1 && /shelf/.test(r.casing[0]), r.casing);
ok('Unknown is respected, 06/200 is refused by name and row',
   r.expiryUnknown === 2 && r.unreadable.length === 1 && /row 7.*06\/200/.test(r.unreadable[0]), r.unreadable);
ok('1.2005 read as January 2005, 1989 as December 1989',
   built.holdings.some(h => h.expKey === 200501 && h.expWritten === '1.2005') &&
   built.holdings.some(h => h.expKey === 198912 && h.expWritten === '1989'),
   built.holdings.map(h => h.expKey));
ok('a 100-400 box becomes box speed 100 with the range kept as a note',
   r.isoRanges.length === 1 && /box speed 100/.test(r.isoRanges[0]) &&
   built.stocks.some(s => s.iso === 100 && s.modIso === 'box speed 100-400'), r.isoRanges);
ok('a quantity that is not a number is read as none and said out loud',
   r.skipped.length === 1 && /row 9/.test(r.skipped[0]) &&
   built.holdings.some(h => h.qty === 0 && h.stockId === built.stocks.find(s => s.name === 'Weird Qty Film').id),
   r.skipped);
ok('a column nobody told us about becomes a custom field, on the film',
   built.custom.join(',') === 'Purchase Ref' &&
   built.stocks.some(s => s.fields['Purchase Ref'] === 'BH-4471'), built.custom);
ok('Favorite marks the film, not the batch',
   built.stocks.filter(s => s.favorite).length === 1 &&
   built.stocks.find(s => s.favorite).name === 'Kodak Gold 200' &&
   built.stocks.find(s => s.favorite).format === '35mm', built.stocks.filter(s => s.favorite).map(s => s.name));
ok('a bulk line keeps unit feet and its length in feet',
   built.holdings.filter(h => h.unit === 'ft').length === 1 &&
   built.holdings.find(h => h.unit === 'ft').length === 400, built.holdings.filter(h => h.unit === 'ft'));
const rr = api.reportRows(r).map(x => x.join(' — ')).join('\n');
ok('the report says what it combined, merged, refused and kept',
   /rows read: 10/.test(rr) && /Combined duplicate batch/.test(rr) && /Location spelling merged/.test(rr) &&
   /Expiry not readable as a date/.test(rr) && /ISO range reduced/.test(rr) &&
   /Row skipped or read as zero/.test(rr) && /Frame size and roll length/.test(rr) &&
   /Purchase Ref/.test(rr), rr.split('\n').length + ' rows');

/* 1b. the frame-size table, which is what decides a 120 or 220 roll's length */
const acros = built.stocks.find(s => s.name === 'Fuji Acros 100');
const acrosLine = built.holdings.find(h => h.stockId === acros.id);
ok('a 220 line that gives no number gets 16 exposures, 6x9 doubled',
   acrosLine.length === 16 && acrosLine.unit === 'exp' && acrosLine.qty === 2,
   {length: acrosLine.length, unit: acrosLine.unit});
ok('and the report says where the number came from',
   r.frames.some(x => /Fuji|16 exposures/.test(x) && /Frame Sizes tab/.test(x)), r.frames);
const wide = built.stocks.find(s => s.name === 'Wide Film');
const wideLine = built.holdings.find(h => h.stockId === wide.id);
ok('a frame size the table has never heard of is kept, not invented around',
   wideLine.frame === '6x12' && wideLine.length === 0 &&
   r.frames.some(x => /6x12/.test(x) && /not in the Frame Sizes tab/.test(x)), {frame: wideLine.frame, length: wideLine.length});
const wdName = built.stocks.find(s => s.name === 'Wrong Date Film');
const wdLine = built.holdings.find(h => h.stockId === wdName.id);
ok('12 exposures on a 120 roll is recognised as 6x6 and tagged',
   wdLine.frame === '6\u00d76' && wdLine.length === 12 &&
   r.frames.some(x => /is 6\u00d76, tagged accordingly/.test(x)), {frame: wdLine.frame});
ok('every framed line is a 120 or 220 can, and nothing else claims one',
   built.holdings.filter(h => h.frame).length === 6 &&
   built.holdings.filter(h => h.frame).every(h => /^(120|220)$/.test(built.stocks.find(s => s.id === h.stockId).format)
                                             && h.unit !== 'ft'),
   built.holdings.filter(h => h.frame).map(h => h.frame));
ok('the bulk line has no frame size whatever its format',
   built.holdings.find(h => h.unit === 'ft').frame === '', built.holdings.find(h => h.unit === 'ft'));

/* ---------- 2. your file, measured against a second independent reading of it ---------- */
function parseAgain(text){
  const recs = []; let row = [], cell = '', q = false;
  text = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for(const ch of text){
    if(q){ if(ch === '"') q = false; else cell += ch; }
    else if(ch === '"') q = true;
    else if(ch === ','){ row.push(cell); cell = ''; }
    else if(ch === '\n'){ row.push(cell); recs.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  row.push(cell); recs.push(row);
  const rows = recs.filter(x => x.some(c => c.trim() !== ''));
  const head = rows[0].map(x => x.trim()), idx = {};
  head.forEach((h, i) => idx[h.toLowerCase()] = i);
  const at = (x, h) => idx[h] === undefined ? '' : String(x[idx[h]] ?? '').trim();
  const fmt = s => ({'35': '35mm', '135': '35mm'}[s.toLowerCase()] || s || 'unknown');
  const DATE = /^(\d{1,2})[.\/-](\d{4})$|^(\d{4})[.\/-](\d{1,2})$|^\d{4}$/;
  const fnorm = s => String(s || '').toLowerCase().replace(/[\u00d7x*]/g, '').replace(/[\s.]/g, '').replace(/mm/g, '');
  const TBL = {'645': 16, '66': 12, '67': 10, '69': 8};      /* the shipped four, worked out again here */
  const frameOf = (fr, fmt, len) => {
    const is220 = fmt === '220';
    if(!/^(120|220)$/.test(fmt)) return '';
    const k = fnorm(fr);
    if(k) return fr;                              /* named is named, whether or not the table knows it */
    const hit = Object.keys(TBL).find(k2 => TBL[k2] * (is220 ? 2 : 1) === +len);
    return hit ? '6\u00d7' + hit.slice(1) : '';
  };
  const lenOf = (fr, fmt, len) => {
    if(/^(120|220)$/.test(fmt) && !+len && TBL[fnorm(fr)]) return TBL[fnorm(fr)] * (fmt === '220' ? 2 : 1);
    return +len || 0;
  };
  const x = {rows: rows.length - 1, rolls: 0, exposures: 0, feet: 0, junk: 0, combines: 0,
             films: new Set(), locations: new Set(), batches: new Map()};
  rows.slice(1).forEach(x0 => {
    const name = at(x0, 'name'); if(!name) return;
    const iso = (at(x0, 'iso').match(/^(\d+)-\d+$/) || [null, at(x0, 'iso')])[1];
    const key = [name, fmt(at(x0, 'format')), iso].join('|');
    const unit = /^(f|ft|feet|bulk)/i.test(at(x0, 'unit')) ? 'ft' : 'exp';
    const rawLen = parseInt(at(x0, 'exp'), 10) || 0;
    const fr = unit === 'ft' ? '' : frameOf(at(x0, 'frame'), fmt, rawLen);
    const len = unit === 'ft' ? rawLen : lenOf(at(x0, 'frame'), fmt, rawLen);
    const qty = parseInt(at(x0, 'quantity'), 10) || 0;
    const e = at(x0, 'expiration'), declared = !e || /^(unknown|n\/?a|none|never|-)$/i.test(e);
    const usable = declared || DATE.test(e) ? e : '';
    if(!declared && !usable) x.junk++;
    const loc = (at(x0, 'location') || 'Unassigned').trim().toLowerCase();
    x.films.add(key); x.locations.add(loc); x.rolls += qty;
    if(unit === 'ft') x.feet += qty * len; else x.exposures += qty * len;
    const bk = [key, loc, unit, len, usable, fnorm(fr)].join('|');
    if(x.batches.has(bk)) x.combines++; else x.batches.set(bk, declared || !usable);
  });
  x.holdings = x.batches.size;
  x.expiryUnknown = [...x.batches.values()].filter(Boolean).length;
  return x;
}
const want = parseAgain(csv);
const live = api.buildImport(csv);
const L = live.report;
ok('your CSV and this importer agree, second reading included',
   L.rowsRead === want.rows && L.batchesOut === want.holdings && L.films === want.films.size &&
   L.locations === want.locations.size && L.rolls === want.rolls && L.exposures === want.exposures &&
   L.bulkFeet === want.feet && L.combined.length === want.combines &&
   L.unreadable.length === want.junk && L.expiryUnknown === want.expiryUnknown,
   {rows: L.rowsRead, holdings: L.batchesOut, films: L.films, locations: L.locations, rolls: L.rolls,
    exposures: L.exposures, feet: L.bulkFeet, combined: L.combined.length, noDate: L.expiryUnknown});

/* ---------- 3. into the spreadsheet and back out again ---------- */
api.setup();
api.importCsvText(MESSY, 'fixture');
ok('the import logged a summary', logs.some(l => /Imported fixture: 10 rows in, 9 holdings/.test(l)), logs);
const rpt = SS.sheets.get('Import Report').data;
ok('the report tab has a live count line, then a table under it',
   rpt[0][0] === 'At a glance' && /^Rolls 23/.test(rpt[0][1]) && rpt[2].join('|') === 'Item|Detail' &&
   rpt[3][0] === 'Summary' && /rows read: 10/.test(rpt[3][1]), rpt.slice(0, 4).map(x => x.join(' | ')));
let m = api.readModel_();
ok('what comes back out matches what went in',
   m.holdings.length === 9 && m.stocks.length === 9 && m.holdings.reduce((s, h) => s + h.qty, 0) === 23,
   {holdings: m.holdings.length, films: m.stocks.length});
ok('the frame size survives the trip through the tabs and back',
   m.holdings.filter(h => h.frame).length === 6 &&
   m.holdings.find(h => h.frame === '6x9').length === 16,
   m.holdings.filter(h => h.frame).map(h => h.frame + ':' + h.length));
ok('a Frame Sizes tab comes with Setup, and 220 is a formula not a number to keep in your head',
   SS.sheets.get('Frame Sizes').data[0].slice(0, 3).join('|') === 'Frame size|Exposures on 120|Exposures on 220' &&
   SS.sheets.get('Frame Sizes').data[1][0] === '6\u00d74.5' && String(SS.sheets.get('Frame Sizes').data[1][1]) === '16' &&
   /^=B\d+\*2$/.test(SS.sheets.get('Frame Sizes').data[1][2]), SS.sheets.get('Frame Sizes').data.slice(0, 2));
ok('the custom field arrived as a real column on Film Stocks',
   SS.sheets.get('Film Stocks').data[0].includes('Purchase Ref'), SS.sheets.get('Film Stocks').data[0]);
ok('a bulk line survives the round trip in feet',
   m.holdings.filter(h => h.unit === 'ft').length === 1 && m.holdings.find(h => h.unit === 'ft').length === 400);
ok('sortable expiry and the text as written both survive',
   m.holdings.some(h => h.expKey === 202806 && h.expWritten === '06/2028') &&
   m.holdings.filter(h => !h.expKnown).length === 2, m.holdings.map(h => h.expKey + ':' + h.expWritten));
ok('the import kept the places setup() made and added the ones from the file',
   SS.sheets.get('Locations').data.slice(1).map(x => x[0]).sort().join(',') === 'Freezer,Fridge,Shelf',
   SS.sheets.get('Locations').data);
ok('re-running Setup leaves the locations alone', (() => {
  const mm = api.readModel_();
  api.applyOp(mm, {action: 'setStorage', name: 'Shelf', storage: 'cold'});
  api.writeModel_(mm);
  api.setup();
  const after = api.inventory().locations;
  return after.length === 3 && after.find(l => l.name === 'Shelf').storage === 'cold';
})(), api.inventory().locations);

/* ---------- a run with no UI: the editor's Run button, the API, any trigger ----------
   Real Apps Script throws `Cannot call SpreadsheetApp.getUi() from this context`, which is what
   setup() died on in the editor. getUi() above always handed back a UI, so no test could see it. */
const uiWas = SpreadsheetApp.getUi;
const alertsBefore = alerts.length;
api.setup();
ok('setup() still alerts when there is a UI to alert',
   alerts.length > alertsBefore && /Tabs ready/.test(alerts[alerts.length - 1]), alerts.length - alertsBefore);
SpreadsheetApp.getUi = () => { throw new Error('Cannot call SpreadsheetApp.getUi() from this context.'); };
let headless = {done: true, err: ''};
try { api.setup(); } catch(e){ headless.done = false; headless.err = String(e && e.message || e); }
let a1msg = '';
try { api.importFromA1(); } catch(e){ a1msg = String(e && e.message || e); }
SpreadsheetApp.getUi = uiWas;
ok('setup() finishes when there is no UI and says the same thing in the log',
   headless.done && logs.some(l => /Tabs ready/.test(l)), headless.err || logs.slice(-1)[0]);
ok('a headless menu import explains itself instead of crashing on the UI',
   /Film Stock menu/.test(a1msg), a1msg);
ok('importing your file works too, at its own size', (() => {
  api.importCsvText(csv, 'exampleFilmStock.csv');
  const inv = api.inventory();
  return inv.holdings.length === want.holdings && inv.films.length === want.films.size &&
         inv.holdings.reduce((s, h) => s + h.qty, 0) === want.rolls;
})(), {want: want.holdings, got: api.inventory().holdings.length});
api.importCsvText(MESSY, 'fixture');
m = api.readModel_();

/* ---------- 4. operations ---------- */
const before = api.inventory();
const rolls0 = before.holdings.reduce((s, h) => s + h.qty, 0);
const movable = m.holdings.filter(h => h.qty >= 2).sort((a, b) => b.qty - a.qty)[0];
const movableName = m.stocks.find(s => s.id === movable.stockId).name;
ok('move 2 rolls and the total is where it was', (() => {
  const msg = api.applyOp(m, {action: 'move', id: movable.id, qty: 2, to: 'Freezer'});
  api.writeModel_(m);
  const inv = api.inventory();
  return new RegExp('2 rolls of ' + movableName).test(msg) &&
         inv.holdings.reduce((s, h) => s + h.qty, 0) === rolls0 &&
         inv.holdings.some(h => h.location === 'Freezer' && h.qty === 2);
})(), api.inventory().holdings.filter(h => h.location === 'Freezer'));
ok('a move of nothing says so and changes nothing',
   api.applyOp(m, {action: 'move', id: movable.id, qty: 0, to: 'Fridge'}) === 'Nothing moved');

const gold = m.stocks.find(s => s.name.indexOf('Gold 200') >= 0 && s.format === '35mm');
ok('bulk is added as rolls × feet', (() => {
  api.applyOp(m, {action: 'add', stockId: gold.id, location: 'Shelf', unit: 'ft', length: 100, qty: 2});
  api.writeModel_(m);
  const bulk = api.inventory().holdings.filter(h => h.unit === 'ft');
  return bulk.length === 2 && bulk.some(h => h.length === 100 && h.qty === 2);
})(), api.inventory().holdings.filter(h => h.unit === 'ft'));
ok('the − on a bulk roll takes a roll off, never feet off', (() => {
  const bulk = m.holdings.find(h => h.unit === 'ft' && h.length === 100);
  api.applyOp(m, {action: 'adjust', id: bulk.id, delta: -1});
  api.writeModel_(m);
  const after = api.inventory().holdings.find(h => h.unit === 'ft' && h.length === 100);
  return after.qty === 1 && after.length === 100;
})(), api.inventory().holdings.find(h => h.unit === 'ft' && h.length === 100));
ok('the count line separates feet from exposures',
   /bulk 900 ft/.test(api.refreshSummary()) && /exposures/.test(api.refreshSummary()), api.refreshSummary());
ok('editing the film retimes its canned lines and leaves feet alone', (() => {
  api.applyOp(m, {action: 'editFilm', stockId: gold.id, exposures: 24});
  api.writeModel_(m);
  const inv = api.inventory();
  return inv.holdings.filter(h => h.stockId === gold.id && h.unit === 'exp').every(h => h.length === 24) &&
         inv.holdings.filter(h => h.stockId === gold.id && h.unit === 'ft').every(h => h.length === 100);
})(), api.inventory().holdings.filter(h => h.stockId === gold.id));
ok('a custom field appears as a column and retires when nothing uses it', (() => {
  api.applyOp(m, {action: 'setField', stockId: gold.id, field: 'Cost paid', value: '$31'});
  api.writeModel_(m);
  const inSheet = SS.sheets.get('Film Stocks').data[0].includes('Cost paid') &&
                  api.readModel_().stocks.some(s => s.fields['Cost paid'] === '$31');
  api.applyOp(m, {action: 'setField', stockId: gold.id, field: 'Cost paid', value: ''});
  api.writeModel_(m);
  return inSheet === true && !api.readModel_().custom.includes('Cost paid');
})());
ok('favorite rides on the film', (() => {
  api.applyOp(m, {action: 'favorite', stockId: gold.id, on: false});
  api.writeModel_(m);
  const off = api.readModel_().stocks.find(s => s.id === gold.id).favorite === false;
  api.applyOp(m, {action: 'favorite', stockId: gold.id, on: true});
  api.writeModel_(m);
  return off && api.readModel_().stocks.find(s => s.id === gold.id).favorite === true;
})());
ok('a location holding film cannot be deleted without saying where it goes', (() => {
  try{ api.applyOp(m, {action: 'deleteLocation', name: 'Fridge'}); return false; }
  catch(e){ return /holds \d+ rolls/.test(e.message) && e.message.indexOf('move to') > 0; }
})());
ok('...and it moves the film when you do say, keeping every roll', (() => {
  const rollsBefore = api.inventory().holdings.reduce((s, h) => s + h.qty, 0);
  const mm = api.readModel_();
  api.applyOp(mm, {action: 'deleteLocation', name: 'Fridge', moveTo: 'Shelf'});
  api.writeModel_(mm);
  const inv = api.inventory();
  return !inv.holdings.some(h => h.location === 'Fridge') && !inv.locations.some(l => l.name === 'Fridge') &&
         inv.holdings.reduce((s, h) => s + h.qty, 0) === rollsBefore && inv.locations.length === 2;
})(), api.inventory().holdings.reduce((s, h) => s + h.qty, 0));
ok('storage class lives on the location and is checked', (() => {
  const mm = api.readModel_();
  api.applyOp(mm, {action: 'setStorage', name: 'Shelf', storage: 'frozen'});
  api.writeModel_(mm);
  const good = api.inventory().locations.find(l => l.name === 'Shelf').storage === 'frozen';
  let threw = false;
  try{ api.applyOp(mm, {action: 'setStorage', name: 'Shelf', storage: 'attic'}); }
  catch(e){ threw = /room, cold or frozen/.test(e.message); }
  return good && threw;
})());
ok('an unknown action is refused, not ignored', (() => {
  try{ api.applyOp(m, {action: 'teleport', id: 'H-001'}); return false; }
  catch(e){ return /do not know the action/.test(e.message); }
})());
ok('adding a line without a length says what is missing', (() => {
  try{ api.applyOp(m, {action: 'add', stockId: gold.id, location: 'Shelf', unit: 'exp'}); return false; }
  catch(e){ return /exposures a roll has/.test(e.message); }
})());
const gold120 = m.stocks.find(s => s.name.indexOf('Gold 200') >= 0 && s.format === '120');
ok('for 120 the frame size is enough — the length comes off the table', (() => {
  const mm = api.readModel_();          /* a fresh read, the way a real request works */
  api.applyOp(mm, {action: 'add', stockId: gold120.id, location: 'Shelf', unit: 'exp', frame: '6\u00d77', qty: 2});
  api.writeModel_(mm);
  const line = api.readModel_().holdings.find(h => h.stockId === gold120.id && h.frame === '6\u00d77');
  return line.length === 10 && line.qty === 2 && line.location === 'Shelf';
})(), api.readModel_().holdings.filter(h => h.stockId === gold120.id).map(h => h.length + ':' + h.frame));
ok('and a 120 line with neither number nor frame size says so both ways', (() => {
  try{ api.applyOp(m, {action: 'add', stockId: gold120.id, location: 'Shelf', unit: 'exp'}); return false; }
  catch(e){ return /which frame size it is wound for/.test(e.message); }
})());

/* ---------- 5. the HTTP seam ---------- */
const get = JSON.parse(api.doGet({parameter: {action: 'inventory'}}).body);
ok('GET ?action=inventory returns films, holdings and locations',
   get.films.length > 0 && get.holdings.length > 0 && get.locations.length === 2 &&
   get.holdings.every(h => h.name) && get.films.every(f => typeof f.qty === 'number'),
   {films: get.films.length, holdings: get.holdings.length, locations: get.locations.length});
const post = JSON.parse(api.doPost({postData: {
  contents: JSON.stringify({action: 'adjust', id: get.holdings[0].id, delta: 1})}}).body);
ok('POST applies a change and hands back the new collection',
   post.ok === true && /×/.test(post.message) && post.inventory.holdings.length === get.holdings.length,
   post.message);
const bad = JSON.parse(api.doPost({postData: {contents: JSON.stringify({action: 'adjust', id: 'H-999', delta: 1})}}).body);
ok('a bad POST says what went wrong instead of half-doing it',
   bad.ok === false && /No such line/.test(bad.error), bad.error);
ok('a POST with a body that is not JSON is refused, not applied', (() => {
  const nope = JSON.parse(api.doPost({postData: {contents: 'adjust 3 +1'}}).body);
  return nope.ok === false && /JSON|Unexpected/.test(nope.error);
})());
ok('the page seam falls back to a message when prototype.html is not in the project',
   /action=inventory/.test(api.doGet({parameter: {}}).content), api.doGet({parameter: {}}).content.slice(0, 60));
ok('the menu, the Drive import and the A1 import all reach the same importer', (() => {
  Drive.set('exampleFilmStock.csv', csv);
  UI.answer = 'exampleFilmStock.csv';
  api.importFromDrive();
  const fromDrive = api.inventory().holdings.length === want.holdings;
  const paste = SS.insertSheet('Paste');
  paste.data = [[csv]];
  SS.active = paste;
  const inv0 = api.inventory().holdings.length;
  api.importFromA1();
  return fromDrive && inv0 === want.holdings && api.inventory().holdings.length === want.holdings &&
         alerts.some(a => /Imported exampleFilmStock.csv/.test(a));
})());


/* ---------- 12. the tabs must not swell every time something is saved ---------- */
const sizes = () => { const o = {}; SS.sheets.forEach((s, name) => { o[name] = s.getMaxRows(); }); return o; };
const firstSize = sizes();
api.writeModel_(api.readModel_());
const afterSave = sizes();
api.writeModel_(api.readModel_());
api.writeModel_(api.readModel_());
const afterThreeSaves = sizes();
ok('saving twice adds no rows, and a third time neither',
   JSON.stringify(firstSize) === JSON.stringify(afterSave) &&
   JSON.stringify(afterSave) === JSON.stringify(afterThreeSaves),
   {first: firstSize, after: afterSave, third: afterThreeSaves});
ok('a tab already big enough for the data is left at its size', (() => {
  const rows = api.readModel_().holdings.length;
  return api.readModel_().holdings.length < 1000 && SS.getSheetByName('Holdings').getMaxRows() === 1000;
})());
ok('a model too big for the tab grows it to exactly header + data + spare rows', (() => {
  const m = api.readModel_(), many = [];
  for(let i = 0; i < 1200; i++){ const h = m.holdings[i % m.holdings.length]; many.push({...h, id: h.id + '-' + i}); }
  m.holdings = many;
  api.writeModel_(m);
  const grown = SS.getSheetByName('Holdings').getMaxRows();
  api.writeModel_(api.readModel_());
  return grown === 1200 + 101 && SS.getSheetByName('Holdings').getMaxRows() === grown;
})());

/* ---------- 7. the page's other door: google.script.run, which calls a function, not a URL ----------
   The page maps holding lines out of inventory() with its own sheetRows(); running that real function
   against this real output is what notices when one half renames a field the other half reads. */
const pageSrc = fs.readFileSync('prototype.html', 'utf8');
const found = /function sheetRows\(inv\)\{[\s\S]*?\n\}/.exec(pageSrc);
const sheetRowsOf = found ? new Function('return ' + found[0])() : null;
const fromPage = JSON.stringify({csv: csv, locations: [], label: 'the Film Stock page'});
const saved = (() => { try{ return JSON.parse(api.sheetWrite(fromPage)); }
                       catch(e){ return {threw: String(e && e.message || e)}; } })();

ok('sheetGet hands the page one string holding the whole collection', (() => {
  const back = JSON.parse(api.sheetGet());
  return typeof back.at === 'string' && Array.isArray(back.inventory.films) &&
         Array.isArray(back.inventory.holdings) && Array.isArray(back.inventory.locations);
})(), api.sheetGet().slice(0, 46));
ok('the page reads what the sheet hands it, line for line and roll for roll', (() => {
  if(!sheetRowsOf) return false;
  const inv = JSON.parse(api.sheetGet()).inventory;
  const rows = sheetRowsOf(inv);
  return rows.length === inv.holdings.length &&
         rows.reduce((s, r) => s + r.qty, 0) === inv.holdings.reduce((s, h) => s + h.qty, 0) &&
         rows.every(r => r.name && r.location && Number.isFinite(r.qty) && typeof r.extra === 'object') &&
         rows.some(r => r.frame) && rows.some(r => r.expDisplay);
})(), sheetRowsOf ? sheetRowsOf(JSON.parse(api.sheetGet()).inventory).length : 'no sheetRows in the page');
ok('a save from the page is the CSV it would have written to a file, taken by the importer',
   saved.ok === true && saved.holdings === want.holdings &&
   api.inventory().holdings.length === want.holdings && api.inventory().films.length === want.films.size, saved);
ok('a storage class set in the page reaches the sheet', (() => {
  api.sheetWrite(JSON.stringify({csv: csv, locations: [{name: 'Shelf', storage: 'frozen'}]}));
  const loc = api.inventory().locations.find(l => l.name === 'Shelf');
  return loc && loc.storage === 'frozen';
})(), api.inventory().locations);
let refused = '';
try{ api.sheetWrite(JSON.stringify({csv: '   '})); }catch(e){ refused = String(e && e.message || e); }
ok('a save with nothing in it says so instead of emptying the tabs',
   /Nothing to save/.test(refused) && api.inventory().holdings.length === want.holdings, refused);

/* The page's own status line, run with stubs rather than described: both README files quote these
   sentences, so a reworded or mis-timed one should fail here and not in someone's browser. */
const statusLine = (mode) => {
  const m = /function updateFileUI\(\)\{[\s\S]*?\n\}/.exec(pageSrc);
  if(!m) return '(no updateFileUI in the page)';
  const mk = () => ({textContent: '', dataset: {}, appendChild(){}});
  const el = mk();
  const els = {filestate: el, unsaved: mk(), savecsv: mk()};
  const run = new Function('$', 'SHEET', 'sourceLabel', 'changeCount', 'fileHandle', 'savedAt',
    'readOnlyLoad', 'downloadedAt', 'rememberedHandle', 'return ' + m[0] + ';')(
      s => els[s.slice(1)],
      Object.assign({on: false, busy: false, at: '', read: '', err: ''}, mode.sheet || {}),
      mode.label || 'FilmStocks', () => mode.gone || 0, mode.file || null, mode.savedAt || '',
      !!mode.readOnly, mode.downloadedAt || '', mode.remembered || null);
  run();
  return el.textContent;
};
ok('the status line says the spreadsheet is the file, in the page’s own words',
   statusLine({sheet: {on: true, read: '3:50 PM'}}) === 'FilmStocks · the spreadsheet is the file · read 3:50 PM',
   statusLine({sheet: {on: true, read: '3:50 PM'}}));
ok('a read is never reported as a save, and a save is reported once there is one',
   !/last saved/.test(statusLine({sheet: {on: true, read: '3:50 PM'}})) &&
   /last saved 3:52 PM/.test(statusLine({sheet: {on: true, read: '3:50 PM', at: '3:52 PM'}})) &&
   /· saving/.test(statusLine({sheet: {on: true, busy: true}})),
   statusLine({sheet: {on: true, busy: true}}));
ok('a change the sheet has not taken is counted on the line, and named when it fails',
   /1 change not sent yet/.test(statusLine({sheet: {on: true, at: '3:52 PM'}, gone: 1})) &&
   /could not save/.test(statusLine({sheet: {on: true, err: 'could not save to FilmStocks: offline'}})),
   statusLine({sheet: {on: true, at: '3:52 PM'}, gone: 1}));
ok('the four modes still read differently from each other', (() => {
  const sheet = statusLine({sheet: {on: true, read: '3:50 PM'}});
  const file = statusLine({file: {name: 'exampleFilmStock.csv'}, savedAt: '3:51 PM'});
  const ro = statusLine({readOnly: true});
  const none = statusLine({});
  return /spreadsheet is the file/.test(sheet) && /autosaving/.test(file) &&
         /read-only in this browser/.test(ro) && /^no file attached/.test(none) &&
         new Set([sheet, file, ro, none]).size === 4;
})(), [statusLine({sheet: {on: true, read: '3:50 PM'}}), statusLine({file: {}, savedAt: '3:51'}),
       statusLine({readOnly: true}), statusLine({})]);

/* ---------- 8. opening the dashboard from the spreadsheet ---------- */
menus.length = 0;
api.onOpen();
ok('the dashboard is what the menu offers first',
   menus.length === 1 && menus[0].label === 'Film Stock' &&
   (menus[0].items.filter(i => i.fn)[0] || {}).fn === 'openDashboard',
   menus.length ? menus[0].items.map(i => i.caption || '\u2500') : 'no menu built');
ok('every menu item names a function that is actually in the project',
   menus.length === 1 && menus[0].items.filter(i => i.fn)
     .every(i => typeof api[i.fn] === 'function'),
   menus.length ? menus[0].items.filter(i => i.fn).map(i => i.fn + (typeof api[i.fn] === 'function' ? '' : ' MISSING')) : 'none');

pageInProject = true; dialogs.length = 0;
api.openDashboard();
ok('the dashboard is the page itself, opened wide enough to work in', (() => {
  const d = dialogs[0];
  return !!d && d.html.fileName === 'prototype' && d.title === 'Film Stock Tracker' &&
         d.html.width >= 1000 && d.html.height >= 700;
})(), dialogs.length ? {file: dialogs[0].html.fileName, title: dialogs[0].title,
                        size: dialogs[0].html.width + '\u00d7' + dialogs[0].html.height} : 'no dialog');

pageInProject = false; alerts.length = 0; dialogs.length = 0;
api.openDashboard();
ok('a page that was never pushed says what to do, rather than throwing a file error',
   dialogs.length === 0 && alerts.length === 1 && /prototype\.html/.test(alerts[0]) && /clasp/.test(alerts[0]),
   alerts[0]);

const uiWas2 = SpreadsheetApp.getUi;
SpreadsheetApp.getUi = () => { throw new Error('Cannot call SpreadsheetApp.getUi() from this context.'); };
let dashMsg = '';
try{ api.openDashboard(); }catch(e){ dashMsg = String(e && e.message || e); }
SpreadsheetApp.getUi = uiWas2;
ok('asked from the editor with no spreadsheet open, the dashboard says where to ask',
   /Film Stock menu/.test(dashMsg), dashMsg);

console.log(res.join('\n'));
console.log('TESTS: ' + res.length + '  FAILED: ' + res.filter(x => x[0] === 'F').length);
process.exit(res.some(x => x[0] === 'F') ? 1 : 0);
