import { type AstNode, parseFormula } from "@shared/index";
import React, { useMemo } from "react";
import { cn } from "../lib/cn";
import { plain } from "../lib/format";

const rank = (n: AstNode): number => (n.kind === "binary" ? { "+": 1, "-": 1, "*": 2, "/": 2, "^": 4 }[n.op] : n.kind === "unary" ? 3 : 5);
const Paren = ({ children }: { children: React.ReactNode }) => <span>({children})</span>;

const Root = ({ degree, children }: { degree?: React.ReactNode; children: React.ReactNode }) => (
  <span className="inline-flex items-stretch">
    {degree && <sup className="-mr-1 self-start text-[0.65em]">{degree}</sup>}
    <span className="leading-none">√</span>
    <span className="border-t border-current px-0.5">{children}</span>
  </span>
);

/** Letters after the first one read as an index: Udev → U with "dev" below. */
const Name = ({ name }: { name: string }) => {
  const [head, ...rest] = name.split("_");
  return <i>{head}{rest.length > 0 && <sub className="text-[0.7em]">{rest.join("_")}</sub>}</i>;
};

function show(n: AstNode, inFraction = false): React.ReactNode {
  /** Parentheses only where the notation needs them. */
  const part = (child: AstNode, min: number) => (rank(child) < min ? <Paren>{show(child, inFraction)}</Paren> : show(child, inFraction));
  if (n.kind === "number") return plain(n.value);
  if (n.kind === "var") return n.name === "pi" ? "π" : <Name name={n.name} />;
  if (n.kind === "unary") return <>{n.op === "-" ? "−" : "+"}{part(n.operand, 3)}</>;
  if (n.kind === "call") {
    const args = n.args.map((a, i) => <React.Fragment key={i}>{i > 0 && "; "}{show(a, inFraction)}</React.Fragment>);
    const name = n.name.toLowerCase();
    if (name === "sqrt") return <Root>{args}</Root>;
    if (name === "cbrt") return <Root degree="3">{args}</Root>;
    if (name === "nthroot") return <Root degree={show(n.args[0], true)}>{show(n.args[1], inFraction)}</Root>;
    if (name === "abs") return <>|{args}|</>;
    if (name === "exp") return <>e<sup className="text-[0.7em]">{args}</sup></>;
    return <>{name === "log2" ? <>log<sub className="text-[0.7em]">2</sub></> : name}<Paren>{args}</Paren></>;
  }
  if (n.op === "^") return <>{part(n.left, 5)}<sup className="text-[0.7em]">{show(n.right, true)}</sup></>;
  if (n.op === "/") {
    if (inFraction) return <>{part(n.left, 2)}/{part(n.right, 3)}</>;
    return (
      <span className="mx-1 inline-flex flex-col items-center align-middle leading-tight">
        <span className="px-1 pb-0.5">{show(n.left, true)}</span>
        <span className="w-full border-t border-current px-1 pt-0.5 text-center">{show(n.right, true)}</span>
      </span>
    );
  }
  const sign = n.op === "*" ? "·" : n.op === "-" ? " − " : " + ";
  return <>{part(n.left, rank(n))}{sign}{part(n.right, n.op === "-" ? 2 : rank(n))}</>;
}

/** The formula as it is written on paper: fractions, powers and roots. */
export function MathView({ symbol, formula, variables, className }: { symbol: string; formula: string; variables: string[]; className?: string }) {
  const body = useMemo(() => {
    try {
      return show(parseFormula(formula, variables));
    } catch {
      return null;
    }
  }, [formula, variables.join()]);
  if (body === null) return <span className={cn("formula", className)}>{symbol} = {formula}</span>;
  return <span className={cn("inline-flex flex-wrap items-center gap-x-2 font-serif text-lg", className)}><span><Name name={symbol} /> =</span><span>{body}</span></span>;
}
