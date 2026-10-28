import re

def parse_and_trace(code: str) -> list[dict]:
    """
    Parses basic C++ variable assignments and tracks their states line by line.
    """
    trace = []
    variables = {}
    
    # Split code into lines and remove empty lines
    lines = [line.strip() for line in code.split('\n') if line.strip()]
    
    for step, line in enumerate(lines, start=1):
        # Skip comments or basic includes/namespaces
        if line.startswith("//") or line.startswith("#") or "using namespace" in line:
            continue
            
        # Remove semicolon for easier parsing
        clean_line = line.replace(";", "").strip()
        
        # 1. Check for Variable Declaration/Assignment (e.g., int x = 5 or x = x + 3)
        # Regex matches: [type] var_name = expression
        match = re.match(r'^(?:(?:int|float|double|char|bool)\s+)?([a-zA-Z_]\w*)\s*=\s*(.+)$', clean_line)
        
        if match:
            var_name = match.group(1)
            expression = match.group(2).strip()
            
            # 2. Evaluate the expression safely
            try:
                # Replace C++ booleans with Python booleans
                py_expr = expression.replace("true", "True").replace("false", "False")
                
                # Very basic security: only allow math, variables, and numbers
                if not re.match(r'^[a-zA-Z0-9_\s\+\-\*\/\(\)\.]+$', py_expr):
                    raise ValueError("Unsupported characters in expression")
                
                # Evaluate using Python's eval (safe because we restricted characters)
                new_value = eval(py_expr, {}, variables)
                
                # Check if this is a new declaration or an update
                is_new = var_name not in variables
                variables[var_name] = new_value
                
                trace.append({
                    "step": step,
                    "line": line,
                    "action": "Declaration & Assignment" if is_new else "Update",
                    "variable": var_name,
                    "new_value": new_value,
                    "all_variables": variables.copy(),
                    "explanation": f"Variable '{var_name}' is {'created and set' if is_new else 'updated'} to {new_value}."
                })
                
            except Exception as e:
                trace.append({
                    "step": step,
                    "line": line,
                    "action": "Error",
                    "error": f"Could not evaluate: {expression}",
                    "all_variables": variables.copy()
                })
                
        # 3. Check for output (cout << x)
        elif "cout" in line:
            output_content = line.replace("cout", "").replace("<<", "").replace("endl", "").strip()
            trace.append({
                "step": step,
                "line": line,
                "action": "Print Output",
                "output": output_content,
                "all_variables": variables.copy(),
                "explanation": f"Prints the value of '{output_content}' to the console."
            })

    return trace