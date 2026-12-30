import {

  useEffect,

  useRef,

} from "react";


/* ==========================================
   FORMAT VARIABLE VALUES
========================================== */

function fmt(v) {

  if (v == null) {

    return "Unset";

  }


  return typeof v === "string"

    ? JSON.stringify(v)

    : String(v);

}


/* ==========================================
   FORMAT LOOP ITERATIONS
========================================== */

function pass(s) {

  return s?.iterations?.join(" → ") || "—";

}


/* ==========================================
   ARRAY VISUALIZATION COMPONENT
========================================== */

export function ArrayPanel({

  step,

  previous,

}) {


  const arrays = Object.entries(

    step?.arrays ?? {}

  );


  if (!arrays.length) {

    return null;

  }


  return (

    <section

      className="
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-4
        shadow-sm
      "

    >


      {/* ARRAY HEADER */}

      <h2 className="font-semibold">

        Array Visualizer

      </h2>


      <p className="my-2 text-sm text-slate-600">

        Indexes start at 0.
        Blue means read, green means written.

      </p>


      {/* DISPLAY ALL ARRAYS */}

      {arrays.map(([name, a]) => (

        <div

          key={name}

          className="mt-4"

        >


          {/* ARRAY NAME AND SIZE */}

          <h3 className="mb-2 font-mono text-sm">

            {step.types[name].slice(0, -2)}

            {" "}

            {name}[{a.length}]

          </h3>


          {/* ARRAY CELLS */}

          <div className="flex flex-wrap gap-2">

            {a.map((value, i) => {


              /* ============================
                 CHECK ARRAY ACCESS
              ============================ */

              const matches = ([key, j]) =>

                key === name && j === i;


              const read =

                step.reads.some(matches);


              const written =

                step.writes.some(matches);


              const before =

                previous?.arrays?.[name]?.[i];


              /* ============================
                 CELL COLOR
              ============================ */

              const color = written

                ? "border-emerald-400 bg-emerald-50 text-emerald-900"

                : read

                ? "border-blue-400 bg-blue-50 text-blue-900"

                : "border-slate-200";


              return (

                <div

                  key={i}

                  className={`min-w-16 rounded-lg border p-2 text-center ${color}`}

                >


                  {/* ARRAY INDEX */}

                  <div className="text-xs">

                    [{i}]

                  </div>


                  {/* CURRENT VALUE */}

                  <strong className="font-mono">

                    {fmt(value)}

                  </strong>


                  {/* ACCESS STATUS */}

                  <div className="text-xs">

                    {written

                      ? read

                        ? "Read + write"

                        : "Written"

                      : read

                      ? "Read"

                      : ""}

                  </div>


                  {/* PREVIOUS VALUE */}

                  {written &&

                    before !== undefined &&

                    before !== value && (

                      <div className="text-xs">

                        was {fmt(before)}

                      </div>

                    )}

                </div>

              );

            })}

          </div>

        </div>

      ))}

    </section>

  );

}


/* ==========================================
   TRADITIONAL DRY RUN TABLE
========================================== */

export default function DryTable({

  trace,

  index,

  jump,

}) {


  const body = useRef(null);


  /* ========================================
     NORMAL VARIABLE COLUMNS
  ======================================== */

  const names = [

    ...new Set(

      trace.flatMap((s) =>

        Object.keys(s.all_variables)

      )

    ),

  ];


  /* ========================================
     ARRAY COLUMNS
  ======================================== */

  const arrays = [

    ...new Set(

      trace.flatMap((s) =>

        Object.keys(s.arrays)

      )

    ),

  ];


  /* ========================================
     AUTOMATIC TABLE SCROLLING
  ======================================== */

  useEffect(() => {

    const row =
      body.current?.rows[index];


    if (!row) return;


    const box = row.closest("div");

    const y = row.offsetTop;


    if (

      y < box.scrollTop + 44 ||

      y + row.offsetHeight >

        box.scrollTop + box.clientHeight

    ) {

      box.scrollTop =

        y - box.clientHeight / 2;

    }

  }, [trace, index]);


  /* ========================================
     TABLE INTERFACE
  ======================================== */

  return (

    <section

      className="
        mt-5
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-4
        shadow-sm
      "

    >


      {/* TABLE HEADER */}

      <h2 className="font-semibold">

        Dry Run Table

      </h2>


      <p className="my-2 text-sm text-slate-600">

        Select a row to revisit it.
        Nested iterations show outer → inner.

      </p>


      {/* SCROLLABLE AREA */}

      <div className="relative max-h-96 overflow-auto">

        <table className="w-full whitespace-nowrap text-left text-sm">


          {/* ==================================
              DYNAMIC TABLE HEADINGS
          ================================== */}

          <thead className="sticky top-0 bg-slate-100">

            <tr>

              {[

                "Step",

                "Line",

                "Iteration",

                "Statement",

                "Condition",

                ...names,

                ...arrays.map((a) => a + "[]"),

                "Output",

              ].map((h, i) => (

                <th

                  key={i}

                  className="p-3"

                >

                  {h}

                </th>

              ))}

            </tr>

          </thead>


          {/* ==================================
              TABLE BODY
          ================================== */}

          <tbody ref={body}>

            {trace.map((s, i) => (

              <tr

                key={i}

                onClick={() => jump(i)}

                className={`cursor-pointer border-t border-slate-100 ${
                  i === index

                    ? "bg-blue-50"

                    : "hover:bg-slate-50"
                }`}

              >


                {/* STEP NUMBER */}

                <td className="p-2">

                  <button

                    aria-label={
                      `Go to step ${i + 1}`
                    }

                    aria-current={

                      index === i

                        ? "step"

                        : undefined

                    }

                    className="
                      rounded-lg
                      px-3
                      py-1
                      aria-current:bg-blue-600
                      aria-current:text-white
                    "

                  >

                    {i + 1}

                  </button>

                </td>


                {/* SOURCE LINE */}

                <td className="p-2">

                  {s.sourceLine}

                </td>


                {/* ITERATION */}

                <td className="p-2 text-blue-800">

                  {pass(s)}

                </td>


                {/* STATEMENT */}

                <td className="p-2 font-mono">

                  {s.line}

                </td>


                {/* CONDITION */}

                <td className="p-2">

                  {typeof s.condition === "boolean" ? (

                    <strong

                      className={

                        s.condition

                          ? "text-emerald-700"

                          : "text-amber-700"

                      }

                    >

                      {s.condition

                        ? "True"

                        : "False"}

                    </strong>

                  ) : s.action === "Else" ? (

                    "Else"

                  ) : (

                    "—"

                  )}

                </td>


                {/* ==================================
                    NORMAL VARIABLE VALUES
                ================================== */}

                {names.map((name) => {

                  const has = Object.hasOwn(

                    s.all_variables,

                    name

                  );


                  const v =
                    s.all_variables[name];


                  const changed =

                    has &&

                    v !== trace[i - 1]
                      ?.all_variables[name];


                  return (

                    <td

                      key={name}

                      className={

                        changed

                          ? "bg-emerald-100 p-2 font-bold"

                          : "p-2"

                      }

                    >

                      {has ? fmt(v) : "—"}

                    </td>

                  );

                })}


                {/* ==================================
                    ARRAY SNAPSHOTS
                ================================== */}

                {arrays.map((name) => (

                  <td

                    className="p-2 font-mono"

                    key={name + "[]"}

                  >

                    {Object.hasOwn(

                      s.arrays,

                      name

                    ) ? (

                      <>

                        [

                        {s.arrays[name].map((v, j) => (

                          <span

                            key={j}

                            className={

                              s.writes.some(

                                ([a, k]) =>

                                  a === name &&

                                  k === j

                              )

                                ? "bg-emerald-200 font-bold"

                                : ""

                            }

                          >

                            {j > 0 ? ", " : ""}

                            {fmt(v)}

                          </span>

                        ))}

                        ]

                      </>

                    ) : (

                      "—"

                    )}

                  </td>

                ))}


                {/* CONSOLE OUTPUT */}

                <td className="p-2 font-mono">

                  {s.error

                    ? "Error"

                    : s.output

                    ? JSON.stringify(s.output)

                    : "—"}

                </td>

              </tr>

            ))}

          </tbody>

        </table>

      </div>

    </section>

  );

}