import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Play,
  Pause,
  Code2,
  Terminal,
} from "lucide-react";

import Sidebar from "../components/Sidebar";

import DryTable, {
  ArrayPanel,
} from "../components/DryTable";

import api from "../api/client";


/* ==========================================
   LAZY LOAD MONACO EDITOR
========================================== */

const Editor = lazy(
  () => import("../components/CppEditor")
);


/* ==========================================
   BUILT-IN EXAMPLE PROGRAMS
========================================== */

const examples = {


  /* ========================================
     PHASE 4E — ARRAYS
  ======================================== */

  "Array update": `int a[] = {10, 20, 30};
a[1] += 5;
cout << a[1];`,

  "Array traversal": `int a[] = {4, 8, 12, 16};

for (int i = 0; i < 4; i++) {
    cout << a[i] << " ";
}`,

  "Array input and sum": `int a[4];
int sum = 0;

for (int i = 0; i < 4; i++) {
    cin >> a[i];
    sum += a[i];
}

cout << "Sum = " << sum;`,

  "Linear search": `#include <iostream>
using namespace std;

int main() {
    int a[] = {12, 7, 25, 9, 7};
    int key;
    cin >> key;
    int found = -1;

    for (int i = 0; i < 5; i++) {
        if (a[i] == key) {
            found = i;
            break;
        }
    }

    if (found == -1)
        cout << "Not found";
    else
        cout << "Found at index " << found;

    return 0;
}`,

  "Largest element": `int a[] = {6, 2, 14, 8};
int largest = a[0];

for (int i = 1; i < 4; i++) {
    if (a[i] > largest)
        largest = a[i];
}

cout << largest;`,


  /* ========================================
     BASIC ARITHMETIC
  ======================================== */

  Addition: `int x = 5;
int y = 10;
x = x + y;
cout << x;`,

  Division: `int a;
int b;

cin >> a >> b;

cout << a / b << endl << a % b;`,

  Counter: `int x = 5;
x++;
x *= 2;
--x;
cout << x;`,

  Swap: `int a = 3;
int b = 8;
int temp = a;

a = b;
b = temp;

cout << a << " " << b;`,

  Average: `double a;
double b;

cin >> a >> b;

cout << (a + b) / 2;`,

  Multiplication: `int a = 4;
int b = 3;

a = a * b;

cout << a;`,

  Subtraction: `int a = 20;
int b = 8;

cout << a - b;`,

  Precedence: `int a = 2;
int b = 3;
int c = 4;

cout << a + b * c;`,

  Parentheses: `int a = 2;
int b = 3;
int c = 4;

cout << (a + b) * c;`,

  Area: `int length = 10;
int width = 5;

cout << length * width;`,


  /* ========================================
     CONDITIONAL STATEMENTS
  ======================================== */

  "Simple If": `int x = 15;

if (x > 10)
    cout << "Greater than 10";`,

  "Even or Odd": `int n;

cin >> n;

if (n % 2 == 0)
    cout << "Even";
else
    cout << "Odd";`,

  "Positive or Negative": `int n;

cin >> n;

if (n > 0)
    cout << "Positive";
else if (n < 0)
    cout << "Negative";
else
    cout << "Zero";`,

  "Grade Calculator": `int m;

cin >> m;

if (m >= 80)
    cout << "A";
else if (m >= 70)
    cout << "B";
else if (m >= 60)
    cout << "C";
else if (m >= 50)
    cout << "D";
else
    cout << "Fail";`,

  "Largest of Two": `int a;
int b;

cin >> a >> b;

if (a > b)
    cout << a;
else
    cout << b;`,

  "Largest of Three": `int a;
int b;
int c;

cin >> a >> b >> c;

if (a >= b && a >= c)
    cout << a;
else if (b >= c)
    cout << b;
else
    cout << c;`,

  "Logical AND": `int m;
int a;

cin >> m >> a;

if (m >= 50 && a >= 75)
    cout << "Eligible";
else
    cout << "Not eligible";`,

  "Logical OR": `int n;

cin >> n;

if (n < 0 || n > 100)
    cout << "Invalid";
else
    cout << "Valid";`,

  "Logical NOT": `bool absent = false;

if (!absent)
    cout << "Present";`,

  "Nested If": `int m;
int a;

cin >> m >> a;

if (m >= 50) {

    if (a >= 75)
        cout << "Passed";
    else
        cout << "Low attendance";

}
else
    cout << "Failed";`,

  "Discount Calculator": `int amount;

cin >> amount;

int discount = 0;

if (amount >= 5000)
    discount = amount / 10;

cout << amount - discount;`,


  /* ========================================
     LOOPS
  ======================================== */

  "Simple For Loop": `for (int i = 1; i <= 5; i++)
    cout << i << " ";`,

  "Sum of Numbers": `int sum = 0;

for (int i = 1; i <= 5; i++)
    sum += i;

cout << sum;`,

  "While Loop": `int i = 1;

while (i <= 5) {
    cout << i << " ";
    i++;
}`,

  "Do While Loop": `int i = 1;

do {
    cout << i << " ";
    i++;
} while (i <= 5);`,

  Countdown: `int i = 5;

while (i > 0) {
    cout << i << endl;
    i--;
}`,

  Factorial: `int n;

cin >> n;

int f = 1;

for (int i = 1; i <= n; i++)
    f *= i;

cout << f;`,

  "Multiplication Table": `int n;

cin >> n;

for (int i = 1; i <= 10; i++)
    cout << n << " x " << i << " = " << n * i << endl;`,

  "Even Numbers": `for (int i = 1; i <= 10; i++)

    if (i % 2 == 0)
        cout << i << " ";`,

  "Odd Numbers": `for (int i = 1; i <= 10; i++)

    if (i % 2 != 0)
        cout << i << " ";`,

  "Break Statement": `for (int i = 1; i <= 10; i++) {

    if (i == 5)
        break;

    cout << i << " ";
}`,

  "Continue Statement": `for (int i = 1; i <= 5; i++) {

    if (i == 3)
        continue;

    cout << i << " ";
}`,

  "Nested Loops": `for (int i = 1; i <= 3; i++)

    for (int j = 1; j <= 2; j++)

        cout << i << " " << j << endl;`,

  "Star Pattern": `for (int i = 1; i <= 4; i++) {

    for (int j = 1; j <= i; j++)
        cout << "*";

    cout << endl;
}`,

  "Reverse Star Pattern": `for (int i = 4; i >= 1; i--) {

    for (int j = 1; j <= i; j++)
        cout << "*";

    cout << endl;
}`,

  "Number Pattern": `for (int i = 1; i <= 4; i++) {

    for (int j = 1; j <= i; j++)
        cout << j;

    cout << endl;
}`,

  "Sum of Digits": `int n;

cin >> n;

int sum = 0;

while (n > 0) {
    sum += n % 10;
    n /= 10;
}

cout << sum;`,

  "Reverse a Number": `int n;

cin >> n;

int r = 0;

while (n > 0) {
    r = r * 10 + n % 10;
    n /= 10;
}

cout << r;`,

  "Fibonacci Series": `int a = 0;
int b = 1;

for (int i = 1; i <= 8; i++) {

    cout << a << " ";

    int next = a + b;

    a = b;

    b = next;

}`,

};


/* ==========================================
   DEFAULT PROGRAM INPUTS
========================================== */

const defaults = {

  "Linear search": "25",

  "Array input and sum": "3 4 5 6",

  Division: "17 5",

  Average: "7 4",

  "Even or Odd": "17",

  "Positive or Negative": "-8",

  "Grade Calculator": "75",

  "Largest of Two": "15 25",

  "Largest of Three": "10 35 20",

  "Logical AND": "65 80",

  "Logical OR": "120",

  "Nested If": "65 70",

  "Discount Calculator": "6000",

  Factorial: "5",

  "Multiplication Table": "7",

  "Sum of Digits": "1234",

  "Reverse a Number": "1234",

};


/* ==========================================
   REUSABLE STYLES
========================================== */

const card =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";

const btn =
  "rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-40";

const blue =
  "flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";


/* ==========================================
   MAIN DRY RUN COMPONENT
========================================== */

export default function DryRun() {


  /* ========================================
     EDITOR STATES
  ======================================== */

  const [example, setExample] = useState(
    "Array update"
  );

  const [code, setCode] = useState(
    examples["Array update"]
  );

  const [stdin, setStdin] = useState("");

  const [editor, setEditor] = useState(null);


  /* ========================================
     EXECUTION STATES
  ======================================== */

  const [trace, setTrace] = useState([]);

  const [index, setIndex] = useState(0);

  const [playing, setPlaying] = useState(false);

  const [speed, setSpeed] = useState(1);


  /* ========================================
     GENERAL STATES
  ======================================== */

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const pending = useRef(false);


  /* ========================================
     CURRENT EXECUTION INFORMATION
  ======================================== */

  const step = trace[index];

  const last = trace.length - 1;

  const previous =
    trace[index - 1]?.all_variables ?? {};

  const rows = Object.entries(

    step?.all_variables ?? {}

  );


  /* ========================================
     DYNAMIC CONSOLE OUTPUT
  ======================================== */

  const output = trace

    .slice(0, index + 1)

    .map((s) => s.output)

    .join("");


  /* ========================================
     JUMP TO STEP
  ======================================== */

  function jump(i) {

    setPlaying(false);

    setIndex(i);

  }


  /* ========================================
     HANDLE CODE AND INPUT CHANGES
  ======================================== */

  function edit(value = "", input = stdin) {

    jump(0);

    setCode(value);

    setStdin(input);

    setTrace([]);

    setError("");

    setNotice("");

  }


  /* ========================================
     LOAD EXAMPLE PROGRAM
  ======================================== */

  function load(name) {

    if (

      (

        code !== examples[example] ||

        stdin !== (defaults[example] ?? "")

      ) &&

      (code || stdin) &&

      !window.confirm(
        "Replace your code and input?"
      )

    ) {

      return;

    }


    setExample(name);

    edit(

      examples[name],

      defaults[name] ?? ""

    );

  }


  /* ========================================
     AUTOMATIC PLAYBACK
  ======================================== */

  useEffect(() => {

    if (!playing || index >= last) {

      return;

    }


    const timer = setTimeout(() => {

      setIndex(index + 1);


      if (index + 1 === last) {

        setPlaying(false);

      }

    }, 1200 / speed);


    return () => clearTimeout(timer);

  }, [playing, index, last, speed]);


  /* ========================================
     ACTIVE LINE HIGHLIGHTING
  ======================================== */

  useEffect(() => {

    if (!editor || !step) {

      return;

    }


    const n = step.sourceLine;


    const marks =
      editor.createDecorationsCollection([

        {

          range: {

            startLineNumber: n,

            endLineNumber: n,

            startColumn: 1,

            endColumn: 1,

          },

          options: {

            isWholeLine: true,

            className: "dry-active",

          },

        },

      ]);


    editor.revealLineInCenterIfOutsideViewport(
      n
    );


    return () => marks.clear();

  }, [editor, step]);


  /* ========================================
     EXECUTE C++ CODE
  ======================================== */

  async function run() {

    if (

      !editor ||

      pending.current ||

      !code.trim()

    ) {

      return;

    }


    pending.current = true;

    setBusy(true);

    edit(code);


    try {

      const { data } = await api.post(

        "/pdf/dryrun/execute",

        {

          code,

          stdin,

        }

      );


      if (!data.trace?.length) {

        throw new Error(

          data.message ||

          "No executable statements."

        );

      }


      if (!data.trace[0].arrays) {

        throw new Error(
          "Restart the Phase 4E backend."
        );

      }


      setTrace(data.trace);


    } catch (err) {

      const d = err.response?.data?.detail;


      setError(

        Array.isArray(d)

          ? d.map((x) => x.msg).join(" ")

          : d || err.message

      );


    } finally {

      pending.current = false;

      setBusy(false);

    }

  }


  /* ========================================
     COPY CODE
  ======================================== */

  async function copy() {

    try {

      await navigator.clipboard.writeText(
        code
      );

      setNotice("Copied");

    } catch {

      setNotice(
        "Select the code and copy manually."
      );

    }

  }


  /* ========================================
     MAIN PAGE LAYOUT
  ======================================== */

  return (

    <div className="flex min-h-screen bg-slate-50 text-slate-900">

      <Sidebar />


      <main className="min-w-0 flex-1 p-4 pb-28 md:p-8">


        {/* PAGE HEADER */}

        <h1 className="text-2xl font-bold md:text-3xl">

          C++ Dry Run Visualizer

        </h1>

        <p className="mb-6 mt-2 text-sm text-slate-600">

          Trace a snippet or a simple int main()
          program. Limit of 200 steps.

        </p>


        {/* MAIN WORKSPACE */}

        <div className="grid items-start gap-5 lg:grid-cols-2">


          {/* ==================================
              LEFT COLUMN
          ================================== */}

          <div className="min-w-0 space-y-4">


            {/* CODE EDITOR */}

            <section className={card}>

              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">

                <h2 className="flex gap-2 font-semibold">

                  <Code2 />

                  Code Editor

                </h2>


                {/* EXAMPLE SELECTOR */}

                  <select

                    className={btn}

                    aria-label="Load example"

                    value={example}

                    disabled={busy}

                    onChange={(e) =>
                      load(e.target.value)
                    }

                  >

                    {Object.keys(examples).map((name) => (

                      <option

                        key={name}

                        value={name}

                      >

                        {name}

                      </option>

                    ))}

                  </select>

              </div>


              {/* MONACO EDITOR */}

              <div

                onKeyDownCapture={(e) => {

                  if (

                    (e.ctrlKey || e.metaKey) &&

                    e.key === "Enter"

                  ) {

                    e.preventDefault();

                    e.stopPropagation();

                    if (!e.repeat) run();

                  }

                }}

              >

                <Suspense
                  fallback={<p>Loading editor…</p>}
                >

                  <Editor

                    height="clamp(280px,44vh,500px)"

                    language="cpp"

                    theme="vs-dark"

                    value={code}

                    onMount={setEditor}

                    onChange={(v) => edit(v)}

                    options={{

                      readOnly: busy,

                      fontSize: 15,

                      lineHeight: 24,

                      minimap: {
                        enabled: false,
                      },

                      automaticLayout: true,

                      padding: {
                        top: 16,
                      },

                      scrollBeyondLastLine: false,

                      wordWrap: "on",

                      tabSize: 4,

                    }}

                  />

                </Suspense>

              </div>


              {/* PROGRAM INPUT */}

              <label className="mt-4 block text-sm font-semibold">

                Program Input (cin)

                <textarea

                  rows={2}

                  value={stdin}

                  disabled={busy}

                  maxLength={2048}

                  placeholder="Separate values with spaces or new lines"

                  className="
                    mt-2
                    w-full
                    rounded-lg
                    border
                    border-slate-200
                    p-3
                    font-mono
                    font-normal
                  "

                  onChange={(e) =>

                    edit(code, e.target.value)

                  }

                />

              </label>


              {/* EDITOR CONTROLS */}

              <div className="mt-3 flex flex-wrap gap-2">

                <button

                  className={btn}

                  disabled={!code}

                  onClick={copy}

                >

                  Copy

                </button>


                <button

                  className={btn}

                  disabled={busy}

                  onClick={() => load(example)}

                >

                  Reset

                </button>


                <button

                  className={btn}

                  disabled={busy}

                  onClick={() => edit("", "")}

                >

                  Clear

                </button>


                <button

                  className={blue}

                  disabled={

                    !editor ||

                    busy ||

                    !code.trim()

                  }

                  onClick={run}

                >

                  {busy ? "Running…" : "Run Code"}

                </button>

              </div>


              <p
                role="status"
                className="mt-2 text-xs text-slate-500"
              >

                {notice || "Ctrl / Cmd + Enter to run"}

              </p>

            </section>


            {/* ==================================
                CONSOLE OUTPUT
            ================================== */}

            <section className={card}>

              <h2 className="mb-3 flex gap-2 font-semibold">

                <Terminal />

                Console Output

              </h2>

              <pre
                className="
                  max-h-52
                  overflow-auto
                  rounded-xl
                  bg-slate-900
                  p-4
                  text-sm
                  text-emerald-300
                "
              >
                {step

                  ? output || "No output yet."

                  : "Waiting for a run…"}

              </pre>

            </section>

          </div>


          {/* ==================================
              RIGHT COLUMN
          ================================== */}

          <div className="min-w-0 space-y-4">


            {/* EXECUTION ERROR BANNER */}

            {trace[last]?.error && (

              <button

                className="
                  w-full
                  rounded-xl
                  bg-red-50
                  p-4
                  text-left
                  text-red-800
                "

                onClick={() => jump(last)}

              >

                Line {trace[last].sourceLine}

                {" · "}

                {trace[last].error}

                {" · View error"}

              </button>

            )}


            {/* ==================================
                EXECUTION TRACE
            ================================== */}

            <section className={card}>

              <h2 className="font-semibold">

                Execution Trace

              </h2>


              {error ? (

                <p
                  role="alert"
                  className="mt-4 text-red-700"
                >

                  {error}

                </p>


              ) : !step ? (

                <p className="py-8 text-sm text-slate-500">

                  {busy

                    ? "Building trace…"

                    : "Run code to see the first step."}

                </p>


              ) : (

                <>


                  {/* STEP INFORMATION */}

                  <div className="mt-4 flex justify-between text-sm">

                    <strong>

                      Step {index + 1} of {trace.length}

                    </strong>

                    <span>

                      Line {step.sourceLine}

                    </span>

                  </div>


                  {/* PROGRESS SLIDER */}

                  <input

                    type="range"

                    aria-label="Execution step"

                    min={0}

                    max={last}

                    value={index}

                    disabled={!last}

                    className="my-3 w-full accent-blue-600"

                    onChange={(e) =>

                      jump(Number(e.target.value))

                    }

                  />


                  {/* PLAYBACK CONTROLS */}

                  <div className="flex flex-wrap gap-2">


                    <button

                      className={btn}

                      onClick={() => jump(0)}

                    >

                      Restart

                    </button>


                    <button

                      className={btn}

                      disabled={!index}

                      onClick={() =>
                        jump(index - 1)
                      }

                    >

                      Previous

                    </button>


                    <button

                      className={blue}

                      disabled={!last}

                      onClick={() => {

                        if (index === last) {

                          setIndex(0);

                        }

                        setPlaying(!playing);

                      }}

                    >

                      {playing

                        ? <Pause size={16} />

                        : <Play size={16} />}

                      {playing

                        ? "Pause"

                        : index === last && last > 0

                        ? "Replay"

                        : "Play"}

                    </button>


                    <button

                      className={btn}

                      disabled={index === last}

                      onClick={() =>
                        jump(index + 1)
                      }

                    >

                      Next

                    </button>


                    {/* PLAYBACK SPEED */}

                    <select

                      className={btn}

                      aria-label="Playback speed"

                      value={speed}

                      onChange={(e) =>

                        setSpeed(
                          Number(e.target.value)
                        )

                      }

                    >

                      {[0.5, 1, 2].map((n) => (

                        <option key={n} value={n}>

                          {n}×

                        </option>

                      ))}

                    </select>

                  </div>


                  {/* ==================================
                      CURRENT STEP EXPLANATION
                  ================================== */}

                  <div

                    aria-live="polite"

                    className="
                      mt-4
                      space-y-3
                      break-words
                      rounded-xl
                      bg-slate-50
                      p-4
                      text-sm
                    "

                  >


                    {/* ACTION TYPE */}

                    <strong

                      className={

                        step.error

                          ? "text-red-700"

                          : "text-blue-700"

                      }

                    >

                      {step.action}

                    </strong>


                    {/* LOOP ITERATION */}

                    {!!step.iterations.length && (

                      <p className="text-purple-700">

                        Iteration{" "}

                        {step.iterations.join(" → ")}

                      </p>

                    )}


                    {/* CURRENT STATEMENT */}

                    <code className="block">

                      {step.line}

                    </code>


                    {/* CALCULATION */}

                    {step.calculation && (

                      <div

                        className="
                          rounded-lg
                          bg-blue-50
                          p-3
                          text-blue-800
                        "

                      >

                        Calculation

                        <code className="block">

                          {step.calculation}

                        </code>

                      </div>

                    )}


                    {/* EXPLANATION */}

                    <p>

                      {step.explanation}

                    </p>


                    {/* EXECUTION COMPLETED */}

                    {index === last &&

                      !step.error && (

                        <p className="text-emerald-700">

                          Execution complete

                        </p>

                      )}

                  </div>

                </>

              )}

            </section>


            {/* ==================================
                PHASE 4E ARRAY VISUALIZER
            ================================== */}

            <ArrayPanel

              step={step}

              previous={trace[index - 1]}

            />


            {/* ==================================
                LIVE VARIABLE TABLE
            ================================== */}

            <section className={card}>

              <h2 className="mb-3 font-semibold">

                Live Variables

              </h2>


              {!rows.length ? (

                <p>No scalar variables yet.</p>

              ) : (

                <div className="overflow-x-auto">

                  <table className="w-full text-left text-sm">


                    {/* TABLE HEADER */}

                    <thead>

                      <tr>

                        {[

                          "Name",

                          "Before",

                          "Now",

                          "Change",

                        ].map((h) => (

                          <th
                            key={h}
                            className="p-2"
                          >

                            {h}

                          </th>

                        ))}

                      </tr>

                    </thead>


                    {/* TABLE BODY */}

                    <tbody>

                      {rows.map(([name, v]) => {

                        const fresh =
                          !Object.hasOwn(
                            previous,
                            name
                          );


                        const changed =

                          fresh ||

                          previous[name] !== v;


                        return (

                          <tr

                            key={name}

                            className={

                              changed

                                ? "bg-emerald-50 text-emerald-900"

                                : ""

                            }

                          >

                            <td className="p-2 font-mono">

                              {name}

                              {" "}

                              <small>

                                {step.types[name]}

                              </small>

                            </td>


                            <td className="p-2">

                              {fresh

                                ? "—"

                                : String(

                                    previous[name] ??

                                    "Unset"

                                  )}

                            </td>


                            <td className="p-2 font-bold">

                              {String(v ?? "Unset")}

                            </td>


                            <td className="p-2">

                              {fresh

                                ? "New"

                                : changed

                                ? "Updated"

                                : "—"}

                            </td>

                          </tr>

                        );

                      })}

                    </tbody>

                  </table>

                </div>

              )}

            </section>

          </div>

        </div>


        {/* ==================================
            TRADITIONAL DRY RUN TABLE
        ================================== */}

        {step && (

          <DryTable

            trace={trace}

            index={index}

            jump={jump}

          />

        )}

      </main>

    </div>

  );

}