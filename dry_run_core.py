import json
import math
import operator
import re

from contextlib import contextmanager


# ==========================================
# EXECUTION LIMITS
# ==========================================

MAX_STEPS = 200


# ==========================================
# SUPPORTED DATA TYPES
# ==========================================

TYPES = {
    "int",
    "float",
    "double",
    "bool",
    "char",
}


# ==========================================
# RESERVED KEYWORDS
# ==========================================

RESERVED = TYPES | set(

    "if else while for do break continue "
    "true false cin cout endl std switch return"

    .split()

)


# ==========================================
# OPERATOR PRECEDENCE
# ==========================================

PREC = {

    "||": 1,

    "&&": 2,

    "==": 3,

    "!=": 3,

    "<": 4,

    ">": 4,

    "<=": 4,

    ">=": 4,

    "+": 5,

    "-": 5,

    "*": 6,

    "/": 6,

    "%": 6,

}


# ==========================================
# SUPPORTED OPERATORS
# ==========================================

OPS = {

    "+": operator.add,

    "-": operator.sub,

    "*": operator.mul,

    "==": operator.eq,

    "!=": operator.ne,

    "<": operator.lt,

    ">": operator.gt,

    "<=": operator.le,

    ">=": operator.ge,

}


# ==========================================
# C++ TOKEN PATTERN
# ==========================================

TOKEN = re.compile(

    r'\s+|//[^\n]*|/\*[\s\S]*?\*/|#\s*include\s*<iostream>'

    r'|"(?:[^"\\\n]|\\.)*"|\'(?:[^\'\\\n]|\\.)\''

    r'|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?[fF]?'

    r'|[A-Za-z_]\w*|<<|>>|::|\+\+|--|&&|\|\||[=!<>+*/%-]=|[{}();=<>!+*/%-]',

    re.ASCII

)


# ==========================================
# NUMERIC CONVERSION
# ==========================================

def number(v):

    return ord(v) if isinstance(v, str) else v


# ==========================================
# NUMERIC SAFETY CHECKS
# ==========================================

def check(v):

    if (

        type(v) is int

        and not -(2**31) <= v < 2**31

    ):

        raise ValueError(
            "Integer outside the 32-bit range."
        )


    if (

        type(v) is float

        and not math.isfinite(v)

    ):

        raise ValueError(
            "Number is too large."
        )


    return v


# ==========================================
# DATA TYPE CONVERSION
# ==========================================

def cast(kind, v):

    x = number(v)


    if kind == "bool":

        return bool(x)


    if kind == "char":

        if not 0 <= int(x) <= 127:

            raise ValueError(
                "Use an ASCII character."
            )

        return chr(int(x))


    return check(

        int(x)

        if kind == "int"

        else float(x)

    )


# ==========================================
# CONSOLE OUTPUT FORMATTING
# ==========================================

def show(v):

    if type(v) is bool:

        return str(int(v))


    return (

        format(v, ".6g")

        if type(v) is float

        else str(v)

    )


# ==========================================
# ARITHMETIC AND COMPARISON OPERATIONS
# ==========================================

def calc(a, op, b):

    a, b = number(a), number(b)


    if op in OPS:

        return check(

            OPS[op](a, b)

        )


    # Division by zero protection

    if b == 0:

        raise ValueError(
            "Division or remainder by zero."
        )


    # Floating-point division

    if (

        isinstance(a, float)

        or isinstance(b, float)

    ):

        if op == "%":

            raise ValueError(
                "Use whole numbers with %."
            )

        return check(a / b)


    # C++ integer division

    q = abs(a) // abs(b)

    if (a < 0) != (b < 0):

        q = -q


    check(q)


    return q if op == "/" else a - q * b


# ==========================================
# C++ DRY RUN EXECUTION ENGINE
# ==========================================

class Runner:


    def __init__(self, code, stdin):

        self.code = code

        self.inputs = iter(stdin.split())

        self.tokens = []

        self.i = 0

        self.line = 1

        self.trace = []

        self.values = {}

        self.types = {}

        self.locals = [set()]


        # Track current loop iterations

        self.path = []


        # Track total console output

        self.output_size = 0


    # ======================================
    # TOKENIZE COMPLETE PROGRAM
    # ======================================

    def scan(self):

        pos = 0


        while pos < len(self.code):

            m = TOKEN.match(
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
    # CURRENT TOKEN
    # ======================================

    @property
    def token(self):

        return self.tokens[self.i][0]


    # ======================================
    # CURRENT SOURCE LINE
    # ======================================

    @property
    def row(self):

        return self.tokens[self.i][1]


    # ======================================
    # CONSUME TOKEN
    # ======================================

    def eat(self, s):

        if self.token != s:

            return False

        self.i += 1

        return True


    # ======================================
    # EXPECT REQUIRED TOKEN
    # ======================================

    def need(self, s):

        if not self.eat(s):

            if (

                s in (")", ";")

                and self.token == "="

            ):

                raise ValueError(

                    "Use == for comparison. "

                    "A single = assigns a value."

                )


            raise ValueError(
                f"Expected '{s}'."
            )


    # ======================================
    # VALIDATE VARIABLE NAMES
    # ======================================

    def name(self):

        s = self.token


        if (

            s in RESERVED

            or not re.fullmatch(

                r"[A-Za-z_]\w{0,39}",

                s

            )

        ):

            raise ValueError(
                "Expected a variable name."
            )


        self.i += 1

        return s


    # ======================================
    # GET ORIGINAL SOURCE STATEMENT
    # ======================================

    def source(self, start):

        return self.code[

            self.tokens[start][2]:

            self.tokens[self.i - 1][3]

        ].strip()


    # ======================================
    # PARSE EXPRESSIONS
    # ======================================

    def expr(self, level=1, depth=0):

        if depth > 48:

            raise ValueError(
                "Expression nested too deeply."
            )


        t = self.token


        # Parentheses

        if self.eat("("):

            node = self.expr(

                1,

                depth + 1

            )

            self.need(")")


        # Unary operators

        elif t in ("!", "+", "-"):

            self.i += 1

            node = (

                "unary",

                t,

                self.expr(

                    7,

                    depth + 1

                )

            )


        # Literal values

        elif (

            t in ("true", "false")

            or t.startswith(("'", "."))

            or t[:1].isdigit()

        ):

            self.i += 1

            node = ("literal", t)


        # Variable reference

        else:

            node = (

                "var",

                self.name()

            )


        # Operator precedence

        while PREC.get(
            self.token,
            0
        ) >= level:

            op = self.token

            self.i += 1

            node = (

                "binary",

                op,

                node,

                self.expr(

                    PREC[op] + 1,

                    depth + 1

                )

            )


        return node


    # ======================================
    # PARSE DECLARATIONS AND UPDATES
    # ======================================

    def simple(self, allow_declaration=True):


        # Variable declaration

        if (

            allow_declaration

            and self.token in TYPES

        ):

            kind = self.token

            self.i += 1

            name = self.name()


            return (

                "declare",

                kind,

                name,

                self.expr()

                if self.eat("=")

                else None

            )


        # Prefix increment and decrement

        prefix = self.token in ("++", "--")

        op = self.token


        if prefix:

            self.i += 1


        name = self.name()


        # Assignment and postfix operators

        if not prefix:

            op = self.token


            if op not in (

                "=",

                "+=",

                "-=",

                "*=",

                "/=",

                "%=",

                "++",

                "--",

            ):

                raise ValueError(
                    "Expected an assignment or increment."
                )


            self.i += 1


        rhs = (

            ("literal", "1")

            if op in ("++", "--")

            else self.expr()

        )


        # Convert compound assignments

        if op != "=":

            rhs = (

                "binary",

                op[0],

                ("var", name),

                rhs,

            )


        return (

            "update",

            name,

            rhs

        )


    # ======================================
    # PARSE CONDITION
    # ======================================

    def condition(self):

        self.need("(")

        test = self.expr()

        self.need(")")

        return test


    # ======================================
    # PARSE INDIVIDUAL STATEMENTS
    # ======================================

    def statement(self, depth=0, inside=False):

        start = self.i

        n = self.line = self.row


        if depth > 32:

            raise ValueError(
                "Too many nested blocks."
            )


        # ==================================
        # CODE BLOCKS
        # ==================================

        if self.eat("{"):

            body = []


            while not self.eat("}"):

                if not self.token:

                    self.line = n

                    raise ValueError(
                        "Missing } for this block."
                    )


                body.append(

                    self.statement(

                        depth + 1,

                        inside

                    )

                )


            return (

                n,

                "{",

                "block",

                body

            )


        # ==================================
        # EMPTY STATEMENT
        # ==================================

        if self.eat(";"):

            return (

                n,

                ";",

                "empty"

            )


        # ==================================
        # IF / ELSE IF / ELSE
        # ==================================

        if self.eat("if"):

            test = self.condition()

            label = self.source(start)


            yes = self.statement(

                depth + 1,

                inside

            )


            other = self.row


            no = (

                self.statement(

                    depth + 1,

                    inside

                )

                if self.eat("else")

                else None

            )


            return (

                n,

                label,

                "if",

                test,

                yes,

                no,

                other,

            )


        # ==================================
        # FOR LOOP PARSING
        # ==================================

        if self.eat("for"):

            self.need("(")


            init = None

            update = None


            # Initialization

            if self.token != ";":

                j = self.i

                line = self.row

                part = self.simple()


                init = (

                    line,

                    self.source(j),

                    *part

                )


            self.need(";")


            # Loop condition

            j = self.i

            line = self.row


            if self.token == ";":

                test = ("literal", "true")

                label = "true"


            else:

                test = self.expr()

                label = self.source(j)


            self.need(";")


            # Increment or decrement

            if self.token != ")":

                j = self.i

                u = self.row


                part = self.simple(False)


                update = (

                    u,

                    self.source(j),

                    *part

                )


            self.need(")")


            # Loop body

            body = self.statement(

                depth + 1,

                True

            )


            return (

                n,

                "for",

                "loop",

                init,

                (line, label, test),

                update,

                body,

            )


        # ==================================
        # WHILE LOOP PARSING
        # ==================================

        if self.eat("while"):

            test = self.condition()


            guard = (

                n,

                self.source(start),

                test

            )


            body = self.statement(

                depth + 1,

                True

            )


            return (

                n,

                "while",

                "loop",

                None,

                guard,

                None,

                body,

            )


        # ==================================
        # DO-WHILE LOOP PARSING
        # ==================================

        if self.eat("do"):

            body = self.statement(

                depth + 1,

                True

            )


            j = self.i

            self.line = self.row


            self.need("while")


            test = self.condition()


            guard = (

                self.tokens[j][1],

                self.source(j),

                test

            )


            self.need(";")


            return (

                n,

                "do",

                "loop",

                None,

                guard,

                None,

                body,

            )


        # ==================================
        # INVALID ELSE STATEMENT
        # ==================================

        if self.token == "else":

            raise ValueError(
                "This else has no matching if."
            )


        # ==================================
        # BREAK AND CONTINUE
        # ==================================

        if self.token in ("break", "continue"):

            if not inside:

                raise ValueError(
                    "Use break or continue inside a loop."
                )


            data = (self.token,)

            self.i += 1


        else:


            # Support std::cin and std::cout

            if self.eat("std"):

                self.need("::")


            # ==============================
            # CIN INPUT
            # ==============================

            if self.eat("cin"):

                self.need(">>")

                names = [self.name()]


                while self.eat(">>"):

                    names.append(

                        self.name()

                    )


                data = (

                    "input",

                    names

                )


            # ==============================
            # COUT OUTPUT
            # ==============================

            elif self.eat("cout"):

                parts = []

                self.need("<<")


                while True:


                    if self.eat("std"):

                        self.need("::")


                    if self.eat("endl"):

                        parts.append(

                            ("text", "\n")

                        )


                    elif self.token.startswith('"'):

                        text = json.loads(
                            self.token
                        )

                        text.encode("utf-8")


                        parts.append(

                            ("text", text)

                        )


                        self.i += 1


                    else:

                        parts.append(

                            self.expr()

                        )


                    if not self.eat("<<"):

                        break


                data = (

                    "output",

                    parts

                )


            # Normal arithmetic statement

            else:

                data = self.simple()


        self.need(";")


        if self.i - start > 128:

            raise ValueError(
                "Statement too long."
            )


        return (

            n,

            self.source(start),

            *data

        )


    # ======================================
    # EVALUATE MATHEMATICAL EXPRESSIONS
    # ======================================

    def evaluate(self, node):

        tag, *p = node


        # ==================================
        # LITERAL VALUES
        # ==================================

        if tag == "literal":

            s = p[0]


            if s in ("true", "false"):

                return s == "true", s


            if s.startswith("'"):

                c = s[1:-1]


                if c.startswith("\\"):

                    c = (

                        "'"

                        if c == "\\'"

                        else json.loads(

                            '"' + c + '"'

                        )

                    )


                return cast("char", c), s


            return (

                check(

                    int(s)

                    if s.isdigit()

                    else float(s.rstrip("fF"))

                ),

                s

            )


        # ==================================
        # VARIABLE SUBSTITUTION
        # ==================================

        if tag == "var":

            name = p[0]


            if name not in self.values:

                raise ValueError(
                    f"Declare {name} first."
                )


            v = self.values[name]


            if v is None:

                raise ValueError(
                    f"Give {name} a value first."
                )


            return (

                v,

                str(v).lower()

                if type(v) is bool

                else repr(v)

            )


        # ==================================
        # UNARY EXPRESSIONS
        # ==================================

        if tag == "unary":

            v, text = self.evaluate(p[1])

            op = p[0]


            result = (

                not number(v)

                if op == "!"

                else calc(0, op, v)

            )


            return (

                result,

                f"{op}({text})"

            )


        # ==================================
        # BINARY EXPRESSIONS
        # ==================================

        op, left, right = p

        a, x = self.evaluate(left)


        # Short-circuit AND

        if op == "&&" and not number(a):

            return (

                False,

                f"({x} && [skipped])"

            )


        # Short-circuit OR

        if op == "||" and number(a):

            return (

                True,

                f"({x} || [skipped])"

            )


        b, y = self.evaluate(right)


        v = (

            bool(number(b))

            if op in ("&&", "||")

            else calc(a, op, b)

        )


        return (

            v,

            f"({x} {op} {y})"

        )


    # ======================================
    # INFINITE LOOP PROTECTION
    # ======================================

    def limit(self):

        if len(self.trace) >= MAX_STEPS:

            raise ValueError(

                "200 steps reached. "

                "Check the loop condition and counter, "

                "or use smaller input."

            )


    # ======================================
    # RECORD EXECUTION SNAPSHOT
    # ======================================

    def emit(

        self,

        n,

        line,

        action,

        note,

        calculation="",

        output="",

        condition=None,

        error=None,

    ):


        if not error:

            self.limit()


        self.trace.append({

            "step": len(self.trace) + 1,

            "sourceLine": n,

            "line": line,

            "action": action,

            "explanation": note,

            "calculation": calculation,

            "output": output,

            "condition": condition,

            "error": error,

            "all_variables": self.values.copy(),

            "types": self.types.copy(),

            "iterations": self.path.copy(),

        })


    # ======================================
    # VARIABLE SCOPE MANAGEMENT
    # ======================================

    @contextmanager
    def scope(self):

        self.locals.append(set())


        # Preserve current scope if execution
        # fails so the error snapshot can
        # display the variable values.

        yield


        for name in self.locals.pop():

            del self.types[name]

            del self.values[name]


    # ======================================
    # EXECUTE FOR, WHILE AND DO-WHILE
    # ======================================

    def loop(

        self,

        n,

        kind,

        init,

        guard,

        update,

        body,

    ):


        with self.scope():


            # Execute initialization once

            if init:

                self.run(init)


            count = 0


            while True:


                # For and while loops check
                # their conditions first

                if kind != "do":

                    if not self.test(

                        guard,

                        count,

                        False

                    ):

                        break


                # Start a new iteration

                count += 1

                self.path.append(count)


                # Do-while executes its body first

                if kind == "do":

                    self.line = n


                    self.emit(

                        n,

                        "do",

                        "Do",

                        f"Run iteration {count} "

                        "before checking the condition."

                    )


                # Execute the loop body

                with self.scope():

                    signal = self.run(body)


                # Handle break

                if signal == "break":

                    self.path.pop()

                    break


                # For loop update

                if update:

                    self.run(update)


                # Do-while condition

                if kind == "do":

                    again = self.test(

                        guard,

                        count,

                        True

                    )


                # Finish current iteration

                self.path.pop()


                if kind == "do" and not again:

                    break


    # ======================================
    # EVALUATE LOOP CONDITION
    # ======================================

    def test(self, guard, count, post):

        n, label, expr = guard

        self.line = n

        self.limit()


        v, text = self.evaluate(expr)

        ok = bool(number(v))


        # Show the upcoming iteration number
        # for successful pre-test conditions

        if ok and not post:

            self.path.append(count + 1)


        note = (

            f"True. Start iteration {count + 1}."

            if ok

            else f"False. Exit after {count} iteration(s)."

        )


        self.emit(

            n,

            label,

            "Loop test",

            note,

            f"{text} → {str(ok).lower()}",

            condition=ok,

        )


        if ok and not post:

            self.path.pop()


        return ok


    # ======================================
    # EXECUTE INDIVIDUAL STATEMENT
    # ======================================

    def run(self, node, chained=False):

        n, line, tag, *p = node

        self.line = n


        # Empty statement

        if tag == "empty":

            return


        # ==================================
        # EXECUTE CODE BLOCK
        # ==================================

        if tag == "block":

            with self.scope():

                for child in p[0]:

                    signal = self.run(child)

                    if signal:

                        return signal


            return


        self.limit()


        # ==================================
        # EXECUTE LOOP
        # ==================================

        if tag == "loop":

            self.loop(

                n,

                line,

                *p

            )

            return


        # ==================================
        # EXECUTE BREAK AND CONTINUE
        # ==================================

        if tag in ("break", "continue"):

            note = (

                "Exit the innermost loop."

                if tag == "break"

                else "Skip the rest of this iteration."

            )


            self.emit(

                n,

                line,

                tag.title(),

                note

            )


            return tag


        # ==================================
        # EXECUTE IF / ELSE IF / ELSE
        # ==================================

        if tag == "if":

            test, yes, no, other = p


            v, text = self.evaluate(test)

            ok = bool(number(v))


            note = (

                "True. Run this branch."

                if ok

                else "False. Skip this branch."

            )


            if "[skipped]" in text:

                note += (

                    " The left side already "

                    "determines the result."

                )


            self.emit(

                n,

                "else " + line

                if chained

                else line,

                "Else if"

                if chained

                else "If",

                note,

                f"{text} → {str(ok).lower()}",

                condition=ok,

            )


            with self.scope():


                if ok:

                    return self.run(yes)


                if no:


                    # Else-if statement

                    if no[2] == "if":

                        return self.run(no, True)


                    # Else statement

                    self.line = other


                    self.emit(

                        other,

                        "else",

                        "Else",

                        "No earlier condition matched."

                    )


                    return self.run(no)


            return


        # ==================================
        # EXECUTE CIN INPUT
        # ==================================

        if tag == "input":

            updated = self.values.copy()

            notes = []


            for name in p[0]:


                if name not in self.types:

                    raise ValueError(
                        f"Declare {name} before cin."
                    )


                raw = next(self.inputs, None)


                if raw is None:

                    raise ValueError(

                        f"Enter a value for {name} "

                        "in Program Input."

                    )


                kind = self.types[name]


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


                    updated[name] = cast(kind, v)


                except (ValueError, OverflowError):

                    raise ValueError(

                        f"Invalid {kind} input for {name}."

                    ) from None


                notes.append(

                    f"{name} = {raw}"

                )


            self.values = updated


            self.emit(

                n,

                line,

                "Input",

                "Read " + ", ".join(notes) + "."

            )


            return


        # ==================================
        # EXECUTE COUT OUTPUT
        # ==================================

        if tag == "output":

            out = "".join(

                e[1]

                if e[0] == "text"

                else show(self.evaluate(e)[0])

                for e in p[0]

            )


            self.output_size += len(out)


            if self.output_size > 4096:

                raise ValueError(

                    "Console output reached the "

                    "4096-character limit."

                )


            self.emit(

                n,

                line,

                "Print Output",

                "Write to the console.",

                output=out,

            )


            return


        # ==================================
        # VARIABLE DECLARATIONS
        # ==================================

        if tag == "declare":

            kind, name, rhs = p


            if name in self.types:

                raise ValueError(

                    f"{name} is already declared. "

                    "Use another name."

                )


            if len(self.types) >= 32:

                raise ValueError(
                    "Use at most 32 variables."
                )


        # ==================================
        # VARIABLE UPDATES
        # ==================================

        else:

            name, rhs = p


            if name not in self.types:

                raise ValueError(
                    f"Declare {name} first."
                )


            kind = self.types[name]


        # ==================================
        # CALCULATE VARIABLE VALUE
        # ==================================

        value = None

        calculation = ""

        note = f"{name} is waiting for a value."


        if rhs:

            raw, text = self.evaluate(rhs)


            value = cast(kind, raw)


            calculation = f"{text} → {value}"


            note = f"Store {value} in {name}."


            if raw != value:

                note = (

                    f"Convert {raw} to {kind} "

                    f"and store {value} in {name}."

                )


        # Register newly declared variables

        if tag == "declare":

            self.locals[-1].add(name)

            self.types[name] = kind


        self.values[name] = value


        # Save execution snapshot

        self.emit(

            n,

            line,

            "Declaration"

            if tag == "declare"

            else "Update",

            note,

            calculation,

        )


# ==========================================
# MAIN DRY RUN FUNCTION
# ==========================================

def parse_and_trace(

    code: str,

    stdin: str = ""

) -> list[dict]:


    # ======================================
    # REQUEST SIZE VALIDATION
    # ======================================

    if (

        len(code) > 12000

        or len(stdin) > 2048

    ):

        raise ValueError(
            "Code or input is too long."
        )


    r = Runner(code, stdin)


    try:


        # ==================================
        # TOKENIZE PROGRAM
        # ==================================

        r.scan()

        r.line = r.row


        # Support using namespace std;

        if r.eat("using"):

            for s in (

                "namespace",

                "std",

                ";",

            ):

                r.need(s)


        # ==================================
        # PARSE COMPLETE PROGRAM
        # ==================================

        body = []


        while r.token:

            body.append(

                r.statement()

            )


        # ==================================
        # EXECUTE PROGRAM
        # ==================================

        for node in body:

            r.run(node)


    # ======================================
    # ERROR HANDLING
    # ======================================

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

            error=msg,

        )


    return r.trace