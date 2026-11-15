#!/usr/bin/env node
// brief 的活動判定邏輯（src/pages/brief/eventLogic.js）最小單元測試。
// 用法：node scripts/test-brief-logic.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  closeTimePassed,
  closingRows,
  eventEnded,
  manualEventRecord,
  segmentMyEvents,
  taipeiClock,
  validateManualEvent,
} from '../src/pages/brief/eventLogic.js';

const today = '2026-11-16';
const nowTime = '10:00';

const entryOf = (e) => (e.admission === '報名' ? (e.registerUrl ? 'untilFull' : 'unknown') : 'open');
const inDefaultView = (e) => e.source !== 'opentix';
const ctx = { today, nowTime, windowDays: 7, entryOf, inDefaultView };

test('taipeiClock 加 8 小時', () => {
  assert.deepEqual(taipeiClock(Date.parse('2026-11-16T17:30:00Z')), { date: '2026-11-17', time: '01:30' });
});

test('eventEnded：日期與時間', () => {
  assert.equal(eventEnded({ date: '2026-08-31' }, today, nowTime), true);
  assert.equal(eventEnded({ date: today, time: '09:00' }, today, nowTime), true);
  assert.equal(eventEnded({ date: today, time: '14:00' }, today, nowTime), false);
  assert.equal(eventEnded({ date: today }, today, nowTime), false);
  assert.equal(eventEnded({ date: '2026-11-01', endDate: '2026-12-01' }, today, nowTime), false);
});

test('closeTimePassed：截止日當天看 registerByTime', () => {
  const e = { closesAt: today, registerBy: today, registerByTime: '09:00' };
  assert.equal(closeTimePassed(e, today, nowTime), true);
  assert.equal(closeTimePassed({ ...e, registerByTime: '17:00' }, today, nowTime), false);
  assert.equal(closeTimePassed({ closesAt: today }, today, nowTime), false);
  assert.equal(closeTimePassed({ closesAt: '2026-11-15' }, today, nowTime), true);
});

test('closingRows：已辦完的額滿為止場次不列（8/31 的案例）', () => {
  const past = { id: 'a', source: 'angle', admission: '報名', registerUrl: 'x', date: '2026-08-31' };
  const next = { id: 'b', source: 'angle', admission: '報名', registerUrl: 'x', date: '2026-11-20' };
  const far = { id: 'c', source: 'angle', admission: '報名', registerUrl: 'x', date: '2026-12-20' };
  const r = closingRows([past, next, far], ctx);
  assert.deepEqual(r.untilFull.map((e) => e.id), ['b']);
});

test('closingRows：截止已過、活動已結束、視窗外的都不列', () => {
  const ok = { id: 'ok', source: 'sinica', date: '2026-11-25', closesAt: '2026-11-18' };
  const closed = { id: 'closed', source: 'sinica', date: '2026-11-25', closesAt: '2026-11-10' };
  const ended = { id: 'ended', source: 'sinica', date: '2026-11-10', closesAt: '2026-11-18' };
  const later = { id: 'later', source: 'sinica', date: '2026-12-25', closesAt: '2026-12-01' };
  const ticket = { id: 't', source: 'opentix', date: '2026-11-01', endDate: '2026-12-31', closesAt: '2026-11-20' };
  const r = closingRows([ok, closed, ended, later, ticket], ctx);
  assert.deepEqual(r.core.map(({ e }) => e.id), ['ok']);
  assert.deepEqual(r.aside.map(({ e }) => e.id), ['t']);
});

const rec = (id, date, extra = {}) => ({ id, date, title: id, ...extra });

test('segmentMyEvents：四堆各自成立，互不重複', () => {
  const r = segmentMyEvents({
    today,
    nowTime,
    registered: [rec('r1', '2026-11-30'), rec('r2', '2026-11-20'), rec('r-past', '2026-11-01'), rec('r-went', '2026-11-25')],
    going: [rec('g1', '2026-11-18'), rec('r1', '2026-11-30'), rec('g-past', '2026-10-01'), rec('r2', '2026-11-20')],
    went: [rec('w1', '2026-10-20'), rec('r-went', '2026-11-25'), rec('w2', '2026-11-05')],
  });
  assert.deepEqual(r.registered.map((x) => x.id), ['r2', 'r1']);
  assert.deepEqual(r.going.map((x) => x.id), ['g1']);
  assert.deepEqual(r.attended.map((x) => x.id), ['r-went', 'w2', 'w1']);
  assert.deepEqual(r.unmarked.map((x) => x.id), ['r-past', 'g-past']);
});

test('segmentMyEvents：日期以投影那一筆為準', () => {
  const live = { id: 'x', date: '2026-12-01' };
  const r = segmentMyEvents({
    today,
    nowTime,
    going: [rec('x', '2026-10-01')],
    liveOf: (id) => (id === 'x' ? live : null),
  });
  assert.deepEqual(r.going.map((x) => x.id), ['x']);
  assert.equal(r.unmarked.length, 0);
});

test('validateManualEvent：標題與日期必填，格式檢查', () => {
  assert.equal(validateManualEvent({ title: '', date: '' }).ok, false);
  assert.equal(validateManualEvent({ title: 'a', date: '2026-02-30' }).errors.date, '日期格式為 2026-11-20');
  assert.equal(validateManualEvent({ title: 'a', date: '2026-11-20', time: '25:00' }).errors.time !== undefined, true);
  assert.equal(validateManualEvent({ title: 'a', date: '2026-11-20', url: 'not a url' }).errors.url !== undefined, true);
  assert.equal(validateManualEvent({ title: 'a', date: '2026-11-20', time: '14:30', url: 'example.org/x' }).ok, true);
});

test('manualEventRecord：欄位與 snapshot() 一致', () => {
  const r = manualEventRecord({ title: ' 讀書會 ', date: '2026-11-20', time: '14:30', venue: '法學院', url: 'example.org' }, 1700000000000);
  assert.equal(r.id, 'manual:1700000000000');
  assert.equal(r.kind, 'event');
  assert.equal(r.url, 'https://example.org/');
  assert.equal(r.title, '讀書會');
  assert.deepEqual(Object.keys(r).sort(), [
    'date', 'description', 'endDate', 'endTime', 'host', 'id', 'kind', 'markedAt', 'poster',
    'posterSourceUrl', 'source', 'sourceLabel', 'speaker', 'time', 'title', 'url', 'venue',
  ]);
});
