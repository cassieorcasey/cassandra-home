# Calculator di Tools: rencana implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven
> development (recommended) or inline execution to implement this plan
> task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** tool Calculator (kalkulator ilmiah) di folder Tools, dengan UI native dan perhitungan oleh inti Python sendiri lewat Pyodide.

**Architecture:** dua repo. `cassieorcasey/calculator` berisi parser dan evaluator Python (pustaka standar saja) dan menerbitkan berkas `.py` lewat GitHub Pages. `cassandra-home` memuat berkas itu ke Pyodide di module Web Worker, sama seperti LocalKey, lalu menampilkan UI keypad di jendela Tools.

**Tech Stack:** Python 3.10+ + pytest; React 19 + TypeScript 7 + Vite 8 + Vitest; Pyodide `314.0.8`.

**Spec:** `docs/superpowers/specs/2026-11-29-calculator-design.md`

## Global Constraints

- Python hanya pustaka standar, tanpa `eval`, `exec` maupun `ast`.
- Pyodide `314.0.8` dari `https://cdn.jsdelivr.net/pyodide/v314.0.8/full/` (pakai ulang `PYODIDE_URL` dari `localkey.ts`).
- Inti diambil dari `https://cassieorcasey.github.io/calculator/py/calculator/`: `__init__.py`, `parser.py`, `evaluate.py`.
- Kode galat persis: `syntax`, `domain`, `too_big`, `no_ans`.
- Masukan maksimal 200 karakter; kedalaman kurung maksimal 50.
- `display` = `f"{v:.12g}"`, `e+` ditulis `e` (`1e20`), `-0` ditulis `0`.
- Batas: `n!` n ≤ 170; `nCr`/`nPr` n ≤ 1000.
- Jendela 420 × 680. Sudut awal DEG, diingat di `localStorage` `tools.calculator.angle` (`'deg'` | `'rad'`).
- Teks yang tampak bahasa Inggris; komentar, `aria-label`, `title` bahasa Indonesia; nama tes bahasa Inggris (AGENTS.md).
- Warna ikon: **ditanyakan ke pengguna** (belum diputuskan) sebelum Task 6.
- Commit dan push di kedua repo menunggu konfirmasi pemilik, atas identitas `cassieorcasey <sheishirorakki@gmail.com>`.

## Review Focus

1. **Trigonometri DEG di kelipatan sudut istimewa:** `sin(180)` = `0`, `cos(90)` = `0`, `tan(45)` = `1`, `tan(90)` = galat `domain`, bukan angka raksasa. (Task 2)
2. **Derau float:** `0.1+0.2` tampil `0.3`; `sin(π)` di RAD tampil `0`, bukan `1.22464679915e-16`. (Task 2)
3. **Prioritas operator:** `-2^2` = `-4`, `2^-1` = `0.5`, `2^3^2` = `512`, `2π` ≈ `6.28318530718`, `2sin(30)` = `1`, `(1+2)(3+4)` = `21`. (Task 1–2)
4. **Masukan ekstrem tidak membekukan halaman:** `171!`, `9^9^9`, 201 karakter, 60 kurung bersarang semuanya menjadi galat dengan cepat. (Task 1–2)
5. **Jawaban basi:** mengetik dan menekan Enter cepat-cepat tidak menampilkan hasil permintaan lama; Enter nonaktif selama Python memuat. (Task 5–6)

---

## Bagian A: repo `cassieorcasey/calculator`

Sebelum Task 1: repo kosong publik `cassieorcasey/calculator` dibuat **oleh pemilik** (atau oleh agen setelah izin eksplisit), lalu di-clone. Itu satu-satunya jalan push dari sesi ini.

### Task 1: Tokenizer dan parser

**Files:**
- Create: `calculator/__init__.py`, `calculator/parser.py`
- Test: `tests/test_parser.py`

**Interfaces:**
- Produces:
  - `class CalcError(Exception)` dengan atribut `code: str`, dibuat `CalcError('syntax')`.
  - `parse(text: str) -> Node`. `Node` berupa tuple:
    - `('num', float)`, `('const', 'pi' | 'e')`, `('ans',)`
    - `('neg', Node)`
    - `('bin', '+' | '-' | '*' | '/' | '^', Node, Node)`
    - `('post', '!' | '%', Node)`
    - `('call', name: str, list[Node])`

**Tata bahasa** (dari ikatan terlemah):

```
expr    := term (('+'|'-') term)*
term    := unary (('*'|'/') unary | <implisit> unary)*
           # implisit bila token berikut '(' / nama / konstanta / '√' (bukan angka)
unary   := ('-'|'+') unary | power
power   := postfix ('^' unary)?          # asosiatif kanan, eksponen boleh bertanda
postfix := primary ('!' | '%')*
primary := angka | 'π' | 'pi' | 'e' | 'ans' | '(' expr ')'
         | nama '(' expr (',' expr)* ')' | '√' '(' expr ')'
```

- Token setara: `×`/`*`, `÷`/`/`, `−`/`-`, `√`/`sqrt`.
- Nama fungsi: `sin cos tan asin acos atan sqrt root exp ln log abs round mean stdev stdevp nPr nCr`. Nama lain = `syntax`.
- Angka `1`, `1.5`, `.5`; tanpa notasi `1e3` (`2e` = `2·e`).
- Spasi diabaikan.

- [ ] **Step 1: Tulis tes yang gagal**

```python
def test_precedence_and_associativity():
    assert parse("1+2*3") == ('bin','+',('num',1.0),('bin','*',('num',2.0),('num',3.0)))
    assert parse("2^3^2") == ('bin','^',('num',2.0),('bin','^',('num',3.0),('num',2.0)))
    assert parse("-2^2") == ('neg',('bin','^',('num',2.0),('num',2.0)))
    assert parse("2^-1") == ('bin','^',('num',2.0),('neg',('num',1.0)))

def test_implicit_multiplication():
    assert parse("2π") == ('bin','*',('num',2.0),('const','pi'))
    assert parse("2sin(30)") == ('bin','*',('num',2.0),('call','sin',[('num',30.0)]))
    assert parse("(1+2)(3)")[1] == '*'

def test_postfix_and_symbols():
    assert parse("5!") == ('post','!',('num',5.0))
    assert parse("50%") == ('post','%',('num',50.0))
    assert parse("6×2−1÷4") == parse("6*2-1/4")
    assert parse("√(4)") == ('call','sqrt',[('num',4.0)])
    assert parse("nCr(5,2)") == ('call','nCr',[('num',5.0),('num',2.0)])

@pytest.mark.parametrize("bad", ["", "1+", "2 3", "(1", "1)", "foo(2)", "1,2", "sin 30", "..5", "1"*201, "("*60 + "1" + ")"*60])
def test_syntax_errors(bad):
    with pytest.raises(CalcError) as e:
        parse(bad)
    assert e.value.code == "syntax"
```

- [ ] **Step 2: Jalankan, pastikan gagal.** `pytest tests/test_parser.py -v` → gagal `ModuleNotFoundError`/`ImportError`.
- [ ] **Step 3: Implementasikan `parse`** di `calculator/parser.py` sebagai recursive descent. Kedalaman dihitung di `unary`/`primary` (> 50 = `syntax`); panjang dicek sebelum tokenisasi.
- [ ] **Step 4: Jalankan, pastikan lolos.** `pytest -v` → semua PASS.
- [ ] **Step 5: Commit** (setelah konfirmasi pemilik): `git add calculator tests && git commit`.

### Task 2: Evaluator dan tampilan hasil

**Files:**
- Create: `calculator/evaluate.py`; Modify: `calculator/__init__.py` (ekspor `evaluate`, `CalcError`)
- Test: `tests/test_evaluate.py`

**Interfaces:**
- Consumes: `parse`, `CalcError` (Task 1).
- Produces: `evaluate(text: str, *, degrees: bool = True, ans: float | None = None) -> dict` berisi `{'value': float, 'display': str}`; melempar `CalcError`.

Aturan yang harus dipegang:

- **DEG:** `sin`/`cos`/`tan` mengubah ke radian; bila sudut kelipatan 90°, hasilnya diambil dari tabel eksak (`tan` di 90° + k·180° = `domain`). Invers mengembalikan derajat.
- **RAD:** hasil `sin`/`cos`/`tan` dengan |v| < 1e-15 menjadi `0.0`.
- `%` = `x/100`.
- `!`: bilangan bulat 0..170, selain itu `domain` (negatif/pecahan) atau `too_big` (> 170).
- `root(n, x)`: n bulat ≠ 0; x negatif hanya untuk n ganjil (`root(3,-8)` = `-2`), selain itu `domain`.
- `round(x)` / `round(x, n)` memakai pembulatan setengah menjauhi nol (`round(2.5)` = `3`), bukan banker's rounding Python.
- `mean` ≥ 1 argumen, `stdev` ≥ 2, `stdevp` ≥ 1; kurang = `domain`. Jumlah argumen fungsi lain salah = `syntax`.
- `nPr`/`nCr`: bulat 0 ≤ r ≤ n; n > 1000 = `too_big`; hasil tidak muat float = `too_big`.
- `ZeroDivisionError`, `ValueError`, hasil kompleks atau NaN → `domain`. `OverflowError` atau hasil ±inf → `too_big`.
- `ans` tanpa nilai = `no_ans`.

- [ ] **Step 1: Tulis tes yang gagal**

```python
D = lambda t, **k: evaluate(t, **k)["display"]

def test_review_focus_degrees():
    assert D("sin(30)") == "0.5"
    assert D("sin(180)") == "0" and D("cos(90)") == "0" and D("tan(45)") == "1"
    assert D("asin(1)") == "90"
    with pytest.raises(CalcError, match="") as e: evaluate("tan(90)")
    assert e.value.code == "domain"

def test_review_focus_float_noise():
    assert D("0.1+0.2") == "0.3"
    assert D("sin(π)", degrees=False) == "0"
    assert D("-0") == "0"

def test_review_focus_precedence():
    assert D("-2^2") == "-4" and D("2^-1") == "0.5" and D("2^3^2") == "512"
    assert D("2π") == "6.28318530718" and D("2sin(30)") == "1" and D("(1+2)(3+4)") == "21"

def test_functions():
    assert D("√(16)") == "4" and D("root(3,-8)") == "-2" and D("ln(e)") == "1"
    assert D("log(1000)") == "3" and D("exp(0)") == "1" and D("abs(-3)") == "3"
    assert D("round(2.5)") == "3" and D("round(3.14159,2)") == "3.14"
    assert D("mean(1,2,3)") == "2" and D("stdevp(2,4,4,4,5,5,7,9)") == "2"
    assert D("nCr(5,2)") == "10" and D("nPr(5,2)") == "20" and D("5!") == "120"
    assert D("50%") == "0.5" and D("ans*2", ans=21) == "42"
    assert D("10^20") == "1e20"

@pytest.mark.parametrize("text,code", [
    ("1/0","domain"), ("√(-1)","domain"), ("ln(0)","domain"), ("2.5!","domain"),
    ("(-8)^(1/3)","domain"), ("stdev(1)","domain"), ("root(2,-4)","domain"),
    ("171!","too_big"), ("9^9^9","too_big"), ("nCr(1001,2)","too_big"), ("nPr(1000,1000)","too_big"),
    ("ans+1","no_ans"), ("sin(1,2)","syntax"),
])
def test_errors(text, code):
    with pytest.raises(CalcError) as e:
        evaluate(text)
    assert e.value.code == code
```

- [ ] **Step 2: Jalankan, pastikan gagal.** `pytest tests/test_evaluate.py -v` → gagal `ImportError` (`evaluate` belum ada).
- [ ] **Step 3: Implementasikan `evaluate`** di `calculator/evaluate.py`: satu fungsi rekursif atas `Node`, tabel fungsi `dict[str, callable]`, lalu `_display(v)` sesuai Global Constraints.
- [ ] **Step 4: Jalankan seluruh suite.** `pytest -v` → semua PASS.
- [ ] **Step 5: Commit** (setelah konfirmasi).

### Task 3: README dan penerbitan Pages

**Files:**
- Create: `README.md`, `.github/workflows/pages.yml`, `pyproject.toml` (nama `calculator`, `requires-python = ">=3.10"`, pytest sebagai dev dependency)

Workflow `pages.yml` (push ke `main`): jalankan `pytest`, lalu salin `calculator/*.py` ke `_site/py/calculator/`, tambah `_site/index.html` berisi tautan ke repo, terbitkan dengan `actions/upload-pages-artifact` + `actions/deploy-pages`.

README (bahasa Inggris, gaya repo portofolio lain): apa ini, tata bahasa, daftar fungsi, kode galat, cara menjalankan tes, contoh `from calculator import evaluate`.

- [ ] **Step 1:** tulis berkas di atas.
- [ ] **Step 2: Verifikasi lokal.** `pytest -v` → semua PASS; `python -c "from calculator import evaluate; print(evaluate('2π'))"` → `{'value': 6.283185307179586, 'display': '6.28318530718'}`.
- [ ] **Step 3: Commit dan push** (setelah konfirmasi). Pemilik mengaktifkan Pages dengan sumber "GitHub Actions".
- [ ] **Step 4: Verifikasi terbit.** Ketiga URL `https://cassieorcasey.github.io/calculator/py/calculator/{__init__,parser,evaluate}.py` menjawab 200 (cek lewat WebFetch atau browser).

---

## Bagian B: `cassandra-home`

### Task 4: Logika murni `src/tools/calculator.ts`

**Files:**
- Create: `src/tools/calculator.ts`
- Test: `src/tools/calculator.test.ts`

**Interfaces:**
- Produces:
  - `type CalcErrorCode = 'syntax' | 'domain' | 'too_big' | 'no_ans' | 'other'`
  - `MESSAGES: Record<CalcErrorCode, string>`: `syntax` "Check the expression.", `domain` "Undefined for this input.", `too_big` "Too large to calculate.", `no_ans` "No previous answer yet.", `other` "Something went wrong."
  - `CORE_URL`, `CORE_FILES` (sesuai Global Constraints), `ANGLE_KEY = 'tools.calculator.angle'`, `MAX_INPUT = 200`
  - `type Angle = 'deg' | 'rad'`; `parseAngle(v: string | null): Angle` (selain `'rad'` → `'deg'`)
  - `type KeyId` = id tombol keypad; `KEYS: Record<KeyId, { label: string; aria: string; before: string; after: string }>`
  - `insertKey(text: string, caret: number, selEnd: number, key: KeyId): { text: string; caret: number }`: mengganti seleksi dengan `before + after`, kursor tepat setelah `before`; hasil lebih dari `MAX_INPUT` mengembalikan input semula.
  - `deleteBack(text: string, caret: number, selEnd: number): { text: string; caret: number }`: hapus seleksi, atau satu karakter sebelum kursor; nama fungsi utuh beserta `(`-nya (`sin(` → kosong) dihapus sekaligus.

Isi `KEYS` (before | after): `square` `^2`|``; `power` `^`|``; `abs` `abs(`|`)`; `sqrt` `√(`|`)`; `root` `root(`|`,)`; `pi` `π`|``; `sin`/`cos`/`tan`/`asin`/`acos`/`atan`/`ln`/`log`/`exp`/`round`/`mean`/`stdev`/`stdevp`/`nPr`/`nCr` `<nama>(`|`)`; `expE` `e^(`|`)`; `e` `e`|``; `fact` `!`|``; `lparen` `(`|``; `rparen` `)`|``; `comma` `,`|``; `percent` `%`|``; `frac` `(`|`)/()`; angka `d0`–`d9` (`0`–`9`), `dot` `.`, `plus` `+`, `minus` `−`, `times` `×`, `divide` `÷`, `ans` `ans`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
it('wraps functions and puts the caret inside', () => {
  expect(insertKey('2', 1, 1, 'sin')).toEqual({ text: '2sin()', caret: 5 });
  expect(insertKey('', 0, 0, 'root')).toEqual({ text: 'root(,)', caret: 5 });
  expect(insertKey('', 0, 0, 'frac')).toEqual({ text: '()/()', caret: 1 });
});
it('replaces the selection', () => {
  expect(insertKey('1+2', 0, 3, 'd7')).toEqual({ text: '7', caret: 1 });
});
it('refuses to grow past 200 characters', () => {
  const t = '1'.repeat(200);
  expect(insertKey(t, 200, 200, 'd1')).toEqual({ text: t, caret: 200 });
});
it('deletes a whole function name with its parenthesis', () => {
  expect(deleteBack('2sin(', 5, 5)).toEqual({ text: '2', caret: 1 });
  expect(deleteBack('12', 2, 2)).toEqual({ text: '1', caret: 1 });
  expect(deleteBack('', 0, 0)).toEqual({ text: '', caret: 0 });
});
it('reads the saved angle mode', () => {
  expect(parseAngle('rad')).toBe('rad');
  expect(parseAngle(null)).toBe('deg');
  expect(parseAngle('nonsense')).toBe('deg');
});
it('loads the published Python core', () => {
  expect(CORE_URL).toBe('https://cassieorcasey.github.io/calculator/py/calculator/');
  expect(CORE_FILES).toEqual(['__init__.py', 'parser.py', 'evaluate.py']);
});
```

- [ ] **Step 2:** `npx vitest run src/tools/calculator.test.ts` → FAIL (modul belum ada).
- [ ] **Step 3:** implementasikan.
- [ ] **Step 4:** `npm test` → semua PASS.
- [ ] **Step 5:** commit (setelah konfirmasi).

### Task 5: Worker dan engine

**Files:**
- Create: `src/tools/calculator.worker.ts`, `src/tools/calculatorEngine.ts`

**Interfaces:**
- Consumes: `PYODIDE_URL` (`localkey.ts`), `CORE_URL`, `CORE_FILES`, `CalcErrorCode` (Task 4).
- Produces:
  - Pesan: `ToWorker = {type:'load'} | {type:'eval'; id; text; degrees; ans: number | null}`; `FromWorker = {type:'ready'} | {type:'failed'} | {type:'result'; id; value; display} | {type:'error'; id; code: CalcErrorCode}`.
  - `calculatorEngine.ts`: `ensureCalcEngine()`, `subscribeCalcEngine(f)`, `calcEngineStatus(): EngineStatus`, `retryCalcEngine()`, `evaluateExpr(text: string, degrees: boolean, ans: number | null): Promise<CalcOutcome>` dengan `CalcOutcome = { ok: true; value: number; display: string } | { ok: false; code: CalcErrorCode }`.

Bentuknya mengikuti `localkey.worker.ts` / `localkeyEngine.ts` (worker satu per halaman, `pending` per id, `failed` menjawab semua permintaan tertunda dengan `other`). Di worker, setelah inti dimuat, definisikan sekali helper Python `_calc_run(text, degrees, ans)` yang menangkap `CalcError` dan mengembalikan dict `{ok, value, display}` atau `{ok, code}`; galat Python lain menjadi `other`. Worker ini terpisah dari LocalKey (Ruling: dua instance Pyodide bila keduanya terbuka — sekitar puluhan MB memori — demi tidak mengubah LocalKey).

- [ ] **Step 1:** tulis kedua berkas.
- [ ] **Step 2:** `npm run build` → exit 0 (worker terbangun sebagai chunk terpisah); `npm run lint` → 0/0.
- [ ] **Step 3:** commit (setelah konfirmasi).

Perilaku engine diverifikasi di Task 7 (tes browser), seperti engine LocalKey.

### Task 6: UI `CalculatorTool` dan pemasangan di Tools

Prasyarat: warna ikon sudah dijawab pengguna.

**Files:**
- Create: `src/tools/CalculatorTool.tsx`
- Modify: `src/tools/tools.ts` (id `'localkey' | 'calculator'`, entri `{ id: 'calculator', name: 'Calculator', tagline: 'A scientific calculator, worked out in Python.', size: { w: 420, h: 680 } }`), `src/tools/ToolsDesktop.tsx` (`ToolWindowFor` memilih `LocalKeyTool`/`CalculatorTool` menurut `tool.id`), `src/tools/ProjectTile.tsx` (prop `id: Project['id'] | Runnable['id']`; ikon garis kalkulator untuk `'calculator'`), `src/styles/globals.css` (`.app-tile[data-app='calculator']`), `src/styles/tools.css` (blok `.calc-*` + reduced motion / kontras / forced colors)

**Interfaces:**
- Consumes: Task 4 dan 5.
- Produces: `export function CalculatorTool(): JSX.Element`.

Perilaku (dari spec):

- State: `text`, `caret`, `history: {expr, display}[]` (paling banyak 50, terbaru di bawah, digulir ke bawah otomatis), `ans: number | null`, `error: CalcErrorCode | null`, `tab: 'main' | 'functions'`, `angle` (dibaca/disimpan lewat `ANGLE_KEY` dalam try/catch).
- Tombol keypad memakai `onPointerDown={e => e.preventDefault()}` supaya fokus dan kursor tetap di input, lalu `insertKey`/`deleteBack` dan pasang ulang `setSelectionRange` sesudah commit. `←`/`→` menggeser kursor satu karakter.
- Enter (tombol atau keyboard): input kosong diabaikan; kirim `evaluateExpr`; hanya jawaban permintaan terakhir yang dipakai (pola `latest` LocalKey). Sukses: tambah riwayat, `ans` = `value`, input dikosongkan. Galat: input tetap, `MESSAGES[code]` di bawah input (`role="alert"`).
- Mengetik menghapus pesan galat.
- Klik hasil di riwayat menyisipkan `display` di kursor.
- `Clear all`: kosongkan input, riwayat, `ans`, galat.
- Status engine `loading`: tombol Enter `disabled`, teks kecil "Loading Python…"; `failed`: pesan "Couldn't load Python. Check your connection." + tombol `Try again` (`retryCalcEngine`).
- Esc tidak ditangani di sini (jendela terdepan ditutup `ToolsDesktop`, sama dengan LocalKey).
- `aria-live="polite"` pada hasil terakhir; setiap tombol punya `aria-label` Indonesia (dari `KEYS[...].aria`); tab `Main`/`Functions` dengan `role="tablist"`; `RAD`/`DEG` dengan `aria-pressed`.

- [ ] **Step 1:** implementasikan dan pasang.
- [ ] **Step 2:** `npm test`, `npm run lint` (0/0), `npm run build` → semua lolos.
- [ ] **Step 3:** commit (setelah konfirmasi).

### Task 7: Tes browser, dokumen, verifikasi akhir

**Files:**
- Modify: `AGENTS.md` (bagian Desktop Tools: `calculator.ts`, engine/worker, `CalculatorTool`; pesan bahwa worker kalkulator terpisah dari LocalKey), `README.md` (daftar tool)

- [ ] **Step 1: Tes browser** di `npm run preview` (`/cassandra-home/tools/`) dengan Pyodide asli, lalu sekali dengan permintaan inti di-route gagal:
  - folder Tools menampilkan LocalKey dan Calculator; Calculator terbuka di jendela 420 × 680 tanpa iframe;
  - loading → Enter aktif; `2sin(30)` Enter → riwayat `1`; `ans×4` → `4`;
  - `1/0` → "Undefined for this input."; `171!` → "Too large to calculate.";
  - DEG ↔ RAD: `sin(π)` RAD → `0`; pilihan bertahan setelah muat ulang;
  - tombol `ⁿ√` menghasilkan `root(,)` dengan kursor di isian pertama;
  - gagal muat → Try again;
  - LocalKey dan Calculator terbuka bersamaan (tata letak 2 jendela) dan keduanya bekerja;
  - 1440×900, 768, 390, dan reduced motion.
- [ ] **Step 2:** perbarui AGENTS.md dan README.
- [ ] **Step 3:** `npm test`, `npm run lint`, `npm run build` → semua lolos, dengan keluaran dibaca.
- [ ] **Step 4:** commit (setelah konfirmasi), lalu review akhir seluruh cabang.
