export type FormulaFn = (scope: Record<string, number>) => number;

type TokenType = "number" | "ident" | "op" | "lparen" | "rparen" | "comma";

interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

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

export function tokenizeFormula(rawExpr: string): Token[] {
  const expr = normalizeFormulaExpression(rawExpr);
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === "." && i + 1 < expr.length && /[0-9]/.test(expr[i + 1]))) {
      const start = i;
      let hasDot = false;
      while (i < expr.length && (/[0-9]/.test(expr[i]) || expr[i] === ".")) {
        if (expr[i] === ".") {
          if (hasDot) throw new Error(`Noto‘g‘ri son formati (pozitsiya ${i})`);
          hasDot = true;
        }
        i++;
      }
      if (i < expr.length && (expr[i] === "e" || expr[i] === "E")) {
        const expPos = i;
        i++;
        if (i < expr.length && (expr[i] === "+" || expr[i] === "-")) i++;
        let hasExpDigits = false;
        while (i < expr.length && /[0-9]/.test(expr[i])) {
          hasExpDigits = true;
          i++;
        }
        if (!hasExpDigits) {
          i = expPos;
        }
      }
      tokens.push({ type: "number", value: expr.slice(start, i), pos: start });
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
      tokens.push({ type: "lparen", value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "rparen", value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === ",") {
      tokens.push({ type: "comma", value: ch, pos: i });
      i++;
      continue;
    }

    throw new Error(`Noma'lum belgi "${ch}" (pozitsiya ${i})`);
  }

  return tokens;
}

type AstNode =
  | { kind: "number"; value: number }
  | { kind: "var"; name: string }
  | { kind: "unary"; op: "+" | "-"; operand: AstNode }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "^"; left: AstNode; right: AstNode }
  | { kind: "call"; name: string; args: AstNode[] };

function parseAst(tokens: Token[], allowedVars: Set<string>): AstNode {
  if (!tokens.length) throw new Error("Formula bo‘sh");
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): AstNode {
    let left = parseTerm();
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value as "+" | "-";
      const right = parseTerm();
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  function parseTerm(): AstNode {
    let left = parseUnary();
    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/")) {
      const op = consume().value as "*" | "/";
      const right = parseUnary();
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  function parseUnary(): AstNode {
    if (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value as "+" | "-";
      return { kind: "unary", op, operand: parseUnary() };
    }
    return parsePower();
  }

  function parsePower(): AstNode {
    const base = parsePrimary();
    if (peek()?.type === "op" && peek().value === "^") {
      consume();
      const exponent = parseUnary();
      return { kind: "binary", op: "^", left: base, right: exponent };
    }
    return base;
  }

  function parsePrimary(): AstNode {
    const tok = peek();
    if (!tok) throw new Error("Formula kutilmaganda tugadi");

    if (tok.type === "number") {
      consume();
      const val = Number(tok.value);
      if (!Number.isFinite(val)) throw new Error(`Noto‘g‘ri son: "${tok.value}"`);
      return { kind: "number", value: val };
    }

    if (tok.type === "lparen") {
      consume();
      const expr = parseExpression();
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
          args.push(parseExpression());
          while (peek()?.type === "comma") {
            consume();
            args.push(parseExpression());
          }
        }
        if (peek()?.type !== "rparen") {
          throw new Error(`"${name}(...)" uchun yopuvchi qavs topilmadi`);
        }
        consume();
        if (args.length === 0) {
          throw new Error(`"${name}()" funksiyasiga argument kiritilmagan`);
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

  const root = parseExpression();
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
