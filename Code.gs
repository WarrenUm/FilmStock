/**
 * Film Stock Tracker — Google Sheets backend.
 *
 * Three tabs hold everything:
 *
 *   Film Stocks   one row per FILM (name + format + box speed). The stable facts: brand, emulsion,
 *                 type, format, box speed, the suggested rating, the favorite flag, custom fields.
 *   Holdings      one row per HOLDING: a quantity of one film, in one place, from one expiry batch.
 *                 Length is in exposures for canisters and ready rolls, in feet for bulk rolls —
 *                 a bulk roll is counted as rolls × feet and is never decremented by cutting.
 *   Locations     one row per storage place, with its storage class. Class lives here, on the
 *                 place, because where film is kept changes what its expiry date means.
 *   Import Report what the importer read, combined, guessed, and refused to guess.
 *
 * Facts that do not change live once, in Film Stocks; Holdings points at them by Stock ID. Fix a
 * wrong ISO in one row and it is fixed for every batch of that film.
 *
 * Deploy:  clasp push   after  clasp create --type sheets  (or bind to an existing sheet with
 * `clasp attach`). Then open the spreadsheet: the Film Stock menu offers Setup, Import and Refresh.
 *
 * The normalization rules in section 1 are copied from prototype.html on purpose: the page and the
 * sheet must never disagree about what `1.2005` or `35` or `100-400` means. If you change one,
 * change the other.
 */

/* ============================================================
   1. Normalization — kept in step with prototype.html
   ============================================================ */

const FMT_CANON = {'35':'35mm','135':'35mm','35mm':'35mm','120':'120','220':'220','620':'620',
                   '110':'110','126':'126','127':'127','828':'828','4x5':'4x5','4x5 sheet':'4x5'};

/** `35` and `135` are the same film format; sheet sizes are written as they are named. */
function normFormat(s){
  const t = String(s || '').trim(), k = t.toLowerCase().replace(/\s+/g,' ');
  return FMT_CANON[k] || t || 'unknown';
}

/** Expiry becomes a sortable `yyyymm` key plus a display string, or a known-unknown. */
function normExpiry(s){
  const t = String(s || '').trim();
  if(!t || /^(unknown|n\/?a|none|never|-)$/i.test(t)) return {expKey:null, expKnown:false, expDisplay:''};
  let m = t.match(/^(\d{1,2})\s*[\/.\-]\s*(\d{4})$/);
  if(m && +m[1] >= 1 && +m[1] <= 12)
    return {expKey:(+m[2])*100 + (+m[1]), expKnown:true, expDisplay:String(+m[1]).padStart(2,'0') + '/' + m[2]};
  m = t.match(/^(\d{4})\s*[\/.\-]\s*(\d{1,2})$/);
  if(m && +m[2] >= 1 && +m[2] <= 12)
    return {expKey:(+m[1])*100 + (+m[2]), expKnown:true, expDisplay:String(+m[2]).padStart(2,'0') + '/' + m[1]};
  m = t.match(/^(\d{4})$/);                       /* a bare year is still a date: assume December */
  if(m) return {expKey:(+m[1])*100 + 12, expKnown:true, expDisplay:m[1]};
  return {expKey:null, expKnown:false, expDisplay:'', expUnreadable:t};
}

function numOrText(s){
  const t = String(s == null ? '' : s).trim();
  return /^-?\d+(\.\d+)?$/.test(t) ? +t : t;
}

/** `100-400` is a box that can be shot at either end: box speed 100, the range kept as a note. */
function normISO(s){
  const t = String(s == null ? '' : s).trim();
  const m = t.match(/^(\d+(?:\.\d+)?)\s*[-\u2013]\s*(\d+(?:\.\d+)?)$/);
  if(m) return {iso: numOrText(m[1]), note: 'box speed ' + m[1] + '-' + m[2]};
  return {iso: numOrText(t || '?'), note: ''};
}

/** Quote-aware CSV, so a note containing a comma or a quote survives the round trip. */
function splitCSV(text){
  const out = []; let row = [], cell = '', q = false;
  text = String(text || '').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  for(let i = 0; i < text.length; i++){
    const c = text[i];
    if(q){ if(c === '"'){ if(text[i+1] === '"'){ cell += '"'; i++; } else q = false; } else cell += c; }
    else if(c === '"') q = true;
    else if(c === ','){ row.push(cell); cell = ''; }
    else if(c === '\n'){ row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if(cell !== '' || row.length){ row.push(cell); out.push(row); }
  return out.filter(r => r.some(x => x.trim() !== ''));
}

/** Columns the tracker owns. Anything else in the file is a custom field the user invented. */
const RESERVED_COLS = ['name','brand','emulsion name','expiration','type','format','location',
                       'exp','iso','modified iso','quantity','total exposures','favorite',
                       'unit','total feet','frame'];

const STORAGE_CLASSES = ['room','cold','frozen'];

/* ============================================================
   2. The importer — CSV text in, two sheets' worth of data out
   ============================================================ */

/**
 * Reads an export of the old single-sheet tracker and splits it into catalog and holdings.
 * Pure: takes text, returns data plus a report. Touches no Apps Script services, so it can be
 * run and tested anywhere.
 */
function buildImport(text){
  const recs = splitCSV(text);
  if(!recs.length) throw new Error('That file has no rows in it');
  const head = recs[0].map(x => x.trim().replace(/^\uFEFF/,''));
  const col = {}; head.forEach((x,i) => col[x.toLowerCase()] = i);
  if(col['name'] === undefined) throw new Error('The file has no Name column, so it is not a film stock export');
  const pick = (r,name) => { const i = col[name.toLowerCase()]; return i === undefined ? '' : String(r[i] ?? '').trim(); };

  const custom = head.filter(x => x && RESERVED_COLS.indexOf(x.toLowerCase()) === -1);
  const report = {rowsRead: recs.length - 1, batchesOut: 0, rolls: 0, films: 0, locations: 0,
                  combined: [], casing: [], unreadable: [], isoRanges: [], skipped: [], frames: [],
                  customFields: custom.slice()};

  /* one line per film + place + batch + unit + length: the same thing listed twice is one batch */
  const canonLoc = new Map();       /* lowercased name -> the spelling first seen */
  const stocks = new Map();         /* name|format|iso -> the catalog row */
  const batches = new Map();
  const favKeys = new Set();

  recs.slice(1).forEach((r, i) => {
    const rowNo = i + 2;
    const name = pick(r,'Name');
    if(!name){ report.skipped.push('row ' + rowNo + ': no film name, left out'); return; }

    const format = normFormat(pick(r,'Format'));
    const speed = normISO(pick(r,'ISO'));
    if(speed.note) report.isoRanges.push('row ' + rowNo + ' \u201c' + pick(r,'ISO') + '\u201d \u2192 box speed ' +
                                         speed.iso + ', the range kept as a note');
    const exp = normExpiry(pick(r,'Expiration'));
    if(exp.expUnreadable)
      report.unreadable.push('row ' + rowNo + ' \u201c' + exp.expUnreadable +
                             '\u201d is not a date \u2014 kept as expiry unknown');

    /* location names are matched exactly, so `Shelf` and `shelf` have to become one place first */
    const rawLoc = pick(r,'Location') || 'Unassigned';
    const lk = rawLoc.trim().toLowerCase().replace(/\s+/g,' ');
    if(!canonLoc.has(lk)) canonLoc.set(lk, rawLoc.trim().replace(/\s+/g,' '));
    else if(canonLoc.get(lk) !== rawLoc.trim())
      report.casing.push('row ' + rowNo + ': \u201c' + rawLoc + '\u201d merged into \u201c' + canonLoc.get(lk) + '\u201d');
    const location = canonLoc.get(lk);

    const unit = /^(f|ft|feet|bulk)/i.test(pick(r,'Unit')) ? 'ft' : 'exp';
    let length = parseInt(pick(r,'Exp'), 10) || 0;

    /* 120 and 220: the frame size decides the number, so the file may carry either one.
       A number on its own is matched back to the size that produces it. */
    const fl = frameAndLength_(pick(r,'Frame'), format, length, unit);
    if(fl.length && !length)
      report.frames.push('row ' + rowNo + ': ' + fl.length + ' exposures \u2014 ' + fl.frame + ' on ' + format +
                         ', read off the Frame Sizes tab');
    if(length && !pick(r,'Frame') && fl.frame)
      report.frames.push('row ' + rowNo + ': ' + length + ' exposures on ' + format + ' is ' + fl.frame +
                         ', tagged accordingly');
    if(pick(r,'Frame') && unit !== 'ft' && !fl.length)
      report.frames.push('row ' + rowNo + ': frame size \u201c' + pick(r,'Frame') +
                         '\u201d is not in the Frame Sizes tab \u2014 kept as written, no length worked out');
    const frame = fl.frame;
    length = fl.length;
    const qtyRaw = pick(r,'Quantity');
    const qty = parseInt(qtyRaw, 10);
    if(qtyRaw !== '' && isNaN(qty)) report.skipped.push('row ' + rowNo + ': quantity \u201c' + qtyRaw + '\u201d is not a number, read as 0');

    const key = name + '|' + format + '|' + speed.iso;
    if(!stocks.has(key))
      stocks.set(key, {id:'FS-' + String(stocks.size + 1).padStart(3,'0'), name, format, iso: speed.iso,
                       brand: pick(r,'Brand'), emulsion: pick(r,'Emulsion Name'),
                       type: pick(r,'Type') || 'unknown', modIso: pick(r,'Modified ISO') || speed.note,
                       favorite:false, fields:{}});
    const stock = stocks.get(key);
    custom.forEach(f => { const v = pick(r,f); if(v && !stock.fields[f]) stock.fields[f] = v; });
    if(/^(y|1|true|yes)$/i.test(pick(r,'Favorite'))) stock.favorite = true;
    if(stock.favorite && favKeys.has(key) === false) favKeys.add(key);

    const bk = [key, location, unit, length, exp.expKey ?? '', normFrameText_(frame)].join('|');
    const extra = {};
    custom.forEach(f => { const v = pick(r,f); if(v) extra[f] = v; });
    if(!batches.has(bk)){
      batches.set(bk, {stockKey:key, stockId:stock.id, location, unit, length, frame,
                       qty: isNaN(qty) ? 0 : Math.max(0, qty),
                       expKey: exp.expKey, expKnown: exp.expKnown, expWritten: pick(r,'Expiration'),
                       fields: extra});
    } else {
      const b = batches.get(bk);
      b.qty += isNaN(qty) ? 0 : Math.max(0, qty);
      Object.assign(b.fields, extra);
      report.combined.push('row ' + rowNo + ': another line for \u201c' + name + '\u201d in ' + location +
                           ' of the same batch \u2014 quantities combined');
    }
  });

  const holdings = [...batches.values()].map((b,n) => ({id:'H-' + String(n+1).padStart(3,'0'), ...b}));
  const locations = [...canonLoc.values()].map(name => ({name, storage:'room', note:''}));

  report.batchesOut = holdings.length;
  report.films = stocks.size;
  report.locations = locations.length;
  report.rolls = holdings.reduce((s,h) => s + h.qty, 0);
  report.bulkFeet = holdings.reduce((s,h) => s + (h.unit === 'ft' ? h.qty * h.length : 0), 0);
  report.exposures = holdings.reduce((s,h) => s + (h.unit === 'ft' ? 0 : h.qty * h.length), 0);
  report.expiryUnknown = holdings.filter(h => !h.expKnown).length;

  return {stocks: [...stocks.values()], holdings, locations, custom, report};
}

/** A human-readable import report, one row per finding, for the Import Report tab and the log. */
function reportRows(rep){
  const rows = [['Summary', 'rows read: ' + rep.rowsRead + ' \u2192 holdings: ' + rep.batchesOut +
                 ' | films: ' + rep.films + ' | locations: ' + rep.locations],
                ['', 'rolls: ' + rep.rolls + ' | exposures on canned film: ' + rep.exposures +
                 ' | bulk: ' + rep.bulkFeet + ' ft'],
                ['', 'holdings with no usable date: ' + rep.expiryUnknown +
                 ' (of which ' + rep.unreadable.length + ' were written as text that is not a date)']];
  const push = (label, list) => { if(list.length) rows.push([label, String(list.length)]);
                                   list.forEach(x => rows.push(['', x])); };
  push('Combined duplicate batch', rep.combined);
  push('Location spelling merged', rep.casing);
  push('Expiry not readable as a date', rep.unreadable);
  push('ISO range reduced to box speed', rep.isoRanges);
  push('Row skipped or read as zero', rep.skipped);
  push('Frame size and roll length', rep.frames || []);
  rows.push(['Custom fields kept as columns', rep.customFields.length ? rep.customFields.join(', ') : 'none']);
  return rows;
}

/* ============================================================
   3. The model, read back out of the tabs
   ============================================================ */

const SHEETS = {stocks:'Film Stocks', holdings:'Holdings', locations:'Locations',
                frames:'Frame Sizes', report:'Import Report'};
const STOCK_EXTRA = ['Modified ISO','Favorite','Notes'];
const HOLDING_COLS = ['Holding ID','Stock ID','Location','Unit','Length','Quantity',
                      'Expiry (month/year)','Expiry known','Expiry as written','Batch notes','Frame size'];
const LOCATION_COLS = ['Location','Storage','Note'];
const FRAME_COLS = ['Frame size','Exposures on 120','Exposures on 220','Note'];
const FRAME_DEFAULT = [['6\u00d74.5', 16], ['6\u00d76', 12], ['6\u00d77', 10], ['6\u00d79', 8]];

/* ============================================================
   2b. Frame sizes — for 120 and 220 the frame decides the number
   ============================================================ */

function normFrameText_(s){                    /* 6x6, 6\u00d76, 6X6 mm: one frame size */
  return String(s || '').toLowerCase().replace(/[\u00d7x*]/g, '').replace(/[\s.]/g, '').replace(/mm/g, '');
}

/** The user's table, from the Frame Sizes tab; the shipped four if that tab is empty. */
function frameTable_(){
  let rows = [];
  try{ rows = sheet_(SHEETS.frames).getDataRange().getDisplayValues().slice(1); }catch(e){ rows = []; }
  const t = rows.filter(r => r && String(r[0] || '').trim() && parseInt(r[1], 10) >= 1)
                .map(r => ({name: String(r[0]).trim(), exp120: parseInt(r[1], 10),
                            norm: normFrameText_(r[0])}));
  return t.length ? t : FRAME_DEFAULT.map(f => ({name: f[0], exp120: f[1], norm: normFrameText_(f[0])}));
}

/** Exposures a roll of `format` holds when wound for `frame`. A 220 roll is two loads of the same length. */
function exposuresForFrame_(frame, format, table){
  const k = normFrameText_(frame); if(!k) return 0;
  const f = (table || frameTable_()).find(x => x.norm === k);
  return f ? f.exp120 * (/^220$/.test(String(format || '').trim()) ? 2 : 1) : 0;
}

/** The frame size whose number this is, when the table knows one. */
function frameForLength_(format, length, table){
  const fmt = String(format || '').trim();
  if(!/^(120|220)$/.test(fmt)) return '';
  const t = table || frameTable_();
  const hit = t.find(f => f.exp120 * (/^220$/.test(fmt) ? 2 : 1) === +length);
  return hit ? hit.name : '';
}

/** 120 and 220 rolls take their length from the frame size; nothing else has a frame size at all. */
function frameAndLength_(frame, format, length, unit){
  const fmt = String(format || '').trim();
  if(unit === 'ft' || !/^(120|220)$/.test(fmt)) return {frame:'', length:length};
  const t = frameTable_();
  let f = String(frame || '').trim(), len = +length || 0;
  if(!len && f) len = exposuresForFrame_(f, fmt, t);
  if(len && !f) f = frameForLength_(fmt, len, t);
  return {frame:f, length:len};
}

function sheet_(name){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if(!sh) sh = ss.insertSheet(name);
  return sh;
}

/** The Locations tab on its own, because an import needs it before there are any films to read. */
function readLocations_(){
  const locs = sheet_(SHEETS.locations).getDataRange().getDisplayValues();
  return locs.slice(1).filter(r => r[0]).map(r => ({name: r[0],
    storage: STORAGE_CLASSES.indexOf(String(r[1]).toLowerCase()) >= 0 ? String(r[1]).toLowerCase() : 'room',
    note: r[2] || ''}));
}

function readModel_(){
  const stocks = sheet_(SHEETS.stocks).getDataRange().getDisplayValues();
  const holds  = sheet_(SHEETS.holdings).getDataRange().getDisplayValues();
  if(stocks.length < 2) throw new Error('No films yet \u2014 run Film Stock \u2192 Import CSV first');
  const head = stocks[0];
  const custom = head.slice(7).filter(h => h && STOCK_EXTRA.indexOf(h) === -1);   /* the user's own columns */
  const byId = new Map();
  stocks.slice(1).forEach(r => {
    if(!r[1]) return;
    const s = {id:r[0], name:r[1], format:r[2], iso:numOrText(r[3]), brand:r[4] || '', emulsion:r[5] || '',
               type:r[6] || 'unknown', modIso:'', favorite:false, notes:'', fields:{}};
    r.slice(7).forEach((v,i) => {
      const h = head[7+i]; if(!h) return;
      if(h === 'Modified ISO') s.modIso = v;
      else if(h === 'Favorite') s.favorite = /^(y|1|true|yes)$/i.test(v);
      else if(h === 'Notes') s.notes = v;
      else if(v) s.fields[h] = v;
    });
    byId.set(s.id, s);
  });
  const holdings = holds.slice(1).filter(r => r[0]).map(r => ({
    id:r[0], stockId:r[1], location:r[2], unit: /^(f|ft|feet|bulk)/i.test(r[3]) ? 'ft' : 'exp',
    length: parseInt(r[4],10) || 0, qty: parseInt(r[5],10) || 0,
    expKey: parseInt((r[6]||'').replace(/\D/g,'').slice(0,6),10) || null,
    expKnown: /^(y|1|true|yes)$/i.test(r[7]), expWritten: r[8] || '', batchNote: r[9] || '',
    frame: r[10] || '', fields:{}}));
  return {stocks: [...byId.values()], byId, holdings, locations: readLocations_(), custom};
}

function writeModel_(m){
  const custom = m.custom || [];
  const sHead = ['Stock ID','Name','Format','Box ISO','Brand','Emulsion Name','Type'].concat(STOCK_EXTRA, custom);
  const sRows = m.stocks.map(s => [s.id, s.name, s.format, s.iso, s.brand, s.emulsion, s.type,
                                   s.modIso || '', s.favorite ? 'yes' : 'no', s.notes || '']
                          .concat(custom.map(f => s.fields[f] || '')));
  put_(SHEETS.stocks, sHead, sRows, DATA_ROW);

  const hRows = m.holdings.map(h => {
    const k = h.expKey;
    const display = k ? String(k).slice(0,4) + '/' + String(k).slice(4,6) : '';
    return [h.id, h.stockId, h.location, h.unit === 'ft' ? 'feet' : 'exposures', h.length, h.qty,
            display, h.expKnown ? 'yes' : 'no', h.expWritten || '', h.batchNote || '', h.frame || ''];
  });
  put_(SHEETS.holdings, HOLDING_COLS, hRows, DATA_ROW);

  put_(SHEETS.locations, LOCATION_COLS,
       m.locations.map(l => [l.name, l.storage, l.note || '']), DATA_ROW);
}

const DATA_ROW = 2;    /* row 1 is always the header, so the tabs can be read and edited by hand too */
const SPARE_ROWS = 100; /* blank rows left under the data, so typing a row in by hand still works */

/** Replace a tab's contents wholesale: one lock, one write, no half-applied edit. */
function put_(name, header, rows, firstDataRow){
  const sh = sheet_(name);
  /* Sized against the data, never against the tab's current row count. Sizing against that made every
     save add 99 more rows on top, so a spreadsheet swelled by a hundred rows each time it was saved. */
  const need = firstDataRow - 1 + rows.length + SPARE_ROWS;
  if(sh.getMaxRows() < need) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  sh.clear();
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
  if(rows.length) sh.getRange(firstDataRow, 1, rows.length, header.length).setValues(rows);
  sh.setFrozenRows(firstDataRow - 1);
}

/* ============================================================
   4. Menu, setup, import
   ============================================================ */

/** The spreadsheet UI, or null. A run from the editor, the API or a trigger has no UI to talk to. */
function ui_(){
  try { return SpreadsheetApp.getUi(); } catch(e){ return null; }
}

/** Say something to whoever asked, in whatever they are looking at. Headless runs get the log. */
function tell_(title, msg){
  const ui = ui_();
  if(ui){ ui.alert(title, msg, ui.ButtonSet.OK); return; }
  Logger.log(title + ' \u2014 ' + msg);
}

function onOpen(){
  SpreadsheetApp.getUi().createMenu('Film Stock')
    .addItem('Open the dashboard', 'openDashboard')
    .addSeparator()
    .addItem('Set up the tabs', 'setup')
    .addItem('Import CSV from Drive\u2026', 'importFromDrive')
    .addItem('Import CSV pasted into cell A1', 'importFromA1')
    .addSeparator()
    .addItem('Refresh the summary', 'refreshSummary')
    .addToUi();
}

/** The page, over the sheet. It finds google.script.run by itself and reads and writes this
    spreadsheet through it, so this is the same dashboard that the deployment URL serves — there is
    no second page built to live in a dialog, which is the only way the two stay the same. */
function openDashboard(){
  const ui = uiRequired_('Open the dashboard');
  let html;
  try{ html = HtmlService.createHtmlOutputFromFile('prototype').setWidth(1200).setHeight(800); }
  catch(e){ tell_('Nothing to open',
    'prototype.html is not in this Apps Script project \u2014 clasp push it, then reload the spreadsheet.'); return; }
  ui.showModalDialog(html, 'Film Stock Tracker');
}

/** Create the tabs, their headers, pick-lists and widths. Safe to re-run: it never deletes data. */
function setup(){
  [SHEETS.stocks, SHEETS.holdings, SHEETS.locations, SHEETS.frames, SHEETS.report].forEach(n => sheet_(n));

  const fsh = sheet_(SHEETS.frames);                      /* nobody should have to remember these numbers */
  if(fsh.getDataRange().getDisplayValues().filter(r => r[0]).length < 2)
    put_(SHEETS.frames, FRAME_COLS,
         FRAME_DEFAULT.map((f, i) => [f[0], f[1], '=B' + (DATA_ROW + i) + '*2',
                                      'two loads of the same length, so it is never typed by hand']), DATA_ROW);
  fsh.getRange('B2:B1000').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireNumberGreaterThanOrEqualTo(1).setAllowInvalid(false).build());

  if(!readLocations_().length)                 /* re-running setup must not orphan anyone's film */
    put_(SHEETS.locations, LOCATION_COLS, [['Freezer','frozen',''],['Fridge','cold',''],['Shelf','room','']], DATA_ROW);

  const list = (values, help) => SpreadsheetApp.newDataValidation()
      .requireValueInList(values, !!help).setAllowInvalid(false).build();
  sheet_(SHEETS.holdings).getRange('C2:C1000').setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInRange(sheet_(SHEETS.locations).getRange('A2:A1000'), true)
      .setAllowInvalid(false).setHelpText('Pick a location from the Locations tab').build());
  sheet_(SHEETS.holdings).getRange('D2:D1000').setDataValidation(list(['exposures','feet']));
  sheet_(SHEETS.locations).getRange('B2:B1000').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STORAGE_CLASSES, true).setAllowInvalid(true).build());
  sheet_(SHEETS.stocks).getRange('I2:I1000').setDataValidation(list(['yes','no']));

  [[SHEETS.stocks,[90,260,70,70,110,150,130,110,70,240]],
   [SHEETS.holdings,[80,80,110,80,70,70,120,80,110,220]],
   [SHEETS.locations,[140,90,240]],
   [SHEETS.frames,[140,140,140,340]],
   [SHEETS.report,[30,900]]].forEach(([n,widths]) => {
    const sh = sheet_(n);
    widths.forEach((w,i) => sh.setColumnWidth(i+1, w));
  });
  tell_('Film Stock', 'Tabs ready: ' + Object.values(SHEETS).join(', ') +
        '.\n\nNothing was deleted. Run Import CSV to load your export.');
}

/**
 * Import a CSV export of the old tracker. Existing rows are replaced, so the import can be re-run
 * after fixing the file. `csvText` may come from Drive, a cell, or a caller in a test.
 */
function importCsvText(csvText, label){
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);          /* if this throws, the caller hears about it: nothing was half-written */
  try{
    const built = buildImport(csvText);
    const m = {stocks: built.stocks,
               holdings: built.holdings.map(h => ({...h, batchNote:'', expWritten:h.expWritten, fields:h.fields})),
               locations: mergeLocations_(built.locations),
               custom: built.custom};
    writeModel_(m);
    writeReport_(reportRows(built.report));
    refreshSummary();          /* the count line is part of the import, not something to remember */
    Logger.log('Imported %s: %s rows in, %s holdings, %s films, %s locations, %s rolls.',
               label || 'csv', built.report.rowsRead, built.report.batchesOut, built.report.films,
               built.report.locations, built.report.rolls);
    return built.report;
  } finally { lock.releaseLock(); }
}

/** Locations come from the file, but storage class is the user's call and must survive a re-import. */
function mergeLocations_(fromFile){
  const before = readLocations_();
  /* an empty location is still a place the user made, so nothing here is dropped by an import */
  const known = new Map(before.map(l => [l.name.toLowerCase(), l]));
  const out = before.map(l => ({...l}));
  fromFile.forEach(l => {
    const k = l.name.toLowerCase();
    if(!known.has(k)) out.push({...l});
  });
  return out;
}

/** Both menu imports ask you for something, so neither can run where there is no UI. */
function uiRequired_(what){
  const ui = ui_();
  if(!ui) throw new Error('Run \u201c' + what + '\u201d from the Film Stock menu, with the spreadsheet open');
  return ui;
}

function importFromDrive(){
  const ui = uiRequired_('Import CSV from Drive\u2026');
  const answer = ui.prompt('Import CSV', 'Name of the CSV file in Drive (for example exampleFilmStock.csv):',
                           ui.ButtonSet.OK_CANCEL);
  if(answer.getSelectedButton() !== ui.Button.OK) return;
  const name = answer.getResponseText().trim();
  const it = DriveApp.getFilesByName(name);
  if(!it.hasNext()) throw new Error('Nothing in Drive is called \u201c' + name + '\u201d \u2014 upload the CSV first');
  const rep = importCsvText(it.next().getBlob().getDataAsString(), name);
  ui.alert('Imported ' + name, rep.rowsRead + ' rows read \u2192 ' + rep.batchesOut + ' holdings, ' +
           rep.films + ' films, ' + rep.locations + ' locations.\n\n' + rep.combined.length +
           ' duplicate batches combined, ' + rep.unreadable.length + ' expiry dates unreadable.',
           ui.ButtonSet.OK);
}

function importFromA1(){
  const ui = uiRequired_('Import CSV pasted into cell A1');
  const sh = SpreadsheetApp.getActiveSheet();
  const text = sh.getRange('A1').getDisplayValue();
  if(!text || text.indexOf(',') < 0) throw new Error('Cell A1 does not hold CSV text \u2014 paste the whole file there');
  const rep = importCsvText(text, sh.getName() + '!A1');
  ui.alert('Imported ' + sh.getName() + '!A1', rep.rowsRead + ' rows read \u2192 ' + rep.batchesOut +
           ' holdings, ' + rep.films + ' films.', ui.ButtonSet.OK);
}

const REPORT_HEAD = 3;   /* row 1 of Import Report is the live count-your-film line, then the table */

/** The report tab has its own shape: a count line up top, a table underneath. */
function writeReport_(rows){
  const sh = sheet_(SHEETS.report);
  sh.clear();
  sh.getRange(REPORT_HEAD, 1).setValue('Item').setFontWeight('bold');
  sh.getRange(REPORT_HEAD, 2).setValue('Detail').setFontWeight('bold');
  if(rows.length) sh.getRange(REPORT_HEAD + 1, 1, rows.length, 2).setValues(rows);
  sh.setFrozenRows(REPORT_HEAD);
}

/** A count-your-film line at the top of Import Report, so the numbers are never stale by accident. */
function refreshSummary(){
  const m = readModel_();
  const rolls = m.holdings.reduce((s,h) => s + h.qty, 0);
  const exp = m.holdings.reduce((s,h) => s + (h.unit === 'ft' ? 0 : h.qty * h.length), 0);
  const feet = m.holdings.reduce((s,h) => s + (h.unit === 'ft' ? h.qty * h.length : 0), 0);
  const low = new Set(m.holdings.filter(h => {
    const t = m.holdings.filter(x => x.stockId === h.stockId).reduce((s,x) => s + x.qty, 0);
    return t > 0 && t < LOW_AT;
  }).map(h => h.stockId)).size;
  const line = 'Rolls ' + rolls + '  \u00b7  exposures ' + exp.toLocaleString() +
               (feet ? '  \u00b7  bulk ' + feet + ' ft' : '') +
               '  \u00b7  ' + m.locations.length + ' locations  \u00b7  ' + low + ' films running low';
  const sh = sheet_(SHEETS.report);
  sh.getRange(1, 1).setValue('At a glance').setFontWeight('bold');
  sh.getRange(1, 2).setValue(line);
  return line;
}

const LOW_AT = 3;      /* running low = fewer than 3 rolls of a film, counted everywhere it lives */

/* ============================================================
   5. The seam — the web UI's only way in and out, over HTTP or over google.script.run
   ============================================================ */

/** GET ?action=inventory \u2192 everything the page needs to draw itself. */
function doGet(e){
  const action = (e && e.parameter && e.parameter.action) || '';
  if(action !== 'inventory'){
    try{ return HtmlService.createHtmlOutputFromFile('prototype')
             .setTitle('Film Stock Tracker').addMetaTag('viewport','width=device-width, initial-scale=1'); }
    catch(err){ return HtmlService.createHtmlOutput('<p>Film Stock Tracker: add prototype.html to this Apps Script project to serve the page, or call <code>?action=inventory</code> for the data.</p>'); }
  }
  return json_(inventory());
}

/** The whole collection, shaped the way the page already thinks. */
function inventory(){
  const m = readModel_();
  return {films: m.stocks.map(s => ({...s,
            qty: m.holdings.filter(h => h.stockId === s.id).reduce((t,h) => t + h.qty, 0)})),
          holdings: m.holdings.map(h => ({...h, name: (m.byId.get(h.stockId) || {}).name || ''})),
          locations: m.locations, custom: m.custom, frames: frameTable_()};
}

/**
 * POST with a JSON body: {action:'adjust', id:3, delta:1}. Everything runs under a script lock and
 * is written back in one pass, so a half-applied move cannot exist.
 */
function doPost(e){
  const lock = LockService.getScriptLock();
  let held = false;
  try{
    lock.waitLock(20000); held = true;
    const op = JSON.parse(e.postData.contents);
    const m = readModel_();
    const result = applyOp(m, op);
    writeModel_(m);
    return json_({ok:true, message:result || '', inventory:inventory()});
  } catch(err){
    return json_({ok:false, error:String(err && err.message || err)});
  } finally { if(held) lock.releaseLock(); }
}

function json_(o){
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* The same two doors for when Apps Script serves the page itself. google.script.run calls a
   function rather than a URL, and passes only what it can serialise, so these take text and
   return text. The page keeps its own CSV writer: what crosses is a CSV file, not a second
   shape for the same facts, which is the one thing these two halves agreed on from the start. */

/** Everything the page draws itself from, as one string. */
function sheetGet(){
  return JSON.stringify({at: new Date().toISOString(), inventory: inventory()});
}

/** The page sends back the very CSV it would have written into a file, so the spreadsheet is the
    file rather than another copy of it, and the importer is what makes writing it again safe. */
function sheetWrite(payload){
  const p = typeof payload === 'string' ? JSON.parse(payload) : (payload || {});
  if(!p.csv || !String(p.csv).trim()) throw new Error('Nothing to save');
  const rep = importCsvText(p.csv, p.label || 'the Film Stock page');
  keepStorage_(p.locations);
  return JSON.stringify({ok: true, holdings: rep.batchesOut, films: rep.films,
                         locations: rep.locations, at: new Date().toISOString()});
}

/** Which place is the cold one is the sheet's own fact and not a column in the CSV, so a save from
    the page puts the roster's classes back on afterwards instead of resetting every one to room. */
function keepStorage_(roster){
  if(!Array.isArray(roster) || !roster.length) return;
  const wanted = new Map(roster.filter(l => l && l.name).map(l => [l.name, l.storage || 'room']));
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try{
    const m = readModel_();
    let changed = false;
    m.locations.forEach(l => { const w = wanted.get(l.name);
      if(w && (l.storage || 'room') !== w){ applyOp(m, {action: 'setStorage', name: l.name, storage: w}); changed = true; } });
    if(changed) writeModel_(m);
  } finally { lock.releaseLock(); }
}

/* ============================================================
   6. Operations — pure, so they can be tested without a spreadsheet
   ============================================================ */

/** Change the collection in one step. Returns a sentence about what happened. */
function applyOp(m, op){
  const filmOf = h => m.byId.get(h.stockId) || {};
  const filmRolls = id => m.holdings.filter(h => h.stockId === id).reduce((s,h) => s + h.qty, 0);
  const need = id => { const s = m.byId.get(id); if(!s) throw new Error('No such film'); return s; };
  const line = id => { const h = m.holdings.find(x => x.id === id); if(!h) throw new Error('No such line'); return h; };

  switch(op.action){

    case 'adjust': {                              /* bought, shot, lost */
      const h = line(op.id), before = filmRolls(h.stockId);
      h.qty = Math.max(0, h.qty + (+op.delta || 0));
      const after = filmRolls(h.stockId);
      return (op.delta > 0 ? '+' : '') + op.delta + ' \u00d7 ' + filmOf(h).name +
             (h.unit === 'ft' ? ' (bulk, counted in feet)' : '') +
             (before < LOW_AT && after >= LOW_AT ? ' \u2014 off the low list again' : '') +
             (before >= LOW_AT && after < LOW_AT ? ' \u2014 now running low' : '');
    }

    case 'move': {                                /* some or all rolls to another place */
      const h = line(op.id), n = Math.max(0, Math.min(+op.qty || 0, h.qty));
      if(!n) return 'Nothing moved';
      if(op.to === h.location){ h.qty -= n; return n + ' roll' + (n===1?'':'s') + ' stayed in ' + h.location; }
      const target = m.holdings.find(x => x.stockId === h.stockId && x.location === op.to && x.unit === h.unit
                                         && x.length === h.length && (x.expKey ?? 0) === (h.expKey ?? 0));
      if(target) target.qty += n;
      else m.holdings.push({...h, id: nextHoldingId_(m), qty:n, location:op.to});
      h.qty -= n;
      return n + ' roll' + (n===1?'':'s') + ' of ' + filmOf(h).name + ' \u2192 ' + op.to;
    }

    case 'add': {                                 /* a line from the catalog, at a chosen length */
      const s = need(op.stockId), unit = op.unit === 'ft' ? 'ft' : 'exp';
      /* a blank length must not silently become 1; for 120 and 220 the frame size can be what you know */
      const fl = frameAndLength_(op.frame, s.format, parseInt(op.length, 10) || 0, unit);
      const length = fl.length, frame = fl.frame;
      if(length < 1) throw new Error('Say how many ' + (unit === 'ft' ? 'feet the bulk roll holds'
                                     : /^(120|220)$/.test(s.format) ? 'exposures the roll has, or which frame size it is wound for'
                                     : 'exposures a roll has'));
      const qty = Math.max(1, parseInt(op.qty, 10) || 1);
      const expKey = op.expKey ? parseInt(op.expKey, 10) : null;
      const same = m.holdings.find(h => h.stockId === s.id && h.location === op.location && h.unit === unit
                                       && h.length === length && (h.expKey ?? 0) === (expKey ?? 0)
                                       && normFrameText_(h.frame) === normFrameText_(frame));
      if(same){ same.qty += qty; return '+' + qty + ' \u00d7 ' + s.name + ' added to ' + op.location; }
      m.holdings.push({id: nextHoldingId_(m), stockId:s.id, location:op.location, unit, length, frame, qty,
                       expKey, expKnown:!!expKey, expWritten: op.expWritten || '', batchNote: op.note || '', fields:{}});
      return qty + ' ' + (unit === 'ft' ? 'bulk roll' + (qty===1?'':'s') : 'roll' + (qty===1?'':'s')) + ' of ' +
             s.name + ' added to ' + op.location;
    }

    case 'delete': {                              /* a line runs out; the film stays in the catalog */
      const h = line(op.id);
      m.holdings = m.holdings.filter(x => x.id !== op.id);
      return 'Removed the ' + filmOf(h).name + ' line in ' + h.location;
    }

    case 'editFilm': {                            /* a catalog act: every line of that film sees it */
      const s = need(op.stockId);
      ['name','brand','emulsion','type','format','iso'].forEach(f => {
        if(op[f] !== undefined && String(op[f]).trim() !== '') s[f === 'iso' ? 'iso' : f] = numOrText(op[f]); });
      if(op.modIso !== undefined) s.modIso = String(op.modIso).trim();
      if(op.exposures !== undefined && op.exposures !== '' && op.exposures !== null){
        const n = parseInt(op.exposures, 10);
        if(!n || n < 1) throw new Error('Exposures per roll has to be a whole number');
        m.holdings.filter(h => h.stockId === s.id && h.unit !== 'ft').forEach(h => { h.length = n; });
      }
      return 'Saved ' + s.name;
    }

    case 'favorite': {
      const s = need(op.stockId);
      s.favorite = !!op.on;
      return s.favorite ? 'Pinned ' + s.name : 'Unpinned ' + s.name;
    }

    case 'setField': {                            /* custom fields are columns, so the column appears */
      const field = String(op.field || '').trim();
      if(!field) throw new Error('A field needs a name');
      const s = need(op.stockId);
      const value = String(op.value == null ? '' : op.value).trim();
      if(value) s.fields[field] = value; else delete s.fields[field];
      if(m.custom.indexOf(field) === -1 && value) m.custom.push(field);
      m.custom = m.custom.filter(f => m.stocks.some(x => x.fields[f]));   /* retire names nothing uses */
      return value ? 'Set \u201c' + field + '\u201d on ' + s.name : 'Cleared \u201c' + field + '\u201d from ' + s.name;
    }

    case 'addLocation': {
      const name = String(op.name || '').trim();
      if(!name) throw new Error('A location needs a name');
      if(m.locations.some(l => l.name.toLowerCase() === name.toLowerCase())) return name + ' is already a location';
      m.locations.push({name, storage: STORAGE_CLASSES.indexOf(op.storage) >= 0 ? op.storage : 'room', note: op.note || ''});
      return 'Added ' + name;
    }

    case 'deleteLocation': {                      /* never lose film: say where it goes first */
      const here = m.holdings.filter(h => h.location === op.name);
      const rolls = here.reduce((s,h) => s + h.qty, 0);
      if(rolls && !op.moveTo) throw new Error(op.name + ' holds ' + rolls + ' roll' + (rolls===1?'':'s') + ' \u2014 say which location they move to');
      if(rolls){
        here.forEach(h => {
          const target = m.holdings.find(x => x !== h && x.stockId === h.stockId && x.location === op.moveTo
                                             && x.unit === h.unit && x.length === h.length && (x.expKey ?? 0) === (h.expKey ?? 0));
          if(target) target.qty += h.qty; else h.location = op.moveTo;
        });
        m.holdings = m.holdings.filter(h => h.location !== op.name);   /* empty lines included: the place is gone */
      }
      m.locations = m.locations.filter(l => l.name !== op.name);
      return rolls ? 'Moved ' + rolls + ' roll' + (rolls===1?'':'s') + ' out of ' + op.name + ' and removed it'
                   : 'Removed the empty location ' + op.name;
    }

    case 'setStorage': {
      const l = m.locations.find(x => x.name === op.name);
      if(!l) throw new Error('No such location');
      if(STORAGE_CLASSES.indexOf(op.storage) < 0) throw new Error('Storage must be room, cold or frozen');
      l.storage = op.storage;
      return l.name + ' is now ' + (op.storage === 'frozen' ? 'frozen' : op.storage === 'cold' ? 'refrigerated' : 'room temperature');
    }

    default: throw new Error('I do not know the action \u201c' + op.action + '\u201d');
  }
}

function nextHoldingId_(m){
  const n = m.holdings.reduce((mx,h) => Math.max(mx, parseInt(String(h.id).replace(/\D/g,''),10) || 0), 0);
  return 'H-' + String(n + 1).padStart(3,'0');
}
