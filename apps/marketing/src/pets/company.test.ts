import { expect, test } from "bun:test";
import { ANIMALS } from "pet-engine";
import { Company, MOST_PETS } from "./company";

test("the last one stays", () => {
  const company = new Company(["black"]);
  company.toggle("black");
  expect(company.kinds).toEqual(["black"]);
});

test("nobody comes when it is full, and somebody can when one has left", () => {
  const company = new Company(["black"]);
  for (const { id } of ANIMALS) if (id !== "black") company.toggle(id);
  expect(company.kinds).toHaveLength(MOST_PETS);
  const late = ANIMALS.at(-1)!.id;
  expect(company.kinds).not.toContain(late);
  company.toggle("black");
  company.toggle(late);
  expect(company.kinds).toContain(late);
});

test("whoever listens hears of each change", () => {
  const company = new Company(["black"]);
  const heard: number[] = [];
  company.onChange(({ kinds }) => heard.push(kinds.length));
  company.toggle("fox");
  company.toggle("fox");
  expect(heard).toEqual([2, 1]);
});
