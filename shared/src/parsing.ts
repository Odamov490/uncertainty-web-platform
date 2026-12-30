import { parseNum } from "./gumEngine";

/**
 * Splits pasted numbers while keeping decimal commas ("10,12") intact.
 * A comma separates values only when followed by whitespace, when the token
 * also contains a dot ("10.1,10.2"), or when it has several commas ("1,2,3").
 */
export function splitNumberTokens(raw: string): string[] {
  return raw
    .split(/[;\t\r\n]+|,\s+|\s+/)
    .flatMap((token) => {
      const commas = (token.match(/,/g) || []).length;
      return commas > 1 || (commas === 1 && token.includes(".")) ? token.split(",") : [token];
    })
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseNumberList(raw: string | null | undefined): number[] {
  return splitNumberTokens(raw || "")
    .map(parseNum)
    .filter(Number.isFinite);
}

export function parseNumberRows(raw: string | null | undefined): number[][] {
  return (raw || "")
    .split(/\r?\n/)
    .map(parseNumberList)
    .filter((r) => r.length > 0);
}
