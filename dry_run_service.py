import re

from dry_run_core import (

    Runner,

    TOKEN,

    TYPES,

    cast,

)


# ==========================================
# ARRAY TOKEN SUPPORT
# ==========================================

LEXER = re.compile(

    TOKEN.pattern + r"|[\[\],]",

    TOKEN.flags

)


# ==========================================
# ARRAY SAFETY LIMITS
# ==========================================

MAX_ARRAY = 64

MAX_CELLS = 128


# ==========================================
# PROGRAM RETURN HANDLING
# ==========================================

class EndMain(Exception):

    pass


# ==========================================
# EXTENDED C++ EXECUTION ENGINE
# ==========================================

class ArrayRunner(Runner):


    def __init__(self, code, stdin):

        super().__init__(code, stdin)


        # Track array reads

        self.reads = []


        # Track array writes

        self.writes = []


        # Track main function

        self.in_main = False


    # ======================================
    # TOKENIZE PROGRAM WITH ARRAY SUPPORT
    # ======================================

    def scan(self):

        pos = 0


        while pos < len(self.code):

            m = LEXER.match(

                self.code,

                pos

            )


            if not m:

                raise ValueError(

                    "Unsupported symbol or unfinished quote."

                )


            s = m.group()


            if (

                not s.isspace()

                and not s.startswith(

                    ("//", "/*", "#")

                )

            ):

                if (

                    len(s) > 512

                    or len(self.tokens) >= 3000

                ):

                    raise ValueError(

                        "Program is too complex."

                    )


                self.tokens.append((

                    s,

                    self.line,

                    pos,

                    m.end()

                ))


            self.line += s.count("\n")

            pos = m.end()


        self.tokens.append((

            "",

            self.line,

            pos,

            pos

        ))


    # ======================================
    # VARIABLE OR ARRAY ELEMENT
    # ======================================

    def name(self):

        name = super().name()


        # Normal variable

        if not self.eat("["):

            return name


        # Array element

        index = self.expr()

        self.need("]")


        if self.token == "[":

            raise ValueError(

                "Only one-dimensional arrays are supported."

            )


        return (

            name,

            index

        )


    # ======================================
    # VARIABLE AND ARRAY DECLARATIONS
    # ======================================

    def simple(self, allow_declaration=True):


        # Existing arithmetic operations

        if (

            not allow_declaration

            or self.token not in TYPES

        ):

            return super().simple(

                allow_declaration

            )


        kind = self.token

        self.i += 1


        name = super().name()


        # ==================================
        # NORMAL VARIABLE DECLARATION
        # ==================================

        if not self.eat("["):

            rhs = (

                self.expr()

                if self.eat("=")

                else None

            )


            return (

                "declare",

                kind,

                name,

                rhs

            )


        # ==================================
        # ARRAY SIZE
        # ==================================

        size = (

            None

            if self.token == "]"

            else self.expr()

        )


        self.need("]")


        # Reject multidimensional arrays

        if self.token == "[":

            raise ValueError(

                "Use a one-dimensional array."

            )


        # ==================================
        # ARRAY INITIALIZATION
        # ==================================

        if self.eat("=") and self.token != "{":

            raise ValueError(

                "Use braces around array values."

            )


        initial = None


        if self.eat("{"):

            initial = []


            while not self.eat("}"):

                initial.append(

                    self.expr()

                )


                if not self.eat(","):

                    self.need("}")

                    break


        # Array without size or values

        if size is None and not initial:

            raise ValueError(

                "Provide an array size or a nonempty initializer."

            )


        return (

            "array",

            kind,

            name,

            size,

            initial

        )


    # ======================================
    # HANDLE RETURN STATEMENTS
    # ======================================

    def statement(

        self,

        depth=0,

        inside=False

    ):


        if self.token != "return":

            return super().statement(

                depth,

                inside

            )


        n = self.line = self.row


        if not self.in_main:

            raise ValueError(

                "Use return inside int main()."

            )


        start = self.i


        self.need("return")


        expr = self.expr()


        self.need(";")


        return (

            n,

            self.source(start),

            "return",

            expr

        )


    # ======================================
    # PARSE COMPLETE C++ PROGRAM
    # ======================================

    def program(self):

        self.scan()

        self.line = self.row


        # Support using namespace std;

        if self.eat("using"):

            self.need("namespace")

            self.need("std")

            self.need(";")


        self.line = self.row


        # ==================================
        # SUPPORT INT MAIN()
        # ==================================

        if (

            self.token == "int"

            and self.tokens[
                self.i + 1
            ][0] == "main"

        ):

            self.in_main = True


            for word in (

                "int",

                "main",

                "(",

            ):

                self.need(word)


            # Also support int main(void)

            self.eat("void")

            self.need(")")


            if self.token != "{":

                raise ValueError(

                    "Expected { after main()."

                )


            body = self.statement()[3]


            if self.token:

                self.line = self.row

                raise ValueError(

                    "Unexpected code after main()."

                )


            return body


        # ==================================
        # SUPPORT SIMPLE CODE SNIPPETS
        # ==================================

        body = []


        while self.token:

            body.append(

                self.statement()

            )


        return body


    # ======================================
    # VALIDATE ARRAY INDEX
    # ======================================

    def locate(self, target):

        name, expr = target


        a = self.values.get(name)


        if not isinstance(a, list):

            raise ValueError(

                f"Declare {name} as an array first."

            )


        i, _ = self.evaluate(expr)


        # Array indexes must be integers

        if type(i) is not int:

            raise ValueError(

                "An array index must be an integer."

            )


        # Prevent invalid array access

        if not 0 <= i < len(a):

            raise ValueError(

                f"{name}[{i}] is out of bounds. "

                f"Use 0 to {len(a) - 1}."

            )


        return name, i


    # ======================================
    # EVALUATE ARRAY EXPRESSIONS
    # ======================================

    def evaluate(self, node):


        # Existing expression evaluator

        if node[0] != "var":

            return super().evaluate(node)


        target = node[1]


        # ==================================
        # NORMAL VARIABLE
        # ==================================

        if isinstance(target, str):

            if isinstance(

                self.values.get(target),

                list

            ):

                raise ValueError(

                    f"Specify an index, "

                    f"for example {target}[0]."

                )


            return super().evaluate(node)


        # ==================================
        # ARRAY ELEMENT
        # ==================================

        name, i = self.locate(target)


        # Record accessed element

        self.reads.append([name, i])


        value = self.values[name][i]


        if value is None:

            raise ValueError(

                f"Give {name}[{i}] a value "

                "before reading it."

            )


        return (

            value,

            f"{name}[{i}] ({value})"

        )


    # ======================================
    # SAVE ARRAY EXECUTION SNAPSHOTS
    # ======================================

    def emit(self, *args, **kwargs):


        # Save existing execution information

        super().emit(*args, **kwargs)


        step = self.trace[-1]


        step["arrays"] = {}


        # Separate arrays from scalar variables

        for key, value in list(

            step["all_variables"].items()

        ):

            if isinstance(value, list):

                # Copy array to preserve history

                step["arrays"][key] = value.copy()


                del step["all_variables"][key]


        # Save read and write information

        step["reads"] = self.reads

        step["writes"] = self.writes


        # Prepare for next execution step

        self.reads = []

        self.writes = []


    # ======================================
    # HANDLE CIN FOR ARRAYS AND VARIABLES
    # ======================================

    def input_step(

        self,

        n,

        line,

        targets

    ):


        before = self.values


        # Preserve previous variable state

        self.values = {

            k: v.copy()

            if isinstance(v, list)

            else v

            for k, v in before.items()

        }


        notes = []


        try:


            for target in targets:


                # Array element input

                if isinstance(target, tuple):

                    name, i = self.locate(

                        target

                    )


                    label = f"{name}[{i}]"


                # Normal variable input

                else:

                    name = label = target

                    i = None


                    if name not in self.types:

                        raise ValueError(

                            f"Declare {name} before cin."

                        )


                    if isinstance(

                        self.values[name],

                        list

                    ):

                        raise ValueError(

                            f"Use an index with {name}."

                        )


                kind = self.types[name].removesuffix(

                    "[]"

                )


                raw = next(

                    self.inputs,

                    None

                )


                if raw is None:

                    raise ValueError(

                        f"Enter a value for {label} "

                        "in Program Input."

                    )


                # ==============================
                # INPUT TYPE CONVERSION
                # ==============================

                try:


                    if kind == "char":

                        if len(raw) != 1:

                            raise ValueError()

                        v = raw


                    elif kind in ("int", "bool"):

                        if (

                            kind == "bool"

                            and raw not in ("0", "1")

                        ):

                            raise ValueError()


                        v = int(raw)


                    else:

                        v = float(raw)


                    value = cast(kind, v)


                except (

                    ValueError,

                    OverflowError

                ):

                    raise ValueError(

                        f"Invalid {kind} input "

                        f"for {label}."

                    ) from None


                # Store input value

                if i is None:

                    self.values[name] = value


                else:

                    self.values[name][i] = value


                    self.writes.append([name, i])


                notes.append(

                    f"{label} = {raw}"

                )


        except (

            ValueError,

            ArithmeticError,

            RecursionError

        ):


            # Restore previous state on error

            self.values = before

            self.writes = []

            raise


        self.emit(

            n,

            line,

            "Input",

            "Read " + ", ".join(notes) + "."

        )


    # ======================================
    # EXECUTE C++ STATEMENTS
    # ======================================

    def run(self, node, chained=False):


        n, line, tag, *p = node

        self.line = n


        # Existing conditions, loops,
        # output and arithmetic

        if tag not in (

            "array",

            "update",

            "input",

            "return",

        ):

            return super().run(

                node,

                chained

            )


        self.limit()


        # ==================================
        # EXECUTE INPUT
        # ==================================

        if tag == "input":

            return self.input_step(

                n,

                line,

                p[0]

            )


        # ==================================
        # EXECUTE RETURN
        # ==================================

        if tag == "return":

            v, text = self.evaluate(p[0])


            status = cast("int", v)


            self.emit(

                n,

                line,

                "Return",

                f"End main with status {status}.",

                text

            )


            raise EndMain()


        # ==================================
        # EXECUTE ARRAY DECLARATION
        # ==================================

        if tag == "array":


            kind, name, size, initial = p


            if name in self.types:

                raise ValueError(

                    f"{name} is already declared."

                )


            if len(self.types) >= 32:

                raise ValueError(

                    "Use at most 32 variables."

                )


            # Determine array size

            count = (

                self.evaluate(size)[0]

                if size

                else len(initial)

            )


            # Validate array size

            if (

                type(count) is not int

                or not 1 <= count <= MAX_ARRAY

            ):

                raise ValueError(

                    f"Array size must be 1 to {MAX_ARRAY}."

                )


            # Calculate currently used array cells

            used = sum(

                len(a)

                for a in self.values.values()

                if isinstance(a, list)

            )


            if used + count > MAX_CELLS:

                raise ValueError(

                    f"Use at most {MAX_CELLS} array cells."

                )


            # Too many initial values

            if len(initial or []) > count:

                raise ValueError(

                    f"Too many initial values for {name}."

                )


            # ==============================
            # UNINITIALIZED ARRAY
            # ==============================

            if initial is None:

                cells = [None] * count


            # ==============================
            # INITIALIZED ARRAY
            # ==============================

            else:

                cells = [

                    cast(

                        kind,

                        self.evaluate(e)[0]

                    )

                    for e in initial

                ]


                # Fill remaining cells with zero

                cells.extend(

                    [cast(kind, 0)] *

                    (count - len(cells))

                )


            # Save array information

            self.values[name] = cells

            self.types[name] = kind + "[]"

            self.locals[-1].add(name)


            # Record execution snapshot

            self.emit(

                n,

                line,

                "Array declaration",

                f"Created {name} with indexes "

                f"0 to {count - 1}."

            )


            return


        # ==================================
        # VARIABLE OR ARRAY UPDATE
        # ==================================

        target, rhs = p


        # Normal variable update

        if isinstance(target, str):


            if isinstance(

                self.values.get(target),

                list

            ):

                raise ValueError(

                    "Assign to one cell, "

                    f"for example {target}[0]."

                )


            return super().run(

                node,

                chained

            )


        # ==================================
        # UPDATE ARRAY ELEMENT
        # ==================================

        name, i = self.locate(target)


        raw, text = self.evaluate(rhs)


        value = cast(

            self.types[name][:-2],

            raw

        )


        old = self.values[name][i]


        self.values[name][i] = value


        # Record modified element

        self.writes.append([name, i])


        previous = (

            "Unset"

            if old is None

            else old

        )


        self.emit(

            n,

            line,

            "Array update",

            f"{name}[{i}] changed from "

            f"{previous} to {value}.",

            f"{text} → {value}"

        )


# ==========================================
# MAIN DRY RUN FUNCTION
# ==========================================

def parse_and_trace(

    code: str,

    stdin: str = ""

) -> list[dict]:


    if (

        len(code) > 12000

        or len(stdin) > 2048

    ):

        raise ValueError(

            "Code or input is too long."

        )


    r = ArrayRunner(

        code,

        stdin

    )


    try:


        # Parse and execute complete program

        for node in r.program():

            r.run(node)


    except EndMain:


        # Program completed using return

        pass


    except (

        ValueError,

        ArithmeticError,

        RecursionError,

    ) as exc:


        msg = (

            "Expression too complex."

            if isinstance(exc, RecursionError)

            else str(exc)[:200]

        )


        line = code.split("\n")[

            r.line - 1

        ].strip()


        r.emit(

            r.line,

            line,

            "Error",

            msg,

            error=msg

        )


    return r.trace