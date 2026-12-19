import { BALANCE } from '../config/balance.js';
import { COMPANION_KEYS } from '../data/companions.js';
import { Rng } from './rng.js';
import { dayKey } from './stats.js';
import { PARAMS } from './params.js';

// 날짜로 정해지는 것 (기획서 9번). 하루는 새벽 4시, 한 주는 월요일 새벽 4시에 바뀐다. 날짜가 같으면 누구나 같다
const D = () => BALANCE.daily;
const dayNumber = (day) => Math.floor(Date.parse(day) / 86400000); // 1970-01-01(목)부터 며칠
const dayRng = (tag, day) => new Rng(1).fork(`${tag}:${day}`);

function pickSome(rng, list, n) {
  const pool = list.slice();
  return Array.from({ length: n }, () => pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
}

/** 그날의 임무 3개 */
export function missionsOf(day) { return pickSome(dayRng('mission', day), D().missions, 3); }

/** 오늘의 도전: { day, comp, spells, seed } */
export function challengeOf(day) {
  const rng = dayRng('challenge', day);
  const comp = rng.pick(COMPANION_KEYS);
  const spells = pickSome(rng, D().challenge.spells, D().challenge.pick);
  return { day, comp, spells, seed: Math.floor(rng.next() * 4294967296) };
}

/** 이번 주 번호 (천기를 켠 주를 기억하는 데도 쓴다) */
export function weekNumber(day = dayKey()) { return Math.floor((dayNumber(day) + 3) / 7); }

/** 이번 주 천기 번호 1~8 (0은 없음) */
export function skyOfWeek(week = weekNumber()) { return (week % BALANCE.sky.length) + 1; }

/** 켜 둔 천기 (이번 주에 켠 것만. 주가 바뀌면 저절로 꺼진다) */
export function chosenSky(save) { return save.skyWeek === weekNumber() ? skyOfWeek() : 0; }

const PLAIN = { name: '', desc: '', speed: 1, hp: 1, damage: 1, count: 1, orb: 1, elites: 1, playerDamage: 1, playerHp: 1, effect: 1, chests: 0, seonok: 1 };
export function skyRule(i) { return { ...PLAIN, ...(BALANCE.sky[i - 1] ?? {}) }; }

/** 저장의 오늘 칸. 날이 바뀌었으면 새로 */
export function today(save, day = dayKey()) {
  if (save.daily.day !== day) save.daily = { day, progress: [0, 0, 0], bonus: false, best: 0, played: false, cleared: false };
  return save.daily;
}

// 오늘의 도전을 하는 중인가 (「다시 도전」은 이어서, 메인으로 가면 끝)
let playing = false;
export function setChallenge(on) { playing = on; }
export function currentChallenge() {
  if (PARAMS.daily) return challengeOf(PARAMS.daily);
  return playing ? challengeOf(dayKey()) : null;
}
