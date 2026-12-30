export type FormulaFn = (scope: Record<string, number>) => number;

type TokenType = "number" | "ident" | "op" | "lparen" | "rparen" | "comma";

interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

const MAX_FORMULA_LENGTH = 500;
const MAX_AST_NODES = 128;
const MAX_AST_DEPTH = 32;

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  log2: (x) => (Math.log2 ? Math.log2(x) : Math.log(x) / Math.LN2),
  cbrt: (x) => (Math.cbrt ? Math.cbrt(x) : Math.pow(x, 1 / 3)),
  nthroot: (n, x) => {
    if (n === 0) return NaN;
    if (x < 0 && Math.abs(n % 2) === 1) return -Math.pow(-x, 1 / n);
    return Math.pow(x, 1 / n);
  },
  lg: (x) => (Math.log10 ? Math.log10(x) : Math.log(x) / Math.LN10),
  log10: (x) => (Math.log10 ? Math.log10(x) : Math.log(x) / Math.LN10),
  ln: (x) => Math.log(x),
  exp: (x) => Math.exp(x),
  abs: (x) => Math.abs(x),
  sqrt: (x) => Math.sqrt(x),
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  asin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
  round: (x) => Math.round(x),
};

/** Functions that take several arguments; every other function takes exactly one. */
const ARITY: Record<string, [min: number, max: number]> = {
  nthroot: [2, 2],
  min: [2, 20],
  max: [2, 20],
};

const FORBIDDEN_IDENTIFIERS = new Set([
  "__proto__",
  "prototype",
  "constructor",
  "window",
  "global",
  "globalThis",
  "process",
  "require",
  "eval",
  "Function",
]);

export function normalizeFormulaExpression(expr: string): string {
  return expr
    .trim()
    .replace(/·/g, "*")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi");
}

function isIdentStart(ch: string): boolean {
  return /[\p{L}_]/u.test(ch);
}

function isIdentPart(ch: string): boolean {
  return /[\p{L}\p{N}_]/u.test(ch);
}

/**
 * Comma rules: directly inside min/max/nthroot parentheses it separates arguments,
 * everywhere else a comma between digits is a decimal separator (0,36).
 * If the formula uses ";" as the argument separator, every comma between digits is decimal:
 * min(0,36; x).
 */
export function tokenizeFormula(rawExpr: string): Token[] {
  if (rawExpr.length > MAX_FORMULA_LENGTH) {
    throw new Error(`Formula juda uzun (maksimum ${MAX_FORMULA_LENGTH} belgi)`);
  }
  const expr = normalizeFormulaExpression(rawExpr);
  const tokens: Token[] = [];
  const parenStack: boolean[] = []; // true if this '(' opens a multi-argument call
  const semicolonArgs = expr.includes(";");
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    const commaSeparates = !semicolonArgs && parenStack[parenStack.length - 1] === true;

    if (/[0-9]/.test(ch) || (ch === "." && i + 1 < expr.length && /[0-9]/.test(expr[i + 1]))) {
      const start = i;
      let hasDec = false;
      let value = "";
      while (i < expr.length) {
        const c = expr[i];
        if (/[0-9]/.test(c)) {
          value += c;
          i++;
        } else if (c === ".") {
          if (hasDec) throw new Error(`Noto‘g‘ri son formati (pozitsiya ${i})`);
          hasDec = true;
          value += ".";
          i++;
        } else if (
          c === "," &&
          !commaSeparates &&
          !hasDec &&
          i + 1 < expr.length &&
          /[0-9]/.test(expr[i + 1])
        ) {
          hasDec = true;
          value += ".";
          i++;
        } else {
          break;
        }
      }
      if (i < expr.length && (expr[i] === "e" || expr[i] === "E")) {
        const expStart = i;
        let expStr = expr[i];
        i++;
        if (i < expr.length && (expr[i] === "+" || expr[i] === "-")) {
          expStr += expr[i];
          i++;
        }
        let hasExpDigits = false;
        while (i < expr.length && /[0-9]/.test(expr[i])) {
          hasExpDigits = true;
          expStr += expr[i];
          i++;
        }
        if (hasExpDigits) {
          value += expStr;
        } else {
          i = expStart;
        }
      }
      tokens.push({ type: "number", value, pos: start });
      continue;
    }

    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < expr.length && isIdentPart(expr[i])) i++;
      const ident = expr.slice(start, i);
      if (FORBIDDEN_IDENTIFIERS.has(ident)) {
        throw new Error(`Ruxsat etilmagan identifikator: "${ident}"`);
      }
      tokens.push({ type: "ident", value: ident, pos: start });
      continue;
    }

    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^") {
      tokens.push({ type: "op", value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === "(") {
      const prev = tokens[tokens.length - 1];
      parenStack.push(prev?.type === "ident" && prev.value.toLowerCase() in ARITY);
      tokens.push({ type: "lparen", value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === ")") {
      parenStack.pop();
      tokens.push({ type: "rparen", value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === "," || (ch === ";" && parenStack.length > 0)) {
      tokens.push({ type: "comma", value: ch, pos: i });
      i++;
      continue;
    }

    throw new Error(`Noma'lum belgi "${ch}" (pozitsiya ${i})`);
  }

  return tokens;
}

export type AstNode =
  | { kind: "number"; value: number }
  | { kind: "var"; name: string }
  | { kind: "unary"; op: "+" | "-"; operand: AstNode }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "^"; left: AstNode; right: AstNode }
  | { kind: "call"; name: string; args: AstNode[] };

function parseAst(tokens: Token[], allowedVars: Set<string>): AstNode {
  if (!tokens.length) throw new Error("Formula bo‘sh");
  let pos = 0;
  let nodeCount = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];
  const bump = (depth: number) => {
    nodeCount++;
    if (nodeCount > MAX_AST_NODES) {
      throw new Error(`Formula juda murakkab (maksimum ${MAX_AST_NODES} element)`);
    }
    if (depth > MAX_AST_DEPTH) {
      throw new Error(`Formula qavslari juda chuqur (maksimum ${MAX_AST_DEPTH})`);
    }
  };

  function parseExpression(depth: number): AstNode {
    let left = parseTerm(depth);
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value as "+" | "-";
      const right = parseTerm(depth);
      bump(depth);
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  function parseTerm(depth: number): AstNode {
    let left = parseUnary(depth);
    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/")) {
      const op = consume().value as "*" | "/";
      const right = parseUnary(depth);
      bump(depth);
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  function parseUnary(depth: number): AstNode {
    if (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value as "+" | "-";
      bump(depth);
      return { kind: "unary", op, operand: parseUnary(depth + 1) };
    }
    return parsePower(depth);
  }

  function parsePower(depth: number): AstNode {
    const base = parsePrimary(depth);
    if (peek()?.type === "op" && peek().value === "^") {
      consume();
      const exponent = parseUnary(depth + 1);
      bump(depth);
      return { kind: "binary", op: "^", left: base, right: exponent };
    }
    return base;
  }

  function parsePrimary(depth: number): AstNode {
    const tok = peek();
    if (!tok) throw new Error("Formula kutilmaganda tugadi");
    bump(depth);

    if (tok.type === "number") {
      consume();
      const val = Number(tok.value);
      if (!Number.isFinite(val)) throw new Error(`Noto‘g‘ri son: "${tok.value}"`);
      return { kind: "number", value: val };
    }

    if (tok.type === "lparen") {
      consume();
      const expr = parseExpression(depth + 1);
      if (peek()?.type !== "rparen") {
        throw new Error(`Yopuvchi qavs ")" topilmadi (pozitsiya ${tok.pos})`);
      }
      consume();
      return expr;
    }

    if (tok.type === "ident") {
      consume();
      const name = tok.value;

      if (peek()?.type === "lparen") {
        const lower = name.toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(FUNCTIONS, lower)) {
          throw new Error(`Noma'lum funksiya: "${name}"`);
        }
        consume();
        const args: AstNode[] = [];
        if (peek()?.type !== "rparen") {
          args.push(parseExpression(depth + 1));
          while (peek()?.type === "comma") {
            consume();
            args.push(parseExpression(depth + 1));
          }
        }
        if (peek()?.type !== "rparen") {
          throw new Error(`"${name}(...)" uchun yopuvchi qavs topilmadi`);
        }
        consume();
        if (args.length === 0) {
          throw new Error(`"${name}()" funksiyasiga argument kiritilmagan`);
        }
        const [minArgs, maxArgs] = ARITY[lower] ?? [1, 1];
        if (args.length < minArgs || args.length > maxArgs) {
          throw new Error(
            `"${name}" funksiyasiga ${minArgs === maxArgs ? minArgs : `kamida ${minArgs}`} ta argument kerak, ${args.length} ta kiritilgan`
          );
        }
        return { kind: "call", name: lower, args };
      }

      if (allowedVars.has(name)) {
        return { kind: "var", name };
      }

      const lower = name.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) {
        return { kind: "number", value: CONSTANTS[lower] };
      }

      throw new Error(`Noma'lum o‘zgaruvchi: "${name}"`);
    }

    throw new Error(`Kutilmagan belgi: "${tok.value}" (pozitsiya ${tok.pos})`);
  }

  const root = parseExpression(0);
  if (pos < tokens.length) {
    throw new Error(`Ortiqcha belgi: "${tokens[pos].value}" (pozitsiya ${tokens[pos].pos})`);
  }
  return root;
}

function evalAst(node: AstNode, scope: Record<string, number>): number {
  switch (node.kind) {
    case "number":
      return node.value;
    case "var": {
      if (!Object.prototype.hasOwnProperty.call(scope, node.name)) {
        throw new Error(`"${node.name}" qiymati topilmadi`);
      }
      return scope[node.name];
    }
    case "unary": {
      const val = evalAst(node.operand, scope);
      return node.op === "-" ? -val : val;
    }
    case "binary": {
      const l = evalAst(node.left, scope);
      const r = evalAst(node.right, scope);
      switch (node.op) {
        case "+": return l + r;
        case "-": return l - r;
        case "*": return l * r;
        case "/": return l / r;
        case "^": return Math.pow(l, r);
      }
    }
    case "call": {
      const fn = FUNCTIONS[node.name];
      const args = node.args.map((a) => evalAst(a, scope));
      return fn(...args);
    }
  }
}

/** Syntax tree of a valid formula; used to show it as mathematical notation. */
export function parseFormula(expr: string, variables: string[]): AstNode {
  return parseAst(tokenizeFormula(expr), new Set(variables.map((v) => v.trim()).filter(Boolean)));
}

export function compileSafeFormula(expr: string, variables: string[]): FormulaFn {
  const allowedVars = new Set(variables.map((v) => v.trim()).filter(Boolean));
  const tokens = tokenizeFormula(expr);
  const ast = parseAst(tokens, allowedVars);
  return (scope: Record<string, number>) => evalAst(ast, scope);
}

export function validateFormula(
  expr: string,
  variables: string[]
): { ok: true; fn: FormulaFn; sampleValue: number } | { ok: false; error: string } {
  try {
    const cleanVars = variables.map((v) => v.trim()).filter(Boolean);
    if (!cleanVars.length) {
      return { ok: false, error: "Kamida bitta kirish kattaligini kiriting!" };
    }
    if (!expr.trim()) {
      return { ok: false, error: "Formula kiriting" };
    }
    const fn = compileSafeFormula(expr, cleanVars);
    const scope: Record<string, number> = {};
    cleanVars.forEach((v) => {
      scope[v] = 2;
    });
    const sampleValue = fn(scope);
    if (typeof sampleValue !== "number" || Number.isNaN(sampleValue)) {
      return { ok: false, error: "Noto‘g‘ri formula natijasi" };
    }
    return { ok: true, fn, sampleValue };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Formula xatosi" };
  }
}
