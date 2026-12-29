import {

  useEffect,

  useRef,

} from "react";


/* ==========================================
   FORMAT VARIABLE VALUES
========================================== */

function format(v) {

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

function iteration(step) {

  return step?.iterations?.join(" → ") || "—";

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
     GENERATE DYNAMIC VARIABLE COLUMNS
  ======================================== */

  const names = [

    ...new Set(

      trace.flatMap((s) =>

        Object.keys(s.all_variables)

      )

    ),

  ];


  const current = trace[index];


  /* ========================================
     AUTOMATIC TABLE SCROLLING
  ======================================== */

  useEffect(() => {

    const row =
      body.current?.rows[index];


    if (!row) {

      return;

    }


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
     TABLE USER INTERFACE
  ======================================== */

  return (

    <section

      className="
        mt-5
        min-w-0
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-4
        shadow-sm
      "

    >


      {/* ==================================
          TABLE HEADER
      ================================== */}

      <div className="flex flex-wrap items-center justify-between gap-2">

        <h2 className="font-semibold">

          Dry Run Table

        </h2>


        {/* CURRENT ITERATION */}

        <span

          className="
            rounded-lg
            bg-blue-50
            px-3
            py-1
            text-sm
            text-blue-800
          "

        >

          Iteration {iteration(current)}

        </span>

      </div>


      {/* ==================================
          TABLE DESCRIPTION
      ================================== */}

      <p className="my-3 text-sm text-slate-600">

        Select a row to revisit it.
        Green marks changed values.
        For nested loops, 2 → 1 means
        outer pass 2, inner pass 1.

      </p>


      {/* ==================================
          SCROLLABLE TABLE
      ================================== */}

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


                {/* ==================================
                    STEP NUMBER
                ================================== */}

                <td className="p-2">

                  <button

                    type="button"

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


                {/* ==================================
                    SOURCE LINE NUMBER
                ================================== */}

                <td className="p-2">

                  {s.sourceLine}

                </td>


                {/* ==================================
                    LOOP ITERATION NUMBER
                ================================== */}

                <td className="p-2 font-medium text-blue-800">

                  {iteration(s)}

                </td>


                {/* ==================================
                    EXECUTED STATEMENT
                ================================== */}

                <td className="p-2 font-mono">

                  {s.line}

                </td>


                {/* ==================================
                    CONDITION RESULT
                ================================== */}

                <td className="p-2">

                  {typeof s.condition === "boolean" ? (

                    <span

                      className={

                        s.condition

                          ? "font-semibold text-emerald-700"

                          : "font-semibold text-amber-700"

                      }

                    >

                      {s.condition

                        ? "True"

                        : "False"}

                    </span>

                  ) : s.action === "Else" ? (

                    "Else"

                  ) : (

                    "—"

                  )}

                </td>


                {/* ==================================
                    VARIABLE VALUES
                ================================== */}

                {names.map((name) => {


                  const exists = Object.hasOwn(

                    s.all_variables,

                    name

                  );


                  const v =
                    s.all_variables[name];


                  const changed =

                    exists &&

                    v !== trace[i - 1]
                      ?.all_variables[name];


                  return (

                    <td

                      key={name}

                      className={

                        changed

                          ? "bg-emerald-100 p-2 font-bold text-emerald-900"

                          : "p-2"

                      }

                    >

                      {exists

                        ? format(v)

                        : "—"}

                    </td>

                  );

                })}


                {/* ==================================
                    CONSOLE OUTPUT
                ================================== */}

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