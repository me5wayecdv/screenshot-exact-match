import { describe, expect, it } from "vitest";
import {
  answerKeyEntry,
  formatMarks,
  isBubbleQuestion,
  optionLetter,
  splitForPrint,
  totalMarks,
  writingLines,
  type PrintQuestion,
} from "@/lib/print-exam";

function q(partial: Partial<PrintQuestion> & Pick<PrintQuestion, "type">): PrintQuestion {
  return {
    id: "q",
    prompt: "p",
    options: [],
    marks: 1,
    position: 0,
    key: null,
    ...partial,
  };
}

const key = (correct_answer: string, extra: Partial<NonNullable<PrintQuestion["key"]>> = {}) => ({
  correct_answer,
  accepted_alternatives: [],
  rubric: "",
  explanation: "",
  ...extra,
});

describe("formatMarks", () => {
  it("never pads decimals", () => {
    expect(formatMarks(1.5)).toBe("1.5");
    expect(formatMarks(2)).toBe("2");
    expect(formatMarks(1.504)).toBe("1.5");
    expect(formatMarks(Number.NaN)).toBe("0");
  });
});

describe("optionLetter", () => {
  it("maps 0..5 to Arabic letters and beyond to empty", () => {
    expect(optionLetter(0)).toBe("أ");
    expect(optionLetter(3)).toBe("د");
    expect(optionLetter(5)).toBe("و");
    expect(optionLetter(6)).toBe("");
  });
});

describe("isBubbleQuestion", () => {
  it("true/false and 2..6 option MCQs are bubble questions", () => {
    expect(isBubbleQuestion(q({ type: "true_false" }))).toBe(true);
    expect(isBubbleQuestion(q({ type: "mcq", options: ["a", "b"] }))).toBe(true);
    expect(isBubbleQuestion(q({ type: "mcq", options: ["1", "2", "3", "4", "5", "6"] }))).toBe(
      true,
    );
  });
  it("MCQs with 7+ or fewer than 2 options, and text types, are not", () => {
    expect(isBubbleQuestion(q({ type: "mcq", options: ["1", "2", "3", "4", "5", "6", "7"] }))).toBe(
      false,
    );
    expect(isBubbleQuestion(q({ type: "mcq", options: ["only"] }))).toBe(false);
    expect(isBubbleQuestion(q({ type: "short_answer" }))).toBe(false);
    expect(isBubbleQuestion(q({ type: "written" }))).toBe(false);
  });
});

describe("writingLines", () => {
  it("short answer is 2 lines, written scales with marks within 4..20", () => {
    expect(writingLines({ type: "short_answer", marks: 10 })).toBe(2);
    expect(writingLines({ type: "written", marks: 1 })).toBe(4);
    expect(writingLines({ type: "written", marks: 5 })).toBe(10);
    expect(writingLines({ type: "written", marks: 50 })).toBe(20);
    expect(writingLines({ type: "written", marks: Number.NaN })).toBe(4);
  });
});

describe("answerKeyEntry", () => {
  const options = ["نيوتن", "جول", "واط"];

  it("maps the stored option text to its index, trimming both sides", () => {
    const r = answerKeyEntry(q({ type: "mcq", options, key: key("  جول ") }));
    expect(r).toEqual({ kind: "choice", index: 1, issue: null });
  });

  it("flags a correct answer that matches no option", () => {
    const r = answerKeyEntry(q({ type: "mcq", options, key: key("باسكال") }));
    expect(r).toMatchObject({ kind: "choice", index: -1, issue: "not_found" });
  });

  it("flags duplicate identical options as ambiguous and keeps the first index", () => {
    const r = answerKeyEntry(q({ type: "mcq", options: ["س", "ص", "س"], key: key("س") }));
    expect(r).toMatchObject({ kind: "choice", index: 0, issue: "ambiguous" });
  });

  it("flags a missing MCQ key", () => {
    expect(answerKeyEntry(q({ type: "mcq", options, key: null }))).toMatchObject({
      issue: "missing_key",
    });
  });

  it("flags a match beyond the sixth option", () => {
    const seven = ["1", "2", "3", "4", "5", "6", "7"];
    const r = answerKeyEntry(q({ type: "mcq", options: seven, key: key("7") }));
    expect(r).toMatchObject({ index: 6, issue: "too_many_options" });
  });

  it("reads true/false from 'true' and 'false'", () => {
    expect(answerKeyEntry(q({ type: "true_false", key: key("true") }))).toMatchObject({
      value: true,
    });
    expect(answerKeyEntry(q({ type: "true_false", key: key("false") }))).toMatchObject({
      value: false,
    });
    expect(answerKeyEntry(q({ type: "true_false", key: key("") }))).toMatchObject({
      value: null,
      issue: "missing_key",
    });
  });

  it("short answer returns the answer and its alternatives", () => {
    const r = answerKeyEntry(
      q({ type: "short_answer", key: key("القاهرة", { accepted_alternatives: [" مصر ", ""] }) }),
    );
    expect(r).toEqual({ kind: "text", answer: "القاهرة", alternatives: ["مصر"], issue: null });
  });

  it("written uses the rubric and flags an empty one", () => {
    expect(
      answerKeyEntry(q({ type: "written", key: key("", { rubric: "اذكر ثلاث نقاط" }) })),
    ).toMatchObject({ kind: "rubric", rubric: "اذكر ثلاث نقاط", issue: null });
    expect(answerKeyEntry(q({ type: "written", key: null }))).toMatchObject({
      issue: "missing_key",
    });
  });
});

describe("splitForPrint and totalMarks", () => {
  it("splits by sheet type and keeps position order", () => {
    const list = [
      q({ id: "c", type: "written", position: 3 }),
      q({ id: "b", type: "true_false", position: 2 }),
      q({ id: "a", type: "mcq", options: ["x", "y"], position: 1 }),
    ];
    const { bubble, writing } = splitForPrint(list);
    expect(bubble.map((x) => x.id)).toEqual(["a", "b"]);
    expect(writing.map((x) => x.id)).toEqual(["c"]);
  });

  it("sums marks without float noise", () => {
    expect(totalMarks([{ marks: 0.1 }, { marks: 0.2 }, { marks: 1.5 }])).toBe(1.8);
  });
});
