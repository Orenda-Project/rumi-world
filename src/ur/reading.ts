// Two cases of Mistake Detective only make sense in one language: these are the Urdu ones, built from real Urdu mistakes.
import type { Case } from '../cases.ts'
const swap = (w: string) => w.replace(/[بپ]/g, (c) => (c === 'ب' ? 'پ' : 'ب')), back = (w: string) => [...w].reverse().join('')
const PAST: Record<string, string> = { 'جا': 'گیا', 'کر': 'کیا', 'کھا': 'کھایا', 'دوڑ': 'دوڑا' }, plus = (w: string) => w + (w.endsWith('ا') ? 'یا' : 'ا')
const ali = (w: string) => `${w}تا ہے`
export const NIM: Case = { hints: true, who: 'Nim', ask: 'یہ لفظ پڑھیں: باپ', args: ['باپ'], right: (w) => w, show: (w) => `${w}:`, card: (w) => w, truth: 0, rules: [
  { says: 'ب اور پ کے نقطے ملا دیتا ہے', ans: swap }, { says: 'الٹی طرف سے پڑھتا ہے', ans: back }, { says: 'Just rushed this one', ans: (w) => w, slip: true } ],
  cards: [['درد'], ['بات'], ['مکان']], caught: 'شکل تو ایک ہی ہے، بس نقطے الگ ہیں!', fixes: [
    { label: 'نقطے گنیں', rumi: 'ہر حرف کے نیچے انگلی رکھیں اور نقطے گنیں۔', pupil: 'ایک نقطہ… ب۔ تین نقطے… پ! یہ تو باپ ہے۔', effect: 'opens', coach: 'اب نظر صرف شکل پر نہیں، نقطوں پر بھی جاتی ہے۔' },
    { label: 'Tell them', rumi: 'نہیں، یہ باپ ہے۔', effect: 'closes', coach: 'نِم کو یہ لفظ یاد رہے گا، دونوں حرف نہیں۔' },
    { label: 'تیز پڑھیں', rumi: 'دوبارہ، جلدی!', effect: 'flat', coach: 'جب دو حرف ایک جیسے لگیں تو تیزی کام نہیں آتی۔' } ] }
export const GUL: Case = { hints: true, who: 'Gul', ask: 'کل کے لیے کہیں: جاتا ہے', args: ['جا'], right: (w) => PAST[w], show: (w) => `${ali(w)}۔ کل`, card: ali, truth: 0, rules: [
  { says: 'ہر فعل ایک ہی قاعدے سے بدلتا ہے', ans: plus }, { says: 'ہر لفظ کے آگے ”یا“ لگاتا ہے', ans: (w) => w + 'یا' }, { says: 'Just rushed this one', ans: (w) => PAST[w], slip: true } ],
  cards: [['کھا'], ['کر'], ['دوڑ']], caught: 'کھایا، لایا، تو جایا!', fixes: [
    { label: 'الفاظ چھانٹیں', rumi: 'دو ڈبے بنائیں: قاعدے والے الفاظ، اور جو پورے بدل جاتے ہیں۔', pupil: 'کھا، کھایا۔ جا… گیا! کر… کیا! یہ تو پورے بدل گئے۔', effect: 'opens', coach: 'گُل کا قاعدہ اچھا تھا۔ اسے کاٹے کی نہیں، دوسرے ڈبے کی ضرورت تھی۔' },
    { label: 'Tell them', rumi: 'جایا نہیں، گیا۔', effect: 'closes', coach: 'ایک لفظ ٹھیک ہوا۔ اگلے ہفتے گُل پھر ”کرا“ کہے گا۔' },
    { label: 'جانے دیں', rumi: 'ٹھیک ہے، آگے!', effect: 'flat', coach: 'لمحہ گزر گیا، اور قاعدہ دیکھنے کا موقع بھی۔' } ] }
